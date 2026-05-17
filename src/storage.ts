import type { AppData } from "./types";

const STORAGE_KEY = "minijob-tracker-data";

const DEFAULT_DATA: AppData = {
  settings: { hourlyRate: 12.82, minijobLimit: 556 },
  entries: [],
  todos: [],
  projects: [],
  wishlist: [],
};

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      return { todos: [], projects: [], wishlist: [], ...parsed };
    }
  } catch {}
  return structuredClone(DEFAULT_DATA);
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function exportJSON(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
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
