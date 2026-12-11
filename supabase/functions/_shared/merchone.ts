// Shared merchOne order creation for Edge Functions.

export const MERCHONE_API = "https://api.merchone.com/api/v1";

export type MerchOneShipping = {
  email: string;
  firstName: string;
  lastName: string;
  company?: string;
  street: string;
  street2?: string;
  city: string;
  postcode: string;
  country: string;
  region?: string;
  telephone?: string;
};

export type CreateMerchOneOrderParams = {
  printFileUrl: string;
  productSku: string;
  shipping: MerchOneShipping;
  externalId?: string;
};

export function merchOneBasicAuthHeader(): string | null {
  const user = Deno.env.get("MERCHONE_API_USER")?.trim();
  const pass = Deno.env.get("MERCHONE_API_KEY")?.trim();
  if (!user || !pass) return null;
  return `Basic ${btoa(`${user}:${pass}`)}`;
}

export function merchOneIsTestOrder(): boolean {
  const v = Deno.env.get("MERCHONE_ORDERS_IS_TEST")?.trim().toLowerCase();
  if (v === "0" || v === "false" || v === "off" || v === "live") return false;
  if (v === "1" || v === "true" || v === "on" || v === "test") return true;
  // Auto: live Stripe key → real merchOne orders (unless explicitly forced to test above).
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY")?.trim() ?? "";
  if (stripeKey.startsWith("sk_live_")) return false;
  if (stripeKey.startsWith("sk_test_")) return true;
  // Safe default when unset: test orders.
  return true;
}

export function merchOneSkuAllowed(sku: string): boolean {
  const raw = Deno.env.get("MERCHONE_ALLOWED_SKUS")?.trim();
  if (!raw) return true;
  const set = new Set(raw.split(",").map((s) => s.trim()).filter(Boolean));
  // Allow either the configured SKU or its blueprint base (without -PIC/-APO).
  if (set.has(sku)) return true;
  return set.has(toBlueprintSku(sku));
}

/**
 * Configurator product SKUs embed artwork as `-PIC########` / `-APO########`.
 * When a custom print file is supplied, merchOne **ignores** the URL and prints
 * the embedded design — so we must order the blank blueprint SKU instead.
 *
 * Example: CVS0200201LMF2-PIC83638470 → CVS0200201LMF2
 */
export function toBlueprintSku(sku: string): string {
  const trimmed = sku.trim();
  return trimmed.replace(/-(?:PIC|APO)\d+$/i, "");
}

/** Map merchOne order status → IrisART order status. */
export function mapMerchOneStatusToApp(statusRaw: string): "ordered" | "shipped" | "cancelled" | null {
  const s = statusRaw.trim().toLowerCase();
  if (!s) return null;
  if (s.includes("cancel")) return "cancelled";
  if (
    s.includes("ship") ||
    s.includes("fulfill") ||
    s.includes("deliver") ||
    s.includes("complete")
  ) {
    return "shipped";
  }
  // Draft / Accepted / In production / Printing / etc.
  return "ordered";
}

export async function fetchMerchOneOrderStatus(
  orderId: string,
): Promise<{ status: string; isTest: boolean } | null> {
  const auth = merchOneBasicAuthHeader();
  if (!auth || !orderId.trim()) return null;
  try {
    const resp = await fetch(`${MERCHONE_API}/orders/${encodeURIComponent(orderId.trim())}`, {
      headers: { Authorization: auth, Accept: "application/json" },
    });
    if (!resp.ok) return null;
    const parsed = (await resp.json()) as {
      data?: { status?: string; is_test?: boolean };
      status?: string;
      is_test?: boolean;
    };
    const status = String(parsed?.data?.status ?? parsed?.status ?? "").trim();
    if (!status) return null;
    return {
      status,
      isTest: Boolean(parsed?.data?.is_test ?? parsed?.is_test),
    };
  } catch {
    return null;
  }
}

function isHttpsUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function createMerchOneOrder(
  params: CreateMerchOneOrderParams,
): Promise<{ ok: true; orderId: string | null; isTest: boolean; raw: unknown } | { ok: false; error: string }> {
  const auth = merchOneBasicAuthHeader();
  if (!auth) {
    return { ok: false, error: "Server misconfigured: merchOne credentials missing." };
  }

  const printFileUrl = params.printFileUrl.trim();
  const catalogSku = params.productSku.trim();
  const productSku = toBlueprintSku(catalogSku);
  const sh = params.shipping;

  if (!catalogSku) return { ok: false, error: "productSku is required." };
  if (!printFileUrl) return { ok: false, error: "printFileUrl is required." };
  if (!isHttpsUrl(printFileUrl)) {
    return { ok: false, error: "printFileUrl must be a valid https URL." };
  }
  if (!merchOneSkuAllowed(catalogSku) && !merchOneSkuAllowed(productSku)) {
    return { ok: false, error: "productSku is not allowed." };
  }

  const email = String(sh.email ?? "").trim();
  const firstName = String(sh.firstName ?? "").trim();
  const lastName = String(sh.lastName ?? "").trim();
  const street = String(sh.street ?? "").trim();
  const city = String(sh.city ?? "").trim();
  const postcode = String(sh.postcode ?? "").trim();
  const country = String(sh.country ?? "").trim().toUpperCase().slice(0, 2);

  if (!email || !firstName || !lastName || !street || !city || !postcode || country.length !== 2) {
    return {
      ok: false,
      error: "shipping: email, firstName, lastName, street, city, postcode, country (ISO-2) required.",
    };
  }

  const region = String(sh.region ?? "").trim();
  if ((country === "US" || country === "CA") && !region) {
    return { ok: false, error: "shipping.region is required for US and CA." };
  }

  // Blueprint SKU + file.front.url = personalized print.
  // Do NOT send a -PIC/-APO product SKU here — merchOne would keep the default artwork.
  const payload = {
    external_id: params.externalId?.trim().slice(0, 128) || undefined,
    shipping_type: "tracked",
    is_test: merchOneIsTestOrder(),
    shipping: {
      email,
      firstname: firstName,
      lastname: lastName,
      company: String(sh.company ?? "").trim() || undefined,
      street_primary: street,
      street_secondary: String(sh.street2 ?? "").trim() || undefined,
      city,
      postcode,
      country,
      region: region || undefined,
      telephone: String(sh.telephone ?? "").trim() || undefined,
    },
    items: [
      {
        quantity: 1,
        product_sku: productSku,
        file: {
          front: {
            url: printFileUrl,
          },
        },
      },
    ],
  };

  console.log("merchOne: creating order with custom print file", {
    catalogSku,
    blueprintSku: productSku,
    skuTransformed: catalogSku !== productSku,
    printFileUrl,
    externalId: payload.external_id ?? null,
  });

  try {
    const resp = await fetch(`${MERCHONE_API}/orders`, {
      method: "POST",
      headers: {
        Authorization: auth,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const text = await resp.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      /* raw */
    }

    if (!resp.ok) {
      const msg =
        (parsed?.message as string) ??
        (parsed?.error as string) ??
        (typeof text === "string" && text.length ? text.slice(0, 500) : `HTTP ${resp.status}`);
      console.error("merchOne: order failed", { status: resp.status, msg, blueprintSku: productSku });
      return { ok: false, error: `merchOne: ${msg}` };
    }

    const orderId =
      (parsed?.order_id as string) ??
      ((parsed?.data as Record<string, unknown> | undefined)?.order_id as string | undefined);

    console.log("merchOne: order created", {
      orderId: orderId ?? null,
      blueprintSku: productSku,
      printFileUrl,
    });

    return {
      ok: true,
      orderId: orderId ?? null,
      isTest: merchOneIsTestOrder(),
      raw: parsed,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
