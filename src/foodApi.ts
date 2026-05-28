import type { FoodMacros } from "./types";

export interface OFFProduct {
  name: string;
  barcode: string;
  per100g: FoodMacros;
  imageUrl?: string;
}

function parseProduct(p: Record<string, unknown>, barcode: string): OFFProduct | null {
  const name = (p.product_name as string) || (p.product_name_de as string) || "";
  if (!name.trim()) return null;

  const n = p.nutriments as Record<string, number> | undefined;
  if (!n) return null;

  const kcal =
    n["energy-kcal_100g"] ??
    (n["energy_100g"] != null ? Math.round(n["energy_100g"] / 4.184) : null);
  if (kcal == null) return null;

  return {
    name: name.trim(),
    barcode,
    per100g: {
      kcal:    Math.round(kcal),
      protein: Math.round((n["proteins_100g"] ?? 0) * 10) / 10,
      carbs:   Math.round((n["carbohydrates_100g"] ?? 0) * 10) / 10,
      fat:     Math.round((n["fat_100g"] ?? 0) * 10) / 10,
      fiber:   n["fiber_100g"]  != null ? Math.round(n["fiber_100g"]  * 10) / 10 : undefined,
      sugar:   n["sugars_100g"] != null ? Math.round(n["sugars_100g"] * 10) / 10 : undefined,
    },
    imageUrl: (p.image_front_small_url as string) || (p.image_url as string) || undefined,
  };
}

export async function fetchByBarcode(barcode: string): Promise<OFFProduct | null> {
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
  );
  const data = await res.json() as { status: number; product: Record<string, unknown> };
  if (data.status !== 1 || !data.product) return null;
  return parseProduct(data.product, barcode);
}

export async function searchFood(query: string): Promise<OFFProduct[]> {
  const params = new URLSearchParams({
    search_terms: query,
    json: "1",
    fields: "product_name,product_name_de,nutriments,code,image_front_small_url",
    page_size: "20",
    search_simple: "1",
    action: "process",
  });
  const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`);
  const data = await res.json() as { products?: Record<string, unknown>[] };
  return (data.products ?? [])
    .map((p) => parseProduct(p, (p.code as string) ?? ""))
    .filter((p): p is OFFProduct => p !== null)
    .slice(0, 15);
}
