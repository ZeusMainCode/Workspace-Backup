import { useState, useMemo } from "react";
import type { Note } from "../types";

interface Props {
  notes: Note[];
  onUpdate: (notes: Note[]) => void;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

function preview(content: string): string {
  const line = content.split("\n").find((l) => l.trim()) ?? "";
  return line.length > 80 ? line.slice(0, 80) + "…" : line;
}

/** Pinned first, then most recently edited. */
function sortNotes(a: Note, b: Note): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return b.updatedAt.localeCompare(a.updatedAt);
}

export default function NotesView({ notes, onUpdate }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>(""); // "" = alle

  const categories = useMemo(
    () => [...new Set(notes.map((n) => n.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de")),
    [notes]
  );
  // A filter for a category that no longer exists shows everything
  const activeCategory = categories.includes(category) ? category : "";

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => !activeCategory || n.category.trim() === activeCategory)
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .sort(sortNotes);
  }, [notes, query, activeCategory]);

  const selected = notes.find((n) => n.id === selectedId) ?? null;

  function addNote() {
    const now = new Date().toISOString();
    const note: Note = { id: crypto.randomUUID(), title: "", content: "", category: activeCategory, pinned: false, createdAt: now, updatedAt: now };
    onUpdate([note, ...notes]);
    setSelectedId(note.id);
    setQuery("");
  }

  function patchNote(id: string, patch: Partial<Note>, touch = true) {
    onUpdate(notes.map((n) => n.id === id ? { ...n, ...patch, ...(touch ? { updatedAt: new Date().toISOString() } : {}) } : n));
  }

  function deleteNote(id: string) {
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    const isEmpty = !note.title.trim() && !note.content.trim();
    if (!isEmpty && !confirm(`Notiz "${note.title.trim() || "Ohne Titel"}" löschen?`)) return;
    onUpdate(notes.filter((n) => n.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  return (
    <div className={`notes-page ${selected ? "has-selection" : ""}`}>
      {/* ── List ─────────────────────────────────────────────────────── */}
      <aside className="notes-list card">
        <div className="notes-list-head">
          <input
            className="form-input"
            type="search"
            placeholder="🔍 Suchen…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="btn btn-primary btn-sm" onClick={addNote}>+ Neu</button>
        </div>

        {categories.length > 0 && (
          <div className="notes-cats">
            <button className={`notes-cat ${activeCategory === "" ? "active" : ""}`} onClick={() => setCategory("")}>Alle</button>
            {categories.map((c) => (
              <button key={c} className={`notes-cat ${activeCategory === c ? "active" : ""}`} onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>
        )}

        {visible.length === 0 ? (
          <p className="empty-hint">
            {notes.length === 0 ? "Noch keine Notizen. Leg mit „+ Neu“ los." : "Keine Treffer."}
          </p>
        ) : (
          <ul className="notes-items">
            {visible.map((n) => (
              <li key={n.id}>
                <button
                  className={`notes-item ${n.id === selectedId ? "active" : ""}`}
                  onClick={() => setSelectedId(n.id)}
                >
                  <span className="notes-item-title">
                    {n.pinned && <span title="Angeheftet">📌 </span>}
                    {n.title.trim() || <em>Ohne Titel</em>}
                  </span>
                  <span className="notes-item-meta">
                    <span>{fmtDate(n.updatedAt)}</span>
                    {n.category.trim() && <span className="notes-item-cat">{n.category.trim()}</span>}
                  </span>
                  {preview(n.content) && <span className="notes-item-preview">{preview(n.content)}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {/* ── Editor ───────────────────────────────────────────────────── */}
      <section className="notes-editor card">
        {!selected ? (
          <p className="empty-hint">Wähle links eine Notiz aus oder erstelle eine neue.</p>
        ) : (
          <>
            <div className="notes-editor-bar">
              <button className="btn btn-ghost btn-sm notes-back" onClick={() => setSelectedId(null)}>← Zurück</button>
              <input
                className="form-input notes-cat-input"
                list="notes-categories"
                placeholder="Kategorie"
                value={selected.category}
                onChange={(e) => patchNote(selected.id, { category: e.target.value })}
              />
              <datalist id="notes-categories">
                {categories.map((c) => <option key={c} value={c} />)}
              </datalist>
              <button
                className={`btn-icon ${selected.pinned ? "active" : ""}`}
                onClick={() => patchNote(selected.id, { pinned: !selected.pinned }, false)}
                title={selected.pinned ? "Lösen" : "Anheften"}
              >📌</button>
              <button className="btn-icon danger" onClick={() => deleteNote(selected.id)} title="Löschen">🗑️</button>
            </div>
            <input
              className="notes-title-input"
              placeholder="Titel"
              value={selected.title}
              autoFocus={!selected.title && !selected.content}
              onChange={(e) => patchNote(selected.id, { title: e.target.value })}
            />
            <textarea
              className="notes-content-input"
              placeholder="Schreib etwas…"
              value={selected.content}
              onChange={(e) => patchNote(selected.id, { content: e.target.value })}
            />
            <p className="notes-footer">
              Zuletzt bearbeitet: {new Date(selected.updatedAt).toLocaleString("de-DE")} · wird automatisch gespeichert
            </p>
          </>
        )}
      </section>
    </div>
  );
}
