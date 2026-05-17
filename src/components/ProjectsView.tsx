import { useState } from "react";
import type { Project, ProjectTask, ProjectLink } from "../types";

const ACCENT_COLORS = [
  "#1976D2", "#7B1FA2", "#388E3C", "#E64A19",
  "#00838F", "#F57F17", "#C62828", "#37474F",
];

interface Props {
  projects: Project[];
  onSave: (project: Project) => void;
  onDelete: (id: string) => void;
}

// ── Helper ────────────────────────────────────────────────────────────────────
function newId() { return crypto.randomUUID(); }

function calcProgress(tasks: ProjectTask[]) {
  if (tasks.length === 0) return null;
  const done = tasks.filter((t) => t.done).length;
  return { done, total: tasks.length, pct: Math.round((done / tasks.length) * 100) };
}

// ── Project Card ──────────────────────────────────────────────────────────────
function ProjectCard({ project, onClick }: { project: Project; onClick: () => void }) {
  const progress = calcProgress(project.tasks);
  const thumb = project.imagePaths[0];

  return (
    <div className="project-card" style={{ "--accent": project.color } as React.CSSProperties} onClick={onClick}>
      {thumb && (
        <div className="project-card-img">
          <img src={thumb} alt="" onError={(e) => (e.currentTarget.style.display = "none")} />
        </div>
      )}
      <div className="project-card-body">
        <div className="project-card-accent" />
        <h3 className="project-card-name">{project.name}</h3>
        {project.description && (
          <p className="project-card-desc">{project.description}</p>
        )}
        {progress && (
          <div className="project-card-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progress.pct}%`, background: project.color }} />
            </div>
            <span className="progress-label">{progress.done}/{progress.total} Aufgaben · {progress.pct}%</span>
          </div>
        )}
        {project.tasks.length === 0 && (
          <span className="project-card-no-tasks">Noch keine Aufgaben</span>
        )}
      </div>
    </div>
  );
}

