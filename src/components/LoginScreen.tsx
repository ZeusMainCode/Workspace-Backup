import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function LoginScreen() {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError("E-Mail oder Passwort falsch.");
    setLoading(false);
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <span className="login-icon">💼</span>
          <h1 className="login-title">Mein Workspace</h1>
        </div>
        <p className="login-subtitle">Melde dich an um fortzufahren</p>

        <form className="login-form" onSubmit={handleLogin}>
          <label className="form-label">
            E-Mail
            <input
              className="form-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="deine@email.de"
              required
              autoFocus
            />
          </label>

          <label className="form-label">
            Passwort
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button className="btn btn-primary login-btn" type="submit" disabled={loading}>
            {loading ? "Wird geladen…" : "Anmelden"}
          </button>
        </form>
      </div>
    </div>
  );
}
