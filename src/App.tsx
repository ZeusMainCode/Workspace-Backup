import { useState, useCallback, useEffect, useRef } from "react";
import type { AppData, WorkEntry, AppSettings, TodoItem, TodoStatus, Project, WishlistCategory, BucketlistCategory, Note } from "./types";
import { DEFAULT_DATA, saveRemoteData, loadRemoteData, normalizeData, exportJSON, importJSON } from "./storage";
import { todayISO } from "./utils";
import { supabase } from "./lib/supabase";
import EntryForm from "./components/EntryForm";
import TableView from "./components/TableView";
import CalendarView from "./components/CalendarView";
import TodoList from "./components/TodoList";
import ProjectsView from "./components/ProjectsView";
import WishlistView from "./components/WishlistView";
import BucketlistView from "./components/BucketlistView";
import NotesView from "./components/NotesView";
import DashboardView from "./components/DashboardView";
import LoginScreen from "./components/LoginScreen";
import SetPasswordScreen from "./components/SetPasswordScreen";
import "./App.css";

// Captured before Supabase clears the hash
const isInviteLink = window.location.hash.includes("type=invite");

type Section = "dashboard" | "minijob" | "todo" | "projects" | "wishlist" | "bucketlist" | "notes";
type MinijobTab = "calendar" | "table";

