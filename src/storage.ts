import { supabase } from "./lib/supabase";
import type { AppData, WishlistItem, WishlistCategory, TodoItem } from "./types";

export const DEFAULT_DATA: AppData = {
  settings: { hourlyRate: 13.90, minijobLimit: 603, visibleSections: { minijob: true, todo: true, projects: true, wishlist: true, bucketlist: true, calories: true } },
  entries: [],
  todos: [],
  projects: [],
  wishlist: [{ id: "default-wishlist", name: "Wunschliste", items: [], createdAt: new Date().toISOString() }],
  bucketlist: [{ id: "default-bucketlist", name: "Bucketlist", items: [], createdAt: new Date().toISOString() }],
  foodLogs: [],
  calorieSettings: { kcalGoal: 2000, proteinGoal: 150, carbsGoal: 220, fatGoal: 65 },
};

function migrateWishlist(raw: AppData): AppData {
  if (!raw.wishlist || raw.wishlist.length === 0) {
    return { ...raw, wishlist: [{ id: "default-wishlist", name: "Wunschliste", items: [], createdAt: new Date().toISOString() }] };
  }
  // If first element has no 'items' array it's the old flat format
  if (!Array.isArray((raw.wishlist[0] as unknown as WishlistCategory).items)) {
    const oldItems = raw.wishlist as unknown as WishlistItem[];
    return { ...raw, wishlist: [{ id: "default-wishlist", name: "Wunschliste", items: oldItems, createdAt: new Date().toISOString() }] };
  }
  return raw;
}

// ── Remote (Supabase) ─────────────────────────────────────────────────────────
export async function loadRemoteData(): Promise<AppData | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", user.id)
    .single();

  if (error || !data) return null;
  const remote = data.data as AppData;
  const normalized: AppData = {
    ...remote,
    todos: remote.todos ?? [],
    projects: remote.projects ?? [],
    wishlist: remote.wishlist ?? [],
    bucketlist: remote.bucketlist ?? [],
    foodLogs: remote.foodLogs ?? [],
    calorieSettings: remote.calorieSettings ?? DEFAULT_DATA.calorieSettings,
  };
  const withWishlist = migrateWishlist(normalized);
  return { ...withWishlist, todos: withWishlist.todos.map((t: TodoItem) => ({ ...t, status: t.status ?? (t.done ? "done" : "open") })) };
}

export async function saveRemoteData(appData: AppData): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase.from("user_data").upsert({
    user_id: user.id,
    data: appData,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

// ── Export / Import ───────────────────────────────────────────────────────────
export function exportJSON(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `minijob-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importJSON(file: File): Promise<AppData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        resolve(JSON.parse(e.target!.result as string) as AppData);
      } catch {
        reject(new Error("Ungültige JSON-Datei"));
      }
    };
    reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden"));
    reader.readAsText(file);
  });
}
