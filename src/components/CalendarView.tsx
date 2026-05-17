import { useState } from "react";
import type { WorkEntry } from "../types";
import { MONTHS_DE, WEEKDAYS_SHORT, buildCalendarGrid, fmtHours, todayISO } from "../utils";

interface Props {
  entries: WorkEntry[];
  onDayClick: (date: string) => void;
}

export default function CalendarView({ entries, onDayClick }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const today = todayISO();
  const entryMap = new Map(entries.map((e) => [e.date, e]));
  const workedDates = new Set(entries.map((e) => e.date));

  const prefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const monthEntries = entries.filter((e) => e.date.startsWith(prefix));
  const monthHours = monthEntries.reduce((s, e) => s + e.hours, 0);
  const monthEarn = monthEntries.reduce((s, e) => s + e.earnings, 0);

  function nav(delta: number) {
    let m = month + delta;
    let y = year;
    if (m > 11) { m = 0; y++; }
    if (m < 0) { m = 11; y--; }
    setYear(y);
    setMonth(m);
  }

  function goToday() {
    setYear(now.getFullYear());
    setMonth(now.getMonth());
  }

  const weeks = buildCalendarGrid(year, month);

  return (
    <div className="calendar-view">
      <div className="month-nav card">
        <button className="btn btn-ghost" onClick={() => nav(-1)}>◀</button>
        <span className="month-title">{MONTHS_DE[month]} {year}</span>
        <button className="btn btn-ghost" onClick={() => nav(1)}>▶</button>
        <button className="btn btn-ghost today-btn" onClick={goToday}>Heute</button>
      </div>

      <div className="card calendar-card">
        <div className="cal-grid">
          {WEEKDAYS_SHORT.map((wd, i) => (
            <div key={wd} className={`cal-header ${i >= 5 ? "weekend" : ""}`}>{wd}</div>
          ))}

          {weeks.map((week, wi) =>
            week.map((day, di) => {
              if (day === 0) {
                return <div key={`empty-${wi}-${di}`} className="cal-cell empty" />;
              }
              const ds = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const isToday = ds === today;
              const isWorked = workedDates.has(ds);
              const isWeekend = di >= 5;
              const entry = entryMap.get(ds);

              let cellClass = "cal-cell";
              if (isToday) cellClass += " today";
              else if (isWorked) cellClass += " worked";
              else if (isWeekend) cellClass += " weekend-cell";

              return (
                <div
                  key={ds}
                  className={cellClass}
                  onClick={() => onDayClick(ds)}
                  title={entry ? `${fmtHours(entry.hours)} – ${entry.earnings.toFixed(2)} €` : ds}
                >
                  <span className="cal-day-num">{day}</span>
                  {entry && (
                    <div className="cal-entry-info">
                      <span className="cal-hours">{fmtHours(entry.hours)}</span>
                      <span className="cal-earn">{entry.earnings.toFixed(2)} €</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="cal-legend">
          <div className="legend-item"><span className="legend-dot worked" /> Gearbeitet</div>
          <div className="legend-item"><span className="legend-dot today" /> Heute</div>
          <div className="legend-item"><span className="legend-dot weekend-cell" /> Wochenende</div>
        </div>

        <div className="cal-month-summary">
          <span>Monat gesamt: <strong className="primary">{fmtHours(monthHours)}</strong></span>
          <span>Verdienst: <strong className="success">{monthEarn.toFixed(2)} €</strong></span>
        </div>
      </div>
    </div>
  );
}