const SECTION_LABELS: Record<string, string> = {
  dashboard:  "🏠 Dashboard",
  minijob:    "💼 Minijob",
  todo:       "✅ To-Do Liste",
  projects:   "🗂️ Projekte",
  wishlist:   "🎁 Wunschliste",
  bucketlist: "🎯 Bucketlist",
  notes:      "📝 Notizen",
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
    dashboard:  sv?.dashboard  ?? true,
    minijob:    sv?.minijob    ?? true,
    todo:       sv?.todo       ?? true,
    projects:   sv?.projects   ?? true,
    wishlist:   sv?.wishlist   ?? true,
    bucketlist: sv?.bucketlist ?? true,
    notes:      sv?.notes      ?? true,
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

const SAVE_DEBOUNCE_MS = 500;

export default function App() {
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [dataReady, setDataReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [section, setSection] = useState<Section>("dashboard");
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

  // ── Sync bookkeeping (refs: must not trigger renders) ────────────────────
  const latestData = useRef(data);          // always the newest local state
  const dirty = useRef(false);              // local changes not yet sent
  const inFlight = useRef(0);               // saves currently running
  const saveChain = useRef<Promise<void>>(Promise.resolve()); // serializes saves
  const ownWrites = useRef(new Set<string>()); // updated_at values we wrote
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { latestData.current = data; }, [data]);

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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load remote data after login. On error we do NOT fall back to defaults:
  // saving would then overwrite the real data in Supabase.
  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    loadRemoteData()
      .then((remote) => {
        if (cancelled) return;
        setData(remote);
        setLoadError(null);
        setDataReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Supabase load error:", err);
        setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => { cancelled = true; };
  }, [loggedIn, loadAttempt]);

  // ── Saving: one place, debounced, serialized ─────────────────────────────
  const flushSave = useCallback(() => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    if (!dirty.current) return;
    dirty.current = false;
    const snapshot = latestData.current;
    inFlight.current++;
    saveChain.current = saveChain.current
      .then(() => saveRemoteData(snapshot))
      .then((updatedAt) => {
        ownWrites.current.add(updatedAt);
        if (inFlight.current === 1 && !dirty.current) setSyncState("idle");
      })
      .catch((err) => {
        console.error("Supabase save error:", err);
        dirty.current = true; // keep changes pending so the next edit/flush retries
        setSyncState("error");
      })
      .finally(() => { inFlight.current--; });
  }, []);

  /** Apply a change to the data and schedule a save. */
  const mutate = useCallback((fn: (prev: AppData) => AppData) => {
    setData((prev) => fn(prev)); // pure updater – no side effects in here
    dirty.current = true;
    setSyncState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, SAVE_DEBOUNCE_MS);
  }, [flushSave]);

  // Don't lose debounced changes when the tab is hidden/closed
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flushSave(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushSave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushSave);
    };
  }, [flushSave]);

  // Realtime sync across devices
  useEffect(() => {
    if (!loggedIn || !dataReady) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user || cancelled) return;
      channel = supabase
        .channel("user_data_realtime")
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "user_data", filter: `user_id=eq.${user.id}` },
          (payload) => {
            const row = payload.new as { data: unknown; updated_at?: string };
            // Echo of our own save → ignore
            if (row.updated_at && ownWrites.current.delete(row.updated_at)) return;
            // We have newer local changes (pending or being saved) → ours win
            if (dirty.current || inFlight.current > 0) return;
            if (row.data) setData(normalizeData(row.data));
          }
        )
        .subscribe();
    });

    return () => { cancelled = true; if (channel) supabase.removeChannel(channel); };
  }, [loggedIn, dataReady]);

  // ── Minijob handlers ──────────────────────────────────────────────────────
  const saveEntry = useCallback(
    (entry: WorkEntry) => mutate((prev) => {
      const entries = prev.entries.filter((e) => e.date !== entry.date);
      entries.push(entry);
      entries.sort((a, b) => a.date.localeCompare(b.date));
      return { ...prev, entries };
    }),
    [mutate]
  );

  const deleteEntry = useCallback(
    (date: string) => mutate((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.date !== date) })),
    [mutate]
  );

  const saveSettings = useCallback(
    (settings: AppSettings) => mutate((prev) => ({ ...prev, settings })),
    [mutate]
  );

  // ── Todo handlers ─────────────────────────────────────────────────────────
  const addTodo = useCallback(
    (text: string) => {
      const item: TodoItem = { id: crypto.randomUUID(), text, done: false, status: "open", createdAt: new Date().toISOString() };
      mutate((prev) => ({ ...prev, todos: [item, ...prev.todos] }));
    },
    [mutate]
  );

  const setTodoStatus = useCallback(
    (id: string, status: TodoStatus) =>
      mutate((prev) => ({ ...prev, todos: prev.todos.map((t) => t.id === id ? { ...t, status, done: status === "done" } : t) })),
    [mutate]
  );

  const editTodo = useCallback(
    (id: string, text: string) =>
      mutate((prev) => ({ ...prev, todos: prev.todos.map((t) => t.id === id ? { ...t, text } : t) })),
    [mutate]
  );

  const deleteTodo = useCallback(
    (id: string) => mutate((prev) => ({ ...prev, todos: prev.todos.filter((t) => t.id !== id) })),
    [mutate]
  );

  const clearDoneTodos = useCallback(
    () => mutate((prev) => ({ ...prev, todos: prev.todos.filter((t) => t.status !== "done") })),
    [mutate]
  );

  // ── Project handlers ──────────────────────────────────────────────────────
  const saveProject = useCallback(
    (project: Project) => mutate((prev) => {
      const projects = prev.projects.filter((p) => p.id !== project.id);
      projects.push(project);
      projects.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return { ...prev, projects };
    }),
    [mutate]
  );

  const deleteProject = useCallback(
    (id: string) => mutate((prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== id) })),
    [mutate]
  );

  // ── Wishlist / Bucketlist handlers ────────────────────────────────────────
  const updateWishlist = useCallback(
    (wishlist: WishlistCategory[]) => mutate((prev) => ({ ...prev, wishlist })),
    [mutate]
  );

  const updateBucketlist = useCallback(
    (bucketlist: BucketlistCategory[]) => mutate((prev) => ({ ...prev, bucketlist })),
    [mutate]
  );

  const updateNotes = useCallback(
    (notes: Note[]) => mutate((prev) => ({ ...prev, notes })),
    [mutate]
  );

  // ── Early returns (after all hooks) ──────────────────────────────────────
  if (!authReady) return <div className="app-loading">Wird geladen…</div>;
  if (!loggedIn) return <LoginScreen />;
  if (needsPasswordSet) return <SetPasswordScreen onDone={() => setNeedsPasswordSet(false)} />;
  if (loadError) {
    return (
      <div className="app-loading" style={{ flexDirection: "column", gap: "1rem", textAlign: "center", padding: "1rem" }}>
        <p>⚠ Daten konnten nicht geladen werden.<br /><small>{loadError}</small></p>
        <button className="btn btn-primary" onClick={() => { setLoadError(null); setLoadAttempt((n) => n + 1); }}>Erneut versuchen</button>
      </div>
    );
  }
  if (!dataReady) return <div className="app-loading">Daten werden geladen…</div>;

  function handleEditFromTable(date: string) {
    setEntryModalDate(date);
  }

  function handleCalendarClick(date: string) {
    setEntryModalDate(date);
  }

  const _sv = data.settings.visibleSections;
  const vs = { dashboard: _sv?.dashboard ?? true, minijob: _sv?.minijob ?? true, todo: _sv?.todo ?? true, projects: _sv?.projects ?? true, wishlist: _sv?.wishlist ?? true, bucketlist: _sv?.bucketlist ?? true, notes: _sv?.notes ?? true };

  // If current section was hidden, jump to first visible one
  if (!vs[section]) {
    const first = (["dashboard", "minijob", "todo", "projects", "wishlist", "bucketlist", "notes"] as Section[]).find((s) => vs[s]);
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
      if (confirm("Alle vorhandenen Daten werden ersetzt. Vorher wird automatisch ein Backup der aktuellen Daten heruntergeladen. Fortfahren?")) {
        exportJSON(data);
        mutate(() => imported);
      }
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
          {vs.dashboard && (
            <button
              className={`sidebar-item ${section === "dashboard" ? "active" : ""}`}
              onClick={() => setSection("dashboard")}
              title="Dashboard"
            >
              <span className="sidebar-icon">🏠</span>
              {sidebarOpen && <span className="sidebar-label">Dashboard</span>}
            </button>
          )}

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

          {vs.notes && (
            <button
              className={`sidebar-item ${section === "notes" ? "active" : ""}`}
              onClick={() => setSection("notes")}
              title="Notizen"
            >
              <span className="sidebar-icon">📝</span>
              {sidebarOpen && <span className="sidebar-label">Notizen</span>}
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
        {section === "dashboard" && (
          <main className="app-main">
            <DashboardView />
          </main>
        )}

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

        {section === "notes" && (
          <>
            <header className="topbar">
              <h1 className="topbar-title">📝 Notizen</h1>
            </header>
            <main className="app-main">
              <NotesView notes={data.notes} onUpdate={updateNotes} />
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
              key={entryModalDate}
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
