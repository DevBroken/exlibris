import type {
  Book,
  HighlightColor,
  Status,
  Store,
  TimerState,
  UnitType,
} from "./types";

export const STORE_KEY = "exlibris-store-v1";

export const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const todayISO = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const daysAgoISO = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** El estado se deriva del avance: nunca se guarda como dato separado. */
export function bookStatus(book: Pick<Book, "current" | "total">): Status {
  if (book.total > 0 && book.current >= book.total) return "leido";
  if (book.current > 0) return "leyendo";
  return "pendiente";
}

export const unitLabel = (unit: UnitType, n: number) =>
  n === 1
    ? unit === "paginas"
      ? "pág."
      : "cap."
    : unit === "paginas"
      ? "págs."
      : "caps.";

export const unitFull = (unit: UnitType) =>
  unit === "paginas" ? "Por Páginas" : "Por Capítulos";

/** Ej: "Pág. 214" / "Cap. 3" */
export const locationLabel = (unit: UnitType, n: number) =>
  `${unit === "paginas" ? "Pág." : "Cap."} ${n}`;

export function progressPct(book: Book): number {
  if (book.total <= 0) return 0;
  return Math.min(100, Math.round((book.current / book.total) * 100));
}

export const STATUS_LABEL: Record<Status, string> = {
  pendiente: "PENDIENTE",
  leyendo: "LEYENDO",
  leido: "LEÍDO",
};

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { bg: string; border: string; chip: string; hex: string }
> = {
  amarillo: { bg: "#fdf3cf", border: "#e5c84f", chip: "#f7dd7e", hex: "#f2d24b" },
  rosa: { bg: "#fde3ea", border: "#ef9db8", chip: "#f9bfd2", hex: "#f49ac1" },
  verde: { bg: "#def5e6", border: "#7fce9e", chip: "#a9e6c0", hex: "#7fd6a4" },
  celeste: { bg: "#ddeffd", border: "#8fc3f0", chip: "#b3d9fa", hex: "#8fc3f0" },
  violeta: { bg: "#ece4fd", border: "#bda6f2", chip: "#d3c2f9", hex: "#bda6f2" },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const isHexColor = (value: string): boolean => HEX_COLOR_RE.test(value);

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixWithWhite(hex: string, whiteWeight: number): string {
  const [r, g, b] = hexToRgb(hex);
  const mix = (c: number) => Math.round(c + (255 - c) * whiteWeight);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/**
 * Estilos de una frase según su color: preset conocido o hex personalizado
 * (Punto 4) derivado mezclando con blanco, igual que los presets claros.
 */
export function highlightStyle(color: string): {
  bg: string;
  border: string;
  chip: string;
  hex: string;
} {
  const preset = HIGHLIGHT_COLORS[color as HighlightColor];
  if (preset) return preset;
  if (isHexColor(color)) {
    return {
      bg: mixWithWhite(color, 0.84),
      border: mixWithWhite(color, 0.35),
      chip: mixWithWhite(color, 0.55),
      hex: color.toLowerCase(),
    };
  }
  return HIGHLIGHT_COLORS.amarillo;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** "1h 30m", "5h 0m", "42m", "30s" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatDateISO(iso: string): string {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Fecha + hora para ISO datetime de sesión (Punto 6); "" = "-". */
export function formatDateTimeISO(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const emptyTimer = (): TimerState => ({
  bookId: null,
  elapsed: 0,
  running: false,
  startedAt: null,
  sessionStartedAt: null,
  markedUnit: "",
});

/** Datos de ejemplo (los de las capturas) para que la primera visita se vea completa. */
export function seedStore(): Store {
  const books: Book[] = [
    {
      id: "libro-sombra",
      title: "La sombra del viento",
      author: "Carlos Ruiz Zafón",
      unit: "paginas",
      total: 576,
      current: 214,
      rating: 0,
      coverUrl: "",
      collectionId: null,
      startDate: daysAgoISO(9),
      endDate: "",
      createdAt: daysAgoISO(9),
      highlights: [
        {
          id: uid(),
          text: "Cada libro, cada tomo que ves, tiene alma. El alma de quien lo escribió, y el alma de quienes lo leyeron y vivieron y soñaron con él.",
          location: "Pág. 12",
          color: "amarillo",
          createdAt: daysAgoISO(6),
        },
        {
          id: uid(),
          text: "Los libros son espejos: solo se ve en ellos lo que uno ya lleva dentro.",
          location: "Pág. 41",
          color: "celeste",
          createdAt: daysAgoISO(4),
        },
      ],
      notes: [
        {
          id: uid(),
          unitNumber: 12,
          title: "El Cementerio de los Libros Olvidados",
          comment:
            "La escena en la que Daniel entra al cementerio es preciosa. Me atrapó desde el primer capítulo: ese aire gótico y el misterio del libro maldito.",
          rating: 5,
          date: daysAgoISO(6),
          createdAt: daysAgoISO(6),
        },
        {
          id: uid(),
          unitNumber: 214,
          title: "El inspector Fermo",
          comment:
            "El ritmo baja un poco en esta parte, pero la aparición del inspector le devuelve tensión a la historia.",
          rating: 4,
          date: daysAgoISO(1),
          createdAt: daysAgoISO(1),
        },
      ],
    },
    {
      id: "libro-atomicos",
      title: "Hábitos Atómicos",
      author: "James Clear",
      unit: "capitulos",
      total: 20,
      current: 20,
      rating: 5,
      coverUrl: "",
      collectionId: null,
      startDate: daysAgoISO(21),
      endDate: daysAgoISO(2),
      createdAt: daysAgoISO(21),
      highlights: [
        {
          id: uid(),
          text: "No te elevas al nivel de tus metas, caes al nivel de tus sistemas.",
          location: "Cap. 1",
          color: "verde",
          createdAt: daysAgoISO(18),
        },
      ],
      notes: [
        {
          id: uid(),
          unitNumber: 20,
          title: "Cierre del libro",
          comment:
            "Me quedo con la idea de identidad: cada hábito es un voto a favor de la persona que quiero ser. Lo voy a releer en unos meses.",
          rating: 5,
          date: daysAgoISO(2),
          createdAt: daysAgoISO(2),
        },
      ],
    },
    {
      id: "libro-pendiente",
      title: "El nombre del viento",
      author: "Patrick Rothfuss",
      unit: "paginas",
      total: 662,
      current: 0,
      rating: 0,
      coverUrl: "",
      collectionId: null,
      startDate: "",
      endDate: "",
      createdAt: daysAgoISO(3),
      highlights: [],
      notes: [],
    },
  ];

  // Sesiones de ejemplo con inicio/fin (Punto 6): terminan a la hora dada y
  // duran `seconds`, así la tabla /sesiones/ se ve completa en la demo.
  const ses = (
    bookId: string | null,
    daysAgo: number,
    hour: number,
    minute: number,
    seconds: number,
    unitValue: number | null,
  ) => {
    const date = daysAgoISO(daysAgo);
    const [y, m, d] = date.split("-").map(Number);
    const end = new Date(y, m - 1, d, hour, minute, 0);
    const start = new Date(end.getTime() - seconds * 1000);
    return {
      id: uid(),
      bookId,
      date,
      seconds,
      unitValue,
      startedAt: start.toISOString(),
      endedAt: end.toISOString(),
    };
  };

  return {
    books,
    collections: [],
    sessions: [
      ses("libro-atomicos", 21, 18, 30, 45 * 60, 2),
      ses("libro-atomicos", 18, 19, 0, 60 * 60, 6),
      ses("libro-atomicos", 12, 17, 45, 35 * 60, 11),
      ses("libro-atomicos", 8, 21, 10, 50 * 60, 15),
      ses("libro-atomicos", 2, 20, 15, 60 * 60, 20),
      ses("libro-sombra", 9, 18, 0, 40 * 60, 38),
      ses("libro-sombra", 6, 19, 30, 25 * 60, 96),
      ses("libro-sombra", 4, 17, 20, 15 * 60, 143),
      ses("libro-sombra", 1, 22, 5, 10 * 60, 214),
      ses(null, 3, 12, 0, 20 * 60, null),
      ses(null, 0, 9, 15, 15 * 60, null),
    ],
    timer: emptyTimer(),
  };
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return seedStore();
    const parsed = JSON.parse(raw) as Store;
    if (!parsed || !Array.isArray(parsed.books)) return seedStore();
    return {
      // Libros guardados antes de los Puntos 3/5: coverUrl "" y sin colección.
      books: parsed.books.map((b) => ({
        ...b,
        coverUrl: typeof b.coverUrl === "string" ? b.coverUrl : "",
        collectionId: typeof b.collectionId === "string" ? b.collectionId : null,
      })),
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
      // Sesiones previas al Punto 6: sin hora de inicio/fin ("" = solo fecha).
      sessions: Array.isArray(parsed.sessions)
        ? parsed.sessions.map((s) => ({
            ...s,
            startedAt: typeof s.startedAt === "string" ? s.startedAt : "",
            endedAt: typeof s.endedAt === "string" ? s.endedAt : "",
          }))
        : [],
      timer: { ...emptyTimer(), ...(parsed.timer ?? {}) },
    };
  } catch {
    return seedStore();
  }
}

export function saveStore(store: Store) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    /* almacenamiento lleno o bloqueado: la app sigue en memoria */
  }
}
