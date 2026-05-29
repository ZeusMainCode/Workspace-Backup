import { useState, useEffect, useCallback } from "react";

interface DashboardPrefs {
  name: string;
  plz: string;
  city: string;
  lat: number;
  lon: number;
}

interface WeatherData {
  temperature: number;
  weatherCode: number;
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

function weatherIcon(code: number): string {
  if (code === 0) return "☀️";
  if (code <= 3)  return "⛅";
  if (code <= 48) return "🌫️";
  if (code <= 67) return "🌧️";
  if (code <= 77) return "🌨️";
  if (code <= 82) return "🌦️";
  return "⛈️";
}

function weatherDesc(code: number): string {
  if (code === 0) return "Klar";
  if (code === 1) return "Überwiegend klar";
  if (code === 2) return "Teilweise bewölkt";
  if (code === 3) return "Bedeckt";
  if (code <= 48) return "Neblig";
  if (code <= 55) return "Nieselregen";
  if (code <= 65) return "Regen";
  if (code <= 77) return "Schnee";
  if (code <= 82) return "Schauer";
  return "Gewitter";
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

  const [weather,        setWeather]        = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [news,        setNews]        = useState<NewsArticle[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsCat,     setNewsCat]     = useState<NewsCategory | "">("");

  useEffect(() => {
    if (!prefs) return;
    setWeatherLoading(true);
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${prefs.lat}&longitude=${prefs.lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=Europe/Berlin`
    )
      .then((r) => r.json())
      .then((d) => setWeather({
        temperature: Math.round(d.current.temperature_2m),
        weatherCode: d.current.weather_code,
        windSpeed:   Math.round(d.current.wind_speed_10m),
        humidity:    d.current.relative_humidity_2m,
      }))
      .catch(() => setWeather(null))
      .finally(() => setWeatherLoading(false));
  }, [prefs]);

  const loadNews = useCallback(() => {
    setNewsLoading(true);
    const url = newsCat
      ? `https://www.tagesschau.de/api2/news/?ressort=${newsCat}`
      : `https://www.tagesschau.de/api2/news/`;
    fetch(url)
      .then((r) => r.json())
      .then((d) => setNews((d.news ?? []) as NewsArticle[]))
      .catch(() => setNews([]))
      .finally(() => setNewsLoading(false));
  }, [newsCat]);

  useEffect(() => {
    if (!prefs) return;
    loadNews();
  }, [prefs, loadNews]);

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
              <span className="weather-emoji">{weatherIcon(weather.weatherCode)}</span>
              <div className="weather-info">
                <span className="weather-temp">{weather.temperature}°C</span>
                <span className="weather-desc">{weatherDesc(weather.weatherCode)}</span>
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
        {!newsLoading && news.length === 0 && <p className="news-hint">Keine Nachrichten verfügbar.</p>}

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
