import { useState } from "react";
import type { TodoItem } from "../types";

interface Props {
  todos: TodoItem[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onClearDone: () => void;
}

type Filter = "all" | "open" | "done";

export default function TodoList({ todos, onAdd, onToggle, onDelete, onEdit, onClearDone }: Props) {
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  function handleAdd() {
    const text = input.trim();
    if (!text) return;
    onAdd(text);
    setInput("");
  }

  function startEdit(item: TodoItem) {
    setEditingId(item.id);
    setEditText(item.text);
  }

  function commitEdit(id: string) {
    const text = editText.trim();
    if (text) onEdit(id, text);
    setEditingId(null);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  const filtered = todos.filter((t) => {
    if (filter === "open") return !t.done;
    if (filter === "done") return t.done;
    return true;
  });

  const openCount = todos.filter((t) => !t.done).length;
  const doneCount = todos.filter((t) => t.done).length;

  return (
    <div className="todo-page">
      <div className="todo-header">
        <h2 className="section-title">To-Do Liste</h2>
        <span className="todo-count">
          {openCount} offen{doneCount > 0 ? ` · ${doneCount} erledigt` : ""}
        </span>
      </div>

      {/* Input */}
      <div className="todo-input-row card">
        <input
          className="todo-input form-input"
          placeholder="Neue Aufgabe hinzufügen…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <button className="btn btn-primary" onClick={handleAdd}>
          + Hinzufügen
        </button>
      </div>

      {/* Filter tabs */}
      <div className="todo-filter-bar">
        {(["all", "open", "done"] as Filter[]).map((f) => (
          <button
            key={f}
            className={`todo-filter-btn ${filter === f ? "active" : ""}`}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "Alle" : f === "open" ? "Offen" : "Erledigt"}
          </button>
        ))}
        {doneCount > 0 && (
          <button
            className="todo-filter-btn clear-btn"
            onClick={() => { if (confirm("Alle erledigten Aufgaben löschen?")) onClearDone(); }}
          >
            🗑 Erledigt löschen
          </button>
        )}
      </div>

      {/* List */}
      <div className="todo-list card">
        {filtered.length === 0 ? (
          <p className="empty-hint">
            {filter === "done" ? "Noch nichts erledigt." : "Keine offenen Aufgaben."}
          </p>
        ) : (
          <ul className="todo-items">
            {filtered.map((item) => (
              <li key={item.id} className={`todo-item ${item.done ? "done" : ""}`}>
                <button
                  className={`todo-check ${item.done ? "checked" : ""}`}
                  onClick={() => onToggle(item.id)}
                  title={item.done ? "Als offen markieren" : "Als erledigt markieren"}
                >
                  {item.done ? "✓" : ""}
                </button>
                {editingId === item.id ? (
                  <input
                    className="todo-edit-input"
                    value={editText}
                    autoFocus
                    onChange={(e) => setEditText(e.target.value)}
                    onBlur={() => commitEdit(item.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitEdit(item.id);
                      if (e.key === "Escape") cancelEdit();
                    }}
                  />
                ) : (
                  <span className="todo-text" onClick={() => startEdit(item)} title="Klicken zum Bearbeiten">
                    {item.text}
                  </span>
                )}
                <button
                  className="btn-icon danger todo-delete"
                  onClick={() => onDelete(item.id)}
                  title="Löschen"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
