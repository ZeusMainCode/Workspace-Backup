import { useState, useRef, useEffect, useCallback } from "react";
import type { FoodEntry } from "../types";
import type { OFFProduct } from "../foodApi";
import { fetchByBarcode, searchFood } from "../foodApi";

interface Props {
  onClose: () => void;
  onAdd: (entry: FoodEntry) => void;
}

type Tab = "scan" | "search" | "manual";
type ScanStatus = "idle" | "starting" | "scanning" | "loading" | "error";

export default function AddFoodModal({ onClose, onAdd }: Props) {
  const [tab, setTab]                     = useState<Tab>("scan");
  const [selectedProduct, setSelectedProduct] = useState<OFFProduct | null>(null);
  const [portionG, setPortionG]           = useState("100");

  // Scanner
  const videoRef    = useRef<HTMLVideoElement>(null);
  const streamRef   = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);
  const [scanStatus, setScanStatus] = useState<ScanStatus>("idle");
  const [scanMsg, setScanMsg]       = useState("");

  // Search
  const [query, setQuery]       = useState("");
  const [results, setResults]   = useState<OFFProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");

  // Manual
  const [mName, setMName]       = useState("");
  const [mKcal, setMKcal]       = useState("");
  const [mProtein, setMProtein] = useState("");
  const [mCarbs, setMCarbs]     = useState("");
  const [mFat, setMFat]         = useState("");
  const [mPortion, setMPortion] = useState("100");

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanStatus("idle");
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  async function startScanner() {
    const BarcodeDetector = (window as Window & { BarcodeDetector?: unknown }).BarcodeDetector;
    if (!BarcodeDetector) {
      setScanStatus("error");
      setScanMsg("BarcodeDetector wird von diesem Browser nicht unterstützt. Bitte nutze iOS 17+ Safari oder Chrome auf Android.");
      return;
    }
    setScanStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try { await videoRef.current.play(); } catch { /* iOS might not await */ }
      }
      setScanStatus("scanning");
      setScanMsg("");
      scanningRef.current = true;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const detector = new (BarcodeDetector as any)({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code"],
      });

      const loop = async () => {
        while (scanningRef.current) {
          await new Promise((r) => setTimeout(r, 400));
          if (!scanningRef.current || !videoRef.current) break;
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const codes: any[] = await detector.detect(videoRef.current);
            if (codes.length > 0 && scanningRef.current) {
              const barcode: string = codes[0].rawValue;
              scanningRef.current = false;
              stopCamera();
              setScanStatus("loading");
              setScanMsg("Produkt wird geladen…");
              const product = await fetchByBarcode(barcode);
              if (product) {
                setSelectedProduct(product);
                setScanStatus("idle");
                setScanMsg("");
              } else {
                setScanStatus("error");
                setScanMsg(`Kein Produkt für Barcode ${barcode} gefunden. Versuche die Suche.`);
              }
              return;
            }
          } catch { /* ignore single-frame errors */ }
        }
      };
      loop();
    } catch {
      setScanStatus("error");
      setScanMsg("Kamera-Zugriff verweigert. Bitte Berechtigung in den Browser-Einstellungen erlauben.");
    }
  }

  async function handleSearch() {
    if (!query.trim()) return;
    setSearching(true);
    setSearchErr("");
    setResults([]);
    try {
      const r = await searchFood(query.trim());
      setResults(r);
      if (r.length === 0) setSearchErr("Keine Ergebnisse. Versuche einen anderen Suchbegriff.");
    } catch {
      setSearchErr("Suche fehlgeschlagen — bitte Internetverbindung prüfen.");
    }
    setSearching(false);
  }

  function switchTab(t: Tab) {
    stopCamera();
    setTab(t);
    setScanStatus("idle");
    setScanMsg("");
  }

  function buildEntry(product: OFFProduct, portion: number): FoodEntry {
    return {
      id: crypto.randomUUID(),
      name: product.name,
      barcode: product.barcode,
      portionG: portion,
      per100g: product.per100g,
      createdAt: new Date().toISOString(),
    };
  }

  function addSelected() {
    if (!selectedProduct) return;
    const g = parseFloat(portionG);
    if (isNaN(g) || g <= 0) return;
    onAdd(buildEntry(selectedProduct, g));
  }

  function addManual() {
    const kcal = parseFloat(mKcal);
    const g = parseFloat(mPortion);
    if (!mName.trim() || isNaN(kcal) || kcal <= 0 || isNaN(g) || g <= 0) return;
    onAdd({
      id: crypto.randomUUID(),
      name: mName.trim(),
      portionG: g,
      per100g: {
        kcal,
        protein: parseFloat(mProtein) || 0,
        carbs:   parseFloat(mCarbs)   || 0,
        fat:     parseFloat(mFat)     || 0,
      },
      createdAt: new Date().toISOString(),
    });
  }

  // ── Portion step (shown after product is selected) ────────────────────────
  if (selectedProduct) {
    const g = parseFloat(portionG) || 0;
    const f = g / 100;
    const p = selectedProduct.per100g;
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal modal-entry" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2 className="modal-title" style={{ fontSize: "1rem" }}>{selectedProduct.name}</h2>
            <button className="modal-close" onClick={onClose}>✕</button>
          </div>
          <div className="portion-macros">
            <div className="macro-row"><span>Kalorien</span><strong>{Math.round(p.kcal * f)} kcal</strong></div>
            <div className="macro-row"><span>Protein</span><strong>{(p.protein * f).toFixed(1)} g</strong></div>
            <div className="macro-row"><span>Kohlenhydrate</span><strong>{(p.carbs * f).toFixed(1)} g</strong></div>
            <div className="macro-row"><span>Fett</span><strong>{(p.fat * f).toFixed(1)} g</strong></div>
            {p.fiber  != null && <div className="macro-row muted"><span>Ballaststoffe</span><span>{(p.fiber  * f).toFixed(1)} g</span></div>}
            {p.sugar  != null && <div className="macro-row muted"><span>Zucker</span><span>{(p.sugar  * f).toFixed(1)} g</span></div>}
          </div>
          <label className="form-label" style={{ marginTop: "1rem" }}>
            Portion (g)
            <input
              className="form-input"
              type="number"
              min="1"
              value={portionG}
              onChange={(e) => setPortionG(e.target.value)}
              autoFocus
            />
          </label>
          <p className="hint">Werte passen sich live an</p>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={addSelected}>Hinzufügen</button>
            <button className="btn btn-ghost" onClick={() => setSelectedProduct(null)}>Zurück</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Main modal ────────────────────────────────────────────────────────────
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-food" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Lebensmittel hinzufügen</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="food-tabs">
          {(["scan", "search", "manual"] as Tab[]).map((t) => (
            <button
              key={t}
              className={`food-tab-btn ${tab === t ? "active" : ""}`}
              onClick={() => switchTab(t)}
            >
              {t === "scan" ? "📷 Scanner" : t === "search" ? "🔍 Suche" : "✏️ Manuell"}
            </button>
          ))}
        </div>

        {/* ── Scanner tab ── */}
        {tab === "scan" && (
          <div className="scanner-area">
            {scanStatus === "idle" && (
              <button className="btn btn-primary scanner-start-btn" onClick={startScanner}>
                📷 Kamera starten
              </button>
            )}
            {(scanStatus === "scanning" || scanStatus === "starting") && (
              <div className="scanner-viewport">
                <video ref={videoRef} className="scanner-video" playsInline muted />
                <div className="scanner-overlay">
                  <div className="scanner-frame" />
                </div>
                <p className="scanner-hint">Barcode in den Rahmen halten</p>
              </div>
            )}
            {scanStatus === "loading" && (
              <p className="scanner-hint" style={{ marginTop: "2rem" }}>{scanMsg}</p>
            )}
            {scanStatus === "error" && (
              <p className="form-error scanner-error">{scanMsg}</p>
            )}
            {(scanStatus === "scanning" || scanStatus === "starting") && (
              <button className="btn btn-ghost btn-sm scanner-stop-btn" onClick={stopCamera}>
                Abbrechen
              </button>
            )}
          </div>
        )}

        {/* ── Search tab ── */}
        {tab === "search" && (
          <div className="search-area">
            <div className="search-row">
              <input
                className="form-input"
                placeholder="z. B. Haferflocken, Banane…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                autoFocus
              />
              <button className="btn btn-primary" onClick={handleSearch} disabled={searching}>
                {searching ? "…" : "Suchen"}
              </button>
            </div>
            {searchErr && <p className="form-error" style={{ marginTop: "0.5rem" }}>{searchErr}</p>}
            <div className="search-results">
              {results.map((r) => (
                <button
                  key={r.barcode + r.name}
                  className="search-result-item"
                  onClick={() => setSelectedProduct(r)}
                >
                  <span className="search-result-name">{r.name}</span>
                  <span className="search-result-kcal">{r.per100g.kcal} kcal / 100 g</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Manual tab ── */}
        {tab === "manual" && (
          <div className="manual-area">
            <label className="form-label">
              Name
              <input className="form-input" value={mName} onChange={(e) => setMName(e.target.value)} placeholder="z. B. Apfel" autoFocus />
            </label>
            <div className="form-grid" style={{ marginTop: "0.75rem" }}>
              <label className="form-label">
                kcal / 100 g
                <input className="form-input" type="number" min="0" value={mKcal} onChange={(e) => setMKcal(e.target.value)} />
              </label>
              <label className="form-label">
                Protein (g)
                <input className="form-input" type="number" min="0" value={mProtein} onChange={(e) => setMProtein(e.target.value)} />
              </label>
              <label className="form-label">
                Carbs (g)
                <input className="form-input" type="number" min="0" value={mCarbs} onChange={(e) => setMCarbs(e.target.value)} />
              </label>
              <label className="form-label">
                Fett (g)
                <input className="form-input" type="number" min="0" value={mFat} onChange={(e) => setMFat(e.target.value)} />
              </label>
            </div>
            <label className="form-label" style={{ marginTop: "0.75rem" }}>
              Portion (g)
              <input className="form-input" type="number" min="1" value={mPortion} onChange={(e) => setMPortion(e.target.value)} />
            </label>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={addManual}>Hinzufügen</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
