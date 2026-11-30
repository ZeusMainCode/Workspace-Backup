import { useState } from "react";
import type { WorkEntry, AppSettings } from "../types";
import { calcHours, fmtHours, todayISO } from "../utils";

interface Props {
  settings: AppSettings;
  entries: WorkEntry[];
  onSave: (entry: WorkEntry) => void;
  onDelete: (date: string) => void;
  prefillDate?: string;
  isModal?: boolean;
}

function valuesFor(date: string, entries: WorkEntry[]) {
  const existing = entries.find((e) => e.date === date);
  if (existing) return { start: existing.start, end: existing.end, pauseMin: String(existing.pauseMin) };
  const last = [...entries].sort((a, b) => b.date.localeCompare(a.date))[0];
  return { start: last?.start ?? "", end: last?.end ?? "", pauseMin: last ? String(last.pauseMin) : "0" };
}

/** Remount with `key={date}` to open the form for a different date. */
export default function EntryForm({ settings, entries, onSave, onDelete, prefillDate, isModal }: Props) {
  const [date, setDate] = useState(prefillDate ?? todayISO());
  const [initial] = useState(() => valuesFor(prefillDate ?? todayISO(), entries));
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [pauseMin, setPauseMin] = useState(initial.pauseMin);
  const [error, setError] = useState("");

  // Load existing entry for the new date; fall back to last entry's times for new dates
  function changeDate(next: string) {
    const v = valuesFor(next, entries);
    setDate(next);
    setStart(v.start);
    setEnd(v.end);
    setPauseMin(v.pauseMin);
    setError("");
  }

  const hours = (() => {
    try {
      if (!start || !end) return null;
      const h = calcHours(start, end, Number(pauseMin) || 0);
      return h > 0 ? h : null;
    } catch {
      return null;
    }
  })();

  const earnings = hours != null ? hours * settings.hourlyRate : null;
  const existingEntry = entries.find((e) => e.date === date);

  function handleSave() {
    setError("");
    if (!date.match(/^\d{4}-\d{2}-\d{2}$/)) {
      setError("Datum muss im Format JJJJ-MM-TT sein.");
      return;
    }
    if (!start || !end) {
      setError("Bitte Arbeitszeit eingeben.");
      return;
    }
    if (hours == null || hours <= 0) {
      setError("Arbeitszeit muss positiv sein.");
      return;
    }
    onSave({
      date,
      start,
      end,
      pauseMin: Number(pauseMin) || 0,
      hours: Math.round(hours * 1000) / 1000,
      earnings: Math.round(hours * settings.hourlyRate * 100) / 100,
    });
  }

  const recentEntries = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);

  return (
    <div className={isModal ? undefined : "entry-layout"}>
      <div className={isModal ? undefined : "entry-form card"}>
        <h2 className="section-title">Arbeitseintrag</h2>

        <div className="form-grid">
          <label className="form-label">
            Datum
            <input
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => changeDate(e.target.value)}
            />
          </label>

          <label className="form-label">
            Arbeitsbeginn
            <input
              type="time"
              className="form-input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>

          <label className="form-label">
            Arbeitsende
            <input
              type="time"
              className="form-input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>

          <label className="form-label">
            Pause (Minuten)
            <input
              type="number"
              className="form-input"
              min="0"
              value={pauseMin}
              onChange={(e) => setPauseMin(e.target.value)}
            />
          </label>
        </div>

        {error && <p className="form-error">{error}</p>}

        <div className="calc-result">
          <div className="calc-item">
            <span className="calc-label">Arbeitsstunden</span>
            <span className="calc-value primary">
              {hours != null ? fmtHours(hours) : "–"}
            </span>
          </div>
          <div className="calc-item">
            <span className="calc-label">Verdienst</span>
            <span className="calc-value success">
              {earnings != null ? `${earnings.toFixed(2)} €` : "–"}
            </span>
          </div>
          <div className="calc-item">
            <span className="calc-label">Stundenlohn</span>
            <span className="calc-value muted">{settings.hourlyRate.toFixed(2)} €/h</span>
          </div>
        </div>

        <div className="form-actions">
          <button className="btn btn-primary" onClick={handleSave}>
            {existingEntry ? "Aktualisieren" : "Speichern"}
          </button>
          {existingEntry && (
            <button
              className="btn btn-danger"
              onClick={() => {
                if (confirm(`Eintrag vom ${date} löschen?`)) onDelete(date);
              }}
            >
              Löschen
            </button>
          )}
        </div>
      </div>

      {!isModal && <div className="recent-panel card">
        <h3 className="section-title">Letzte Einträge</h3>
        {recentEntries.length === 0 ? (
          <p className="empty-hint">Noch keine Einträge.</p>
        ) : (
          <table className="recent-table">
            <thead>
              <tr>
                <th>Datum</th>
                <th>Stunden</th>
                <th>Verdienst</th>
              </tr>
            </thead>
            <tbody>
              {recentEntries.map((e) => (
                <tr
                  key={e.date}
                  className={`recent-row ${e.date === date ? "active" : ""}`}
                  onClick={() => changeDate(e.date)}
                >
                  <td>{e.date}</td>
                  <td>{fmtHours(e.hours)}</td>
                  <td>{e.earnings.toFixed(2)} €</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="hint">Klicken zum Bearbeiten</p>
      </div>}
    </div>
  );
}
