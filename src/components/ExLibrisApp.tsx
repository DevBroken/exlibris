import { useEffect, useMemo, useRef, useState } from "react";
import type {
  Book,
  ChapterNote,
  Collection,
  Highlight,
  ReadingSession,
  Status,
  Store,
} from "@/lib/types";
import {
  bookStatus,
  formatDuration,
  loadStore,
  locationLabel,
  saveStore,
  todayISO,
  uid,
} from "@/lib/store";
import { fetchStateWithMeta, saveState } from "@/lib/api";
import {
  getCurrentUser,
  initAuth,
  redirectToLogin,
  type AuthUser,
} from "@/lib/auth";
import AuthWidget from "./AuthWidget";
import BookCard from "./BookCard";
import CollectionsModal from "./CollectionsModal";
import BookDetailModal, { type DetailTab } from "./BookDetailModal";
import BookFormModal from "./BookFormModal";
import TimerPanel from "./TimerPanel";

type Filter = "todos" | Status;

export default function ExLibrisApp() {
  const [mounted, setMounted] = useState(false);
  const [demo, setDemo] = useState(false);
  // Login Neon Auth (Punto 7): solo se activa si el deploy lo configura.
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [filter, setFilter] = useState<Filter>("todos");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  // Ficha / formulario
  const [openBookId, setOpenBookId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("frases");
  const [annotateUnit, setAnnotateUnit] = useState<number | null>(null);
  const [formInitial, setFormInitial] = useState<Book | null | "hidden">("hidden");

  // Colecciones (Punto 5): null = todas · "sin-coleccion" = sin grupo · id = esa colección
  const [collectionFilter, setCollectionFilter] = useState<string | null>(null);
  const [collectionsOpen, setCollectionsOpen] = useState(false);

  // Fuente principal: Neon Postgres vía /api/state.
  // Si la API no responde (dev sin servidor, offline), se sigue con la
  // copia local de localStorage para no perder el hilo de lectura.
  useEffect(() => {
    let cancelled = false;
    let needsAuth = false;
    (async () => {
      try {
        // Punto 7: si el deploy requiere login, validar sesión antes de pedir datos.
        const cfg = await initAuth().catch(() => null);
        if (cfg?.authEnabled) {
          const user = await getCurrentUser();
          if (!user) {
            if (!cancelled) redirectToLogin(window.location.pathname + window.location.search);
            return;
          }
          needsAuth = true;
          if (!cancelled) {
            setAuthRequired(true);
            setAuthUser(user);
          }
        }
        const { state: remote, demo: isDemo } = await fetchStateWithMeta();
        if (!cancelled && remote && Array.isArray(remote.books)) {
          setDemo(isDemo);
          setStore(remote);
        } else if (!cancelled && !needsAuth) {
          setStore(loadStore());
        }
      } catch {
        if (cancelled) return;
        if (needsAuth) {
          // Con login no se cae a la caché local (mezclaría usuarios en el navegador).
          redirectToLogin(window.location.pathname + window.location.search);
          return;
        }
        setStore(loadStore());
      }
      if (!cancelled) setMounted(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!mounted || !store || demo) return; // en demo no se persiste nada
    // Con login la API es la única fuente: nada de caché local compartida entre usuarios.
    if (!authRequired) saveStore(store);
    const t = window.setTimeout(() => {
      saveState(store).catch(() => {
        /* reintenta en el próximo cambio */
      });
    }, 400);
    return () => window.clearTimeout(t);
  }, [store, mounted, demo, authRequired]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  };

  const update = (fn: (s: Store) => Store) =>
    setStore((prev) => (prev ? fn(prev) : prev));

  const patchBook = (id: string, patch: Partial<Book>) =>
    update((s) => ({
      ...s,
      books: s.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));

  /* ---------- sesiones / cronómetro ---------- */
  const registerSession = (
    bookId: string | null,
    seconds: number,
    unitValue: number | null,
    startedAtIso?: string | null,
    endedAtIso?: string | null,
  ) => {
    const session: ReadingSession = {
      id: uid(),
      bookId,
      date: todayISO(),
      seconds,
      unitValue,
      startedAt: startedAtIso ?? "",
      endedAt: endedAtIso ?? "",
    };
    update((s) => {
      let books = s.books;
      if (bookId && unitValue != null) {
        books = s.books.map((b) => {
          if (b.id !== bookId) return b;
          const cur = Math.max(0, Math.min(b.total, unitValue));
          return {
            ...b,
            current: cur,
            startDate: b.startDate || todayISO(),
            endDate: cur >= b.total ? b.endDate || todayISO() : "",
          };
        });
      }
      return { ...s, sessions: [...s.sessions, session], books };
    });
    const book = bookId ? store?.books.find((b) => b.id === bookId) : undefined;
    showToast(
      book
        ? `Sesión guardada: ${formatDuration(seconds)} en "${book.title}"${unitValue != null ? `, hasta ${locationLabel(book.unit, unitValue)}` : ""}.`
        : `Sesión de lectura libre guardada: ${formatDuration(seconds)}.`,
    );
  };

  /* ---------- libros ---------- */
  const advanceBook = (book: Book, delta: number) => {
    const next = Math.max(0, Math.min(book.total, book.current + delta));
    if (next === book.current) return;
    patchBook(book.id, {
      current: next,
      startDate: book.startDate || (next > 0 ? todayISO() : book.startDate),
      endDate: next >= book.total ? book.endDate || todayISO() : "",
    });
    if (next >= book.total) showToast(`¡Terminaste "${book.title}"!`);
  };

  const saveBookForm = (data: Omit<Book, "id" | "createdAt" | "highlights" | "notes">) => {
    if (formInitial === "hidden" || formInitial === null) {
      const book: Book = {
        ...data,
        id: uid(),
        createdAt: todayISO(),
        highlights: [],
        notes: [],
      };
      update((s) => ({ ...s, books: [book, ...s.books] }));
      showToast(`"${book.title}" se agregó a tu biblioteca.`);
    } else {
      patchBook(formInitial.id, data);
      showToast(`"${data.title}" actualizado.`);
    }
    setFormInitial("hidden");
  };

  const deleteBook = (book: Book) => {
    update((s) => ({
      ...s,
      books: s.books.filter((b) => b.id !== book.id),
      sessions: s.sessions.filter((x) => x.bookId !== book.id),
      timer:
        s.timer.bookId === book.id ? { ...s.timer, bookId: null } : s.timer,
    }));
    setOpenBookId(null);
    showToast(`"${book.title}" eliminado.`);
  };

  /* ---------- colecciones ---------- */
  const createCollection = (name: string) => {
    const collection: Collection = { id: uid(), name, createdAt: todayISO() };
    update((s) => ({ ...s, collections: [...s.collections, collection] }));
    showToast(`Colección "${name}" creada. Asignale libros desde Agregar/Editar libro.`);
  };

  const renameCollection = (id: string, name: string) => {
    update((s) => ({
      ...s,
      collections: s.collections.map((c) => (c.id === id ? { ...c, name } : c)),
    }));
    showToast(`Colección renombrada a "${name}".`);
  };

  const deleteCollection = (collection: Collection) => {
    update((s) => ({
      ...s,
      collections: s.collections.filter((c) => c.id !== collection.id),
      books: s.books.map((b) => (b.collectionId === collection.id ? { ...b, collectionId: null } : b)),
    }));
    setCollectionFilter((prev) => (prev === collection.id ? null : prev));
    showToast(`Colección "${collection.name}" borrada; sus libros quedan sin colección.`);
  };

  /* ---------- ficha: frases y notas ---------- */
  const openDetail = (book: Book, tab: DetailTab, unit: number | null) => {
    setDetailTab(tab);
    setAnnotateUnit(unit);
    setOpenBookId(book.id);
  };

  const addHighlight = (bookId: string, highlight: Highlight) => {
    update((s) => ({
      ...s,
      books: s.books.map((b) =>
        b.id === bookId ? { ...b, highlights: [highlight, ...b.highlights] } : b,
      ),
    }));
    showToast("Frase marcada guardada.");
  };

  const deleteHighlight = (bookId: string, highlightId: string) =>
    update((s) => ({
      ...s,
      books: s.books.map((b) =>
        b.id === bookId
          ? { ...b, highlights: b.highlights.filter((h) => h.id !== highlightId) }
          : b,
      ),
    }));

  const addNote = (bookId: string, note: ChapterNote) => {
    update((s) => ({
      ...s,
      books: s.books.map((b) => {
        if (b.id !== bookId) return b;
        const next: Book = { ...b, notes: [note, ...b.notes] };
        // Si la nota es de una unidad más adelantada que el avance, el avance la sigue.
        if (note.unitNumber > b.current) {
          next.current = note.unitNumber;
          next.startDate = b.startDate || todayISO();
          if (note.unitNumber >= b.total) next.endDate = b.endDate || todayISO();
        }
        return next;
      }),
    }));
    const book = store?.books.find((b) => b.id === bookId);
    showToast(
      book
        ? `Comentario guardado en ${locationLabel(book.unit, note.unitNumber)}.`
        : "Comentario guardado.",
    );
  };

  const deleteNote = (bookId: string, noteId: string) =>
    update((s) => ({
      ...s,
      books: s.books.map((b) =>
        b.id === bookId ? { ...b, notes: b.notes.filter((n) => n.id !== noteId) } : b,
      ),
    }));

  /* ---------- derivados ---------- */
  const bookSeconds = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of store?.sessions ?? []) {
      if (s.bookId) map.set(s.bookId, (map.get(s.bookId) ?? 0) + s.seconds);
    }
    return map;
  }, [store?.sessions]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { todos: 0, leyendo: 0, leido: 0, pendiente: 0 };
    for (const b of store?.books ?? []) {
      c.todos += 1;
      c[bookStatus(b)] += 1;
    }
    return c;
  }, [store?.books]);

  const totalSeconds = useMemo(
    () => (store?.sessions ?? []).reduce((a, s) => a + s.seconds, 0),
    [store?.sessions],
  );

  const collectionNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of store?.collections ?? []) map.set(c.id, c.name);
    return map;
  }, [store?.collections]);

  const collectionCounts = useMemo(() => {
    const map = new Map<string, number>();
    let sinColeccion = 0;
    for (const b of store?.books ?? []) {
      if (b.collectionId && (store?.collections ?? []).some((c) => c.id === b.collectionId)) {
        map.set(b.collectionId, (map.get(b.collectionId) ?? 0) + 1);
      } else {
        sinColeccion += 1;
      }
    }
    return { porColeccion: map, sinColeccion };
  }, [store?.books, store?.collections]);

  const visibleBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (store?.books ?? []).filter((b) => {
      if (filter !== "todos" && bookStatus(b) !== filter) return false;
      if (collectionFilter === "sin-coleccion") {
        const tieneColeccion =
          !!b.collectionId && (store?.collections ?? []).some((c) => c.id === b.collectionId);
        if (tieneColeccion) return false;
      } else if (collectionFilter !== null && b.collectionId !== collectionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)
      );
    });
  }, [store?.books, filter, query, collectionFilter, store?.collections]);

  const openBook = openBookId
    ? (store?.books.find((b) => b.id === openBookId) ?? null)
    : null;

  // Desde /calendario/ se vuelve con ?ficha=<id>: abrir esa ficha una vez.
  useEffect(() => {
    if (!store) return;
    const id = new URLSearchParams(window.location.search).get("ficha");
    if (!id) return;
    if (store.books.some((b) => b.id === id)) {
      setDetailTab("frases");
      setAnnotateUnit(null);
      setOpenBookId(id);
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, [store]);

  if (!mounted || !store) {
    return <p className="exl-loading">Abriendo tu biblioteca…</p>;
  }

  return (
    <div className="exl-shell">
      <header className="exl-topbar">
        <div className="exl-topbar-in">
          <div className="exl-brand">
            <div className="exl-logo" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" />
                <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
              </svg>
            </div>
            <div>
              <h1>ExLibris</h1>
              <p>Diario de lectura &amp; citas personales</p>
            </div>
          </div>

          <nav className="exl-nav" aria-label="Páginas">
            <span className="active" aria-current="page">Biblioteca</span>
            <a href="/calendario/">Calendario</a>
            <a href="/sesiones/">Sesiones</a>
          </nav>

          {authUser && <AuthWidget email={authUser.email} />}

        </div>
      </header>

      <main className="exl-main">
        {demo && (
          <div className="exl-demo-banner" role="status">
            Modo demo — estás viendo datos de ejemplo. Podés explorar todo, pero nada se guarda.
          </div>
        )}
        <div className="exl-session-grid">
          <TimerPanel
            books={store.books}
            timer={store.timer}
            onTimerChange={(timer) => update((s) => ({ ...s, timer }))}
            onRegister={registerSession}
          />
          <aside className="exl-stats-panel" aria-label="Estadísticas de tu biblioteca">
            <div className="exl-stats-head">
              <div className="exl-stats-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <path d="M5 20v-6M12 20V6M19 20v-9" />
                </svg>
              </div>
              <div>
                <h2>Estadísticas</h2>
                <p>Tu biblioteca en números.</p>
              </div>
            </div>
            <div className="exl-stats-grid">
              <div className="exl-big-stat"><b className="terra">{counts.leyendo}</b><span>LEYENDO</span></div>
              <div className="exl-big-stat"><b>{counts.leido}</b><span>LEÍDOS</span></div>
              <div className="exl-big-stat"><b>{counts.pendiente}</b><span>PENDIENTES</span></div>
              <div className="exl-big-stat"><b className="amber">{formatDuration(totalSeconds)}</b><span>TIEMPO TOTAL</span></div>
            </div>
          </aside>
        </div>

        <div className="exl-collections-bar" aria-label="Filtrar por colección">
          <button
            type="button"
            className={`exl-chip${collectionFilter === null ? " active" : ""}`}
            onClick={() => setCollectionFilter(null)}
            aria-pressed={collectionFilter === null}
          >
            Todas <span className="n">{store.books.length}</span>
          </button>
          {store.collections.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`exl-chip${collectionFilter === c.id ? " active" : ""}`}
              onClick={() => setCollectionFilter(collectionFilter === c.id ? null : c.id)}
              aria-pressed={collectionFilter === c.id}
            >
              📚 {c.name} <span className="n">{collectionCounts.porColeccion.get(c.id) ?? 0}</span>
            </button>
          ))}
          <button
            type="button"
            className={`exl-chip${collectionFilter === "sin-coleccion" ? " active" : ""}`}
            onClick={() =>
              setCollectionFilter(collectionFilter === "sin-coleccion" ? null : "sin-coleccion")
            }
            aria-pressed={collectionFilter === "sin-coleccion"}
          >
            Sin colección <span className="n">{collectionCounts.sinColeccion}</span>
          </button>
          <button
            type="button"
            className="exl-btn exl-btn-ghost exl-btn-sm exl-collections-manage"
            onClick={() => setCollectionsOpen(true)}
          >
            📚 {store.collections.length > 0 ? "Gestionar colecciones" : "＋ Nueva colección"}
          </button>
        </div>

        <div className="exl-toolbar">
          <div className="exl-tabs" role="tablist" aria-label="Filtrar biblioteca">
            {(
              [
                ["todos", "Todos"],
                ["leyendo", "Leyendo"],
                ["leido", "Leídos"],
                ["pendiente", "Pendientes"],
              ] as [Filter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`exl-tab${filter === key ? " active" : ""}`}
                onClick={() => setFilter(key)}
              >
                {label} <span className="n">{counts[key]}</span>
              </button>
            ))}
          </div>
          <label className="exl-search">
            <span className="ico" aria-hidden="true">⌕</span>
            <input
              className="exl-input"
              type="search"
              placeholder="Buscar por título o autor…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Buscar por título o autor"
            />
          </label>
        </div>

        {visibleBooks.length === 0 ? (
          <div className="exl-empty">
            {store.books.length === 0 ? (
              <>
                Tu biblioteca está vacía.
                <br />
                <button
                  type="button"
                  className="exl-btn exl-btn-primary exl-btn-sm"
                  style={{ marginTop: 12 }}
                  onClick={() => setFormInitial(null)}
                >
                  ＋ Agregar tu primer libro
                </button>
              </>
            ) : (
              <>
                Nada por acá con este filtro.
                <br />
                Probá con otra búsqueda o cambiá de pestaña.
              </>
            )}
          </div>
        ) : (
          <div className="exl-grid">
            {visibleBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                collectionName={book.collectionId ? collectionNameById.get(book.collectionId) ?? null : null}
                bookSeconds={bookSeconds.get(book.id) ?? 0}
                onAdvance={advanceBook}
                onOpen={(b) => openDetail(b, "frases", null)}
                onAnnotate={(b) => openDetail(b, "comentarios", b.current)}
              />
            ))}
          </div>
        )}

      </main>

      <button
        type="button"
        className="exl-btn exl-btn-primary exl-fab"
        onClick={() => setFormInitial(null)}
        aria-label="Agregar libro"
      >
        ＋ Agregar libro
      </button>

      <footer className="exl-footer">
        <span>ExLibris — Tus datos se guardan en Neon Postgres (con caché local en este navegador).</span>
        <em>«Leer es viajar sin moverse del sillón.»</em>
      </footer>

      {openBook && (
        <BookDetailModal
          key={openBook.id}
          book={openBook}
          collectionName={openBook.collectionId ? collectionNameById.get(openBook.collectionId) ?? null : null}
          bookSeconds={bookSeconds.get(openBook.id) ?? 0}
          initialTab={detailTab}
          annotateUnit={annotateUnit}
          onClose={() => setOpenBookId(null)}
          onEditBook={(b) => setFormInitial(b)}
          onDeleteBook={deleteBook}
          onPatchBook={patchBook}
          onAddHighlight={addHighlight}
          onDeleteHighlight={deleteHighlight}
          onAddNote={addNote}
          onDeleteNote={deleteNote}
        />
      )}

      {formInitial !== "hidden" && (
        <BookFormModal
          initial={formInitial}
          collections={store.collections}
          onClose={() => setFormInitial("hidden")}
          onSave={saveBookForm}
        />
      )}

      {collectionsOpen && (
        <CollectionsModal
          collections={store.collections}
          books={store.books}
          onClose={() => setCollectionsOpen(false)}
          onCreate={createCollection}
          onRename={renameCollection}
          onDelete={deleteCollection}
        />
      )}

      {toast && (
        <div className="exl-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
