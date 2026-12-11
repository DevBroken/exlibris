import { useEffect, useMemo, useState } from "react";
import type { Book, ChapterNote, Highlight, HighlightColor } from "@/lib/types";
import {
  HIGHLIGHT_COLORS,
  STATUS_LABEL,
  bookStatus,
  formatDateISO,
  formatDuration,
  highlightStyle,
  isHexColor,
  locationLabel,
  progressPct,
  todayISO,
  uid,
  unitFull,
  unitLabel,
} from "@/lib/store";
import BookCover from "./BookCover";
import CollectionIcon from "./CollectionIcon";
import Stars from "./Stars";

export type DetailTab = "frases" | "comentarios";

interface BookDetailModalProps {
  book: Book;
  /** Nombre de la colección del libro (Punto 5), si pertenece a una. */
  collectionName?: string | null;
  bookSeconds: number;
  initialTab: DetailTab;
  /** Al abrir desde "Anotar pág./cap.", la nota nueva se pre-carga en esta unidad. */
  annotateUnit: number | null;
  onClose: () => void;
  onEditBook: (book: Book) => void;
  onDeleteBook: (book: Book) => void;
  onPatchBook: (id: string, patch: Partial<Book>) => void;
  onAddHighlight: (bookId: string, highlight: Highlight) => void;
  onDeleteHighlight: (bookId: string, highlightId: string) => void;
  onAddNote: (bookId: string, note: ChapterNote) => void;
  onDeleteNote: (bookId: string, noteId: string) => void;
}

const COLOR_ORDER: HighlightColor[] = ["amarillo", "rosa", "verde", "celeste", "violeta"];

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: "-3px" }}>
      <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7m4 4v6m4-6v6" />
    </svg>
  );
}

