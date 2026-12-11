import { useEffect, useState, type FormEvent } from "react";
import {
  getCurrentUser,
  initAuth,
  safeNextPath,
  signInWithEmail,
  signUpWithEmail,
} from "@/lib/auth";

/**
 * Login/registro con email + contraseña contra Neon Auth (Punto 7).
 * Si el deploy no tiene auth configurado (demo o legacy), muestra ese aviso
 * en vez del formulario.
 */
export default function LoginApp() {
  const [checking, setChecking] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await initAuth();
        if (cancelled) return;
        setIsDemo(cfg.demo);
        setEnabled(cfg.authEnabled);
        if (cfg.authEnabled) {
          const user = await getCurrentUser();
          if (!cancelled && user) {
            window.location.href = safeNextPath(
              new URLSearchParams(window.location.search).get("next"),
            );
            return;
          }
        }
      } catch {
        /* sin config: se muestra el aviso de abajo */
      }
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const msg =
        mode === "signin"
          ? await signInWithEmail(email.trim(), password)
          : await signUpWithEmail(
              name.trim() || email.split("@")[0] || "Lector/a",
              email.trim(),
              password,
            );
      if (msg) {
        setError(msg);
        return;
      }
      window.location.href = safeNextPath(
        new URLSearchParams(window.location.search).get("next"),
      );
    } catch {
      setError("Algo salió mal. Probá de nuevo en unos segundos.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="exl-shell">
      <header className="exl-topbar">
        <div className="exl-topbar-in">
          <a className="exl-brand-link" href="/" aria-label="ExLibris - ir a la biblioteca">
            <span className="exl-logo" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" />
                <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
              </svg>
            </span>
            <span className="exl-brand" style={{ marginRight: 0 }}>
              <span>
                <h1>ExLibris</h1>
                <p>Diario de lectura &amp; citas personales</p>
              </span>
            </span>
          </a>
          <nav className="exl-nav" aria-label="Páginas">
            <a href="/">Biblioteca</a>
            <a href="/calendario/">Calendario</a>
            <a href="/sesiones/">Sesiones</a>
            <a href="/colecciones/">Colecciones</a>
          </nav>
        </div>
      </header>

      <main className="exl-main exl-login-main">
        {checking ? (
          <p className="exl-loading">Revisando tu sesión…</p>
        ) : !enabled ? (
          <div className="exl-login-card">
            <h2>{isDemo ? "Modo demo" : "Login no activado"}</h2>
            <p className="exl-login-sub">
              {isDemo
                ? "Este es el deploy público de demostración: se ven datos de ejemplo y no hace falta ninguna cuenta."
                : "Este deploy todavía no tiene Neon Auth configurado, así que no pide login."}
            </p>
            <a className="exl-btn exl-btn-primary" href="/">
              Ir a la biblioteca
            </a>
          </div>
        ) : (
          <form className="exl-login-card" onSubmit={submit}>
            <h2>{mode === "signin" ? "Iniciar sesión" : "Crear tu cuenta"}</h2>
            <p className="exl-login-sub">
              {mode === "signin"
                ? "Entrá con tu email para ver tu biblioteca."
                : "Registrate gratis: tu biblioteca queda solo para vos."}
            </p>

            <div className="exl-seg" role="tablist" aria-label="Iniciar sesión o registrarse">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                className={mode === "signin" ? "active" : ""}
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={mode === "signup" ? "active" : ""}
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
              >
                Registrarme
              </button>
            </div>

            {mode === "signup" && (
              <div className="exl-field">
                <label htmlFor="login-name">NOMBRE</label>
                <input
                  id="login-name"
                  className="exl-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre"
                  autoComplete="name"
                />
              </div>
            )}
            <div className="exl-field">
              <label htmlFor="login-email">EMAIL</label>
              <input
                id="login-email"
                className="exl-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                autoComplete="email"
              />
            </div>
            <div className="exl-field">
              <label htmlFor="login-password">CONTRASEÑA</label>
              <input
                id="login-password"
                className="exl-input"
                type="password"
                required
                minLength={mode === "signup" ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />
              {mode === "signup" && (
                <p className="exl-field-hint">Mínimo 8 caracteres.</p>
              )}
            </div>

            {error && (
              <p role="alert" className="exl-login-error">
                {error}
              </p>
            )}

            <button type="submit" className="exl-btn exl-btn-primary exl-login-submit" disabled={busy}>
              {busy
                ? "Un segundo…"
                : mode === "signin"
                  ? "Iniciar sesión"
                  : "Crear cuenta"}
            </button>
          </form>
        )}
      </main>

      <footer className="exl-footer">
        <span>ExLibris - Tus datos se guardan en Neon Postgres, en tu biblioteca privada.</span>
        <em>«Leer es viajar sin moverse del sillón.»</em>
      </footer>
    </div>
  );
}
