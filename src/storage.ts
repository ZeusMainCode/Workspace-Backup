import { supabase } from "./lib/supabase";
import type { AppData } from "./types";

const LOCAL_KEY = "minijob-tracker-data";

const DEFAULT_DATA: AppData = {
  settings: { hourlyRate: 12.82, minijobLimit: 556 },
  entries: [],
  todos: [],
  projects: [],
  wishlist: [],
};

// ── Local (cache) ─────────────────────────────────────────────────────────────
export function loadLocalData(): AppData {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      return { ...parsed, todos: parsed.todos ?? [], projects: parsed.projects ?? [], wishlist: parsed.wishlist ?? [] };
    }
  } catch {}
  return structuredClone(DEFAULT_DATA);
}

export function saveLocalData(data: AppData): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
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
  return { ...remote, todos: remote.todos ?? [], projects: remote.projects ?? [], wishlist: remote.wishlist ?? [] };
}

export async function saveRemoteData(appData: AppData): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("user_data").upsert({
    user_id: user.id,
    data: appData,
    updated_at: new Date().toISOString(),
  });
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
