import { supabase } from "./lib/supabase";
import type { AppData, AppSettings, WishlistItem, WishlistCategory, TodoItem, Note } from "./types";
import { todayISO } from "./utils";

const DEFAULT_SETTINGS: AppSettings = {
  hourlyRate: 13.90,
  minijobLimit: 603,
  visibleSections: { dashboard: true, minijob: true, todo: true, projects: true, wishlist: true, bucketlist: true, notes: true },
};

function defaultWishlist(): WishlistCategory[] {
  return [{ id: "default-wishlist", name: "Wunschliste", items: [], createdAt: new Date().toISOString() }];
}

export const DEFAULT_DATA: AppData = {
  settings: DEFAULT_SETTINGS,
  entries: [],
  todos: [],
  projects: [],
  wishlist: defaultWishlist(),
  bucketlist: [{ id: "default-bucketlist", name: "Bucketlist", items: [], createdAt: new Date().toISOString() }],
  notes: [],
};

function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function migrateWishlist(raw: unknown): WishlistCategory[] {
  const list = arr<unknown>(raw);
  if (list.length === 0) return defaultWishlist();
  // Old flat format: first element has no 'items' array
  if (!Array.isArray((list[0] as WishlistCategory).items)) {
    return [{ ...defaultWishlist()[0], items: list as WishlistItem[] }];
  }
  return list as WishlistCategory[];
}

/**
 * Brings data from any source (Supabase, realtime, JSON import) into the
 * current AppData shape. Missing fields get defaults; old formats are migrated.
 */
export function normalizeData(raw: unknown): AppData {
  const r = (raw ?? {}) as Partial<Record<keyof AppData, unknown>>;
  const s = (r.settings ?? {}) as Partial<AppSettings>;
  return {
    settings: {
      hourlyRate:   typeof s.hourlyRate === "number"   ? s.hourlyRate   : DEFAULT_SETTINGS.hourlyRate,
      minijobLimit: typeof s.minijobLimit === "number" ? s.minijobLimit : DEFAULT_SETTINGS.minijobLimit,
      visibleSections: { ...DEFAULT_SETTINGS.visibleSections, ...(s.visibleSections ?? {}) },
    },
    entries:    arr(r.entries),
    todos:      arr<TodoItem>(r.todos).map((t) => ({ ...t, status: t.status ?? (t.done ? "done" : "open") })),
    projects:   arr(r.projects),
    wishlist:   migrateWishlist(r.wishlist),
    bucketlist: arr(r.bucketlist),
    notes:      arr<Partial<Note>>(r.notes).map((n) => ({
      id:        n.id ?? crypto.randomUUID(),
      title:     n.title ?? "",
      content:   n.content ?? "",
      category:  n.category ?? "",
      pinned:    n.pinned ?? false,
      createdAt: n.createdAt ?? new Date().toISOString(),
      updatedAt: n.updatedAt ?? n.createdAt ?? new Date().toISOString(),
    })),
  };
}

// ── Remote (Supabase) ─────────────────────────────────────────────────────────

/**
 * Returns the user's data, DEFAULT_DATA if no row exists yet,
 * and THROWS on any real error (network, auth, …). Callers must not
 * fall back to defaults on error, otherwise the next save would wipe the data.
 */
export async function loadRemoteData(): Promise<AppData> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Nicht angemeldet");

  const { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return DEFAULT_DATA; // genuinely new user
  return normalizeData(data.data);
}

/** Saves the data and returns the `updated_at` timestamp that was written. */
export async function saveRemoteData(appData: AppData): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from("user_data").upsert({
    user_id: user.id,
    data: appData,
    updated_at: updatedAt,
  });
  if (error) throw error;
  return updatedAt;
}

// ── Export / Import ───────────────────────────────────────────────────────────
export function exportJSON(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `minijob-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const DATA_KEYS = ["entries", "todos", "projects", "wishlist", "bucketlist", "notes"] as const;

export function importJSON(file: File): Promise<AppData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(e.target!.result as string);
      } catch {
        reject(new Error("Ungültige JSON-Datei"));
        return;
      }
      const obj = parsed as Record<string, unknown> | null;
      const looksValid =
        obj !== null && typeof obj === "object" && !Array.isArray(obj) &&
        typeof obj.settings === "object" &&
        DATA_KEYS.every((k) => obj[k] === undefined || Array.isArray(obj[k]));
      if (!looksValid) {
        reject(new Error("Die Datei ist kein gültiges Backup dieser App."));
        return;
      }
      resolve(normalizeData(obj));
    };
    reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden"));
    reader.readAsText(file);
  });
}
