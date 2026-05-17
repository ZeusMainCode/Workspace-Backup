import { useState, useRef } from "react";
import type { WishlistItem } from "../types";

interface Props {
  items: WishlistItem[];
  onSave: (item: WishlistItem) => void;
  onDelete: (id: string) => void;
  onToggleBought: (id: string) => void;
  onReorder: (items: WishlistItem[]) => void;
}

// ── Add form ──────────────────────────────────────────────────────────────────
function AddForm({ onAdd }: { onAdd: (item: WishlistItem) => void }) {
  const [name, setName]   = useState("");
  const [price, setPrice] = useState("");
  const [url, setUrl]     = useState("");
  const [error, setError] = useState("");

  function handleAdd() {
    if (!name.trim()) { setError("Name ist erforderlich."); return; }
    const parsedPrice = price ? parseFloat(price.replace(",", ".")) : null;
    if (price && (isNaN(parsedPrice!) || parsedPrice! < 0)) {
      setError("Ungültiger Preis."); return;
    }
    onAdd({
      id: crypto.randomUUID(),
      name: name.trim(),
      price: parsedPrice,
      url: url.trim(),
      bought: false,
      createdAt: new Date().toISOString(),
    });
    setName(""); setPrice(""); setUrl(""); setError("");
  }

  return (
    <div className="wish-add-form card">
      <h3 className="detail-section-title">+ Neuer Wunsch</h3>
      <div className="wish-add-grid">
        <label className="form-label" style={{ gridColumn: "1 / -1" }}>
          Bezeichnung *
          <input className="form-input" value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="z.B. Sony WH-1000XM5" />
        </label>
        <label className="form-label">
          Preis (€)
          <input className="form-input" type="number" min="0" step="0.01"
            value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
        </label>
        <label className="form-label">
          Link (optional)
          <input className="form-input" value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…" />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} onClick={handleAdd}>
        Hinzufügen
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function WishlistView({ items, onSave, onDelete, onToggleBought, onReorder }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showBought, setShowBought] = useState(true);

  // Split into open (draggable) and bought (static below)
  const openItems  = items.filter((i) => !i.bought);
  const boughtItems = items.filter((i) => i.bought);

  // Drag state
  const dragIndex   = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  function onDragStart(index: number) {
    dragIndex.current = index;
  }

  function onDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    setDragOver(index);
  }

  function onDrop(dropIndex: number) {
    const from = dragIndex.current;
    if (from === null || from === dropIndex) { setDragOver(null); return; }

    const reordered = [...openItems];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(dropIndex, 0, moved);

    onReorder([...reordered, ...boughtItems]);
    dragIndex.current = null;
    setDragOver(null);
  }

  function onDragEnd() {
    dragIndex.current = null;
    setDragOver(null);
  }

  // Summary numbers
  const totalOpen  = openItems.reduce((s, i) => s + (i.price ?? 0), 0);
  const boughtSum  = boughtItems.reduce((s, i) => s + (i.price ?? 0), 0);
  const totalAll   = totalOpen + boughtSum;

  return (
    <div className="wishlist-page">
      {/* Summary */}
      <div className="wish-summary card">
        <div className="wish-stat">
          <span className="wish-stat-label">Noch zu kaufen</span>
          <span className="wish-stat-value primary">{openItems.length} Artikel</span>
        </div>
        <div className="wish-stat">
          <span className="wish-stat-label">Benötigtes Budget</span>
          <span className="wish-stat-value danger">{totalOpen.toFixed(2)} €</span>
        </div>
        <div className="wish-stat">
          <span className="wish-stat-label">Bereits ausgegeben</span>
          <span className="wish-stat-value success">{boughtSum.toFixed(2)} €</span>
        </div>
        <div className="wish-stat">
          <span className="wish-stat-label">Gesamt</span>
          <span className="wish-stat-value muted">{totalAll.toFixed(2)} €</span>
        </div>
      </div>

      <AddForm onAdd={(item) => onReorder([item, ...openItems, ...boughtItems])} />

      {/* Open items – draggable */}
      <div className="wish-list card">
        {openItems.length === 0 ? (
          <p className="empty-hint">Keine offenen Wünsche.</p>
        ) : (
          <>
            <p className="wish-drag-hint">↕ Ziehen zum Sortieren — oben = höchste Priorität</p>
            <ul className="wish-items">
              {openItems.map((item, index) => (
                editingId === item.id
                  ? <EditRow key={item.id} item={item}
                      onSave={(updated) => { onSave(updated); setEditingId(null); }}
                      onCancel={() => setEditingId(null)} />
                  : <WishRow
                      key={item.id}
                      item={item}
                      index={index}
                      isDragOver={dragOver === index}
                      onToggle={() => onToggleBought(item.id)}
                      onEdit={() => setEditingId(item.id)}
                      onDelete={() => { if (confirm(`"${item.name}" löschen?`)) onDelete(item.id); }}
                      onDragStart={() => onDragStart(index)}
                      onDragOver={(e) => onDragOver(e, index)}
                      onDrop={() => onDrop(index)}
                      onDragEnd={onDragEnd}
                    />
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Bought items – static */}
      {boughtItems.length > 0 && (
        <div className="wish-list card">
          <button className="wish-bought-toggle" onClick={() => setShowBought((v) => !v)}>
            {showBought ? "▾" : "▸"} Gekauft ({boughtItems.length})
          </button>
          {showBought && (
            <ul className="wish-items">
              {boughtItems.map((item) => (
                editingId === item.id
                  ? <EditRow key={item.id} item={item}
                      onSave={(updated) => { onSave(updated); setEditingId(null); }}
                      onCancel={() => setEditingId(null)} />
                  : <WishRow
                      key={item.id}
                      item={item}
                      index={-1}
                      isDragOver={false}
                      onToggle={() => onToggleBought(item.id)}
                      onEdit={() => setEditingId(item.id)}
                      onDelete={() => { if (confirm(`"${item.name}" löschen?`)) onDelete(item.id); }}
                    />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ── Row ───────────────────────────────────────────────────────────────────────
function WishRow({ item, index, isDragOver, onToggle, onEdit, onDelete,
  onDragStart, onDragOver, onDrop, onDragEnd }: {
  item: WishlistItem;
  index: number;
  isDragOver: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
  onDragEnd?: () => void;
}) {
  const draggable = index >= 0;
  return (
    <li
      className={`wish-item ${item.bought ? "bought" : ""} ${isDragOver ? "drag-over" : ""}`}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {draggable && <span className="drag-handle" title="Ziehen zum Sortieren">⠿</span>}

      <button className={`wish-check ${item.bought ? "checked" : ""}`} onClick={onToggle}
        title={item.bought ? "Als offen markieren" : "Als gekauft markieren"}>
        {item.bought ? "✓" : ""}
      </button>

      <div className="wish-info">
        <span className="wish-name">{item.name}</span>
        {item.url && (
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="wish-link"
            onClick={(e) => e.stopPropagation()}>🔗 Link</a>
        )}
      </div>

      {item.price != null && (
        <span className="wish-price">{item.price.toFixed(2)} €</span>
      )}

      <div className="wish-actions">
        <button className="btn-icon" onClick={onEdit} title="Bearbeiten">✏️</button>
        <button className="btn-icon danger" onClick={onDelete} title="Löschen">🗑️</button>
      </div>
    </li>
  );
}

// ── Edit row ──────────────────────────────────────────────────────────────────
function EditRow({ item, onSave, onCancel }: {
  item: WishlistItem;
  onSave: (item: WishlistItem) => void;
  onCancel: () => void;
}) {
  const [name, setName]   = useState(item.name);
  const [price, setPrice] = useState(item.price != null ? String(item.price) : "");
  const [url, setUrl]     = useState(item.url);

  function save() {
    if (!name.trim()) return;
    const parsedPrice = price ? parseFloat(price.replace(",", ".")) : null;
    onSave({ ...item, name: name.trim(), price: parsedPrice, url: url.trim() });
  }

  return (
    <li className="wish-item edit-row">
      <div className="wish-edit-grid">
        <input className="form-input" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="Bezeichnung" />
        <input className="form-input" type="number" min="0" step="0.01" value={price}
          onChange={(e) => setPrice(e.target.value)} placeholder="Preis (€)" />
        <input className="form-input" value={url} onChange={(e) => setUrl(e.target.value)}
          placeholder="Link (optional)" style={{ gridColumn: "1 / -1" }} />
      </div>
      <div className="wish-edit-actions">
        <button className="btn btn-primary btn-sm" onClick={save}>Speichern</button>
        <button className="btn btn-ghost btn-sm"
          style={{ borderColor: "var(--border)", color: "var(--text)" }}
          onClick={onCancel}>Abbrechen</button>
      </div>
    </li>
  );
}
