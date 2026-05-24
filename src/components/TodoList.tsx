import { useState, useRef } from "react";
import type { TodoItem, TodoStatus } from "../types";

interface Props {
  todos: TodoItem[];
  onAdd: (text: string) => void;
  onSetStatus: (id: string, status: TodoStatus) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  onClearDone: () => void;
}

type Filter = "all" | "open" | "done";
type View = "list" | "kanban";

const COLUMNS: { status: TodoStatus; label: string; color: string }[] = [
  { status: "open",        label: "Offen",     color: "var(--text-muted)" },
  { status: "in_progress", label: "In Arbeit",  color: "var(--warning, #f59e0b)" },
  { status: "done",        label: "Erledigt",   color: "var(--success)" },
];

export default function TodoList({ todos, onAdd, onSetStatus, onEdit, onDelete, onClearDone }: Props) {
  const [input, setInput]       = useState("");
  const [filter, setFilter]     = useState<Filter>("all");
  const [view, setView]         = useState<View>(() => (localStorage.getItem("todoView") as View) ?? "list");

  function changeView(v: View) {
    localStorage.setItem("todoView", v);
    setView(v);
  }
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText]   = useState("");
  const dragId = useRef<string | null>(null);

  function handleAdd() {
    const text = input.trim();
    if (!text) return;
    onAdd(text);
    setInput("");
  }

  function startEdit(item: TodoItem) { setEditingId(item.id); setEditText(item.text); }
  function commitEdit(id: string) { const t = editText.trim(); if (t) onEdit(id, t); setEditingId(null); }
  function cancelEdit() { setEditingId(null); }

  const openCount = todos.filter((t) => t.status !== "done").length;
  const doneCount = todos.filter((t) => t.status === "done").length;

  // ── Input row (shared) ───────────────────────────────────────────────────
  const inputRow = (
    <div className="todo-input-row card">
      <input className="todo-input form-input" placeholder="Neue Aufgabe hinzufügen…"
        value={input} onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
      <button className="btn btn-primary" onClick={handleAdd}>+ Hinzufügen</button>
    </div>
  );

  // ── Inline edit input ────────────────────────────────────────────────────
  function editInput(item: TodoItem) {
    return (
      <input className="todo-edit-input" value={editText} autoFocus
        onChange={(e) => setEditText(e.target.value)}
        onBlur={() => commitEdit(item.id)}
        onKeyDown={(e) => { if (e.key === "Enter") commitEdit(item.id); if (e.key === "Escape") cancelEdit(); }} />
    );
  }

  // ── KANBAN VIEW ──────────────────────────────────────────────────────────
  if (view === "kanban") {
    return (
      <div className="todo-page">
        <div className="todo-header">
          <h2 className="section-title">To-Do Liste</h2>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <span className="todo-count">{openCount} offen</span>
            <button className="todo-view-btn" onClick={() => changeView("list")} title="Listenansicht">☰ Liste</button>
            <button className="todo-view-btn active" onClick={() => changeView("kanban")} title="Kanban">⬛ Kanban</button>
          </div>
        </div>

        {inputRow}

        <div className="kanban-board">
          {COLUMNS.map((col) => {
            const colItems = todos.filter((t) => (t.status ?? (t.done ? "done" : "open")) === col.status);
            return (
              <div key={col.status} className="kanban-col"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragId.current) { onSetStatus(dragId.current, col.status); dragId.current = null; } }}>
                <div className="kanban-col-header" style={{ borderTopColor: col.color }}>
                  <span className="kanban-col-title">{col.label}</span>
                  <span className="kanban-col-count">{colItems.length}</span>
                </div>
                <div className="kanban-cards">
                  {colItems.map((item) => (
                    <div key={item.id} className={`kanban-card ${item.status === "done" ? "done" : ""}`}
                      draggable onDragStart={() => { dragId.current = item.id; }}>
                      {editingId === item.id
                        ? editInput(item)
                        : <span className="kanban-card-text" onClick={() => startEdit(item)} title="Klicken zum Bearbeiten">{item.text}</span>
                      }
                      <div className="kanban-card-actions">
                        {col.status !== "done" && (
                          <button className="btn-icon" title="Als erledigt" onClick={() => onSetStatus(item.id, "done")}>✓</button>
                        )}
                        {col.status === "done" && (
                          <button className="btn-icon" title="Wieder öffnen" onClick={() => onSetStatus(item.id, "open")}>↩</button>
                        )}
                        <button className="btn-icon danger" onClick={() => onDelete(item.id)} title="Löschen">✕</button>
                      </div>
                    </div>
                  ))}
                  {colItems.length === 0 && <p className="kanban-empty">Keine Aufgaben</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── LIST VIEW ────────────────────────────────────────────────────────────
  const filtered = todos.filter((t) => {
    const s = t.status ?? (t.done ? "done" : "open");
    if (filter === "open") return s !== "done";
    if (filter === "done") return s === "done";
    return true;
  });

  return (
    <div className="todo-page">
      <div className="todo-header">
        <h2 className="section-title">To-Do Liste</h2>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <span className="todo-count">{openCount} offen{doneCount > 0 ? ` · ${doneCount} erledigt` : ""}</span>
          <button className="todo-view-btn active" onClick={() => changeView("list")} title="Listenansicht">☰ Liste</button>
          <button className="todo-view-btn" onClick={() => changeView("kanban")} title="Kanban">⬛ Kanban</button>
        </div>
      </div>

      {inputRow}

      <div className="todo-filter-bar">
        {(["all", "open", "done"] as Filter[]).map((f) => (
          <button key={f} className={`todo-filter-btn ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f === "all" ? "Alle" : f === "open" ? "Offen" : "Erledigt"}
          </button>
        ))}
        {doneCount > 0 && (
          <button className="todo-filter-btn clear-btn"
            onClick={() => { if (confirm("Alle erledigten Aufgaben löschen?")) onClearDone(); }}>
            🗑 Erledigt löschen
          </button>
        )}
      </div>

      <div className="todo-list card">
        {filtered.length === 0 ? (
          <p className="empty-hint">{filter === "done" ? "Noch nichts erledigt." : "Keine offenen Aufgaben."}</p>
        ) : (
          <ul className="todo-items">
            {filtered.map((item) => {
              const s = item.status ?? (item.done ? "done" : "open");
              return (
                <li key={item.id} className={`todo-item ${s === "done" ? "done" : ""}`}>
                  <button className={`todo-check ${s === "done" ? "checked" : ""}`}
                    onClick={() => onSetStatus(item.id, s === "done" ? "open" : "done")}
                    title={s === "done" ? "Als offen markieren" : "Als erledigt markieren"}>
                    {s === "done" ? "✓" : ""}
                  </button>
                  {s === "in_progress" && <span className="todo-in-progress-dot" title="In Arbeit" />}
                  {editingId === item.id
                    ? editInput(item)
                    : <span className="todo-text" onClick={() => startEdit(item)} title="Klicken zum Bearbeiten">{item.text}</span>
                  }
                  <select className="todo-status-select"
                    value={s}
                    onChange={(e) => onSetStatus(item.id, e.target.value as TodoStatus)}
                    title="Status ändern">
                    <option value="open">Offen</option>
                    <option value="in_progress">In Arbeit</option>
                    <option value="done">Erledigt</option>
                  </select>
                  <button className="btn-icon danger todo-delete" onClick={() => onDelete(item.id)} title="Löschen">✕</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
