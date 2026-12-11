// Product pricing for Stripe Checkout (amounts in smallest currency unit, e.g. cents).

export type PricedProduct = {
  sku: string;
  amountCents: number;
  label: string;
};

type CatalogRow = {
  sku?: string;
  amountCents?: number;
  priceEur?: number | string;
  label?: string;
  title?: string;
};

/** Fallback when no Stripe catalog secrets are set (keep in sync with irisart-app/config/productCatalog.json). */
const BUNDLED_CATALOG: PricedProduct[] = [
  {
    sku: "CVS0200201LMF2-PIC83638470",
    amountCents: 1999,
    label: "IrisArt Leinwand 20 × 20 cm",
  },
  {
    sku: "CVS0400401LMF2-PIC61816413",
    amountCents: 3999,
    label: "IrisArt Leinwand 40 × 40 cm",
  },
  {
    sku: "CVS0400401LMF2",
    amountCents: 3999,
    label: "IrisArt Leinwand 40 × 40 cm",
  },
  {
    sku: "CVS0600601LMF2",
    amountCents: 5999,
    label: "IrisArt Leinwand 60 × 60 cm",
  },
];

function amountFromRow(row: CatalogRow): number | null {
  if (typeof row.amountCents === "number" && row.amountCents > 0) {
    return Math.round(row.amountCents);
  }
  if (typeof row.priceEur === "number" && row.priceEur > 0) {
    return Math.round(row.priceEur * 100);
  }
  if (typeof row.priceEur === "string" && row.priceEur.trim()) {
    const n = Number(row.priceEur.replace(",", "."));
    if (Number.isFinite(n) && n > 0) return Math.round(n * 100);
  }
  return null;
}

function legacySizeCatalog(): PricedProduct[] {
  const out: PricedProduct[] = [];
  const skuRe = /^MERCHONE_SKU_CANVAS_(\d+)CM$/i;

  for (const [key, value] of Object.entries(Deno.env.toObject())) {
    const m = key.match(skuRe);
    if (!m || !value?.trim()) continue;
    const size = m[1];
    const amountRaw = Deno.env.get(`STRIPE_AMOUNT_CENTS_${size}CM`) ??
      Deno.env.get(`STRIPE_AMOUNT_CENTS_${size}cm`);
    const amount = parseInt(amountRaw ?? "", 10);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    out.push({
      sku: value.trim(),
      amountCents: amount,
      label: `IrisArt Leinwand ${size} × ${size} cm`,
    });
  }
  return out;
}

/** Configurator SKUs embed art as `-PIC########` / `-APO########` — price keys often use the blueprint. */
function toBlueprintSku(sku: string): string {
  return sku.trim().replace(/-(?:PIC|APO)\d+$/i, "");
}

function skuAliases(sku: string): string[] {
  const exact = sku.trim();
  const blueprint = toBlueprintSku(exact);
  const out = [exact];
  if (blueprint && blueprint !== exact) out.push(blueprint);
  return out;
}

function findBySkuAliases<T extends { sku: string }>(
  list: T[],
  productSku: string,
): T | undefined {
  const aliases = new Set(skuAliases(productSku).map((s) => s.toLowerCase()));
  return list.find((p) => aliases.has(p.sku.trim().toLowerCase()));
}

/**
 * Resolve price for a merchOne SKU.
 * Priority:
 * 1) STRIPE_PRODUCT_CATALOG JSON [{sku, amountCents|priceEur, label}]
 * 2) STRIPE_AMOUNT_BY_SKU JSON {"sku":1999}
 * 3) Any MERCHONE_SKU_CANVAS_<N>CM + STRIPE_AMOUNT_CENTS_<N>CM
 * 4) Bundled default catalog (repo productCatalog.json)
 *
 * Matching ignores -PIC/-APO suffixes so app configurator SKUs still price.
 */
export function resolvePricedProduct(productSku: string): PricedProduct | null {
  const sku = productSku.trim();
  if (!sku) return null;
  const aliases = skuAliases(sku);

  const catalogRaw = Deno.env.get("STRIPE_PRODUCT_CATALOG")?.trim();
  if (catalogRaw) {
    try {
      const rows = JSON.parse(catalogRaw) as CatalogRow[];
      if (Array.isArray(rows)) {
        const hit = rows.find(
          (r) =>
            typeof r.sku === "string" &&
            aliases.some((a) => a.toLowerCase() === r.sku!.trim().toLowerCase()),
        );
        const amount = hit ? amountFromRow(hit) : null;
        if (hit && amount) {
          return {
            sku,
            amountCents: amount,
            label: String(hit.label ?? hit.title ?? `IrisArt (${sku})`).trim(),
          };
        }
      }
    } catch {
      console.warn("STRIPE_PRODUCT_CATALOG is invalid JSON");
    }
  }

  const rawMap = Deno.env.get("STRIPE_AMOUNT_BY_SKU")?.trim();
  if (rawMap) {
    try {
      const map = JSON.parse(rawMap) as Record<string, number>;
      for (const a of aliases) {
        const amount = map[a];
        if (typeof amount === "number" && amount > 0) {
          return { sku, amountCents: Math.round(amount), label: `IrisArt Leinwand (${sku})` };
        }
      }
    } catch {
      /* ignore */
    }
  }

  const legacyHit = findBySkuAliases(legacySizeCatalog(), sku);
  if (legacyHit) return { ...legacyHit, sku };

  // Also match legacy by size if SKU encodes CVS0xx0xx…
  const sizeFromSku = sku.match(/^CVS0*(\d{2})0*\1/i)?.[1];
  if (sizeFromSku) {
    const bySize = legacySizeCatalog().find((p) =>
      p.label.includes(`${Number(sizeFromSku)} × ${Number(sizeFromSku)}`),
    );
    if (bySize) return { ...bySize, sku };
  }

  const bundled = findBySkuAliases(BUNDLED_CATALOG, sku);
  if (bundled) return { ...bundled, sku };

  return null;
}

export function stripeCurrency(): string {
  return (Deno.env.get("STRIPE_CURRENCY") ?? "eur").trim().toLowerCase() || "eur";
}
