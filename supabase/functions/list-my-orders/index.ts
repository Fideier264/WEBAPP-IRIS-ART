// Supabase Edge Function: list-my-orders
// Authenticated user: claim guest orders by email, return orders with fresh print URLs.
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY (optional)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createSignedPrintUrl } from "../_shared/ordersDb.ts";
import { fetchMerchOneOrderStatus, mapMerchOneStatusToApp } from "../_shared/merchone.ts";

function json(data: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...(init.headers ?? {}),
    },
  });
}

function corsHeaders(origin: string | null) {
  return {
    "access-control-allow-origin": origin ?? "*",
    "access-control-allow-headers":
      "authorization, x-client-info, apikey, content-type",
    "access-control-allow-methods": "POST, OPTIONS",
  };
}

function bearerToken(req: Request): string | null {
  const auth = req.headers.get("Authorization") ?? req.headers.get("authorization");
  if (!auth) return null;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m?.[1]?.trim() || null;
}

async function getAuthUser(
  token: string,
): Promise<{ id: string; email: string | null } | null> {
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const apikey =
    Deno.env.get("SUPABASE_ANON_KEY")?.trim() ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ||
    "";
  if (!url || !apikey) return null;

  const resp = await fetch(`${url}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey,
    },
  });
  if (!resp.ok) return null;
  const user = (await resp.json()) as { id?: unknown; email?: unknown };
  if (typeof user?.id !== "string" || !user.id) return null;
  return {
    id: user.id,
    email: typeof user.email === "string" ? user.email : null,
  };
}

type DbOrder = {
  id: string;
  stripe_session_id: string;
  email: string;
  product_sku: string;
  product_label: string;
  template_id: string;
  amount_cents: number | null;
  currency: string;
  status: string;
  print_file_url: string | null;
  print_storage_path: string | null;
  merchone_order_id: string | null;
  created_at: string;
};

serve(async (req) => {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST" && req.method !== "GET") {
    return json({ ok: false, error: "Method not allowed" }, { status: 200, headers: cors });
  }

  const token = bearerToken(req);
  if (!token) {
    return json({ ok: false, error: "AUTH_REQUIRED" }, { status: 200, headers: cors });
  }

  const user = await getAuthUser(token);
  if (!user) {
    return json({ ok: false, error: "AUTH_REQUIRED" }, { status: 200, headers: cors });
  }

  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!url || !key) {
    return json({ ok: false, error: "Server misconfigured" }, { status: 200, headers: cors });
  }

  // Claim guest checkouts with matching email.
  if (user.email) {
    const claimEmail = user.email.trim().toLowerCase();
    await fetch(`${url}/rest/v1/orders?user_id=is.null&email=eq.${encodeURIComponent(claimEmail)}`, {
      method: "PATCH",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ user_id: user.id, updated_at: new Date().toISOString() }),
    }).catch(() => null);
  }

  const listResp = await fetch(
    `${url}/rest/v1/orders?user_id=eq.${encodeURIComponent(user.id)}&select=id,stripe_session_id,email,product_sku,product_label,template_id,amount_cents,currency,status,print_file_url,print_storage_path,merchone_order_id,created_at&order=created_at.desc&limit=50`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    },
  );

  if (!listResp.ok) {
    const text = await listResp.text().catch(() => "");
    console.error("list-my-orders: query failed", listResp.status, text.slice(0, 300));
    return json({ ok: false, error: "Could not load orders." }, { status: 200, headers: cors });
  }

  const rows = (await listResp.json()) as DbOrder[];
  const orders = [];

  for (const row of rows ?? []) {
    let printFileUrl = row.print_file_url;
    if (row.print_storage_path) {
      const fresh = await createSignedPrintUrl(row.print_storage_path);
      if (fresh) printFileUrl = fresh;
    }

    let status = row.status;
    // Refresh production/shipping status from merchOne when we have an order id.
    if (row.merchone_order_id && status !== "cancelled" && status !== "failed") {
      const remote = await fetchMerchOneOrderStatus(row.merchone_order_id);
      if (remote) {
        const mapped = mapMerchOneStatusToApp(remote.status);
        if (mapped && mapped !== status) {
          status = mapped;
          await fetch(`${url}/rest/v1/orders?id=eq.${encodeURIComponent(row.id)}`, {
            method: "PATCH",
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
              Prefer: "return=minimal",
            },
            body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
          }).catch(() => null);
        }
      }
    }

    const showEta = status === "paid" || status === "ordered";
    orders.push({
      id: row.id,
      stripeSessionId: row.stripe_session_id,
      email: row.email,
      productSku: row.product_sku,
      productLabel: row.product_label,
      templateId: row.template_id,
      amountCents: row.amount_cents,
      currency: row.currency,
      status,
      printFileUrl,
      merchoneOrderId: row.merchone_order_id,
      createdAt: row.created_at,
      hasDigital: Boolean(printFileUrl),
      deliveryHint: showEta ? "eta_eu" : status === "shipped" ? "shipped" : null,
    });
  }

  return json({ ok: true, orders }, { status: 200, headers: cors });
});
