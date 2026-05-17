import { useState, useRef } from "react";
import type { WishlistItem, WishlistCategory } from "../types";

interface Props {
  categories: WishlistCategory[];
  onUpdate: (categories: WishlistCategory[]) => void;
}

function newId() { return crypto.randomUUID(); }

// ── Add form ──────────────────────────────────────────────────────────────────
function AddForm({ onAdd }: { onAdd: (item: WishlistItem) => void }) {
  const [name, setName]   = useState("");
  const [price, setPrice] = useState("");
  const [url, setUrl]     = useState("");
  const [error, setError] = useState("");

  function handleAdd() {
    if (!name.trim()) { setError("Name ist erforderlich."); return; }
    const parsedPrice = price ? parseFloat(price.replace(",", ".")) : null;
    if (price && (isNaN(parsedPrice!) || parsedPrice! < 0)) { setError("Ungültiger Preis."); return; }
    onAdd({ id: newId(), name: name.trim(), price: parsedPrice, url: url.trim(), bought: false, createdAt: new Date().toISOString() });
    setName(""); setPrice(""); setUrl(""); setError("");
  }

  return (
    <div className="wish-add-form card">
      <h3 className="detail-section-title">+ Neuer Wunsch</h3>
      <div className="wish-add-grid">
        <label className="form-label" style={{ gridColumn: "1 / -1" }}>
          Bezeichnung *
          <input className="form-input" value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()} placeholder="z.B. Sony WH-1000XM5" />
        </label>
        <label className="form-label">
          Preis (€)
          <input className="form-input" type="number" min="0" step="0.01" value={price}
            onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
        </label>
        <label className="form-label">
          Link (optional)
          <input className="form-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary" style={{ alignSelf: "flex-start" }} onClick={handleAdd}>Hinzufügen</button>
    </div>
  );
}

