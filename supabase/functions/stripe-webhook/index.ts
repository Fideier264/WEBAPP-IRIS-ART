// Supabase Edge Function: stripe-webhook
// On checkout.session.completed (snapshot or thin) → create merchOne order.
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, MERCHONE_*, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Digital email: RESEND_API_KEY, RESEND_FROM_EMAIL (IrisArt <noreply@yourdomain>)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createMerchOneOrder } from "../_shared/merchone.ts";
import { upsertOrder } from "../_shared/ordersDb.ts";
import { sendDigitalArtworkEmail } from "../_shared/sendDigitalArtworkEmail.ts";

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k.trim(), v?.trim() ?? ""];
    }),
  );
  const timestamp = parts["t"];
  const v1 = parts["v1"];
  if (!timestamp || !v1) return false;

  const age = Math.abs(Math.floor(Date.now() / 1000) - parseInt(timestamp, 10));
  if (!Number.isFinite(age) || age > 60 * 5) return false;

  const signed = `${timestamp}.${payload}`;
  const expected = await hmacSha256Hex(secret, signed);
  return timingSafeEqual(expected, v1);
}

async function alreadyProcessed(eventId: string): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return false;

  const resp = await fetch(
    `${url}/rest/v1/stripe_webhook_events?event_id=eq.${encodeURIComponent(eventId)}&select=event_id,session_id,merchone_order_id`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    },
  );
  if (!resp.ok) return false;
  const rows = (await resp.json()) as Array<{
    event_id?: string;
    session_id?: string | null;
    merchone_order_id?: string | null;
  }>;
  if (!Array.isArray(rows) || rows.length === 0) return false;
  // Rows marked while ignoring thin events (no session) must be allowed to retry.
  const row = rows[0]!;
  return Boolean(row.merchone_order_id || row.session_id);
}

async function markProcessed(
  eventId: string,
  sessionId: string | null,
  merchoneOrderId: string | null,
): Promise<void> {
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return;

  await fetch(`${url}/rest/v1/stripe_webhook_events?on_conflict=event_id`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      event_id: eventId,
      session_id: sessionId,
      merchone_order_id: merchoneOrderId,
    }),
  });
}

function isHttpsUrl(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

function isCheckoutSessionCompleted(type: string): boolean {
  return (
    type === "checkout.session.completed" ||
    type === "v1.checkout.session.completed" ||
    type.endsWith("checkout.session.completed")
  );
}

function isChargeRefunded(type: string): boolean {
  return (
    type === "charge.refunded" ||
    type === "v1.charge.refunded" ||
    type.endsWith("charge.refunded")
  );
}

async function markOrderCancelledBySession(sessionId: string): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key || !sessionId) return false;
  const resp = await fetch(
    `${url}/rest/v1/orders?stripe_session_id=eq.${encodeURIComponent(sessionId)}`,
    {
      method: "PATCH",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ status: "cancelled", updated_at: new Date().toISOString() }),
    },
  );
  return resp.ok;
}

async function findCheckoutSessionIdForPaymentIntent(
  stripeKey: string,
  paymentIntentId: string,
): Promise<string | null> {
  try {
    const q = new URLSearchParams({
      payment_intent: paymentIntentId,
      limit: "1",
    });
    const resp = await fetch(`https://api.stripe.com/v1/checkout/sessions?${q}`, {
      headers: { Authorization: `Bearer ${stripeKey}` },
    });
    if (!resp.ok) return null;
    const parsed = (await resp.json()) as { data?: Array<{ id?: string }> };
    const id = parsed.data?.[0]?.id;
    return typeof id === "string" && id.startsWith("cs_") ? id : null;
  } catch {
    return null;
  }
}

async function resolveRefundedSessionId(
  event: Record<string, unknown>,
  stripeKey: string,
): Promise<string | null> {
  const data = event.data;
  if (data && typeof data === "object") {
    const charge = (data as { object?: Record<string, unknown> }).object;
    if (charge && typeof charge === "object") {
      const pi = charge.payment_intent;
      if (typeof pi === "string" && pi.startsWith("pi_")) {
        return await findCheckoutSessionIdForPaymentIntent(stripeKey, pi);
      }
    }
  }
  const related = event.related_object;
  if (related && typeof related === "object") {
    const id = (related as { id?: string }).id;
    if (typeof id === "string" && id.startsWith("ch_")) {
      try {
        const resp = await fetch(`https://api.stripe.com/v1/charges/${encodeURIComponent(id)}`, {
          headers: { Authorization: `Bearer ${stripeKey}` },
        });
        if (resp.ok) {
          const charge = (await resp.json()) as { payment_intent?: string };
          if (typeof charge.payment_intent === "string") {
            return await findCheckoutSessionIdForPaymentIntent(stripeKey, charge.payment_intent);
          }
        }
      } catch {
        /* ignore */
      }
    }
  }
  return null;
}

type StripeSession = {
  id?: string;
  metadata?: Record<string, string>;
  amount_total?: number;
  currency?: string;
  payment_status?: string;
};

