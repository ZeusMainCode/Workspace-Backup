import { useState } from "react";
import type { WorkEntry, AppSettings } from "../types";
import { MONTHS_DE, WEEKDAYS_LONG, fmtHours } from "../utils";

interface Props {
  settings: AppSettings;
  entries: WorkEntry[];
  onEdit: (date: string) => void;
  onDelete: (date: string) => void;
}

function navMonth(year: number, month: number, delta: number) {
  let m = month + delta;
  let y = year;
  if (m > 11) { m = 0; y++; }
  if (m < 0) { m = 11; y--; }
  return { year: y, month: m };
}

export default function TableView({ settings, entries, onEdit, onDelete }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const prefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const monthEntries = entries
    .filter((e) => e.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalHours = monthEntries.reduce((s, e) => s + e.hours, 0);
  const totalEarn = monthEntries.reduce((s, e) => s + e.earnings, 0);
  const pct = settings.minijobLimit > 0 ? (totalEarn / settings.minijobLimit) * 100 : 0;

  function nav(delta: number) {
    const next = navMonth(year, month, delta);
    setYear(next.year);
    setMonth(next.month);
  }

  return (
    <div className="table-view">
      <div className="month-nav card">
        <button className="btn btn-ghost" onClick={() => nav(-1)}>◀</button>
        <span className="month-title">{MONTHS_DE[month]} {year}</span>
        <button className="btn btn-ghost" onClick={() => nav(1)}>▶</button>
      </div>

      <div className="card table-card">
        {monthEntries.length === 0 ? (
          <p className="empty-hint">Keine Einträge für {MONTHS_DE[month]} {year}.</p>
        ) : (
          <div className="table-scroll">
            <table className="work-table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Wochentag</th>
                  <th>Beginn</th>
                  <th>Ende</th>
                  <th>Pause</th>
                  <th>Stunden</th>
                  <th>Verdienst</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {monthEntries.map((e) => {
                  const d = new Date(e.date + "T00:00:00");
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  return (
                    <tr key={e.date} className={isWeekend ? "weekend-row" : ""}>
                      <td>{e.date}</td>
                      <td>{WEEKDAYS_LONG[d.getDay() === 0 ? 6 : d.getDay() - 1]}</td>
                      <td>{e.start}</td>
                      <td>{e.end}</td>
                      <td>{e.pauseMin} min</td>
                      <td className="mono">{fmtHours(e.hours)}</td>
                      <td className="mono earn">{e.earnings.toFixed(2)} €</td>
                      <td className="row-actions">
                        <button className="btn-icon" title="Bearbeiten" onClick={() => onEdit(e.date)}>✏️</button>
                        <button
                          className="btn-icon danger"
                          title="Löschen"
                          onClick={() => {
                            if (confirm(`Eintrag vom ${e.date} löschen?`)) onDelete(e.date);
                          }}
                        >🗑️</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-summary">
          <div className="summary-item">
            <span className="summary-label">Gesamtstunden</span>
            <span className="summary-value primary">{fmtHours(totalHours)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Gesamtverdienst</span>
            <span className="summary-value success">{totalEarn.toFixed(2)} €</span>
          </div>
          <div className="summary-item limit-item">
            <span className="summary-label">Minijob-Grenze</span>
            <div className="limit-bar-wrap">
              <div className="limit-bar">
                <div
                  className={`limit-fill ${pct > 100 ? "over" : pct > 85 ? "warn" : "ok"}`}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
              <span className={`limit-text ${pct > 100 ? "over" : pct > 85 ? "warn" : "ok"}`}>
                {totalEarn.toFixed(2)} / {settings.minijobLimit.toFixed(2)} € ({pct.toFixed(0)} %)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