// ── Project Detail ────────────────────────────────────────────────────────────
function ProjectDetail({
  project: initial,
  onBack,
  onSave,
  onDelete,
}: {
  project: Project;
  onBack: () => void;
  onSave: (p: Project) => void;
  onDelete: (id: string) => void;
}) {
  const [p, setP] = useState<Project>(initial);
  const [newTask, setNewTask] = useState("");
  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newImagePath, setNewImagePath] = useState("");

  function update(patch: Partial<Project>) {
    const next = { ...p, ...patch };
    setP(next);
    onSave(next);
  }

  // Tasks
  function addTask() {
    const text = newTask.trim();
    if (!text) return;
    update({ tasks: [...p.tasks, { id: newId(), text, done: false }] });
    setNewTask("");
  }

  function toggleTask(id: string) {
    update({ tasks: p.tasks.map((t) => t.id === id ? { ...t, done: !t.done } : t) });
  }

  function deleteTask(id: string) {
    update({ tasks: p.tasks.filter((t) => t.id !== id) });
  }

  // Links
  function addLink() {
    const title = newLinkTitle.trim();
    const url = newLinkUrl.trim();
    if (!url) return;
    update({ links: [...p.links, { id: newId(), title: title || url, url }] });
    setNewLinkTitle("");
    setNewLinkUrl("");
  }

  function deleteLink(id: string) {
    update({ links: p.links.filter((l) => l.id !== id) });
  }

  // Images
  function addImage() {
    const path = newImagePath.trim();
    if (!path) return;
    update({ imagePaths: [...p.imagePaths, path] });
    setNewImagePath("");
  }

  function removeImage(path: string) {
    update({ imagePaths: p.imagePaths.filter((ip) => ip !== path) });
  }

  const progress = calcProgress(p.tasks);

  return (
    <div className="project-detail">
      {/* Header bar */}
      <div className="detail-topbar">
        <button className="btn btn-ghost detail-back" onClick={onBack}>← Projekte</button>
        <button
          className="btn btn-danger btn-sm"
          onClick={() => { if (confirm(`Projekt "${p.name}" löschen?`)) { onDelete(p.id); onBack(); } }}
        >
          Projekt löschen
        </button>
      </div>

      {/* Name + color */}
      <div className="detail-header" style={{ borderLeftColor: p.color }}>
        <input
          className="detail-name-input"
          value={p.name}
          onChange={(e) => update({ name: e.target.value })}
          placeholder="Projektname"
        />
        <div className="color-picker">
          {ACCENT_COLORS.map((c) => (
            <button
              key={c}
              className={`color-dot ${p.color === c ? "selected" : ""}`}
              style={{ background: c }}
              onClick={() => update({ color: c })}
              title={c}
            />
          ))}
        </div>
      </div>

      {/* Progress */}
      {progress && (
        <div className="detail-progress card">
          <div className="detail-progress-bar">
            <div className="progress-fill" style={{ width: `${progress.pct}%`, background: p.color }} />
          </div>
          <span className="detail-progress-label">
            <strong style={{ color: p.color }}>{progress.pct}%</strong> abgeschlossen
            &nbsp;·&nbsp; {progress.done} von {progress.total} Aufgaben erledigt
          </span>
        </div>
      )}

      <div className="detail-grid">
        {/* Left column */}
        <div className="detail-col">
          {/* Description */}
          <section className="detail-section card">
            <h4 className="detail-section-title">📝 Beschreibung</h4>
            <textarea
              className="detail-textarea form-input"
              value={p.description}
              onChange={(e) => update({ description: e.target.value })}
              placeholder="Kurze Projektbeschreibung…"
              rows={4}
            />
          </section>

          {/* Images */}
          <section className="detail-section card">
            <h4 className="detail-section-title">🖼 Bilder</h4>
            <p className="hint" style={{ marginBottom: "0.6rem" }}>
              Bilder in <code>public/project-images/</code> ablegen, dann Pfad eingeben.
            </p>
            <div className="image-input-row">
              <input
                className="form-input"
                placeholder="/project-images/dateiname.jpg"
                value={newImagePath}
                onChange={(e) => setNewImagePath(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addImage()}
              />
              <button className="btn btn-primary" onClick={addImage}>Hinzufügen</button>
            </div>
            {p.imagePaths.length > 0 && (
              <div className="image-gallery">
                {p.imagePaths.map((path) => (
                  <div key={path} className="image-thumb-wrap">
                    <img
                      src={path}
                      alt={path}
                      className="image-thumb"
                      onError={(e) => {
                        (e.currentTarget.parentElement as HTMLElement).classList.add("broken");
                      }}
                    />
                    <div className="image-thumb-overlay">
                      <span className="image-path-label">{path}</span>
                      <button className="btn-icon danger" onClick={() => removeImage(path)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="detail-col">
          {/* Tasks */}
          <section className="detail-section card">
            <h4 className="detail-section-title">✅ Aufgaben</h4>
            <div className="task-input-row">
              <input
                className="form-input"
                placeholder="Neue Aufgabe…"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTask()}
              />
              <button className="btn btn-primary" onClick={addTask}>+</button>
            </div>
            {p.tasks.length === 0 ? (
              <p className="empty-hint">Noch keine Aufgaben.</p>
            ) : (
              <ul className="task-list">
                {p.tasks.map((t) => (
                  <li key={t.id} className={`task-item ${t.done ? "done" : ""}`}>
                    <button
                      className={`todo-check ${t.done ? "checked" : ""}`}
                      onClick={() => toggleTask(t.id)}
                      style={t.done ? { background: p.color, borderColor: p.color } : {}}
                    >
                      {t.done ? "✓" : ""}
                    </button>
                    <span className="task-text">{t.text}</span>
                    <button className="btn-icon danger" onClick={() => deleteTask(t.id)}>✕</button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Links */}
          <section className="detail-section card">
            <h4 className="detail-section-title">🔗 Wichtige Links</h4>
            <div className="link-input-grid">
              <input
                className="form-input"
                placeholder="Bezeichnung (optional)"
                value={newLinkTitle}
                onChange={(e) => setNewLinkTitle(e.target.value)}
              />
              <input
                className="form-input"
                placeholder="https://…"
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addLink()}
              />
              <button className="btn btn-primary link-add-btn" onClick={addLink}>Hinzufügen</button>
            </div>
            {p.links.length === 0 ? (
              <p className="empty-hint">Noch keine Links.</p>
            ) : (
              <ul className="link-list">
                {p.links.map((l) => (
                  <li key={l.id} className="link-item">
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="link-anchor">
                      <span className="link-icon">🔗</span>
                      <span className="link-title">{l.title}</span>
                    </a>
                    <button className="btn-icon danger" onClick={() => deleteLink(l.id)}>✕</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

// ── Main View ────────────────────────────────────────────────────────────────
export default function ProjectsView({ projects, onSave, onDelete }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function createProject() {
    const p: Project = {
      id: newId(),
      name: "Neues Projekt",
      description: "",
      color: ACCENT_COLORS[0],
      imagePaths: [],
      tasks: [],
      links: [],
      createdAt: new Date().toISOString(),
    };
    onSave(p);
    setSelectedId(p.id);
  }

  const selected = projects.find((p) => p.id === selectedId);

  if (selected) {
    return (
      <ProjectDetail
        project={selected}
        onBack={() => setSelectedId(null)}
        onSave={onSave}
        onDelete={onDelete}
      />
    );
  }

  return (
    <div className="projects-list-page">
      <div className="projects-list-header">
        <h2 className="section-title">Projekte</h2>
        <button className="btn btn-primary" onClick={createProject}>+ Neues Projekt</button>
      </div>

      {projects.length === 0 ? (
        <div className="projects-empty card">
          <p>Noch keine Projekte. Erstelle dein erstes!</p>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} onClick={() => setSelectedId(p.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
