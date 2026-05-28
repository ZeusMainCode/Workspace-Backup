import { useState, useCallback, useEffect } from "react";
import type { AppData, WorkEntry, AppSettings, TodoItem, TodoStatus, Project, WishlistCategory, BucketlistCategory, FoodEntry, DayLog, CalorieSettings } from "./types";
import { DEFAULT_DATA, saveRemoteData, loadRemoteData, exportJSON, importJSON } from "./storage";
import { todayISO } from "./utils";
import { supabase } from "./lib/supabase";
import EntryForm from "./components/EntryForm";
import TableView from "./components/TableView";
import CalendarView from "./components/CalendarView";
import TodoList from "./components/TodoList";
import ProjectsView from "./components/ProjectsView";
import WishlistView from "./components/WishlistView";
import BucketlistView from "./components/BucketlistView";
import CalorieView from "./components/CalorieView";
import LoginScreen from "./components/LoginScreen";
import SetPasswordScreen from "./components/SetPasswordScreen";
import "./App.css";

// Captured before Supabase clears the hash
const isInviteLink = window.location.hash.includes("type=invite");

type Section = "minijob" | "todo" | "projects" | "wishlist" | "bucketlist" | "calories";
type MinijobTab = "calendar" | "table";

const SECTION_LABELS: Record<string, string> = {
  minijob:    "💼 Minijob",
  todo:       "✅ To-Do Liste",
  projects:   "🗂️ Projekte",
  wishlist:   "🎁 Wunschliste",
  bucketlist: "🎯 Bucketlist",
  calories:   "🥗 Kalorien",
};

function SettingsModal({ settings, onSave, onClose }: { settings: AppSettings; onSave: (s: AppSettings) => void; onClose: () => void }) {
  const [rate, setRate] = useState(String(settings.hourlyRate));
  const [limit, setLimit] = useState(String(settings.minijobLimit));
  const [err, setErr] = useState("");

  function apply() {
    const r = parseFloat(rate.replace(",", "."));
    const l = parseFloat(limit.replace(",", "."));
    if (isNaN(r) || r <= 0 || isNaN(l) || l <= 0) { setErr("Bitte gültige positive Zahlen eingeben."); return; }
    onSave({ ...settings, hourlyRate: r, minijobLimit: l });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">Minijob Einstellungen</h2>
        <label className="form-label">
          Stundenlohn (€/h)
          <input className="form-input" value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
        <label className="form-label" style={{ marginTop: "1rem" }}>
          Minijob-Grenze (€/Monat)
          <input className="form-input" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </label>
        <p className="hint" style={{ marginTop: "0.5rem" }}>Aktuelle Grenze 2026: 603 €/Monat</p>
        {err && <p className="form-error">{err}</p>}
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={apply}>Speichern</button>
          <button className="btn btn-ghost" onClick={onClose}>Abbrechen</button>
        </div>
      </div>
    </div>
  );
}

