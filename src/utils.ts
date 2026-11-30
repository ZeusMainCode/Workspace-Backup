export const MONTHS_DE = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

export const WEEKDAYS_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
export const WEEKDAYS_LONG = [
  "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag",
];

export function parseTime(s: string): number {
  const clean = s.trim();
  if (clean.includes(":")) {
    const [h, m] = clean.split(":");
    return parseInt(h, 10) + parseInt(m, 10) / 60;
  }
  return parseFloat(clean.replace(",", "."));
}

export function calcHours(start: string, end: string, pauseMin: number): number {
  const h = parseTime(end) - parseTime(start) - pauseMin / 60;
  return h < 0 ? h + 24 : h;
}

export function fmtHours(h: number): string {
  const total = Math.round(h * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} h`;
}

/** Today's date as YYYY-MM-DD in the user's LOCAL time zone (not UTC). */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Returns a 6×7 grid of day numbers (0 = empty). Week starts on Monday. */
export function buildCalendarGrid(year: number, month: number): number[][] {
  const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (firstDay + 6) % 7; // shift so Monday = 0
  const cells: number[] = Array(offset).fill(0);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(0);
  const weeks: number[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
