export type UnitType = "paginas" | "capitulos";
export type Status = "pendiente" | "leyendo" | "leido";

export interface Highlight {
  id: string;
  text: string;
  /** Ej: "Pág. 12" o "Cap. 3" (texto libre, opcional). */
  location: string;
  /**
   * Nombre de preset ("amarillo"…) o hex personalizado "#rrggbb" (Punto 4).
   * String a propósito: los libros viejos ya guardan el nombre del preset.
   */
  color: string;
  createdAt: string;
}

export type HighlightColor = "amarillo" | "rosa" | "verde" | "celeste" | "violeta";

export interface ChapterNote {
  id: string;
  /** Número de página/capítulo al que pertenece la nota. */
  unitNumber: number;
  title: string;
  comment: string;
  rating: number; // 0 = sin calificar, 1..5
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface ReadingSession {
  id: string;
  bookId: string | null; // null = lectura libre
  date: string; // YYYY-MM-DD
  seconds: number;
  /** Página/capítulo marcado al registrar la sesión (opcional). */
  unitValue: number | null;
  /**
   * Inicio/fin reales de la sesión (ISO datetime, Punto 6).
   * "" en sesiones anteriores a esta mejora (solo se conoce `date`).
   */
  startedAt: string;
  endedAt: string;
}

/** Grupo de libros (Punto 5): ej. «Harry Potter» para juntar la saga. */
export interface Collection {
  id: string;
  name: string;
  createdAt: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  unit: UnitType;
  total: number;
  current: number;
  rating: number; // calificación general 0..5
  /** URL de la portada (Punto 3); "" = sin portada (se muestra la inicial). */
  coverUrl: string;
  /** Colección a la que pertenece (Punto 5); null = sin colección. */
  collectionId: string | null;
  startDate: string; // YYYY-MM-DD o ""
  endDate: string; // YYYY-MM-DD o ""
  createdAt: string;
  highlights: Highlight[];
  notes: ChapterNote[];
}

export interface TimerState {
  bookId: string | null;
  /** Segundos acumulados antes del tramo en curso. */
  elapsed: number;
  running: boolean;
  /** Timestamp (ms) en el que arrancó el tramo en curso. */
  startedAt: number | null;
  /** Timestamp (ms) del primer ▶ de esta sesión (desde 0); null = sin sesión en curso. */
  sessionStartedAt: number | null;
  /** Página/capítulo que el usuario escribió para marcar. */
  markedUnit: string;
}

export interface Store {
  books: Book[];
  collections: Collection[];
  sessions: ReadingSession[];
  timer: TimerState;
}