function GlobalSettingsModal({ settings, onSave, onClose, onExport, onImport }: { settings: AppSettings; onSave: (s: AppSettings) => void; onClose: () => void; onExport: () => void; onImport: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  const sv = settings.visibleSections;
  const [visible, setVisible] = useState({
    minijob:    sv?.minijob    ?? true,
    todo:       sv?.todo       ?? true,
    projects:   sv?.projects   ?? true,
    wishlist:   sv?.wishlist   ?? true,
    bucketlist: sv?.bucketlist ?? true,
    calories:   sv?.calories   ?? true,
  });

  function toggleSection(key: keyof typeof visible) {
    const next = { ...visible, [key]: !visible[key] };
    if (!Object.values(next).some(Boolean)) return;
    setVisible(next);
  }

  function apply() { onSave({ ...settings, visibleSections: visible }); onClose(); }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">Einstellungen</h2>
        <p className="form-label" style={{ marginBottom: "0.5rem" }}>Sichtbare Tabs</p>
        <div className="settings-sections">
          {(Object.keys(visible) as Array<keyof typeof visible>).map((key) => (
            <label key={key} className="settings-section-row">
              <input type="checkbox" checked={visible[key]} onChange={() => toggleSection(key)} />
              <span>{SECTION_LABELS[key]}</span>
            </label>
          ))}
        </div>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={apply}>Speichern</button>
          <button className="btn btn-ghost" onClick={onClose}>Abbrechen</button>
        </div>
        <div style={{ borderTop: "1px solid var(--border)", marginTop: "1.25rem", paddingTop: "1.25rem", display: "flex", gap: "0.5rem" }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onExport}>⬇ Export</button>
          <label className="btn btn-ghost" style={{ flex: 1, cursor: "pointer", justifyContent: "center" }}>
            ⬆ Import
            <input type="file" accept=".json" hidden onChange={onImport} />
          </label>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [dataReady, setDataReady] = useState(false);
  const [section, setSection] = useState<Section>("minijob");
  const [minijobTab, setMinijobTab] = useState<MinijobTab>("calendar");
  const [showSettings, setShowSettings] = useState(false);
  const [showGlobalSettings, setShowGlobalSettings] = useState(false);
  const [entryModalDate, setEntryModalDate] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("theme") === "dark");
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768);
  const [authReady, setAuthReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [syncState, setSyncState] = useState<"idle" | "saving" | "error">("idle");
  const [needsPasswordSet, setNeedsPasswordSet] = useState(isInviteLink);

  // Auth listener
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "");

    supabase.auth.getSession().then(({ data: { session } }) => {
      setLoggedIn(!!session);
      setAuthReady(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(!!session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load remote data after login
  useEffect(() => {
    if (!loggedIn) return;
    loadRemoteData().then((remote) => {
      if (remote) setData(remote);
      setDataReady(true);
    });
  }, [loggedIn]);

  // Realtime sync across devices
  useEffect(() => {
    if (!loggedIn) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      channel = supabase
        .channel("user_data_realtime")
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "user_data", filter: `user_id=eq.${user.id}` },
          (payload) => {
            const remote = (payload.new as { data: AppData }).data;
            if (remote) setData({ ...remote, todos: remote.todos ?? [], projects: remote.projects ?? [], wishlist: remote.wishlist ?? [] });
          }
        )
        .subscribe();
    });

    return () => { if (channel) supabase.removeChannel(channel); };
  }, [loggedIn]);

  // ── update (defined before useCallbacks) ─────────────────────────────────
  const update = useCallback((next: AppData) => {
    setData(next);
    setSyncState("saving");
    saveRemoteData(next)
      .then(() => setSyncState("idle"))
      .catch((err) => { console.error("Supabase save error:", err); setSyncState("error"); });
  }, []);

  // ── Minijob handlers ──────────────────────────────────────────────────────
  const saveEntry = useCallback(
    (entry: WorkEntry) => {
      setData((prev) => {
        const entries = prev.entries.filter((e) => e.date !== entry.date);
        entries.push(entry);
        entries.sort((a, b) => a.date.localeCompare(b.date));
        const next = { ...prev, entries };
        update(next);
        return next;
      });
    },
    [update]
  );

  const deleteEntry = useCallback(
    (date: string) => {
      setData((prev) => {
        const next = { ...prev, entries: prev.entries.filter((e) => e.date !== date) };
        update(next);
        return next;
      });
    },
    [update]
  );

  const saveSettings = useCallback(
    (settings: AppSettings) => {
      setData((prev) => { const next = { ...prev, settings }; update(next); return next; });
    },
    [update]
  );

  // ── Todo handlers ─────────────────────────────────────────────────────────
  const addTodo = useCallback(
    (text: string) => {
      const item: TodoItem = { id: crypto.randomUUID(), text, done: false, status: "open", createdAt: new Date().toISOString() };
      setData((prev) => { const next = { ...prev, todos: [item, ...prev.todos] }; update(next); return next; });
    },
    [update]
  );

  const setTodoStatus = useCallback(
    (id: string, status: TodoStatus) => {
      setData((prev) => {
        const next = { ...prev, todos: prev.todos.map((t) => t.id === id ? { ...t, status, done: status === "done" } : t) };
        update(next); return next;
      });
    },
    [update]
  );

  const editTodo = useCallback(
    (id: string, text: string) => {
      setData((prev) => {
        const next = { ...prev, todos: prev.todos.map((t) => t.id === id ? { ...t, text } : t) };
        update(next); return next;
      });
    },
    [update]
  );

  const deleteTodo = useCallback(
    (id: string) => {
      setData((prev) => { const next = { ...prev, todos: prev.todos.filter((t) => t.id !== id) }; update(next); return next; });
    },
    [update]
  );

  const clearDoneTodos = useCallback(() => {
    setData((prev) => { const next = { ...prev, todos: prev.todos.filter((t) => t.status !== "done") }; update(next); return next; });
  }, [update]);

  // ── Project handlers ──────────────────────────────────────────────────────
  const saveProject = useCallback(
    (project: Project) => {
      setData((prev) => {
        const projects = prev.projects.filter((p) => p.id !== project.id);
        projects.push(project);
        projects.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const next = { ...prev, projects };
        update(next); return next;
      });
    },
    [update]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setData((prev) => { const next = { ...prev, projects: prev.projects.filter((p) => p.id !== id) }; update(next); return next; });
    },
    [update]
  );

  // ── Wishlist handlers ─────────────────────────────────────────────────────
  const updateWishlist = useCallback(
    (wishlist: WishlistCategory[]) => {
      setData((prev) => { const next = { ...prev, wishlist }; update(next); return next; });
    },
    [update]
  );

  const updateBucketlist = useCallback(
    (bucketlist: BucketlistCategory[]) => {
      setData((prev) => { const next = { ...prev, bucketlist }; update(next); return next; });
    },
    [update]
  );

  // ── Calorie handlers ──────────────────────────────────────────────────────
  const addFoodEntry = useCallback(
    (date: string, entry: FoodEntry) => {
      setData((prev) => {
        const logs = prev.foodLogs ? [...prev.foodLogs] : [];
        const idx = logs.findIndex((l) => l.date === date);
        if (idx >= 0) {
          logs[idx] = { ...logs[idx], entries: [...logs[idx].entries, entry] };
        } else {
          logs.push({ date, entries: [entry] });
        }
        const next = { ...prev, foodLogs: logs };
        update(next);
        return next;
      });
    },
    [update]
  );

  const deleteFoodEntry = useCallback(
    (date: string, id: string) => {
      setData((prev) => {
        const logs = (prev.foodLogs ?? []).map((l) =>
          l.date === date ? { ...l, entries: l.entries.filter((e) => e.id !== id) } : l
        );
        const next = { ...prev, foodLogs: logs };
        update(next);
        return next;
      });
    },
    [update]
  );

  const saveCalorieSettings = useCallback(
    (calorieSettings: CalorieSettings) => {
      setData((prev) => { const next = { ...prev, calorieSettings }; update(next); return next; });
    },
    [update]
  );

  // ── Early returns (after all hooks) ──────────────────────────────────────
  if (!authReady) return <div className="app-loading">Wird geladen…</div>;
  if (!loggedIn) return <LoginScreen />;
  if (needsPasswordSet) return <SetPasswordScreen onDone={() => setNeedsPasswordSet(false)} />;
  if (!dataReady) return <div className="app-loading">Daten werden geladen…</div>;

  function handleEditFromTable(date: string) {
    setEntryModalDate(date);
  }

  function handleCalendarClick(date: string) {
    setEntryModalDate(date);
  }

  const _sv = data.settings.visibleSections;
  const vs = { minijob: _sv?.minijob ?? true, todo: _sv?.todo ?? true, projects: _sv?.projects ?? true, wishlist: _sv?.wishlist ?? true, bucketlist: _sv?.bucketlist ?? true, calories: _sv?.calories ?? true };

  // If current section was hidden, jump to first visible one
  if (!vs[section]) {
    const first = (["minijob", "todo", "projects", "wishlist", "bucketlist", "calories"] as Section[]).find((s) => vs[s]);
    if (first) setSection(first);
  }

  const openTodoCount = data.todos.filter((t) => t.status !== "done").length;
  const openWishCount = data.wishlist.reduce((sum, cat) => sum + cat.items.filter((i) => !i.bought).length, 0);

  function toggleDark() {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("theme", next ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", next ? "dark" : "");
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importJSON(file);
      if (confirm("Alle vorhandenen Daten werden ersetzt. Fortfahren?")) update(imported);
    } catch (err) {
      alert(String(err));
    }
    e.target.value = "";
  }

  return (
    <div className="app-shell">
      {/* ── Sidebar ─────────────────────────────────────────────────── */}
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "open" : "collapsed"}`}>
        <div className="sidebar-brand">
          {sidebarOpen && <span className="brand-name">Mein Workspace</span>}
          <button className="sidebar-toggle" onClick={() => setSidebarOpen((v) => !v)} title="Sidebar ein-/ausblenden">
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>

        <nav className="sidebar-nav">
          {vs.minijob && (
            <button
              className={`sidebar-item ${section === "minijob" ? "active" : ""}`}
              onClick={() => setSection("minijob")}
              title="Minijob Tracker"
            >
              <span className="sidebar-icon">💼</span>
              {sidebarOpen && <span className="sidebar-label">Minijob</span>}
            </button>
          )}

          {vs.todo && (
            <button
              className={`sidebar-item ${section === "todo" ? "active" : ""}`}
              onClick={() => setSection("todo")}
              title="To-Do Liste"
            >
              <span className="sidebar-icon">✅</span>
              {sidebarOpen && <span className="sidebar-label">To-Do Liste</span>}
              {openTodoCount > 0 && (
                <span className="sidebar-badge">{openTodoCount}</span>
              )}
            </button>
          )}

          {vs.projects && (
            <button
              className={`sidebar-item ${section === "projects" ? "active" : ""}`}
              onClick={() => setSection("projects")}
              title="Projekte"
            >
              <span className="sidebar-icon">🗂️</span>
              {sidebarOpen && <span className="sidebar-label">Projekte</span>}
              {data.projects.length > 0 && (
                <span className="sidebar-badge" style={{ background: "rgba(255,255,255,0.25)" }}>
                  {data.projects.length}
                </span>
              )}
            </button>
          )}

          {vs.wishlist && (
            <button
              className={`sidebar-item ${section === "wishlist" ? "active" : ""}`}
              onClick={() => setSection("wishlist")}
              title="Wunschliste"
            >
              <span className="sidebar-icon">🎁</span>
              {sidebarOpen && <span className="sidebar-label">Wunschliste</span>}
              {openWishCount > 0 && (
                <span className="sidebar-badge">{openWishCount}</span>
              )}
            </button>
          )}

          {vs.bucketlist && (
            <button
              className={`sidebar-item ${section === "bucketlist" ? "active" : ""}`}
              onClick={() => setSection("bucketlist")}
              title="Bucketlist"
            >
              <span className="sidebar-icon">🎯</span>
              {sidebarOpen && <span className="sidebar-label">Bucketlist</span>}
            </button>
          )}

          {vs.calories && (
            <button
              className={`sidebar-item ${section === "calories" ? "active" : ""}`}
              onClick={() => setSection("calories")}
              title="Kalorien"
            >
              <span className="sidebar-icon">🥗</span>
              {sidebarOpen && <span className="sidebar-label">Kalorien</span>}
            </button>
          )}
        </nav>

        <div className="sidebar-bottom">
          {sidebarOpen && (
            <div className="sync-indicator">
              {syncState === "saving" && <span className="sync-saving">↑ Speichern…</span>}
              {syncState === "error"  && <span className="sync-error">⚠ Sync fehlgeschlagen</span>}
              {syncState === "idle"   && <span className="sync-ok">✓ Synchronisiert</span>}
            </div>
          )}
          <button className="sidebar-item" onClick={toggleDark} title="Dark Mode umschalten">
            <span className="sidebar-icon">{darkMode ? "☀️" : "🌙"}</span>
            {sidebarOpen && <span className="sidebar-label">{darkMode ? "Light Mode" : "Dark Mode"}</span>}
          </button>
          <button className="sidebar-item" title="Einstellungen" onClick={() => setShowGlobalSettings(true)}>
            <span className="sidebar-icon">⚙️</span>
            {sidebarOpen && <span className="sidebar-label">Einstellungen</span>}
          </button>
          <button className="sidebar-item" onClick={() => supabase.auth.signOut()} title="Abmelden">
            <span className="sidebar-icon">🚪</span>
            {sidebarOpen && <span className="sidebar-label">Abmelden</span>}
          </button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────────────── */}
      <div className="main-area">
        {section === "minijob" && (
          <>
            <header className="topbar">
              <div className="topbar-left">
                <h1 className="topbar-title">💼 Minijob Tracker</h1>
              </div>
              <div className="topbar-right">
                <button className="btn btn-primary btn-sm" onClick={() => setEntryModalDate(todayISO())}>+ Eintrag</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowSettings(true)}>⚙️ Einstellungen</button>
              </div>
            </header>

            <nav className="tab-nav">
              {(["calendar", "table"] as MinijobTab[]).map((t) => (
                <button
                  key={t}
                  className={`tab-btn ${minijobTab === t ? "active" : ""}`}
                  onClick={() => setMinijobTab(t)}
                >
                  {t === "table" ? "📋 Tabelle" : "📅 Kalender"}
                </button>
              ))}
            </nav>

            <main className="app-main">
              {minijobTab === "table" && (
                <TableView
                  settings={data.settings}
                  entries={data.entries}
                  onEdit={handleEditFromTable}
                  onDelete={deleteEntry}
                />
              )}
              {minijobTab === "calendar" && (
                <CalendarView entries={data.entries} onDayClick={handleCalendarClick} />
              )}
            </main>
          </>
        )}

        {section === "todo" && (
          <>
            <header className="topbar">
              <h1 className="topbar-title">✅ To-Do Liste</h1>
            </header>
            <main className="app-main">
              <TodoList
                todos={data.todos}
                onAdd={addTodo}
                onSetStatus={setTodoStatus}
                onEdit={editTodo}
                onDelete={deleteTodo}
                onClearDone={clearDoneTodos}
              />
            </main>
          </>
        )}

        {section === "projects" && (
          <main className="app-main">
            <ProjectsView
              projects={data.projects}
              onSave={saveProject}
              onDelete={deleteProject}
            />
          </main>
        )}

        {section === "wishlist" && (
          <>
            <header className="topbar">
              <h1 className="topbar-title">🎁 Wunschliste</h1>
            </header>
            <main className="app-main">
              <WishlistView
                categories={data.wishlist}
                onUpdate={updateWishlist}
              />
            </main>
          </>
        )}

        {section === "bucketlist" && (
          <>
            <header className="topbar">
              <h1 className="topbar-title">🎯 Bucketlist</h1>
            </header>
            <main className="app-main">
              <BucketlistView
                categories={data.bucketlist ?? []}
                onUpdate={updateBucketlist}
              />
            </main>
          </>
        )}

        {section === "calories" && (
          <>
            <header className="topbar">
              <h1 className="topbar-title">🥗 Kalorien</h1>
            </header>
            <main className="app-main">
              <CalorieView
                foodLogs={data.foodLogs ?? []}
                calorieSettings={data.calorieSettings ?? { kcalGoal: 2000, proteinGoal: 150, carbsGoal: 220, fatGoal: 65 }}
                onAddEntry={addFoodEntry}
                onDeleteEntry={deleteFoodEntry}
                onSaveSettings={saveCalorieSettings}
              />
            </main>
          </>
        )}
      </div>

      {showSettings && (
        <SettingsModal
          settings={data.settings}
          onSave={saveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showGlobalSettings && (
        <GlobalSettingsModal
          settings={data.settings}
          onSave={saveSettings}
          onClose={() => setShowGlobalSettings(false)}
          onExport={() => exportJSON(data)}
          onImport={handleImport}
        />
      )}
      {entryModalDate !== null && (
        <div className="modal-backdrop" onClick={() => setEntryModalDate(null)}>
          <div className="modal modal-entry" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Arbeitseintrag</h2>
              <button className="modal-close" onClick={() => setEntryModalDate(null)}>✕</button>
            </div>
            <EntryForm
              settings={data.settings}
              entries={data.entries}
              onSave={(entry) => { saveEntry(entry); setEntryModalDate(null); }}
              onDelete={(date) => { deleteEntry(date); setEntryModalDate(null); }}
              prefillDate={entryModalDate}
              isModal
            />
          </div>
        </div>
      )}
    </div>
  );
}
