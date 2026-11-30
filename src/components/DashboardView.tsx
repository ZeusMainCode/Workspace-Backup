import { useState, useEffect } from "react";

interface DashboardPrefs {
  name: string;
  plz: string;
  city: string;
  lat: number;
  lon: number;
}

interface WeatherData {
  temperature: number;
  icon: string;
  condition: string | null;
  windSpeed: number;
  humidity: number;
}

interface NewsArticle {
  sophoraId: string;
  title: string;
  shorttext?: string;
  date: string;
  detailsweb: string;
  teaserImage?: {
    imageVariants?: {
      "16x9-480"?: string;
      "16x9-960"?: string;
    };
  };
}

type NewsCategory = "inland" | "ausland" | "wirtschaft" | "sport";

const NEWS_CATS: { key: NewsCategory | ""; label: string }[] = [
  { key: "",          label: "Top" },
  { key: "inland",    label: "Deutschland" },
  { key: "ausland",   label: "Welt" },
  { key: "wirtschaft",label: "Wirtschaft" },
  { key: "sport",     label: "Sport" },
];

function dwdIcon(icon: string): string {
  if (icon.startsWith("clear"))           return "☀️";
  if (icon.startsWith("partly-cloudy"))   return "⛅";
  if (icon === "cloudy")                  return "☁️";
  if (icon === "fog")                     return "🌫️";
  if (icon === "wind")                    return "💨";
  if (icon === "rain")                    return "🌧️";
  if (icon === "sleet")                   return "🌨️";
  if (icon === "snow")                    return "❄️";
  if (icon === "hail")                    return "🌩️";
  if (icon === "thunderstorm")            return "⛈️";
  return "🌡️";
}

function dwdDesc(condition: string | null): string {
  switch (condition) {
    case "dry":         return "Trocken";
    case "fog":         return "Nebel";
    case "rain":        return "Regen";
    case "sleet":       return "Schneeregen";
    case "snow":        return "Schnee";
    case "hail":        return "Hagel";
    case "thunderstorm":return "Gewitter";
    default:            return "Aktuell";
  }
}

function greeting(name: string): string {
  const h = new Date().getHours();
  let salut: string;
  if      (h >= 5  && h < 11) salut = "Guten Morgen";
  else if (h >= 11 && h < 14) salut = "Guten Mittag";
  else if (h >= 14 && h < 18) salut = "Guten Nachmittag";
  else if (h >= 18 && h < 22) salut = "Guten Abend";
  else                         salut = "Gute Nacht";
  return `${salut}, ${name}!`;
}

const PREFS_KEY = "dashboard_prefs";

