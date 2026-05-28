import { useState, useRef, useEffect, useCallback } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import type { FoodEntry } from "../types";
import type { OFFProduct } from "../foodApi";
import { fetchByBarcode, searchFood } from "../foodApi";

interface Props {
  onClose: () => void;
  onAdd: (entry: FoodEntry) => void;
}

type Tab = "scan" | "search" | "manual";
type ScanStatus = "idle" | "starting" | "scanning" | "loading" | "error";

const hasBarcodeDetector = typeof window !== "undefined" && "BarcodeDetector" in window;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BarcodeDetectorAPI = hasBarcodeDetector ? (window as any).BarcodeDetector : null;

export default function AddFoodModal({ onClose, onAdd }: Props) {
  const [tab, setTab]                         = useState<Tab>("scan");
  const [selectedProduct, setSelectedProduct] = useState<OFFProduct | null>(null);
  const [portionG, setPortionG]               = useState("100");

  // Scanner
  const videoRef       = useRef<HTMLVideoElement>(null);
  const fileInputRef   = useRef<HTMLInputElement>(null);
  const streamRef      = useRef<MediaStream | null>(null);
  const rafRef         = useRef<number | null>(null);
  const [scanStatus, setScanStatus] = useState<ScanStatus>("idle");
  const [scanMsg, setScanMsg]       = useState("");

  // Search
  const [query, setQuery]         = useState("");
  const [results, setResults]     = useState<OFFProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");

  // Manual
  const [mName, setMName]       = useState("");
  const [mKcal, setMKcal]       = useState("");
  const [mProtein, setMProtein] = useState("");
  const [mCarbs, setMCarbs]     = useState("");
  const [mFat, setMFat]         = useState("");
  const [mPortion, setMPortion] = useState("100");

  const stopLiveCamera = useCallback(() => {
    if (rafRef.current != null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    BrowserMultiFormatReader.releaseAllStreams();
    setScanStatus("idle");
  }, []);

  useEffect(() => () => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    BrowserMultiFormatReader.releaseAllStreams();
  }, []);

  // Live BarcodeDetector scan — fires once status becomes "starting" and video is mounted
  useEffect(() => {
    if (scanStatus !== "starting" || !videoRef.current) return;

    let cancelled = false;

    async function run() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        videoRef.current!.srcObject = stream;
        await videoRef.current!.play();
        if (cancelled) { stopLiveCamera(); return; }
        setScanStatus("scanning");

        const detector = new BarcodeDetectorAPI({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code", "data_matrix"],
        });

        async function loop() {
          if (cancelled || !videoRef.current) return;
          try {
            const hits = await detector.detect(videoRef.current);
            if (hits.length > 0 && !cancelled) {
              const barcode: string = hits[0].rawValue;
              stopLiveCamera();
              await handleBarcodeFound(barcode);
              return;
            }
          } catch { /* no barcode in frame */ }
          rafRef.current = requestAnimationFrame(loop);
        }
        loop();
      } catch {
        if (!cancelled) {
          setScanStatus("error");
          setScanMsg("Kamera-Zugriff verweigert. Bitte Berechtigung erlauben.");
        }
      }
    }

    run();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanStatus]);

  async function handleBarcodeFound(barcode: string) {
    setScanStatus("loading");
    setScanMsg(`Barcode ${barcode} — Produkt wird geladen…`);
    try {
      const product = await fetchByBarcode(barcode);
      if (product) {
        setSelectedProduct(product);
        setScanStatus("idle");
        setScanMsg("");
      } else {
        setScanStatus("error");
        setScanMsg(`Kein Produkt für Barcode ${barcode} gefunden. Versuche die Suche.`);
      }
    } catch {
      setScanStatus("error");
      setScanMsg("Fehler beim Laden des Produkts.");
    }
  }

  // Photo capture: user takes a photo → ZXing decodes from static image (much more accurate)
  async function handlePhotoCapture(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;

    setScanStatus("loading");
    setScanMsg("Barcode wird erkannt…");

    const url = URL.createObjectURL(file);
    try {
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(url);
      const barcode = result.getText();
      await handleBarcodeFound(barcode);
    } catch {
      setScanStatus("error");
      setScanMsg("Kein Barcode im Foto erkannt. Bitte erneut versuchen.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function switchTab(t: Tab) {
    stopLiveCamera();
    setTab(t);
    setScanStatus("idle");
    setScanMsg("");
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

  // ── Portion step ──────────────────────────────────────────────────────────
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
            {p.fiber != null && <div className="macro-row muted"><span>Ballaststoffe</span><span>{(p.fiber * f).toFixed(1)} g</span></div>}
            {p.sugar != null && <div className="macro-row muted"><span>Zucker</span><span>{(p.sugar * f).toFixed(1)} g</span></div>}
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
            {/* Hidden file input for photo capture */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={handlePhotoCapture}
            />

            {scanStatus === "idle" && (
              <div className="scanner-buttons">
                <button
                  className="btn btn-primary scanner-start-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  📷 Barcode fotografieren
                </button>
                {hasBarcodeDetector && (
                  <button
                    className="btn btn-ghost scanner-start-btn"
                    onClick={() => { setScanMsg(""); setScanStatus("starting"); }}
                  >
                    🎥 Live scannen
                  </button>
                )}
              </div>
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
              <div className="scanner-error-area">
                <p className="form-error scanner-error">{scanMsg}</p>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: "0.75rem" }}
                  onClick={() => { setScanStatus("idle"); setScanMsg(""); }}
                >
                  Erneut versuchen
                </button>
              </div>
            )}

            {(scanStatus === "scanning" || scanStatus === "starting") && (
              <button className="btn btn-ghost btn-sm scanner-stop-btn" onClick={stopLiveCamera}>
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
