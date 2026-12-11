import { useEffect, useState } from "react";
import type { Store } from "@/lib/types";
import { fetchState } from "@/lib/api";
import { getCurrentUser, initAuth, redirectToLogin, type AuthUser } from "@/lib/auth";
import { loadStore } from "@/lib/store";
import AuthWidget from "./AuthWidget";
import ReadingCalendar from "./ReadingCalendar";

/**
 * Página del calendario (ruta /calendario/).
 * Trae el mismo estado que la biblioteca y, al tocar un libro en el
 * detalle del día, vuelve al inicio con ?ficha=<id> para abrir su ficha.
 */
export default function CalendarApp() {
  const [store, setStore] = useState<Store | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    let needsAuth = false;
    (async () => {
      try {
        const cfg = await initAuth().catch(() => null);
        if (cfg?.authEnabled) {
          const user = await getCurrentUser();
          if (!user) {
            if (!cancelled) redirectToLogin("/calendario/");
            return;
          }
          needsAuth = true;
          if (!cancelled) setAuthUser(user);
        }
        const remote = await fetchState();
        if (!cancelled) {
          setStore(remote && Array.isArray(remote.books) ? remote : needsAuth ? null : loadStore());
          // Sin lectura válida y con login no se muestra nada: se vuelve al login.
          if (needsAuth && !(remote && Array.isArray(remote.books))) redirectToLogin("/calendario/");
          return;
        }
      } catch {
        if (needsAuth) {
          if (!cancelled) redirectToLogin("/calendario/");
          return;
        }
        /* sin API: respaldo local */
      }
      if (!cancelled) setStore(loadStore());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!store) {
    return <p className="exl-loading">Abriendo tu calendario…</p>;
  }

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
            <span className="active" aria-current="page">Calendario</span>
            <a href="/sesiones/">Sesiones</a>
            <a href="/colecciones/">Colecciones</a>
          </nav>

          {authUser && <AuthWidget email={authUser.email} />}
        </div>
      </header>

      <main className="exl-main">
        <ReadingCalendar
          sessions={store.sessions}
          books={store.books}
          onOpenBook={(id) => {
            window.location.href = `/?ficha=${encodeURIComponent(id)}`;
          }}
        />
      </main>

      <footer className="exl-footer">
        <span>ExLibris - Tus datos se guardan en Neon Postgres (con caché local en este navegador).</span>
        <em>«Leer es viajar sin moverse del sillón.»</em>
      </footer>
    </div>
  );
}