export default function BookDetailModal({
  book,
  collectionName,
  bookSeconds,
  initialTab,
  annotateUnit,
  onClose,
  onEditBook,
  onDeleteBook,
  onPatchBook,
  onAddHighlight,
  onDeleteHighlight,
  onAddNote,
  onDeleteNote,
}: BookDetailModalProps) {
  const [tab, setTab] = useState<DetailTab>(initialTab);
  const [currentInput, setCurrentInput] = useState(String(book.current));

  // Frase nueva
  const [hlText, setHlText] = useState("");
  const [hlLocation, setHlLocation] = useState("");
  // Preset ("amarillo"…) o hex personalizado "#rrggbb" elegido con el selector (Punto 4).
  const [hlColor, setHlColor] = useState<string>("amarillo");
  const hlIsCustom = isHexColor(hlColor);

  // Comentario por página/capítulo
  const [noteUnit, setNoteUnit] = useState(annotateUnit ?? book.current);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteComment, setNoteComment] = useState("");
  const [noteRating, setNoteRating] = useState(0);
  const [noteDate, setNoteDate] = useState(todayISO());

  const status = bookStatus(book);
  const pct = progressPct(book);
  const barColor = status === "leido" ? "#157a5b" : "#bc5633";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Si el avance cambia desde afuera (ej. +1), el input de la ficha lo sigue.
  useEffect(() => {
    setCurrentInput(String(book.current));
  }, [book.current]);

  const sortedNotes = useMemo(
    () =>
      [...book.notes].sort(
        (a, b) => b.unitNumber - a.unitNumber || b.date.localeCompare(a.date),
      ),
    [book.notes],
  );

  const applyCurrent = () => {
    const n = parseInt(currentInput, 10);
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(0, Math.min(book.total, n));
    const patch: Partial<Book> = { current: clamped };
    if (clamped > 0 && !book.startDate) patch.startDate = todayISO();
    if (clamped >= book.total) patch.endDate = book.endDate || todayISO();
    if (clamped < book.total) patch.endDate = "";
    onPatchBook(book.id, patch);
    setNoteUnit(clamped);
  };

  const markRead = () =>
    onPatchBook(book.id, {
      current: book.total,
      endDate: book.endDate || todayISO(),
      startDate: book.startDate || todayISO(),
    });

  const reopen = () =>
    onPatchBook(book.id, {
      current: Math.max(0, book.total - 1),
      endDate: "",
    });

  const saveHighlight = () => {
    const text = hlText.trim();
    if (!text) return;
    onAddHighlight(book.id, {
      id: uid(),
      text,
      location: hlLocation.trim() || locationLabel(book.unit, book.current),
      color: hlColor,
      createdAt: todayISO(),
    });
    setHlText("");
    setHlLocation("");
  };

  const saveNote = () => {
    const comment = noteComment.trim();
    if (!comment) return;
    const unit = Math.max(0, Math.min(book.total, noteUnit || book.current));
    onAddNote(book.id, {
      id: uid(),
      unitNumber: unit,
      title: noteTitle.trim(),
      comment,
      rating: noteRating,
      date: noteDate || todayISO(),
      createdAt: todayISO(),
    });
    setNoteTitle("");
    setNoteComment("");
    setNoteRating(0);
    // La próxima nota arranca en la siguiente unidad, como seguir leyendo.
    setNoteUnit(Math.min(book.total, unit + 1));
  };

  return (
    <div className="exl-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="exl-modal" role="dialog" aria-modal="true" aria-label={`Ficha de ${book.title}`}>
        <div className="exl-modal-head">
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>
            <span className="unit-tag">◷ {formatDuration(bookSeconds)} leídos</span>
            <span className="unit-tag">{unitFull(book.unit)}</span>
            <span style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
              <button type="button" className="exl-icon-btn" onClick={() => onEditBook(book)} aria-label="Editar libro" title="Editar libro">✎</button>
              <button
                type="button"
                className="exl-icon-btn danger"
                aria-label="Eliminar libro"
                title="Eliminar libro"
                onClick={() => {
                  if (window.confirm(`¿Eliminar "${book.title}" y todas sus notas, frases y sesiones?`)) {
                    onDeleteBook(book);
                  }
                }}
              >
                <TrashIcon />
              </button>
              <button type="button" className="exl-icon-btn" onClick={onClose} aria-label="Cerrar ficha">✕</button>
            </span>
          </div>
          <div className="exl-modal-title">
            <BookCover title={book.title} coverUrl={book.coverUrl} size="lg" />
            <div>
              <h2>{book.title}</h2>
              <p className="author">{book.author}</p>
              {collectionName && (
                <span className="exl-collection-tag" style={{ marginTop: 6 }}>
                  <CollectionIcon size={13} /> {collectionName}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="exl-modal-body">
          <div className="exl-progress-box">
            <div className="row1">
              <span className="label">PROGRESO DE LECTURA</span>
              <span className="amount" style={{ color: barColor }}>
                {book.current} de {book.total} {unitLabel(book.unit, book.total)} ({pct}%)
              </span>
            </div>
            <div className="exl-bar" style={{ marginTop: 10, height: 11 }}>
              <i style={{ width: `${pct}%`, background: barColor }} />
            </div>
            <div className="exl-progress-actions">
              <label htmlFor="ficha-current">
                {book.unit === "paginas" ? "Página" : "Capítulo"} actual:
              </label>
              <input
                id="ficha-current"
                className="exl-input"
                type="number"
                min={0}
                max={book.total}
                value={currentInput}
                onChange={(e) => setCurrentInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyCurrent()}
              />
              <button type="button" className="exl-btn exl-btn-dark exl-btn-sm" onClick={applyCurrent}>
                Actualizar
              </button>
              <button
                type="button"
                className="exl-note-btn"
                onClick={() => {
                  const next = Math.min(book.total, book.current + 1);
                  onPatchBook(book.id, { current: next, startDate: book.startDate || todayISO() });
                  setCurrentInput(String(next));
                  setNoteUnit(next);
                }}
                title="Avanzar una unidad y preparar la nota en ella"
              >
                +1 y anotar
              </button>
              <span style={{ marginLeft: "auto" }}>
                {status === "leido" ? (
                  <button type="button" className="exl-btn exl-btn-ghost exl-btn-sm" onClick={reopen}>
                    ↩ Reabrir lectura
                  </button>
                ) : (
                  <button type="button" className="exl-btn exl-btn-green exl-btn-sm" onClick={markRead}>
                    ✓ Marcar como Leído
                  </button>
                )}
              </span>
            </div>
          </div>

          <div className="exl-meta-grid">
            <div>
              <label htmlFor="ficha-start">FECHA DE INICIO</label>
              <input
                id="ficha-start"
                className="exl-input"
                type="date"
                value={book.startDate}
                onChange={(e) => onPatchBook(book.id, { startDate: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="ficha-end">FECHA DE FINALIZACIÓN</label>
              <input
                id="ficha-end"
                className="exl-input"
                type="date"
                value={book.endDate}
                onChange={(e) => onPatchBook(book.id, { endDate: e.target.value })}
              />
            </div>
            <div>
              <label>CALIFICACIÓN</label>
              <Stars
                value={book.rating}
                size={17}
                onChange={(v) => onPatchBook(book.id, { rating: v })}
              />
            </div>
            <div>
              <label>TIEMPO TOTAL</label>
              <div style={{ fontWeight: 800, fontSize: 16, paddingTop: 6 }}>
                {formatDuration(bookSeconds)}
              </div>
            </div>
          </div>

          <div className="exl-tabs2" role="tablist" aria-label="Secciones de la ficha">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "frases"}
              className={`exl-tab2${tab === "frases" ? " active" : ""}`}
              onClick={() => setTab("frases")}
            >
              ⚑ Frases y Marcadores ({book.highlights.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "comentarios"}
              className={`exl-tab2${tab === "comentarios" ? " active" : ""}`}
              onClick={() => setTab("comentarios")}
            >
              ✎ Mis Comentarios y Reseña ({book.notes.length})
            </button>
          </div>

          {tab === "frases" && (
            <>
              <div className="exl-form-box">
                <div className="ftitle">
                  <span>SUBRAYAR NUEVA FRASE O FRAGMENTO</span>
                  <span className="color-dots">
                    Color:
                    {COLOR_ORDER.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`dot${hlColor === c ? " sel" : ""}`}
                        style={{ background: HIGHLIGHT_COLORS[c].hex }}
                        onClick={() => setHlColor(c)}
                        aria-label={`Resaltar en ${c}`}
                        aria-pressed={hlColor === c}
                      />
                    ))}
                    <label
                      className={`dot exl-custom-color${hlIsCustom ? " sel" : ""}`}
                      style={{
                        background: hlIsCustom
                          ? hlColor
                          : "conic-gradient(#f49ac1, #f2d24b, #7fd6a4, #8fc3f0, #bda6f2, #f49ac1)",
                      }}
                      title={hlIsCustom ? `Color personalizado ${hlColor} (clic para cambiarlo)` : "Elegir un color personalizado"}
                    >
                      <span aria-hidden="true">+</span>
                      <input
                        type="color"
                        className="exl-custom-color-input"
                        value={hlIsCustom ? hlColor : "#bc5633"}
                        onChange={(e) => setHlColor(e.target.value.toLowerCase())}
                        aria-label="Color personalizado para la frase"
                      />
                    </label>
                  </span>
                </div>
                <textarea
                  className="exl-textarea"
                  style={{ marginTop: 12, minHeight: 76, resize: "vertical" }}
                  placeholder="Escribe o pega aquí la frase que te inspiró…"
                  value={hlText}
                  onChange={(e) => setHlText(e.target.value)}
                />
                <div className="exl-form-row">
                  <input
                    className="exl-input short"
                    placeholder={`Ubicación opcional (ej. ${locationLabel(book.unit, 42)})`}
                    value={hlLocation}
                    onChange={(e) => setHlLocation(e.target.value)}
                    aria-label="Ubicación de la frase"
                  />
                  <button
                    type="button"
                    className="exl-btn exl-btn-primary exl-btn-sm"
                    style={{ marginLeft: "auto" }}
                    onClick={saveHighlight}
                    disabled={!hlText.trim()}
                  >
                    ⚑ Guardar Marcador
                  </button>
                </div>
              </div>

              {book.highlights.length === 0 ? (
                <div className="exl-empty">
                  Todavía no marcaste frases en este libro.
                  <br />
                  Subraya la primera cuando una línea te inspire.
                </div>
              ) : (
                book.highlights.map((h) => (
                  <article
                    key={h.id}
                    className="exl-highlight"
                    style={{ background: highlightStyle(h.color).bg, borderColor: highlightStyle(h.color).border }}
                  >
                    <span className="htag">
                      {isHexColor(h.color) ? `COLOR PROPIO ${h.color.toUpperCase()}` : h.color.toUpperCase()}
                    </span>
                    <span className="hwhere">• {h.location}</span>
                    <button
                      type="button"
                      className="exl-icon-btn del"
                      onClick={() => onDeleteHighlight(book.id, h.id)}
                      aria-label="Eliminar marcador"
                    >
                      <TrashIcon />
                    </button>
                    <p>«{h.text}»</p>
                  </article>
                ))
              )}
            </>
          )}

          {tab === "comentarios" && (
            <>
              <div className="exl-form-box">
                <div className="ftitle">
                  <span>
                    COMENTAR SOBRE {locationLabel(book.unit, noteUnit || 0).toUpperCase()}
                  </span>
                  <Stars value={noteRating} onChange={setNoteRating} size={15} />
                </div>
                <div className="exl-form-row" style={{ alignItems: "flex-start" }}>
                  <div style={{ flex: "none" }}>
                    <label htmlFor="note-unit" style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", display: "block", marginBottom: 5 }}>
                      {book.unit === "paginas" ? "Página" : "Capítulo"}
                    </label>
                    <input
                      id="note-unit"
                      className="exl-input"
                      style={{ width: 96 }}
                      type="number"
                      min={0}
                      max={book.total}
                      value={noteUnit}
                      onChange={(e) => setNoteUnit(parseInt(e.target.value, 10) || 0)}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <label htmlFor="note-title" style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", display: "block", marginBottom: 5 }}>
                      Título (opcional)
                    </label>
                    <input
                      id="note-title"
                      className="exl-input"
                      placeholder={book.unit === "paginas" ? "Ej.: El giro de la trama" : "Ej.: La carta"}
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                    />
                  </div>
                  <div style={{ flex: "none" }}>
                    <label htmlFor="note-date" style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", display: "block", marginBottom: 5 }}>
                      Fecha
                    </label>
                    <input
                      id="note-date"
                      className="exl-input"
                      type="date"
                      value={noteDate}
                      onChange={(e) => setNoteDate(e.target.value)}
                    />
                  </div>
                </div>
                <textarea
                  className="exl-textarea"
                  style={{ marginTop: 12, minHeight: 92, resize: "vertical" }}
                  placeholder="¿Qué te pareció esta página/capítulo? Escribe tu reseña, lo que sentiste, qué destacarías…"
                  value={noteComment}
                  onChange={(e) => setNoteComment(e.target.value)}
                  aria-label="Comentario o reseña"
                />
                <div className="exl-form-row">
                  <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
                    Al guardar, esta nota queda en la ficha de {locationLabel(book.unit, noteUnit || 0)}.
                  </span>
                  <button
                    type="button"
                    className="exl-btn exl-btn-primary exl-btn-sm"
                    style={{ marginLeft: "auto" }}
                    onClick={saveNote}
                    disabled={!noteComment.trim()}
                  >
                    Guardar comentario
                  </button>
                </div>
              </div>

              {sortedNotes.length === 0 ? (
                <div className="exl-empty">
                  Sin comentarios todavía.
                  <br />
                  Cuando termines una {book.unit === "paginas" ? "página" : "capítulo"} que te mueva, déjale una nota aquí.
                </div>
              ) : (
                sortedNotes.map((n) => (
                  <article key={n.id} className="exl-note">
                    <div className="nhead">
                      <span className="nloc">{locationLabel(book.unit, n.unitNumber)}</span>
                      <span>{formatDateISO(n.date)}</span>
                      {n.rating > 0 && <Stars value={n.rating} size={12} />}
                      <button
                        type="button"
                        className="exl-icon-btn"
                        style={{ marginLeft: "auto" }}
                        onClick={() => onDeleteNote(book.id, n.id)}
                        aria-label="Eliminar comentario"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                    {n.title && <h4>{n.title}</h4>}
                    <p>{n.comment}</p>
                  </article>
                ))
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
