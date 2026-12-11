import { useEffect, useMemo, useState } from "react";
import type { ReadingSession, Store } from "@/lib/types";
import { fetchStateWithMeta } from "@/lib/api";
import { getCurrentUser, initAuth, redirectToLogin, type AuthUser } from "@/lib/auth";
import {
  formatDateISO,
  formatDateTimeISO,
  formatDuration,
  loadStore,
} from "@/lib/store";
import AuthWidget from "./AuthWidget";

/**
 * Página de sesiones (ruta /sesiones/, Punto 6): registro completo de las
 * sesiones realizadas, de la más reciente a la más antigua, en formato tabla.
 * Columnas: título · autor · inicio · fin · total · avance en esa sesión.
 */
export default function SessionsApp() {
  const [store, setStore] = useState<Store | null>(null);
  const [demo, setDemo] = useState(false);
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
            if (!cancelled) redirectToLogin("/sesiones/");
            return;
          }
          needsAuth = true;
          if (!cancelled) setAuthUser(user);
        }
        const { state: remote, demo: isDemo } = await fetchStateWithMeta();
        if (!cancelled) {
          setDemo(isDemo);
          if (remote && Array.isArray(remote.books)) {
            setStore(remote);
          } else if (needsAuth) {
            redirectToLogin("/sesiones/");
          } else {
            setStore(loadStore());
          }
          return;
        }
      } catch {
        if (needsAuth) {
          if (!cancelled) redirectToLogin("/sesiones/");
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

  const bookById = useMemo(() => {
    const map = new Map<string, NonNullable<Store["books"][number]>>();
    for (const b of store?.books ?? []) map.set(b.id, b);
    return map;
  }, [store?.books]);

  // Delta de avance por sesión: % que sumó respecto de la sesión anterior del
  // mismo libro (en el orden en que se registraron), y % de progreso alcanzado.
  const avanceById = useMemo(() => {
    const prevUnit = new Map<string, number>();
    const map = new Map<string, { reached: number; delta: number }>();
    for (const s of store?.sessions ?? []) {
      if (!s.bookId || s.unitValue == null) continue;
      const book = bookById.get(s.bookId);
      if (!book || book.total <= 0) continue;
      const reached = Math.round((s.unitValue / book.total) * 100);
      const prev = prevUnit.get(s.bookId) ?? 0;
      const delta = Math.round(((s.unitValue - prev) / book.total) * 100);
      map.set(s.id, { reached, delta });
      prevUnit.set(s.bookId, s.unitValue);
    }
    return map;
  }, [store?.sessions, bookById]);

  // Más reciente primero; lo viejo sin hora se ordena por su fecha.
  const rows = useMemo(() => {
    const list = (store?.sessions ?? []).map((s, i) => ({ s, i }));
    list.sort((a, b) => {
      const ka = a.s.endedAt || a.s.date;
      const kb = b.s.endedAt || b.s.date;
      return kb.localeCompare(ka) || b.i - a.i;
    });
    return list;
  }, [store?.sessions]);

  const totalSeconds = useMemo(
    () => (store?.sessions ?? []).reduce((a, s) => a + s.seconds, 0),
    [store?.sessions],
  );

  const hayLegacy = useMemo(
    () => (store?.sessions ?? []).some((s) => !s.startedAt && !s.endedAt),
    [store?.sessions],
  );

  if (!store) {
    return <p className="exl-loading">Abriendo tu registro de sesiones…</p>;
  }

  const when = (iso: string, date: string) => (iso ? formatDateTimeISO(iso) : formatDateISO(date));

  const avanceCell = (s: ReadingSession) => {
    const av = avanceById.get(s.id);
    if (!av) return "-";
    const deltaTxt = av.delta > 0 ? ` (+${av.delta}%)` : av.delta < 0 ? ` (${av.delta}%)` : " (±0%)";
    return (
      <>
        <b>{av.reached}%</b>
        <span className="exl-avance-delta">{deltaTxt}</span>
      </>
    );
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
            <span className="active" aria-current="page">Sesiones</span>
            <a href="/colecciones/">Colecciones</a>
          </nav>

          {authUser && <AuthWidget email={authUser.email} />}
        </div>
      </header>

      <main className="exl-main">
        {demo && (
          <div className="exl-demo-banner" role="status">
            Modo demo - estás viendo datos de ejemplo. Podés explorar todo, pero nada se guarda.
          </div>
        )}

        <h2 className="exl-section-title">Registro de sesiones</h2>
        <p className="exl-section-sub">
          Todas tus sesiones de lectura, de la más reciente a la más antigua. El avance muestra el
          porcentaje de progreso al registrar y cuánto sumó esa sesión.
        </p>

        <div className="exl-kpis" style={{ margin: "0 0 16px" }}>
          <span className="exl-kpi"><b>{store.sessions.length}</b>SESIONES</span>
          <span className="exl-kpi"><b>{formatDuration(totalSeconds)}</b>TIEMPO TOTAL</span>
          <span className="exl-kpi">
            <b>{rows.length > 0 ? formatDuration(rows[0].s.seconds) : "-"}</b>ÚLTIMA SESIÓN
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="exl-empty">
            Todavía no registraste sesiones.
            <br />
            Usá el cronómetro en la biblioteca: al registrar, la sesión queda acá.
          </div>
        ) : (
          <div className="exl-sessions-table-wrap">
            <table className="exl-sessions-table">
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Autor</th>
                  <th>Inicio sesión</th>
                  <th>Finalización sesión</th>
                  <th>Total sesión</th>
                  <th>Porcentaje avanzado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ s }) => {
                  const book = s.bookId ? bookById.get(s.bookId) : undefined;
                  return (
                    <tr key={s.id}>
                      <td>
                        {book ? (
                          <a className="exl-session-book-link" href={`/?ficha=${encodeURIComponent(book.id)}`}>
                            {book.title}
                          </a>
                        ) : (
                          <span className="exl-session-free">Lectura libre</span>
                        )}
                      </td>
                      <td>{book ? book.author : "-"}</td>
                      <td>{when(s.startedAt, s.date)}</td>
                      <td>{when(s.endedAt, s.date)}</td>
                      <td className="exl-session-num">{formatDuration(s.seconds)}</td>
                      <td className="exl-session-num">{avanceCell(s)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hayLegacy && (
          <p className="exl-sessions-note">
            Las sesiones anteriores al registro con horario solo guardan la fecha: se muestran sin hora de inicio/fin.
          </p>
        )}
      </main>

      <footer className="exl-footer">
        <span>ExLibris - Tus datos se guardan en Neon Postgres (con caché local en este navegador).</span>
        <em>«Leer es viajar sin moverse del sillón.»</em>
      </footer>
    </div>
  );
}
