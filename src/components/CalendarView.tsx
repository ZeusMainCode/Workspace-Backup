import { useState } from "react";
import type { WorkEntry } from "../types";
import { MONTHS_DE, WEEKDAYS_SHORT, WEEKDAYS_LONG, buildCalendarGrid, fmtHours, todayISO } from "../utils";

interface Props {
  entries: WorkEntry[];
  onDayClick: (date: string) => void;
}

type CalView = "month" | "week";

function getMondayOf(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  const dow = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - dow);
  return d.toISOString().slice(0, 10);
}

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekLabel(monday: string): string {
  const sun = addDays(monday, 6);
  const [my, mm, md] = monday.split("-").map(Number);
  const [sy, sm, sd] = sun.split("-").map(Number);
  if (my === sy && mm === sm) return `${md}. – ${sd}. ${MONTHS_DE[mm - 1]} ${my}`;
  if (my === sy) return `${md}. ${MONTHS_DE[mm - 1]} – ${sd}. ${MONTHS_DE[sm - 1]} ${my}`;
  return `${md}. ${MONTHS_DE[mm - 1]} ${my} – ${sd}. ${MONTHS_DE[sm - 1]} ${sy}`;
}

export default function CalendarView({ entries, onDayClick }: Props) {
  const now = new Date();
  const [calView, setCalView] = useState<CalView>("month");

  // Month view state
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  // Week view state – anchor = ISO date of the current Monday
  const [monday, setMonday] = useState(() => getMondayOf(todayISO()));

  const today = todayISO();
  const entryMap = new Map(entries.map((e) => [e.date, e]));

  // ── Month helpers ─────────────────────────────────────────────────────────
  function navMonth(delta: number) {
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
    setMonday(getMondayOf(today));
  }

  const prefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  const monthEntries = entries.filter((e) => e.date.startsWith(prefix));
  const monthHours = monthEntries.reduce((s, e) => s + e.hours, 0);
  const monthEarn  = monthEntries.reduce((s, e) => s + e.earnings, 0);

  const weeks = buildCalendarGrid(year, month);

  // ── Week helpers ──────────────────────────────────────────────────────────
  function navWeek(delta: number) {
    setMonday((m) => addDays(m, delta * 7));
  }

  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekEntries = weekDates.map((d) => entryMap.get(d) ?? null);
  const weekHours = weekEntries.reduce((s, e) => s + (e?.hours ?? 0), 0);
  const weekEarn  = weekEntries.reduce((s, e) => s + (e?.earnings ?? 0), 0);

  // ── Shared nav label ──────────────────────────────────────────────────────
  const navLabel = calView === "month"
    ? `${MONTHS_DE[month]} ${year}`
    : weekLabel(monday);

  function navPrev() { calView === "month" ? navMonth(-1) : navWeek(-1); }
  function navNext() { calView === "month" ? navMonth(1)  : navWeek(1);  }

  return (
    <div className="calendar-view">
      {/* ── Nav bar ── */}
      <div className="month-nav card">
        <button className="btn btn-ghost" onClick={navPrev}>◀</button>
        <span className="month-title">{navLabel}</span>
        <button className="btn btn-ghost" onClick={navNext}>▶</button>
        <button className="btn btn-ghost today-btn" onClick={goToday}>Heute</button>
        <div className="cal-view-toggle">
          <button
            className={`cal-view-btn ${calView === "month" ? "active" : ""}`}
            onClick={() => setCalView("month")}
          >Monat</button>
          <button
            className={`cal-view-btn ${calView === "week" ? "active" : ""}`}
            onClick={() => setCalView("week")}
          >Woche</button>
        </div>
      </div>

      {/* ── Month view ── */}
      {calView === "month" && (
        <div className="card calendar-card">
          <div className="cal-grid">
            {WEEKDAYS_SHORT.map((wd, i) => (
              <div key={wd} className={`cal-header ${i >= 5 ? "weekend" : ""}`}>{wd}</div>
            ))}

            {weeks.map((week, wi) =>
              week.map((day, di) => {
                if (day === 0) return <div key={`empty-${wi}-${di}`} className="cal-cell empty" />;
                const ds = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const isToday   = ds === today;
                const isWorked  = entryMap.has(ds);
                const isWeekend = di >= 5;
                const entry = entryMap.get(ds);

                let cellClass = "cal-cell";
                if (isToday)        cellClass += " today";
                else if (isWorked)  cellClass += " worked";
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
      )}

      {/* ── Week view ── */}
      {calView === "week" && (
        <div className="card week-card">
          <div className="week-rows">
            {weekDates.map((ds, i) => {
              const entry     = weekEntries[i];
              const isToday   = ds === today;
              const isWeekend = i >= 5;
              const [, , dd]  = ds.split("-");

              let rowClass = "week-row";
              if (isToday)        rowClass += " today";
              else if (entry)     rowClass += " worked";
              else if (isWeekend) rowClass += " weekend-cell";

              return (
                <div key={ds} className={rowClass} onClick={() => onDayClick(ds)}>
                  <div className="week-row-label">
                    <span className="week-row-wd">{WEEKDAYS_LONG[i]}</span>
                    <span className="week-row-date">{parseInt(dd)}. {MONTHS_DE[parseInt(ds.split("-")[1]) - 1]}</span>
                  </div>

                  {entry ? (
                    <div className="week-row-entry">
                      <span className="week-entry-time">{entry.start} – {entry.end}</span>
                      {entry.pauseMin > 0 && (
                        <span className="week-entry-pause">{entry.pauseMin} min Pause</span>
                      )}
                      <span className="week-entry-hours">{fmtHours(entry.hours)}</span>
                      <span className="week-entry-earn">{entry.earnings.toFixed(2)} €</span>
                    </div>
                  ) : (
                    <span className="week-row-empty">Kein Eintrag</span>
                  )}

                  <span className="week-row-add">+</span>
                </div>
              );
            })}
          </div>

          <div className="cal-month-summary">
            <span>Woche gesamt: <strong className="primary">{fmtHours(weekHours)}</strong></span>
            <span>Verdienst: <strong className="success">{weekEarn.toFixed(2)} €</strong></span>
          </div>
        </div>
      )}
    </div>
  );
}
