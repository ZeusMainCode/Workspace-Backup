import { useState } from "react";
import type { DayLog, FoodEntry, CalorieSettings } from "../types";
import { todayISO } from "../utils";
import AddFoodModal from "./AddFoodModal";

interface Props {
  foodLogs: DayLog[];
  calorieSettings: CalorieSettings;
  onAddEntry: (date: string, entry: FoodEntry) => void;
  onDeleteEntry: (date: string, id: string) => void;
  onSaveSettings: (s: CalorieSettings) => void;
}

function CalorieSettingsModal({ settings, onSave, onClose }: { settings: CalorieSettings; onSave: (s: CalorieSettings) => void; onClose: () => void }) {
  const [kcal, setKcal]       = useState(String(settings.kcalGoal));
  const [protein, setProtein] = useState(String(settings.proteinGoal));
  const [carbs, setCarbs]     = useState(String(settings.carbsGoal));
  const [fat, setFat]         = useState(String(settings.fatGoal));

  function apply() {
    const k = parseInt(kcal); const pr = parseInt(protein); const c = parseInt(carbs); const f = parseInt(fat);
    if ([k, pr, c, f].some(isNaN)) return;
    onSave({ kcalGoal: k, proteinGoal: pr, carbsGoal: c, fatGoal: f });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Kalorienziele</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="form-grid">
          <label className="form-label">Kalorienziel (kcal)<input className="form-input" type="number" min="1" value={kcal}    onChange={(e) => setKcal(e.target.value)}    /></label>
          <label className="form-label">Protein (g)         <input className="form-input" type="number" min="0" value={protein} onChange={(e) => setProtein(e.target.value)} /></label>
          <label className="form-label">Kohlenhydrate (g)   <input className="form-input" type="number" min="0" value={carbs}   onChange={(e) => setCarbs(e.target.value)}   /></label>
          <label className="form-label">Fett (g)            <input className="form-input" type="number" min="0" value={fat}     onChange={(e) => setFat(e.target.value)}     /></label>
        </div>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={apply}>Speichern</button>
          <button className="btn btn-ghost"   onClick={onClose}>Abbrechen</button>
        </div>
      </div>
    </div>
  );
}

interface MacroRingProps {
  value: number;
  goal: number;
  color: string;
  label: string;
  unit?: string;
}

function MacroRing({ value, goal, color, label, unit = "g" }: MacroRingProps) {
  const pct = Math.min(value / Math.max(goal, 1), 1);
  const r = 34;
  const circ = 2 * Math.PI * r;
  const dash = pct * circ;
  const over = value > goal;

  return (
    <div className="calorie-ring-item">
      <svg width="88" height="88" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
        <circle
          cx="44" cy="44" r={r} fill="none"
          stroke={over ? "var(--danger)" : color}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          transform="rotate(-90 44 44)"
          style={{ transition: "stroke-dasharray 0.4s ease" }}
        />
        <text x="44" y="40" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">{value}</text>
        <text x="44" y="53" textAnchor="middle" fontSize="9" fill="var(--text-muted)">/{goal}{unit}</text>
      </svg>
      <span className="ring-label">{label}</span>
    </div>
  );
}

function datePlusDays(iso: string, d: number): string {
  const date = new Date(iso + "T00:00:00");
  date.setDate(date.getDate() + d);
  return date.toISOString().slice(0, 10);
}

function formatDateLabel(iso: string): string {
  const today = todayISO();
  if (iso === today) return "Heute";
  if (iso === datePlusDays(today, -1)) return "Gestern";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
}

