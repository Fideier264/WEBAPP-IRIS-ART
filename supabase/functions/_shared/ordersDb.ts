/** Persist / refresh IrisART orders (service role). */

const PRINT_BUCKET = "iris-temp";

export type OrderUpsert = {
  stripeSessionId: string;
  stripeEventId?: string | null;
  userId?: string | null;
  email: string;
  productSku: string;
  productLabel: string;
  templateId: string;
  amountCents?: number | null;
  currency?: string;
  status: "paid" | "ordered" | "failed" | "cancelled" | "shipped";
  printFileUrl?: string | null;
  printStoragePath?: string | null;
  merchoneOrderId?: string | null;
  shipping?: Record<string, unknown>;
};

function restConfig(): { url: string; key: string } | null {
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!url || !key) return null;
  return { url, key };
}

/** Extract `orders/….jpg` path from a Supabase signed URL when metadata omitted it. */
export function printStoragePathFromUrl(printFileUrl: string): string | null {
  try {
    const u = new URL(printFileUrl);
    const m = u.pathname.match(/\/storage\/v1\/object\/sign\/iris-temp\/(.+)$/i);
    if (!m?.[1]) return null;
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

export async function upsertOrder(row: OrderUpsert): Promise<{ ok: true } | { ok: false; error: string }> {
  const cfg = restConfig();
  if (!cfg) return { ok: false, error: "SUPABASE_URL / SERVICE_ROLE missing" };

  const storagePath =
    (row.printStoragePath?.trim() || null) ??
    (row.printFileUrl ? printStoragePathFromUrl(row.printFileUrl) : null);

  const payload = {
    stripe_session_id: row.stripeSessionId,
    stripe_event_id: row.stripeEventId ?? null,
    user_id: row.userId?.trim() || null,
    email: row.email.trim().toLowerCase(),
    product_sku: row.productSku,
    product_label: row.productLabel,
    template_id: row.templateId,
    amount_cents: row.amountCents ?? null,
    currency: (row.currency ?? "eur").toLowerCase(),
    status: row.status,
    print_file_url: row.printFileUrl ?? null,
    print_storage_path: storagePath,
    merchone_order_id: row.merchoneOrderId ?? null,
    shipping: row.shipping ?? {},
    updated_at: new Date().toISOString(),
  };

  const resp = await fetch(`${cfg.url}/rest/v1/orders?on_conflict=stripe_session_id`, {
    method: "POST",
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    return { ok: false, error: `orders upsert HTTP ${resp.status}: ${text.slice(0, 300)}` };
  }
  return { ok: true };
}

export async function createSignedPrintUrl(
  storagePath: string,
  expiresSec = 60 * 60 * 24 * 7,
): Promise<string | null> {
  const cfg = restConfig();
  if (!cfg || !storagePath.trim()) return null;

  const resp = await fetch(`${cfg.url}/storage/v1/object/sign/${PRINT_BUCKET}/${storagePath}`, {
    method: "POST",
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expiresIn: expiresSec }),
  });
  if (!resp.ok) {
    console.warn("createSignedPrintUrl failed", resp.status, await resp.text().catch(() => ""));
    return null;
  }
  const parsed = (await resp.json()) as { signedURL?: string; signedUrl?: string };
  const path = parsed.signedURL ?? parsed.signedUrl;
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${cfg.url}/storage/v1${path.startsWith("/") ? "" : "/"}${path}`;
}
