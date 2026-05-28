import type { FoodMacros } from "./types";

export interface OFFProduct {
  name: string;
  barcode: string;
  per100g: FoodMacros;
  imageUrl?: string;
}

function parseProduct(p: Record<string, unknown>, barcode: string): OFFProduct | null {
  const name = (
    (p.product_name as string) ||
    (p.product_name_de as string) ||
    (p.product_name_en as string) ||
    (p.abbreviated_product_name as string) ||
    ""
  ).trim();

  const n = p.nutriments as Record<string, number> | undefined;

  // Try every known energy field, converting kJ → kcal as fallback
  let kcal: number | null = null;
  if (n) {
    if (n["energy-kcal_100g"] != null)       kcal = n["energy-kcal_100g"];
    else if (n["energy-kcal"]  != null)       kcal = n["energy-kcal"];
    else if (n["energy_100g"]  != null)       kcal = Math.round(n["energy_100g"] / 4.184);
    else if (n["energy"]       != null)       kcal = Math.round(n["energy"] / 4.184);
  }

  // Need at least a name or a barcode to show something useful
  const displayName = name || (barcode ? `Barcode ${barcode}` : null);
  if (!displayName) return null;

  return {
    name: displayName,
    barcode,
    per100g: {
      kcal:    kcal != null ? Math.round(kcal) : 0,
      protein: n ? Math.round((n["proteins_100g"] ?? n["proteins"] ?? 0) * 10) / 10 : 0,
      carbs:   n ? Math.round((n["carbohydrates_100g"] ?? n["carbohydrates"] ?? 0) * 10) / 10 : 0,
      fat:     n ? Math.round((n["fat_100g"] ?? n["fat"] ?? 0) * 10) / 10 : 0,
      fiber:   n?.["fiber_100g"]  != null ? Math.round(n["fiber_100g"]  * 10) / 10 : undefined,
      sugar:   n?.["sugars_100g"] != null ? Math.round(n["sugars_100g"] * 10) / 10 : undefined,
    },
    imageUrl: (p.image_front_small_url as string) || (p.image_url as string) || undefined,
  };
}

export async function fetchByBarcode(barcode: string): Promise<OFFProduct | null> {
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
  );
  if (!res.ok) return null;
  const data = await res.json() as { status: number; product?: Record<string, unknown> };
  if (data.status !== 1 || !data.product) return null;
  return parseProduct(data.product, barcode);
}

export async function searchFood(query: string): Promise<OFFProduct[]> {
  const params = new URLSearchParams({
    search_terms: query,
    json: "1",
    fields: "product_name,product_name_de,product_name_en,abbreviated_product_name,nutriments,code,image_front_small_url",
    page_size: "20",
    search_simple: "1",
    action: "process",
  });
  const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`);
  if (!res.ok) return [];
  const data = await res.json() as { products?: Record<string, unknown>[] };
  return (data.products ?? [])
    .map((p) => parseProduct(p, (p.code as string) ?? ""))
    .filter((p): p is OFFProduct => p !== null)
    .slice(0, 15);
}
