import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function SetPasswordScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) { setError("Mindestens 6 Zeichen."); return; }
    if (password !== confirm) { setError("Passwörter stimmen nicht überein."); return; }
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setError("Fehler: " + error.message); setLoading(false); return; }
    onDone();
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <span className="login-icon">💼</span>
          <h1 className="login-title">Mein Workspace</h1>
        </div>
        <p className="login-subtitle">Bitte wähle dein Passwort</p>

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="form-label">
            Neues Passwort
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoFocus
            />
          </label>
          <label className="form-label">
            Passwort bestätigen
            <input
              className="form-input"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button className="btn btn-primary login-btn" type="submit" disabled={loading}>
            {loading ? "Wird gespeichert…" : "Passwort setzen & einloggen"}
          </button>
        </form>
      </div>
    </div>
  );
}