// ── Item row ──────────────────────────────────────────────────────────────────
function WishRow({ item, index, isDragOver, onToggle, onEdit, onDelete, onDragStart, onDragOver, onDrop, onDragEnd }: {
  item: WishlistItem; index: number; isDragOver: boolean;
  onToggle: () => void; onEdit: () => void; onDelete: () => void;
  onDragStart?: () => void; onDragOver?: (e: React.DragEvent) => void; onDrop?: () => void; onDragEnd?: () => void;
}) {
  const draggable = index >= 0;
  return (
    <li className={`wish-item ${item.bought ? "bought" : ""} ${isDragOver ? "drag-over" : ""}`}
      draggable={draggable} onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={onDragEnd}>
      {draggable && <span className="drag-handle" title="Ziehen zum Sortieren">⠿</span>}
      <button className={`wish-check ${item.bought ? "checked" : ""}`} onClick={onToggle}
        title={item.bought ? "Als offen markieren" : "Als gekauft markieren"}>
        {item.bought ? "✓" : ""}
      </button>
      <div className="wish-info">
        <span className="wish-name">{item.name}</span>
        {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" className="wish-link" onClick={(e) => e.stopPropagation()}>🔗 Link</a>}
      </div>
      {item.price != null && <span className="wish-price">{item.price.toFixed(2)} €</span>}
      <div className="wish-actions">
        <button className="btn-icon" onClick={onEdit} title="Bearbeiten">✏️</button>
        <button className="btn-icon danger" onClick={onDelete} title="Löschen">🗑️</button>
      </div>
    </li>
  );
}

function EditRow({ item, onSave, onCancel }: { item: WishlistItem; onSave: (item: WishlistItem) => void; onCancel: () => void }) {
  const [name, setName]   = useState(item.name);
  const [price, setPrice] = useState(item.price != null ? String(item.price) : "");
  const [url, setUrl]     = useState(item.url);

  function save() {
    if (!name.trim()) return;
    onSave({ ...item, name: name.trim(), price: price ? parseFloat(price.replace(",", ".")) : null, url: url.trim() });
  }

  return (
    <li className="wish-item edit-row">
      <div className="wish-edit-grid">
        <input className="form-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bezeichnung" />
        <input className="form-input" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Preis (€)" />
        <input className="form-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (optional)" style={{ gridColumn: "1 / -1" }} />
      </div>
      <div className="wish-edit-actions">
        <button className="btn btn-primary btn-sm" onClick={save}>Speichern</button>
        <button className="btn btn-ghost btn-sm" style={{ borderColor: "var(--border)", color: "var(--text)" }} onClick={onCancel}>Abbrechen</button>
      </div>
    </li>
  );
}

// ── Category items view ───────────────────────────────────────────────────────
function CategoryView({ category, onUpdateItems }: { category: WishlistCategory; onUpdateItems: (items: WishlistItem[]) => void }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showBought, setShowBought] = useState(true);
  const dragIndex = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const items = category.items;
  const openItems  = items.filter((i) => !i.bought);
  const boughtItems = items.filter((i) => i.bought);

  const totalOpen = openItems.reduce((s, i) => s + (i.price ?? 0), 0);
  const boughtSum = boughtItems.reduce((s, i) => s + (i.price ?? 0), 0);

  function addItem(item: WishlistItem) { onUpdateItems([item, ...openItems, ...boughtItems]); }
  function saveItem(updated: WishlistItem) { onUpdateItems(items.map((i) => i.id === updated.id ? updated : i)); setEditingId(null); }
  function deleteItem(id: string) { onUpdateItems(items.filter((i) => i.id !== id)); }
  function toggleItem(id: string) { onUpdateItems(items.map((i) => i.id === id ? { ...i, bought: !i.bought } : i)); }

  function onDragStart(index: number) { dragIndex.current = index; }
  function onDragOver(e: React.DragEvent, index: number) { e.preventDefault(); setDragOver(index); }
  function onDrop(dropIndex: number) {
    const from = dragIndex.current;
    if (from === null || from === dropIndex) { setDragOver(null); return; }
    const reordered = [...openItems];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(dropIndex, 0, moved);
    onUpdateItems([...reordered, ...boughtItems]);
    dragIndex.current = null; setDragOver(null);
  }
  function onDragEnd() { dragIndex.current = null; setDragOver(null); }

  return (
    <>
      <div className="wish-summary card">
        <div className="wish-stat"><span className="wish-stat-label">Noch zu kaufen</span><span className="wish-stat-value primary">{openItems.length} Artikel</span></div>
        <div className="wish-stat"><span className="wish-stat-label">Benötigtes Budget</span><span className="wish-stat-value danger">{totalOpen.toFixed(2)} €</span></div>
        <div className="wish-stat"><span className="wish-stat-label">Bereits ausgegeben</span><span className="wish-stat-value success">{boughtSum.toFixed(2)} €</span></div>
        <div className="wish-stat"><span className="wish-stat-label">Gesamt</span><span className="wish-stat-value muted">{(totalOpen + boughtSum).toFixed(2)} €</span></div>
      </div>

      <AddForm onAdd={addItem} />

      <div className="wish-list card">
        {openItems.length === 0 ? <p className="empty-hint">Keine offenen Wünsche.</p> : (
          <>
            <p className="wish-drag-hint">↕ Ziehen zum Sortieren — oben = höchste Priorität</p>
            <ul className="wish-items">
              {openItems.map((item, index) =>
                editingId === item.id
                  ? <EditRow key={item.id} item={item} onSave={saveItem} onCancel={() => setEditingId(null)} />
                  : <WishRow key={item.id} item={item} index={index} isDragOver={dragOver === index}
                      onToggle={() => toggleItem(item.id)} onEdit={() => setEditingId(item.id)}
                      onDelete={() => { if (confirm(`"${item.name}" löschen?`)) deleteItem(item.id); }}
                      onDragStart={() => onDragStart(index)} onDragOver={(e) => onDragOver(e, index)}
                      onDrop={() => onDrop(index)} onDragEnd={onDragEnd} />
              )}
            </ul>
          </>
        )}
      </div>

      {boughtItems.length > 0 && (
        <div className="wish-list card">
          <button className="wish-bought-toggle" onClick={() => setShowBought((v) => !v)}>
            {showBought ? "▾" : "▸"} Gekauft ({boughtItems.length})
          </button>
          {showBought && (
            <ul className="wish-items">
              {boughtItems.map((item) =>
                editingId === item.id
                  ? <EditRow key={item.id} item={item} onSave={saveItem} onCancel={() => setEditingId(null)} />
                  : <WishRow key={item.id} item={item} index={-1} isDragOver={false}
                      onToggle={() => toggleItem(item.id)} onEdit={() => setEditingId(item.id)}
                      onDelete={() => { if (confirm(`"${item.name}" löschen?`)) deleteItem(item.id); }} />
              )}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function WishlistView({ categories, onUpdate }: Props) {
  const [selectedId, setSelectedId] = useState<string>(() => categories[0]?.id ?? "");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");

  const selected = categories.find((c) => c.id === selectedId) ?? categories[0];

  function addCategory() {
    const cat: WishlistCategory = { id: newId(), name: "Neue Liste", items: [], createdAt: new Date().toISOString() };
    onUpdate([...categories, cat]);
    setSelectedId(cat.id);
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
  }

  function deleteCategory(id: string) {
    if (!confirm(`Liste "${categories.find(c => c.id === id)?.name}" löschen?`)) return;
    const next = categories.filter((c) => c.id !== id);
    onUpdate(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? "");
  }

  function commitCatRename(id: string) {
    const name = editCatName.trim();
    if (name) onUpdate(categories.map((c) => c.id === id ? { ...c, name } : c));
    setEditingCatId(null);
  }

  function updateItems(categoryId: string, items: WishlistItem[]) {
    onUpdate(categories.map((c) => c.id === categoryId ? { ...c, items } : c));
  }

  if (categories.length === 0) return <div className="wishlist-page"><p className="empty-hint">Keine Listen vorhanden.</p></div>;

  return (
    <div className="wishlist-page">
      {/* Category tabs */}
      <div className="wish-cat-bar">
        {categories.map((cat) => (
          <div key={cat.id} className={`wish-cat-tab ${cat.id === selected?.id ? "active" : ""}`}>
            {editingCatId === cat.id ? (
              <input
                className="wish-cat-input"
                value={editCatName}
                autoFocus
                onChange={(e) => setEditCatName(e.target.value)}
                onBlur={() => commitCatRename(cat.id)}
                onKeyDown={(e) => { if (e.key === "Enter") commitCatRename(cat.id); if (e.key === "Escape") setEditingCatId(null); }}
              />
            ) : (
              <span
                className="wish-cat-name"
                onClick={() => setSelectedId(cat.id)}
                onDoubleClick={() => { setEditingCatId(cat.id); setEditCatName(cat.name); }}
                title="Klicken zum Wechseln · Doppelklick zum Umbenennen"
              >
                {cat.name}
                {cat.items.filter(i => !i.bought).length > 0 && (
                  <span className="wish-cat-badge">{cat.items.filter(i => !i.bought).length}</span>
                )}
              </span>
            )}
            {categories.length > 1 && (
              <button className="wish-cat-delete" onClick={() => deleteCategory(cat.id)} title="Liste löschen">✕</button>
            )}
          </div>
        ))}
        <button className="wish-cat-add" onClick={addCategory} title="Neue Liste">+ Liste</button>
      </div>

      {selected && <CategoryView key={selected.id} category={selected} onUpdateItems={(items) => updateItems(selected.id, items)} />}
    </div>
  );
}
