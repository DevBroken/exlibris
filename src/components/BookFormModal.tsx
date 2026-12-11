import { useEffect, useState, type FormEvent } from "react";
import type { Book, Collection, UnitType } from "@/lib/types";
import { STATUS_LABEL, bookStatus, todayISO } from "@/lib/store";
import Stars from "./Stars";

interface BookFormModalProps {
  /** null = libro nuevo. */
  initial: Book | null;
  collections: Collection[];
  onClose: () => void;
  onSave: (data: Omit<Book, "id" | "createdAt" | "highlights" | "notes">) => void;
}

export default function BookFormModal({ initial, collections, onClose, onSave }: BookFormModalProps) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [author, setAuthor] = useState(initial?.author ?? "");
  const [unit, setUnit] = useState<UnitType>(initial?.unit ?? "paginas");
  const [total, setTotal] = useState(initial ? String(initial.total) : "");
  const [current, setCurrent] = useState(initial ? String(initial.current) : "0");
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [coverUrl, setCoverUrl] = useState(initial?.coverUrl ?? "");
  const [collectionId, setCollectionId] = useState(initial?.collectionId ?? "");
  const [coverBroken, setCoverBroken] = useState(false);
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const totalNum = parseInt(total, 10);
  const currentNum = parseInt(current, 10) || 0;
  const previewStatus =
    Number.isFinite(totalNum) && totalNum > 0
      ? bookStatus({ current: Math.min(currentNum, totalNum), total: totalNum })
      : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("El título es obligatorio.");
    if (!author.trim()) return setError("El autor es obligatorio.");
    if (!Number.isFinite(totalNum) || totalNum <= 0)
      return setError("Indicá el total de páginas o capítulos (mayor que 0).");
    const cover = coverUrl.trim();
    if (cover) {
      let ok = false;
      try {
        const u = new URL(cover);
        ok = u.protocol === "http:" || u.protocol === "https:";
      } catch {
        ok = false;
      }
      if (!ok) return setError("La URL de la portada no es válida (usá una dirección http/https completa).");
    }
    const cur = Math.max(0, Math.min(totalNum, currentNum));
    onSave({
      title: title.trim(),
      author: author.trim(),
      unit,
      total: totalNum,
      current: cur,
      rating,
      coverUrl: cover,
      collectionId: collectionId || null,
      startDate: startDate || (cur > 0 ? todayISO() : ""),
      endDate: cur >= totalNum ? endDate || todayISO() : endDate,
    });
  };

  return (
    <div className="exl-overlay" style={{ zIndex: 80 }} role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="exl-modal" style={{ width: "min(560px, 100%)" }} role="dialog" aria-modal="true" aria-label={initial ? "Editar libro" : "Agregar libro"}>
        <div className="exl-modal-head" style={{ paddingBottom: 6 }}>
          <div className="exl-modal-title">
            <div style={{ flex: 1 }}>
              <h2 style={{ fontSize: 24, marginTop: 2 }}>
                {initial ? "Editar libro" : "Agregar un libro"}
              </h2>
              <p className="author">
                {initial
                  ? "Los cambios de progreso, frases y notas se conservan."
                  : "Va a quedar en tu biblioteca como pendiente, leyendo o leído según tu avance."}
              </p>
            </div>
            <button type="button" className="exl-icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
          </div>
        </div>

        <form onSubmit={submit} className="exl-modal-body" style={{ paddingTop: 16 }}>
          <div className="exl-field">
            <label htmlFor="bf-title">TÍTULO *</label>
            <input id="bf-title" className="exl-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: La sombra del viento" autoFocus />
          </div>
          <div className="exl-field">
            <label htmlFor="bf-author">AUTOR *</label>
            <input id="bf-author" className="exl-input" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Ej.: Carlos Ruiz Zafón" />
          </div>

          <div className="exl-field">
            <label htmlFor="bf-collection">COLECCIÓN (OPCIONAL)</label>
            <select
              id="bf-collection"
              className="exl-select"
              value={collectionId ?? ""}
              onChange={(e) => setCollectionId(e.target.value)}
            >
              <option value="">Sin colección</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  📚 {c.name}
                </option>
              ))}
            </select>
            {collections.length === 0 && (
              <p className="exl-field-hint">Sin colecciones todavía: creá una con «Colecciones» en la biblioteca.</p>
            )}
          </div>

          <div className="exl-field">
            <label htmlFor="bf-cover">PORTADA (URL DE IMAGEN, OPCIONAL)</label>
            <div className="exl-cover-field">
              {coverUrl.trim() && !coverBroken ? (
                <img
                  className="exl-cover-preview"
                  src={coverUrl.trim()}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setCoverBroken(true)}
                />
              ) : (
                <div className="exl-book-cover exl-book-cover-placeholder exl-cover-preview" aria-hidden="true">
                  {(title.trim().charAt(0) || "?").toUpperCase()}
                </div>
              )}
              <div className="exl-cover-field-main">
                <input
                  id="bf-cover"
                  className="exl-input"
                  type="url"
                  value={coverUrl}
                  onChange={(e) => {
                    setCoverUrl(e.target.value);
                    setCoverBroken(false);
                  }}
                  placeholder="https://…/portada.jpg"
                />
                {coverUrl.trim() && (
                  <button
                    type="button"
                    className="exl-btn exl-btn-ghost exl-btn-sm"
                    onClick={() => {
                      setCoverUrl("");
                      setCoverBroken(false);
                    }}
                  >
                    Quitar portada
                  </button>
                )}
                {coverBroken && coverUrl.trim() && (
                  <p className="exl-cover-warn">No se pudo cargar esa imagen; revisá la URL. Igual podés guardarla y se mostrará la inicial.</p>
                )}
              </div>
            </div>
          </div>

          <div className="exl-field">
            <label>VAMOS A MEDIR TU PROGRESO POR…</label>
            <div className="exl-seg" role="radiogroup" aria-label="Unidad de progreso">
              <button type="button" role="radio" aria-checked={unit === "paginas"} className={unit === "paginas" ? "active" : ""} onClick={() => setUnit("paginas")}>
                Páginas
              </button>
              <button type="button" role="radio" aria-checked={unit === "capitulos"} className={unit === "capitulos" ? "active" : ""} onClick={() => setUnit("capitulos")}>
                Capítulos
              </button>
            </div>
          </div>

          <div className="exl-field exl-field-2">
            <div>
              <label htmlFor="bf-total">TOTAL * ({unit === "paginas" ? "páginas" : "capítulos"})</label>
              <input id="bf-total" className="exl-input" type="number" min={1} inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} placeholder={unit === "paginas" ? "576" : "20"} />
            </div>
            <div>
              <label htmlFor="bf-current">YA LLEVO…</label>
              <input id="bf-current" className="exl-input" type="number" min={0} inputMode="numeric" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
          </div>

          <div className="exl-field exl-field-2">
            <div>
              <label htmlFor="bf-start">FECHA DE INICIO</label>
              <input id="bf-start" className="exl-input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label htmlFor="bf-end">FECHA DE FINALIZACIÓN</label>
              <input id="bf-end" className="exl-input" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <div className="exl-field" style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <label style={{ margin: 0 }}>CALIFICACIÓN</label>
            <Stars value={rating} onChange={setRating} size={18} />
            {previewStatus && (
              <span className={`badge badge-${previewStatus}`} style={{ marginLeft: "auto" }}>
                {STATUS_LABEL[previewStatus]}
              </span>
            )}
          </div>

          {error && (
            <p role="alert" style={{ color: "#b3261e", fontSize: 13.5, fontWeight: 600, margin: "4px 0 12px" }}>
              {error}
            </p>
          )}

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 6 }}>
            <button type="button" className="exl-btn exl-btn-ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="exl-btn exl-btn-primary">
              {initial ? "Guardar cambios" : "＋ Agregar a mi biblioteca"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
