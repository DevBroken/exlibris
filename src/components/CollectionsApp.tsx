import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Book, Collection, Store } from "@/lib/types";
import { fetchStateWithMeta, saveState } from "@/lib/api";
import { getCurrentUser, initAuth, redirectToLogin, type AuthUser } from "@/lib/auth";
import { bookStatus, formatDuration, loadStore, todayISO, uid } from "@/lib/store";
import AuthWidget from "./AuthWidget";
import BookCover from "./BookCover";
import CollectionIcon from "./CollectionIcon";

/**
 * Vista independiente de colecciones (ruta /colecciones/).
 * Crear, renombrar y borrar grupos de libros (ej. «Harry Potter») con sus
 * tarjetas y portadas; «Ver libros» vuelve a la biblioteca filtrada
 * (?coleccion=<id>). Borrar una colección NO borra sus libros.
 */
export default function CollectionsApp() {
  const [store, setStore] = useState<Store | null>(null);
  const [demo, setDemo] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    let needsAuth = false;
    (async () => {
      try {
        const cfg = await initAuth().catch(() => null);
        if (cfg?.authEnabled) {
          const user = await getCurrentUser();
          if (!user) {
            if (!cancelled) redirectToLogin("/colecciones/");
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
            redirectToLogin("/colecciones/");
          } else {
            setStore(loadStore());
          }
          return;
        }
      } catch {
        if (needsAuth) {
          if (!cancelled) redirectToLogin("/colecciones/");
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

  const bookSeconds = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of store?.sessions ?? []) {
      if (s.bookId) map.set(s.bookId, (map.get(s.bookId) ?? 0) + s.seconds);
    }
    return map;
  }, [store?.sessions]);

  const booksOf = (collectionId: string): Book[] =>
    [...(store?.books ?? [])]
      .filter((b) => b.collectionId === collectionId)
      .sort((a, b) => a.title.localeCompare(b.title));

  const unassigned = useMemo(() => {
    const ids = new Set((store?.collections ?? []).map((c) => c.id));
    return (store?.books ?? []).filter((b) => !b.collectionId || !ids.has(b.collectionId));
  }, [store?.books, store?.collections]);

  /** Guarda el estado completo (en demo queda solo en memoria). */
  const persist = async (next: Store, okMsg: string) => {
    setStore(next);
    setError("");
    setNotice(okMsg);
    if (demo) return;
    try {
      await saveState(next);
    } catch {
      setError("No se pudo guardar en la base de datos. Tus cambios quedan en pantalla; recargá para reintentar.");
    }
  };

  const createCollection = (e: FormEvent) => {
    e.preventDefault();
    if (!store) return;
    const name = newName.trim();
    if (!name) return;
    if (store.collections.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) {
      setError(`Ya existe una colección llamada "${name}".`);
      return;
    }
    const collection: Collection = { id: uid(), name, createdAt: todayISO() };
    void persist(
      { ...store, collections: [...store.collections, collection] },
      `Colección "${name}" creada. Asignale libros desde Agregar/Editar libro.`,
    );
    setNewName("");
  };

  const commitRename = () => {
    if (!store || !editingId) return;
    const name = editingName.trim();
    if (!name) return;
    if (
      store.collections.some(
        (c) => c.id !== editingId && c.name.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      setError(`Ya existe una colección llamada "${name}".`);
      return;
    }
    void persist(
      {
        ...store,
        collections: store.collections.map((c) => (c.id === editingId ? { ...c, name } : c)),
      },
      `Colección renombrada a "${name}".`,
    );
    setEditingId(null);
  };

  const deleteCollection = (collection: Collection) => {
    if (!store) return;
    if (
      !window.confirm(
        `¿Borrar la colección "${collection.name}"? Sus libros quedan sin colección (no se borran).`,
      )
    ) {
      return;
    }
    void persist(
      {
        ...store,
        collections: store.collections.filter((c) => c.id !== collection.id),
        books: store.books.map((b) =>
          b.collectionId === collection.id ? { ...b, collectionId: null } : b,
        ),
      },
      `Colección "${collection.name}" borrada.`,
    );
  };

  if (!store) {
    return <p className="exl-loading">Abriendo tus colecciones…</p>;
  }

  const statsOf = (books: Book[]) => ({
    leyendo: books.filter((b) => bookStatus(b) === "leyendo").length,
    seconds: books.reduce((a, b) => a + (bookSeconds.get(b.id) ?? 0), 0),
  });

  const coversRow = (books: Book[]) => (
    <div className="exl-collection-covers" aria-hidden={books.length === 0}>
      {books.slice(0, 3).map((b) => (
        <BookCover key={b.id} title={b.title} coverUrl={b.coverUrl} />
      ))}
      {books.length > 3 && (
        <div className="exl-collection-more" title={`${books.length - 3} más`}>
          +{books.length - 3}
        </div>
      )}
      {books.length === 0 && (
        <p className="exl-collection-empty-note">
          Todavía sin libros. Asignalos desde Agregar/Editar libro.
        </p>
      )}
    </div>
  );

  return (
    <div className="exl-shell">
      <header className="exl-topbar">
        <div className="exl-topbar-in">
          <a className="exl-brand-link" href="/" aria-label="ExLibris — ir a la biblioteca">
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
            <span className="active" aria-current="page">Colecciones</span>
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

        <h2 className="exl-section-title">Colecciones</h2>
        <p className="exl-section-sub">
          Juntá los libros de una saga o un autor, como «Harry Potter». «Ver libros» abre la
          biblioteca filtrada por esta colección.
        </p>

        <form onSubmit={createCollection} className="exl-form-box exl-collection-create-card">
          <div className="ftitle">
            <span>NUEVA COLECCIÓN</span>
          </div>
          <div className="exl-collection-create">
            <input
              className="exl-input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej.: Harry Potter"
              aria-label="Nombre de la nueva colección"
            />
            <button type="submit" className="exl-btn exl-btn-primary exl-btn-sm" disabled={!newName.trim()}>
              ＋ Crear colección
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="exl-login-error">
            {error}
          </p>
        )}
        {notice && !error && (
          <p role="status" className="exl-collection-notice">
            {notice}
          </p>
        )}

        {store.collections.length === 0 ? (
          <div className="exl-empty">
            Todavía no hay colecciones.
            <br />
            Creá la primera acá arriba y asignale libros desde Agregar/Editar libro.
          </div>
        ) : (
          <div className="exl-collections-grid">
            {store.collections.map((c) => {
              const books = booksOf(c.id);
              const stats = statsOf(books);
              return (
                <article key={c.id} className="exl-collection-card">
                  <div className="exl-collection-card-head">
                    <span className="exl-collection-icon-tile" aria-hidden="true">
                      <CollectionIcon size={26} />
                    </span>
                    {editingId === c.id ? (
                      <input
                        className="exl-input"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        aria-label={`Nuevo nombre de ${c.name}`}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                      />
                    ) : (
                      <h3>{c.name}</h3>
                    )}
                  </div>

                  {coversRow(books)}

                  <p className="exl-collection-meta">
                    {books.length} {books.length === 1 ? "libro" : "libros"}
                    {stats.leyendo > 0 && ` · ${stats.leyendo} leyendo`}
                    {stats.seconds > 0 && ` · ${formatDuration(stats.seconds)} leídos`}
                  </p>

                  <div className="exl-collection-actions">
                    {editingId === c.id ? (
                      <>
                        <button type="button" className="exl-btn exl-btn-primary exl-btn-sm" onClick={commitRename} disabled={!editingName.trim()}>
                          Guardar
                        </button>
                        <button type="button" className="exl-btn exl-btn-ghost exl-btn-sm" onClick={() => setEditingId(null)}>
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <a className="exl-btn exl-btn-primary exl-btn-sm" href={`/?coleccion=${encodeURIComponent(c.id)}`}>
                          Ver libros
                        </a>
                        <button
                          type="button"
                          className="exl-btn exl-btn-ghost exl-btn-sm"
                          onClick={() => {
                            setEditingId(c.id);
                            setEditingName(c.name);
                            setError("");
                          }}
                        >
                          Renombrar
                        </button>
                        <button
                          type="button"
                          className="exl-btn exl-btn-ghost exl-btn-sm exl-collection-delete"
                          onClick={() => deleteCollection(c)}
                        >
                          Borrar
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}

            {unassigned.length > 0 && (
              <article className="exl-collection-card exl-collection-card-unassigned">
                <div className="exl-collection-card-head">
                  <span className="exl-collection-icon-tile" aria-hidden="true">
                    <CollectionIcon size={26} />
                  </span>
                  <h3>Sin colección</h3>
                </div>
                {coversRow(unassigned)}
                <p className="exl-collection-meta">
                  {unassigned.length} {unassigned.length === 1 ? "libro" : "libros"} fuera de una colección
                </p>
                <div className="exl-collection-actions">
                  <a className="exl-btn exl-btn-dark exl-btn-sm" href="/?coleccion=sin-coleccion">
                    Ver libros
                  </a>
                </div>
              </article>
            )}
          </div>
        )}
      </main>

      <footer className="exl-footer">
        <span>ExLibris - Tus datos se guardan en Neon Postgres (con caché local en este navegador).</span>
        <em>«Leer es viajar sin moverse del sillón.»</em>
      </footer>
    </div>
  );
}
