import { useState, useRef } from "react";
import type { BucketlistItem, BucketlistCategory, BucketlistLink } from "../types";

function newId() { return crypto.randomUUID(); }

// ── Item Modal ────────────────────────────────────────────────────────────────
function ItemModal({ item, onSave, onClose }: {
  item?: BucketlistItem;
  onSave: (item: BucketlistItem) => void;
  onClose: () => void;
}) {
  const [headline,     setHeadline]     = useState(item?.headline     ?? "");
  const [description,  setDescription]  = useState(item?.description  ?? "");
  const [done,         setDone]         = useState(item?.done         ?? false);
  const [links,        setLinks]        = useState<BucketlistLink[]>(item?.links      ?? []);
  const [imagePaths,   setImagePaths]   = useState<string[]>(item?.imagePaths ?? []);
  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [newLinkUrl,   setNewLinkUrl]   = useState("");
  const [newImagePath, setNewImagePath] = useState("");
  const [err,          setErr]          = useState("");

  function save() {
    if (!headline.trim()) { setErr("Headline ist erforderlich."); return; }
    onSave({ id: item?.id ?? newId(), headline: headline.trim(), description: description.trim(), done, links, imagePaths, createdAt: item?.createdAt ?? new Date().toISOString() });
    onClose();
  }

  function addLink() {
    const url = newLinkUrl.trim();
    if (!url) return;
    setLinks([...links, { id: newId(), title: newLinkTitle.trim() || url, url }]);
    setNewLinkTitle(""); setNewLinkUrl("");
  }

  function addImage() {
    const path = newImagePath.trim();
    if (!path) return;
    setImagePaths([...imagePaths, path]);
    setNewImagePath("");
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal bucket-modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">{item ? "Bearbeiten" : "Neues Ziel"}</h2>

        <label className="form-label">
          Headline *
          <input className="form-input" value={headline} onChange={(e) => setHeadline(e.target.value)}
            placeholder="Was möchtest du erleben?" autoFocus />
        </label>

        <label className="form-label" style={{ marginTop: "0.75rem" }}>
          Beschreibung
          <textarea className="form-input detail-textarea" value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details, Notizen, Träume…" rows={3} />
        </label>

        <label className="settings-section-row" style={{ marginTop: "0.75rem", cursor: "pointer" }}>
          <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />
          <span>Bereits erlebt ✓</span>
        </label>

        {/* Images */}
        <div style={{ marginTop: "0.75rem" }}>
          <p className="form-label" style={{ marginBottom: "0.4rem" }}>🖼 Bilder</p>
          <div className="bucket-field-row">
            <input className="form-input" placeholder="/project-images/foto.jpg"
              value={newImagePath} onChange={(e) => setNewImagePath(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addImage()} />
            <button className="btn btn-primary" onClick={addImage}>+</button>
          </div>
          {imagePaths.length > 0 && (
            <div className="bucket-tag-list">
              {imagePaths.map((p) => (
                <span key={p} className="bucket-tag">
                  {p.split("/").pop()}
                  <button onClick={() => setImagePaths(imagePaths.filter((ip) => ip !== p))}>✕</button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Links */}
        <div style={{ marginTop: "0.75rem" }}>
          <p className="form-label" style={{ marginBottom: "0.4rem" }}>🔗 Links</p>
          <div className="link-input-grid">
            <input className="form-input" placeholder="Bezeichnung (optional)"
              value={newLinkTitle} onChange={(e) => setNewLinkTitle(e.target.value)} />
            <input className="form-input" placeholder="https://…"
              value={newLinkUrl} onChange={(e) => setNewLinkUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addLink()} />
            <button className="btn btn-primary link-add-btn" onClick={addLink}>+</button>
          </div>
          {links.length > 0 && (
            <ul className="link-list" style={{ marginTop: "0.5rem" }}>
              {links.map((l) => (
                <li key={l.id} className="link-item">
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="link-anchor">
                    <span className="link-icon">🔗</span><span className="link-title">{l.title}</span>
                  </a>
                  <button className="btn-icon danger" onClick={() => setLinks(links.filter((ll) => ll.id !== l.id))}>✕</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {err && <p className="form-error">{err}</p>}
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={save}>Speichern</button>
          <button className="btn btn-ghost" onClick={onClose}>Abbrechen</button>
        </div>
      </div>
    </div>
  );
}

// ── Item Card ─────────────────────────────────────────────────────────────────
function BucketCard({ item, isDragOver, onEdit, onDelete, onToggleDone, onDragStart, onDragOver, onDrop, onDragEnd }: {
  item: BucketlistItem; isDragOver: boolean;
  onEdit: () => void; onDelete: () => void; onToggleDone: () => void;
  onDragStart: () => void; onDragOver: (e: React.DragEvent) => void; onDrop: () => void; onDragEnd: () => void;
}) {
  const thumb = item.imagePaths[0];
  return (
    <div className={`bucket-card ${item.done ? "done" : ""} ${isDragOver ? "drag-over" : ""}`}
      draggable onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={onDragEnd}>
      {thumb && (
        <div className="bucket-card-img">
          <img src={thumb} alt="" onError={(e) => (e.currentTarget.style.display = "none")} />
        </div>
      )}
      <div className="bucket-card-body">
        <div className="bucket-card-top">
          <button className={`wish-check ${item.done ? "checked" : ""}`} onClick={onToggleDone}
            title={item.done ? "Als offen markieren" : "Als erlebt markieren"}>
            {item.done ? "✓" : ""}
          </button>
          <h3 className={`bucket-card-headline ${item.done ? "done" : ""}`}>{item.headline}</h3>
          <div className="bucket-card-actions">
            <button className="btn-icon" onClick={onEdit} title="Bearbeiten">✏️</button>
            <button className="btn-icon danger" onClick={onDelete} title="Löschen">🗑️</button>
          </div>
        </div>
        {item.description && <p className="bucket-card-desc">{item.description}</p>}
        {item.links.length > 0 && (
          <div className="bucket-card-links">
            {item.links.map((l) => (
              <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="bucket-card-link"
                onClick={(e) => e.stopPropagation()}>🔗 {l.title}</a>
            ))}
          </div>
        )}
        <span className="drag-handle bucket-drag-hint" title="Ziehen zum Sortieren">⠿</span>
      </div>
    </div>
  );
}

// ── Category view ─────────────────────────────────────────────────────────────
function CategoryView({ category, onUpdateItems }: { category: BucketlistCategory; onUpdateItems: (items: BucketlistItem[]) => void }) {
  const [modalItem, setModalItem] = useState<BucketlistItem | "new" | null>(null);
  const dragIndex = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const items = category.items;

  function saveItem(item: BucketlistItem) {
    const exists = items.some((i) => i.id === item.id);
    onUpdateItems(exists ? items.map((i) => i.id === item.id ? item : i) : [...items, item]);
  }

  function onDragStart(index: number) { dragIndex.current = index; }
  function onDragOver(e: React.DragEvent, index: number) { e.preventDefault(); setDragOver(index); }
  function onDrop(dropIndex: number) {
    const from = dragIndex.current;
    if (from === null || from === dropIndex) { setDragOver(null); return; }
    const reordered = [...items];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(dropIndex, 0, moved);
    onUpdateItems(reordered);
    dragIndex.current = null; setDragOver(null);
  }
  function onDragEnd() { dragIndex.current = null; setDragOver(null); }

  const doneCount = items.filter((i) => i.done).length;

  return (
    <>
      <div className="bucket-toolbar">
        <span className="bucket-stats">{items.length - doneCount} offen · {doneCount} erlebt</span>
        <button className="btn btn-primary" onClick={() => setModalItem("new")}>+ Add</button>
      </div>

      {items.length === 0 ? (
        <div className="card" style={{ padding: "2rem", textAlign: "center" }}>
          <p className="empty-hint">Noch keine Ziele. Klicke "+ Add" um loszulegen!</p>
        </div>
      ) : (
        <div className="bucket-grid">
          {items.map((item, index) => (
            <BucketCard key={item.id} item={item} isDragOver={dragOver === index}
              onEdit={() => setModalItem(item)}
              onDelete={() => { if (confirm(`"${item.headline}" löschen?`)) onUpdateItems(items.filter((i) => i.id !== item.id)); }}
              onToggleDone={() => onUpdateItems(items.map((i) => i.id === item.id ? { ...i, done: !i.done } : i))}
              onDragStart={() => onDragStart(index)}
              onDragOver={(e) => onDragOver(e, index)}
              onDrop={() => onDrop(index)}
              onDragEnd={onDragEnd}
            />
          ))}
        </div>
      )}

      {modalItem !== null && (
        <ItemModal item={modalItem === "new" ? undefined : modalItem} onSave={saveItem} onClose={() => setModalItem(null)} />
      )}
    </>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function BucketlistView({ categories, onUpdate }: {
  categories: BucketlistCategory[];
  onUpdate: (categories: BucketlistCategory[]) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(() => categories[0]?.id ?? "");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");

  const selected = categories.find((c) => c.id === selectedId) ?? categories[0];

  function addCategory() {
    const cat: BucketlistCategory = { id: newId(), name: "Neue Liste", items: [], createdAt: new Date().toISOString() };
    onUpdate([...categories, cat]);
    setSelectedId(cat.id);
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
  }

  function deleteCategory(id: string) {
    if (!confirm(`Liste "${categories.find((c) => c.id === id)?.name}" löschen?`)) return;
    const next = categories.filter((c) => c.id !== id);
    onUpdate(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? "");
  }

  function commitCatRename(id: string) {
    const name = editCatName.trim();
    if (name) onUpdate(categories.map((c) => c.id === id ? { ...c, name } : c));
    setEditingCatId(null);
  }

  function updateItems(categoryId: string, items: BucketlistItem[]) {
    onUpdate(categories.map((c) => c.id === categoryId ? { ...c, items } : c));
  }

  return (
    <div className="bucket-page">
      <div className="wish-cat-bar">
        {categories.map((cat) => (
          <div key={cat.id} className={`wish-cat-tab ${cat.id === selected?.id ? "active" : ""}`}>
            {editingCatId === cat.id ? (
              <input className="wish-cat-input" value={editCatName} autoFocus
                onChange={(e) => setEditCatName(e.target.value)}
                onBlur={() => commitCatRename(cat.id)}
                onKeyDown={(e) => { if (e.key === "Enter") commitCatRename(cat.id); if (e.key === "Escape") setEditingCatId(null); }} />
            ) : (
              <span className="wish-cat-name" onClick={() => setSelectedId(cat.id)}
                onDoubleClick={() => { setEditingCatId(cat.id); setEditCatName(cat.name); }}
                title="Klicken zum Wechseln · Doppelklick zum Umbenennen">
                {cat.name}
                {cat.items.filter((i) => !i.done).length > 0 && (
                  <span className="wish-cat-badge">{cat.items.filter((i) => !i.done).length}</span>
                )}
              </span>
            )}
            {categories.length > 1 && (
              <button className="wish-cat-delete" onClick={() => deleteCategory(cat.id)} title="Liste löschen">✕</button>
            )}
          </div>
        ))}
        <button className="wish-cat-add" onClick={addCategory}>+ Liste</button>
      </div>

      {selected && (
        <CategoryView key={selected.id} category={selected} onUpdateItems={(items) => updateItems(selected.id, items)} />
      )}

      {categories.length === 0 && (
        <div className="card" style={{ padding: "2rem", textAlign: "center" }}>
          <p className="empty-hint">Keine Listen vorhanden.</p>
          <button className="btn btn-primary" style={{ marginTop: "1rem" }} onClick={addCategory}>+ Erste Liste erstellen</button>
        </div>
      )}
    </div>
  );
}