export default function CalorieView({ foodLogs, calorieSettings, onAddEntry, onDeleteEntry, onSaveSettings }: Props) {
  const [date, setDate]           = useState(todayISO());
  const [showAdd, setShowAdd]     = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const entries = foodLogs.find((l) => l.date === date)?.entries ?? [];

  function nav(delta: number) {
    setDate((d) => datePlusDays(d, delta));
  }

  const totals = entries.reduce(
    (acc, e) => {
      const f = e.portionG / 100;
      return {
        kcal:    acc.kcal    + Math.round(e.per100g.kcal    * f),
        protein: Math.round((acc.protein + e.per100g.protein * f) * 10) / 10,
        carbs:   Math.round((acc.carbs   + e.per100g.carbs   * f) * 10) / 10,
        fat:     Math.round((acc.fat     + e.per100g.fat     * f) * 10) / 10,
      };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const { kcalGoal, proteinGoal, carbsGoal, fatGoal } = calorieSettings;
  const kcalPct = Math.min((totals.kcal / Math.max(kcalGoal, 1)) * 100, 100);
  const remaining = Math.max(kcalGoal - totals.kcal, 0);
  const isToday = date === todayISO();

  return (
    <div className="calorie-view">
      {/* Date navigation */}
      <div className="month-nav card">
        <button className="btn btn-ghost" onClick={() => nav(-1)}>◀</button>
        <span className="month-title">{formatDateLabel(date)}</span>
        <button className="btn btn-ghost" onClick={() => nav(1)} disabled={isToday}>▶</button>
        {!isToday && (
          <button className="btn btn-ghost today-btn" onClick={() => setDate(todayISO())}>Heute</button>
        )}
      </div>

      {/* Macro overview */}
      <div className="card calorie-summary">
        <div className="calorie-rings">
          <MacroRing value={totals.kcal}    goal={kcalGoal}    color="var(--primary)" label="kcal"    unit=" kcal" />
          <MacroRing value={totals.protein} goal={proteinGoal} color="var(--success)" label="Protein" />
          <MacroRing value={totals.carbs}   goal={carbsGoal}   color="var(--warning)" label="Carbs"   />
          <MacroRing value={totals.fat}     goal={fatGoal}     color="#f87171"        label="Fett"    />
        </div>

        <div className="calorie-bar-wrap">
          <div className="calorie-bar">
            <div
              className="calorie-bar-fill"
              style={{
                width: `${kcalPct}%`,
                background: totals.kcal > kcalGoal ? "var(--danger)" : "var(--primary)",
              }}
            />
          </div>
          <div className="calorie-bar-text">
            <span><strong>{totals.kcal}</strong> / {kcalGoal} kcal</span>
            {totals.kcal <= kcalGoal
              ? <span className="calorie-remaining">{remaining} verbleibend</span>
              : <span style={{ color: "var(--danger)" }}>+{totals.kcal - kcalGoal} kcal über Ziel</span>
            }
          </div>
        </div>
      </div>

      {/* Food log */}
      <div className="card calorie-log">
        <div className="calorie-log-header">
          <h3 className="section-title" style={{ margin: 0 }}>Mahlzeiten</h3>
          <div style={{ display: "flex", gap: "0.4rem" }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setShowSettings(true)} title="Ziele anpassen">⚙️</button>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>+ Hinzufügen</button>
          </div>
        </div>

        {entries.length === 0 ? (
          <p className="empty-hint">Noch keine Einträge für diesen Tag.</p>
        ) : (
          <div className="calorie-entry-list">
            {entries.map((e) => {
              const f = e.portionG / 100;
              return (
                <div key={e.id} className="calorie-entry">
                  <div className="calorie-entry-info">
                    <span className="calorie-entry-name">{e.name}</span>
                    <span className="calorie-entry-portion">{e.portionG} g</span>
                  </div>
                  <div className="calorie-entry-macros">
                    <span className="macro-chip kcal-chip">{Math.round(e.per100g.kcal * f)} kcal</span>
                    <span className="macro-chip protein-chip">P {(e.per100g.protein * f).toFixed(1)}g</span>
                    <span className="macro-chip carbs-chip">K {(e.per100g.carbs * f).toFixed(1)}g</span>
                    <span className="macro-chip fat-chip">F {(e.per100g.fat * f).toFixed(1)}g</span>
                  </div>
                  <button
                    className="btn-icon danger"
                    onClick={() => onDeleteEntry(date, e.id)}
                    title="Löschen"
                  >🗑️</button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showAdd && (
        <AddFoodModal
          onClose={() => setShowAdd(false)}
          onAdd={(entry) => { onAddEntry(date, entry); setShowAdd(false); }}
        />
      )}
      {showSettings && (
        <CalorieSettingsModal
          settings={calorieSettings}
          onSave={onSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
