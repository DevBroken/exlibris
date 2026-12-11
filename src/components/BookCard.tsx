import type { Book } from "@/lib/types";
import {
  STATUS_LABEL,
  bookStatus,
  formatDuration,
  progressPct,
  unitFull,
  unitLabel,
} from "@/lib/store";
import BookCover from "./BookCover";
import CollectionIcon from "./CollectionIcon";
import Stars from "./Stars";

interface BookCardProps {
  book: Book;
  /** Nombre de la colección del libro (Punto 5), si pertenece a una. */
  collectionName?: string | null;
  /** Segundos leídos acumulados en este libro. */
  bookSeconds: number;
  onAdvance: (book: Book, delta: number) => void;
  onOpen: (book: Book) => void;
  /** Abre la ficha directo en "Mis Comentarios" para anotar la página/capítulo actual. */
  onAnnotate: (book: Book) => void;
}

export default function BookCard({ book, collectionName, bookSeconds, onAdvance, onOpen, onAnnotate }: BookCardProps) {
  const status = bookStatus(book);
  const pct = progressPct(book);
  const barColor = status === "leido" ? "#157a5b" : "#bc5633";
  const one = book.unit === "paginas" ? "pág." : "cap.";

  return (
    <article className="exl-book">
      <div className="exl-book-bar" style={{ background: barColor }} />
      <div className="exl-book-body">
        <div className="exl-book-head">
          <BookCover title={book.title} coverUrl={book.coverUrl} />
          <div className="exl-book-head-text">
            <div className="exl-book-top">
              <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>
              <span className="unit-tag">{unitFull(book.unit)}</span>
            </div>
            <h3>{book.title}</h3>
            <p className="exl-author">{book.author}</p>
            {collectionName && (
              <span className="exl-collection-tag">
                <CollectionIcon size={13} /> {collectionName}
              </span>
            )}
          </div>
        </div>

        <div className="exl-progress-meta">
          <span>
            <b>{book.current}</b> de {book.total} {unitLabel(book.unit, book.total)} ({pct}%)
          </span>
          <b>{pct}%</b>
        </div>
        <div className="exl-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progreso de ${book.title}`}>
          <i style={{ width: `${pct}%`, background: barColor }} />
        </div>

        {status === "leido" && (
          <div style={{ marginTop: 10 }}>
            <Stars value={book.rating} />
          </div>
        )}

        <div className="exl-card-actions">
          {status !== "leido" && (
            <>
              <button
                type="button"
                className="exl-step-btn"
                onClick={() => onAdvance(book, -1)}
                disabled={book.current <= 0}
                aria-label={`Retroceder 1 ${one}`}
                title="Retroceder (corregir)"
              >
                −1
              </button>
              <button
                type="button"
                className="exl-step-btn"
                onClick={() => onAdvance(book, 1)}
              >
                +1 {one}
              </button>
              {book.unit === "paginas" && (
                <button
                  type="button"
                  className="exl-step-btn"
                  onClick={() => onAdvance(book, 10)}
                >
                  +10 págs.
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="exl-note-btn"
            style={{ flex: status === "leido" ? 1 : undefined }}
            onClick={() => onAnnotate(book)}
            title={`Comentar la ${book.unit === "paginas" ? "página" : "capítulo"} ${book.current}`}
          >
            ✎ Anotar {one} {book.current}
          </button>
        </div>
      </div>

      <div className="exl-book-foot">
        <span title="Frases marcadas">⚑ {book.highlights.length}</span>
        <span title="Notas y comentarios">✎ {book.notes.length}</span>
        <span title="Tiempo de lectura registrado">◷ {formatDuration(bookSeconds)}</span>
        <button type="button" className="exl-open" onClick={() => onOpen(book)}>
          Abrir ficha →
        </button>
      </div>
    </article>
  );
}