async function fetchCheckoutSession(
  stripeKey: string,
  sessionId: string,
): Promise<StripeSession | null> {
  try {
    const resp = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${stripeKey}` } },
    );
    if (!resp.ok) {
      console.error("stripe-webhook: session retrieve failed", resp.status, await resp.text().catch(() => ""));
      return null;
    }
    return (await resp.json()) as StripeSession;
  } catch (e) {
    console.error("stripe-webhook: session retrieve error", e);
    return null;
  }
}

/**
 * Snapshot events: data.object = Checkout Session.
 * Thin events (Payload style Thin): only related_object.id — fetch full session via API.
 */
async function resolveCheckoutSession(
  event: Record<string, unknown>,
  stripeKey: string,
): Promise<StripeSession | null> {
  const data = event.data;
  if (data && typeof data === "object") {
    const obj = (data as { object?: StripeSession }).object;
    if (obj && typeof obj === "object" && typeof obj.id === "string" && obj.id.startsWith("cs_")) {
      // Prefer live retrieve so metadata patches (printFileUrl) are included.
      const fresh = await fetchCheckoutSession(stripeKey, obj.id);
      return fresh ?? obj;
    }
  }

  const related = event.related_object;
  if (related && typeof related === "object") {
    const id = (related as { id?: string }).id;
    if (typeof id === "string" && id.startsWith("cs_")) {
      return await fetchCheckoutSession(stripeKey, id);
    }
  }

  return null;
}

async function lookupPendingPrint(sessionId: string): Promise<string | null> {
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key || !sessionId) return null;

  const resp = await fetch(
    `${url}/rest/v1/checkout_pending_prints?session_id=eq.${encodeURIComponent(sessionId)}&select=print_file_url&limit=1`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    },
  );
  if (!resp.ok) {
    console.warn("stripe-webhook: pending print lookup failed", resp.status);
    return null;
  }
  const rows = (await resp.json()) as Array<{ print_file_url?: string }>;
  const u = rows?.[0]?.print_file_url?.trim();
  return u && isHttpsUrl(u) ? u : null;
}

async function resolvePrintFileUrl(
  sessionId: string | null,
  metaUrl: string,
  printPending: string,
): Promise<string | null> {
  if (metaUrl && isHttpsUrl(metaUrl)) return metaUrl;
  if (!sessionId) return null;

  for (let i = 0; i < 6; i++) {
    const pending = await lookupPendingPrint(sessionId);
    if (pending) return pending;
    if (i < 5) await new Promise((r) => setTimeout(r, 1500));
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY")?.trim();
  if (stripeKey) {
    const session = await fetchCheckoutSession(stripeKey, sessionId);
    const fresh = session?.metadata?.printFileUrl?.trim() ?? "";
    if (fresh && isHttpsUrl(fresh)) return fresh;
  }

  if (printPending === "1" || !metaUrl) {
    return null;
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY")?.trim();
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET")?.trim();
  if (!stripeKey || !webhookSecret) {
    console.error("stripe-webhook: missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET");
    return new Response("misconfigured", { status: 500 });
  }

  const payload = await req.text();
  const okSig = await verifyStripeSignature(payload, req.headers.get("stripe-signature"), webhookSecret);
  if (!okSig) {
    return new Response("invalid signature", { status: 400 });
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return new Response("invalid json", { status: 400 });
  }

  const eventId = typeof event.id === "string" ? event.id : "";
  const type = typeof event.type === "string" ? event.type : "";

  if (eventId && (await alreadyProcessed(eventId))) {
    return new Response(JSON.stringify({ received: true, duplicate: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  if (isChargeRefunded(type)) {
    const sessionId = await resolveRefundedSessionId(event, stripeKey);
    if (sessionId) {
      const ok = await markOrderCancelledBySession(sessionId);
      console.log("stripe-webhook: refund → cancelled", { sessionId, ok, eventId });
      if (eventId) await markProcessed(eventId, sessionId, null);
      return new Response(JSON.stringify({ received: true, cancelled: ok, sessionId }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    console.warn("stripe-webhook: refund without checkout session", { eventId, type });
    return new Response(JSON.stringify({ received: true, cancelled: false }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  if (!isCheckoutSessionCompleted(type)) {
    console.log("stripe-webhook: ignoring event type", type);
    return new Response(JSON.stringify({ received: true, ignored: type }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  const session = await resolveCheckoutSession(event, stripeKey);
  if (!session || typeof session !== "object") {
    console.error("stripe-webhook: could not resolve checkout session", {
      type,
      eventId,
      related: event.related_object ?? null,
    });
    return new Response("missing session", { status: 400 });
  }

  const sessionId = typeof session.id === "string" ? session.id : null;
  const meta = (session.metadata ?? {}) as Record<string, string>;
  const productSku = meta.productSku ?? "";
  const productLabel = (meta.productLabel ?? "").trim() || productSku;
  const metaPrintUrl = (meta.printFileUrl ?? "").trim();
  const metaStoragePath = (meta.printStoragePath ?? "").trim();
  const printPending = (meta.printPending ?? "").trim();
  const templateId = meta.templateId ?? "";
  const metaUserId = (meta.userId ?? "").trim();
  const externalId = meta.externalId ?? sessionId ?? `stripe_${Date.now()}`;
  const amountTotal =
    typeof session.amount_total === "number" && Number.isFinite(session.amount_total)
      ? session.amount_total
      : null;
  const currency =
    typeof session.currency === "string" && session.currency.trim()
      ? session.currency.trim().toLowerCase()
      : "eur";

  console.log("stripe-webhook: checkout.session.completed — print fulfillment metadata", {
    sessionId,
    eventType: type,
    templateId: templateId || "(missing)",
    printFileUrl: metaPrintUrl || "(missing)",
    printPending: printPending || "0",
    productSku: productSku || "(missing)",
    externalId,
  });

  let shipping: Record<string, string> = {};
  try {
    shipping = JSON.parse(meta.shipping ?? "{}") as Record<string, string>;
  } catch {
    console.error("stripe-webhook: invalid shipping metadata");
    return new Response("bad shipping metadata", { status: 400 });
  }

  if (!productSku) {
    console.error("stripe-webhook: missing productSku metadata", { sessionId });
    return new Response("missing metadata", { status: 400 });
  }

  const printFileUrl = await resolvePrintFileUrl(sessionId, metaPrintUrl, printPending);
  if (!printFileUrl) {
    console.error("stripe-webhook: printFileUrl not ready yet — Stripe will retry", {
      sessionId,
      printPending,
      metaPrintUrl: metaPrintUrl || "(empty)",
    });
    return new Response(JSON.stringify({ ok: false, error: "printFileUrl pending" }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  if (!templateId) {
    console.warn("stripe-webhook: templateId missing in metadata — merchOne order will proceed with printFileUrl only", {
      sessionId,
      printFileUrl,
    });
  }

  const paymentStatus = session.payment_status;
  if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    console.warn("stripe-webhook: session not paid", paymentStatus);
    return new Response(JSON.stringify({ received: true, skipped: "unpaid" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  const buyerEmail = String(shipping.email ?? "").trim();
  if (sessionId) {
    const saved = await upsertOrder({
      stripeSessionId: sessionId,
      stripeEventId: eventId,
      userId: metaUserId || null,
      email: buyerEmail,
      productSku,
      productLabel,
      templateId,
      amountCents: amountTotal,
      currency,
      status: "paid",
      printFileUrl,
      printStoragePath: metaStoragePath || null,
      shipping,
    });
    if (!saved.ok) {
      console.error("stripe-webhook: orders upsert (paid) failed", saved.error);
    }
  }

  const result = await createMerchOneOrder({
    printFileUrl,
    productSku,
    shipping: {
      email: buyerEmail,
      firstName: String(shipping.firstName ?? ""),
      lastName: String(shipping.lastName ?? ""),
      company: shipping.company,
      street: String(shipping.street ?? ""),
      street2: shipping.street2,
      city: String(shipping.city ?? ""),
      postcode: String(shipping.postcode ?? ""),
      country: String(shipping.country ?? ""),
      region: shipping.region,
      telephone: shipping.telephone,
    },
    externalId,
  });

  if (!result.ok) {
    console.error("stripe-webhook: merchOne failed", result.error);
    if (sessionId) {
      await upsertOrder({
        stripeSessionId: sessionId,
        stripeEventId: eventId,
        userId: metaUserId || null,
        email: buyerEmail,
        productSku,
        productLabel,
        templateId,
        amountCents: amountTotal,
        currency,
        status: "failed",
        printFileUrl,
        printStoragePath: metaStoragePath || null,
        shipping,
      });
    }
    return new Response(JSON.stringify({ ok: false, error: result.error }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }

  if (sessionId) {
    const saved = await upsertOrder({
      stripeSessionId: sessionId,
      stripeEventId: eventId,
      userId: metaUserId || null,
      email: buyerEmail,
      productSku,
      productLabel,
      templateId,
      amountCents: amountTotal,
      currency,
      status: "ordered",
      printFileUrl,
      printStoragePath: metaStoragePath || null,
      merchoneOrderId: result.orderId,
      shipping,
    });
    if (!saved.ok) {
      console.error("stripe-webhook: orders upsert (ordered) failed", saved.error);
    }
  }

  const emailResult = await sendDigitalArtworkEmail({
    to: buyerEmail,
    firstName: String(shipping.firstName ?? ""),
    printFileUrl,
    productLabel,
    orderRef: result.orderId ?? externalId,
  });
  if (!emailResult.ok) {
    console.warn("stripe-webhook: digital artwork email skipped/failed", emailResult.error, {
      sessionId,
      buyerEmail,
    });
  } else {
    console.log("stripe-webhook: digital artwork email sent", {
      sessionId,
      attached: emailResult.attached,
      id: emailResult.id,
    });
  }

  if (eventId) await markProcessed(eventId, sessionId, result.orderId);
  console.log("stripe-webhook: fulfilled", sessionId, result.orderId, { isTest: result.isTest });

  return new Response(
    JSON.stringify({
      received: true,
      orderId: result.orderId,
      digitalEmail: emailResult.ok,
      isTest: result.isTest,
    }),
    {
      status: 200,
      headers: { "content-type": "application/json" },
    },
  );
});
