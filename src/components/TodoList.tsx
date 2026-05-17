import { useState } from "react";
import type { TodoItem } from "../types";

interface Props {
  todos: TodoItem[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onClearDone: () => void;
}

type Filter = "all" | "open" | "done";

export default function TodoList({ todos, onAdd, onToggle, onDelete, onClearDone }: Props) {
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  function handleAdd() {
    const text = input.trim();
    if (!text) return;
    onAdd(text);
    setInput("");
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
                <span className="todo-text">{item.text}</span>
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