export default function DashboardView() {
  const [prefs, setPrefs] = useState<DashboardPrefs | null>(() => {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as DashboardPrefs) : null;
  });
  const [editing, setEditing] = useState(false);
  const [setupName, setSetupName] = useState("");
  const [setupPlz,  setSetupPlz]  = useState("");
  const [setupErr,  setSetupErr]  = useState("");
  const [setupBusy, setSetupBusy] = useState(false);

  // Results remember which prefs/category they belong to; "loading" is derived
  // from that instead of being set synchronously inside effects.
  const [weatherResult, setWeatherResult] = useState<{ prefs: DashboardPrefs; data: WeatherData | null } | null>(null);
  const weatherLoading = !!prefs && weatherResult?.prefs !== prefs;
  const weather = weatherLoading ? null : weatherResult?.data ?? null;

  const [newsCat, setNewsCat] = useState<NewsCategory | "">("");
  const [newsResult, setNewsResult] = useState<{ prefs: DashboardPrefs; cat: NewsCategory | ""; news: NewsArticle[]; error: string } | null>(null);
  const newsLoading = !!prefs && (newsResult?.prefs !== prefs || newsResult.cat !== newsCat);
  const news      = newsLoading ? [] : newsResult?.news ?? [];
  const newsError = newsLoading ? "" : newsResult?.error ?? "";

  useEffect(() => {
    if (!prefs) return;
    let cancelled = false;
    fetch(
      `https://api.brightsky.dev/current_weather?lat=${prefs.lat}&lon=${prefs.lon}`
    )
      .then((r) => r.json())
      .then((d) => {
        const w = d.weather;
        return {
          temperature: Math.round(w.temperature),
          icon:        w.icon ?? "",
          condition:   w.condition ?? null,
          windSpeed:   Math.round(w.wind_speed ?? 0),
          humidity:    w.relative_humidity ?? 0,
        } as WeatherData;
      })
      .catch(() => null)
      .then((data) => { if (!cancelled) setWeatherResult({ prefs, data }); });
    return () => { cancelled = true; };
  }, [prefs]);

  useEffect(() => {
    if (!prefs) return;
    let cancelled = false;
    const cat  = newsCat;
    const base = "https://www.tagesschau.de/api2u/news/";
    const url  = cat ? `${base}?ressort=${cat}` : base;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        const articles = (d.news ?? []) as NewsArticle[];
        const error = articles.length === 0 ? "Keine Artikel in der Antwort — API-Struktur evtl. geändert." : "";
        return { news: articles, error };
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : String(e);
        return { news: [] as NewsArticle[], error: `Fehler: ${msg}` };
      })
      .then((res) => { if (!cancelled) setNewsResult({ prefs, cat, ...res }); });
    return () => { cancelled = true; };
  }, [prefs, newsCat]);

  async function handleSetup() {
    if (!setupName.trim()) { setSetupErr("Bitte gib deinen Namen ein."); return; }
    if (!/^\d{5}$/.test(setupPlz.trim())) { setSetupErr("Bitte eine gültige 5-stellige PLZ eingeben."); return; }
    setSetupBusy(true);
    setSetupErr("");
    try {
      const res  = await fetch(
        `https://nominatim.openstreetmap.org/search?postalcode=${setupPlz.trim()}&country=DE&format=json&limit=1`,
        { headers: { "Accept-Language": "de" } }
      );
      const data = await res.json() as { lat: string; lon: string; display_name: string }[];
      if (!data.length) { setSetupErr("PLZ nicht gefunden. Bitte nochmal prüfen."); return; }
      const { lat, lon, display_name } = data[0];
      const city = display_name.split(",")[0].trim();
      const newPrefs: DashboardPrefs = {
        name: setupName.trim(),
        plz:  setupPlz.trim(),
        city,
        lat:  parseFloat(lat),
        lon:  parseFloat(lon),
      };
      localStorage.setItem(PREFS_KEY, JSON.stringify(newPrefs));
      setPrefs(newPrefs);
      setEditing(false);
    } catch {
      setSetupErr("Fehler beim Abrufen der Koordinaten. Bitte erneut versuchen.");
    } finally {
      setSetupBusy(false);
    }
  }

  function startEdit() {
    setSetupName(prefs?.name ?? "");
    setSetupPlz(prefs?.plz ?? "");
    setSetupErr("");
    setEditing(true);
  }

  if (!prefs || editing) {
    return (
      <div className="dashboard-setup">
        <div className="dashboard-setup-card card">
          <h2 className="dashboard-setup-title">
            {editing ? "Einstellungen bearbeiten" : "Willkommen auf dem Dashboard 👋"}
          </h2>
          {!editing && <p className="dashboard-setup-sub">Kurze Einrichtung – dauert 10 Sekunden.</p>}
          <label className="form-label">
            Dein Name
            <input
              className="form-input"
              value={setupName}
              onChange={(e) => setSetupName(e.target.value)}
              placeholder="z.B. Jan"
              autoFocus
            />
          </label>
          <label className="form-label" style={{ marginTop: "1rem" }}>
            Deine Postleitzahl (für Wetter)
            <input
              className="form-input"
              value={setupPlz}
              onChange={(e) => setSetupPlz(e.target.value)}
              placeholder="z.B. 20095"
              maxLength={5}
              inputMode="numeric"
            />
          </label>
          {setupErr && <p className="form-error">{setupErr}</p>}
          <div className="form-actions">
            <button className="btn btn-primary" onClick={handleSetup} disabled={setupBusy}>
              {setupBusy ? "Wird gesucht…" : editing ? "Speichern" : "Los geht's"}
            </button>
            {editing && (
              <button className="btn btn-ghost" style={{ borderColor: "var(--border)", color: "var(--text)" }} onClick={() => setEditing(false)}>
                Abbrechen
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const today = new Date().toLocaleDateString("de-DE", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    <div className="dashboard">
      {/* ── Greeting + Weather ─────────────────────────────────────────── */}
      <div className="dashboard-greeting card">
        <div className="greeting-left">
          <div className="greeting-text-row">
            <h1 className="greeting-text">{greeting(prefs.name)}</h1>
            <button className="btn-icon" title="Name / PLZ ändern" onClick={startEdit}>✏️</button>
          </div>
          <p className="greeting-date">{today}</p>
        </div>

        <div className="weather-widget">
          {weatherLoading && <span className="weather-hint">Wetter wird geladen…</span>}
          {!weatherLoading && weather && (
            <>
              <span className="weather-emoji">{dwdIcon(weather.icon)}</span>
              <div className="weather-info">
                <span className="weather-temp">{weather.temperature}°C</span>
                <span className="weather-desc">{dwdDesc(weather.condition)}</span>
                <span className="weather-meta">{prefs.city} · 💨 {weather.windSpeed} km/h · 💧 {weather.humidity}%</span>
              </div>
            </>
          )}
          {!weatherLoading && !weather && (
            <span className="weather-hint">Wetter nicht verfügbar</span>
          )}
        </div>
      </div>

      {/* ── News ───────────────────────────────────────────────────────── */}
      <div className="dashboard-news">
        <div className="news-header">
          <h2 className="dashboard-section-title">Nachrichten</h2>
          <div className="news-cats">
            {NEWS_CATS.map((c) => (
              <button
                key={c.key}
                className={`news-cat-btn${newsCat === c.key ? " active" : ""}`}
                onClick={() => setNewsCat(c.key as NewsCategory | "")}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {newsLoading && <p className="news-hint">Nachrichten werden geladen…</p>}
        {!newsLoading && newsError && <p className="news-hint news-error">{newsError}</p>}
        {!newsLoading && !newsError && news.length === 0 && <p className="news-hint">Keine Nachrichten verfügbar.</p>}

        {!newsLoading && news.length > 0 && (
          <div className="news-grid">
            {news.slice(0, 9).map((a) => {
              const img = a.teaserImage?.imageVariants?.["16x9-480"]
                       ?? a.teaserImage?.imageVariants?.["16x9-960"];
              return (
                <a
                  key={a.sophoraId}
                  className="news-card"
                  href={a.detailsweb}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {img && <img className="news-img" src={img} alt="" loading="lazy" />}
                  <div className="news-body">
                    <p className="news-title">{a.title}</p>
                    {a.shorttext && <p className="news-short">{a.shorttext}</p>}
                    <p className="news-date">
                      {new Date(a.date).toLocaleString("de-DE", {
                        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
                      })}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
