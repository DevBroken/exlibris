import { useEffect, useState, type FormEvent } from "react";
import type { Book, Collection } from "@/lib/types";

interface CollectionsModalProps {
  collections: Collection[];
  books: Book[];
  onClose: () => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (collection: Collection) => void;
}

/**
 * Gestión de colecciones (Punto 5): crear, renombrar y borrar grupos de libros
 * (ej. «Harry Potter»). Borrar una colección NO borra sus libros: quedan
 * sin colección.
 */
export default function CollectionsModal({
  collections,
  books,
  onClose,
  onCreate,
  onRename,
  onDelete,
}: CollectionsModalProps) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const countOf = (id: string) => books.filter((b) => b.collectionId === id).length;

  const submitCreate = (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    onCreate(name);
    setNewName("");
  };

  const commitEdit = () => {
    const name = editingName.trim();
    if (editingId && name) onRename(editingId, name);
    setEditingId(null);
  };

  return (
    <div
      className="exl-overlay"
      style={{ zIndex: 80 }}
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="exl-modal"
        style={{ width: "min(540px, 100%)" }}
        role="dialog"
        aria-modal="true"
        aria-label="Colecciones"
      >
        <div className="exl-modal-head">
          <div className="exl-modal-title">
            <div style={{ flex: 1 }}>
              <h2 style={{ fontSize: 24, marginTop: 2 }}>Colecciones</h2>
              <p className="author">
                Juntá libros de una saga o un autor, como «Harry Potter». Después
                asignás cada libro desde Agregar/Editar libro.
              </p>
            </div>
            <button type="button" className="exl-icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
          </div>
        </div>

        <div className="exl-modal-body">
          <form onSubmit={submitCreate} className="exl-collection-create">
            <input
              className="exl-input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej.: Harry Potter"
              aria-label="Nombre de la nueva colección"
              autoFocus
            />
            <button type="submit" className="exl-btn exl-btn-primary exl-btn-sm" disabled={!newName.trim()}>
              ＋ Crear colección
            </button>
          </form>

          {collections.length === 0 ? (
            <div className="exl-empty">
              Todavía no hay colecciones.
              <br />
              Creá la primera y asignale libros desde su ficha de edición.
            </div>
          ) : (
            <ul className="exl-collection-list">
              {collections.map((c) => (
                <li key={c.id} className="exl-collection-row">
                  {editingId === c.id ? (
                    <>
                      <input
                        className="exl-input"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        aria-label={`Nuevo nombre de ${c.name}`}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                      />
                      <button type="button" className="exl-btn exl-btn-primary exl-btn-sm" onClick={commitEdit} disabled={!editingName.trim()}>
                        Guardar
                      </button>
                      <button type="button" className="exl-btn exl-btn-ghost exl-btn-sm" onClick={() => setEditingId(null)}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="exl-collection-name">📚 {c.name}</span>
                      <span className="exl-collection-count">
                        {countOf(c.id)} {countOf(c.id) === 1 ? "libro" : "libros"}
                      </span>
                      <button
                        type="button"
                        className="exl-icon-btn"
                        onClick={() => {
                          setEditingId(c.id);
                          setEditingName(c.name);
                        }}
                        aria-label={`Renombrar ${c.name}`}
                        title="Renombrar"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className="exl-icon-btn danger"
                        onClick={() => {
                          if (window.confirm(`¿Borrar la colección "${c.name}"? Sus libros quedan sin colección (no se borran).`)) {
                            onDelete(c);
                          }
                        }}
                        aria-label={`Borrar colección ${c.name}`}
                        title="Borrar colección"
                      >
                        🗑
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
