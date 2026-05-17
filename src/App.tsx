import { useState, useCallback, useEffect } from "react";
import type { AppData, WorkEntry, AppSettings, TodoItem, Project, WishlistItem } from "./types";
import { loadLocalData, saveLocalData, saveRemoteData, loadRemoteData, exportJSON, importJSON } from "./storage";
import { supabase } from "./lib/supabase";
import EntryForm from "./components/EntryForm";
import TableView from "./components/TableView";
import CalendarView from "./components/CalendarView";
import TodoList from "./components/TodoList";
import ProjectsView from "./components/ProjectsView";
import WishlistView from "./components/WishlistView";
import LoginScreen from "./components/LoginScreen";
import "./App.css";

type Section = "minijob" | "todo" | "projects" | "wishlist";
type MinijobTab = "entry" | "table" | "calendar";

function SettingsModal({
  settings,
  onSave,
  onClose,
}: {
  settings: AppSettings;
  onSave: (s: AppSettings) => void;
  onClose: () => void;
}) {
  const [rate, setRate] = useState(String(settings.hourlyRate));
  const [limit, setLimit] = useState(String(settings.minijobLimit));
  const [err, setErr] = useState("");

  function apply() {
    const r = parseFloat(rate.replace(",", "."));
    const l = parseFloat(limit.replace(",", "."));
    if (isNaN(r) || r <= 0 || isNaN(l) || l <= 0) {
      setErr("Bitte gültige positive Zahlen eingeben.");
      return;
    }
    onSave({ hourlyRate: r, minijobLimit: l });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">Einstellungen</h2>
        <label className="form-label">
          Stundenlohn (€/h)
          <input className="form-input" value={rate} onChange={(e) => setRate(e.target.value)} />
        </label>
        <label className="form-label" style={{ marginTop: "1rem" }}>
          Minijob-Grenze (€/Monat)
          <input className="form-input" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </label>
        <p className="hint" style={{ marginTop: "0.5rem" }}>Aktuelle Grenze 2025: 556 €/Monat</p>
        {err && <p className="form-error">{err}</p>}
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={apply}>Speichern</button>
          <button className="btn btn-ghost" onClick={onClose}>Abbrechen</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadLocalData());
  const [section, setSection] = useState<Section>("minijob");
  const [minijobTab, setMinijobTab] = useState<MinijobTab>("entry");
  const [showSettings, setShowSettings] = useState(false);
  const [prefillDate, setPrefillDate] = useState<string | undefined>();
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("theme") === "dark");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [syncState, setSyncState] = useState<"idle" | "saving" | "error">("idle");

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
      if (remote) {
        setData(remote);
        saveLocalData(remote);
      }
    });
  }, [loggedIn]);

  if (!authReady) return <div className="app-loading">Wird geladen…</div>;
  if (!loggedIn) return <LoginScreen />;

  function update(next: AppData) {
    setData(next);
    saveLocalData(next);
    setSyncState("saving");
    saveRemoteData(next)
      .then(() => setSyncState("idle"))
      .catch(() => setSyncState("error"));
  }

  function toggleDark() {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("theme", next ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", next ? "dark" : "");
  }

  // ── Minijob handlers ──────────────────────────────────────────────────────
  const saveEntry = useCallback(
    (entry: WorkEntry) => {
      const entries = data.entries.filter((e) => e.date !== entry.date);
      entries.push(entry);
      entries.sort((a, b) => a.date.localeCompare(b.date));
      update({ ...data, entries });
    },
    [data]
  );

  const deleteEntry = useCallback(
    (date: string) => update({ ...data, entries: data.entries.filter((e) => e.date !== date) }),
    [data]
  );

  const saveSettings = useCallback(
    (settings: AppSettings) => update({ ...data, settings }),
    [data]
  );

  function handleCalendarClick(date: string) {
    setPrefillDate(date);
    setMinijobTab("entry");
  }

  function handleEditFromTable(date: string) {
    setPrefillDate(date);
    setMinijobTab("entry");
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

  // ── Todo handlers ─────────────────────────────────────────────────────────
  const addTodo = useCallback(
    (text: string) => {
      const item: TodoItem = {
        id: crypto.randomUUID(),
        text,
        done: false,
        createdAt: new Date().toISOString(),
      };
      update({ ...data, todos: [item, ...data.todos] });
    },
    [data]
  );

  const toggleTodo = useCallback(
    (id: string) =>
      update({ ...data, todos: data.todos.map((t) => t.id === id ? { ...t, done: !t.done } : t) }),
    [data]
  );

  const deleteTodo = useCallback(
    (id: string) => update({ ...data, todos: data.todos.filter((t) => t.id !== id) }),
    [data]
  );

  const clearDoneTodos = useCallback(
    () => update({ ...data, todos: data.todos.filter((t) => !t.done) }),
    [data]
  );

  const openTodoCount = data.todos.filter((t) => !t.done).length;

  // ── Project handlers ──────────────────────────────────────────────────────
  const saveProject = useCallback(
    (project: Project) => {
      const projects = data.projects.filter((p) => p.id !== project.id);
      projects.push(project);
      projects.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      update({ ...data, projects });
    },
    [data]
  );

  const deleteProject = useCallback(
    (id: string) => update({ ...data, projects: data.projects.filter((p) => p.id !== id) }),
    [data]
  );

  // ── Wishlist handlers ─────────────────────────────────────────────────────
  const saveWishItem = useCallback(
    (item: WishlistItem) => {
      const wishlist = data.wishlist.filter((w) => w.id !== item.id);
      wishlist.push(item);
      wishlist.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      update({ ...data, wishlist });
    },
    [data]
  );

  const deleteWishItem = useCallback(
    (id: string) => update({ ...data, wishlist: data.wishlist.filter((w) => w.id !== id) }),
    [data]
  );

  const toggleWishBought = useCallback(
    (id: string) =>
      update({ ...data, wishlist: data.wishlist.map((w) => w.id === id ? { ...w, bought: !w.bought } : w) }),
    [data]
  );

  const reorderWishlist = useCallback(
    (wishlist: WishlistItem[]) => update({ ...data, wishlist }),
    [data]
  );

  const openWishCount = data.wishlist.filter((w) => !w.bought).length;

  return (
    <div className="app-shell">
      {/* ── Sidebar ─────────────────────────────────────────────────── */}
      <aside className={`sidebar ${sidebarOpen ? "open" : "collapsed"}`}>
        <div className="sidebar-brand">
          {sidebarOpen && <span className="brand-name">Mein Workspace</span>}
          <button className="sidebar-toggle" onClick={() => setSidebarOpen((v) => !v)} title="Sidebar ein-/ausblenden">
            {sidebarOpen ? "◀" : "▶"}
          </button>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`sidebar-item ${section === "minijob" ? "active" : ""}`}
            onClick={() => setSection("minijob")}
            title="Minijob Tracker"
          >
            <span className="sidebar-icon">💼</span>
            {sidebarOpen && <span className="sidebar-label">Minijob</span>}
          </button>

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
          <button className="sidebar-item" onClick={() => setShowSettings(true)} title="Einstellungen">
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
                <button className="btn btn-ghost btn-sm" onClick={() => exportJSON(data)}>⬇ Export</button>
                <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                  ⬆ Import
                  <input type="file" accept=".json" hidden onChange={handleImport} />
                </label>
              </div>
            </header>

            <nav className="tab-nav">
              {(["entry", "table", "calendar"] as MinijobTab[]).map((t) => (
                <button
                  key={t}
                  className={`tab-btn ${minijobTab === t ? "active" : ""}`}
                  onClick={() => setMinijobTab(t)}
                >
                  {t === "entry" ? "✏️ Eintragen" : t === "table" ? "📋 Tabelle" : "📅 Kalender"}
                </button>
              ))}
            </nav>

            <main className="app-main">
              {minijobTab === "entry" && (
                <EntryForm
                  settings={data.settings}
                  entries={data.entries}
                  onSave={saveEntry}
                  onDelete={deleteEntry}
                  prefillDate={prefillDate}
                />
              )}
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
                onToggle={toggleTodo}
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
                items={data.wishlist}
                onSave={saveWishItem}
                onDelete={deleteWishItem}
                onToggleBought={toggleWishBought}
                onReorder={reorderWishlist}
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
    </div>
  );
}
