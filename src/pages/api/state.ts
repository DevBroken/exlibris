import type { APIRoute } from "astro";
import { DEMO_MODE } from "astro:env/server";

const isDemo = DEMO_MODE === "true";
import type { Pool } from "pg";
import type { Book, Store } from "@/lib/types";
import { emptyTimer, seedStore } from "@/lib/store";
import { getPool } from "@/lib/server/db";
import { getAuthUser } from "@/lib/server/auth";

export const prerender = false;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

/**
 * Alcance por usuario (Punto 7): id de Neon Auth, o "" en modo legacy
 * sin login (los datos históricos quedaron con user_id '').
 * Con login, cada cuenta solo lee/escribe SUS filas.
 */
const scopedKeys = (userId: string) => ({
  timer: userId ? `${userId}:timer` : "timer",
  seeded: userId ? `${userId}:seeded` : "seeded",
});

/** Compone el Store completo del usuario desde las tablas relacionales. */
async function readState(pool: Pool, userId: string): Promise<Store | null> {
  const keys = scopedKeys(userId);
  const settings = await pool.query<{ key: string; value: unknown }>(
    "select key, value from app_settings where key in ($1, $2)",
    [keys.timer, keys.seeded],
  );
  const byKey = new Map(settings.rows.map((r) => [r.key, r.value]));
  if (byKey.get(keys.seeded) !== true) return null;

  const collectionsRes = await pool.query<{
    id: string; name: string; created_at: string;
  }>("select * from collections where user_id = $1 order by sort_order asc", [userId]);

  const booksRes = await pool.query<{
    id: string; title: string; author: string; unit: Book["unit"];
    total: number; progress: number; rating: number; cover_url?: string | null;
    collection_id?: string | null;
    start_date: string; end_date: string; created_at: string;
  }>("select * from books where user_id = $1 order by sort_order asc", [userId]);

  // Frases y notas cuelgan del libro: se acotan por el dueño del libro.
  const highlightsRes = await pool.query<{
    id: string; book_id: string; body: string; location: string;
    color: Book["highlights"][number]["color"]; created_at: string;
  }>(
    `select h.* from highlights h join books b on b.id = h.book_id
     where b.user_id = $1 order by h.sort_order asc`,
    [userId],
  );

  const notesRes = await pool.query<{
    id: string; book_id: string; unit_number: number; title: string;
    comment: string; rating: number; note_date: string; created_at: string;
  }>(
    `select n.* from chapter_notes n join books b on b.id = n.book_id
     where b.user_id = $1 order by n.sort_order asc`,
    [userId],
  );

  const sessionsRes = await pool.query<{
    id: string; book_id: string | null; session_date: string;
    seconds: number; unit_value: number | null;
    started_at?: string | null; ended_at?: string | null;
  }>("select * from reading_sessions where user_id = $1 order by sort_order asc", [userId]);

  const books: Book[] = booksRes.rows.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    unit: b.unit,
    total: b.total,
    current: b.progress,
    rating: b.rating,
    coverUrl: b.cover_url ?? "",
    collectionId: b.collection_id ?? null,
    startDate: b.start_date,
    endDate: b.end_date,
    createdAt: b.created_at,
    highlights: highlightsRes.rows
      .filter((h) => h.book_id === b.id)
      .map((h) => ({
        id: h.id, text: h.body, location: h.location, color: h.color, createdAt: h.created_at,
      })),
    notes: notesRes.rows
      .filter((n) => n.book_id === b.id)
      .map((n) => ({
        id: n.id, unitNumber: n.unit_number, title: n.title, comment: n.comment,
        rating: n.rating, date: n.note_date, createdAt: n.created_at,
      })),
  }));

  const timerSetting = byKey.get(keys.timer);
  return {
    books,
    collections: collectionsRes.rows.map((c) => ({
      id: c.id, name: c.name, createdAt: c.created_at,
    })),
    sessions: sessionsRes.rows.map((s) => ({
      id: s.id, bookId: s.book_id, date: s.session_date, seconds: s.seconds, unitValue: s.unit_value,
      startedAt: s.started_at ?? "", endedAt: s.ended_at ?? "",
    })),
    timer: { ...emptyTimer(), ...(timerSetting as object | undefined) },
  };
}

/** Reemplaza todo el estado del usuario en una transacción. */
async function replaceState(pool: Pool, state: Store, userId: string): Promise<void> {
  const keys = scopedKeys(userId);
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("delete from reading_sessions where user_id = $1", [userId]);
    await client.query(
      "delete from chapter_notes where book_id in (select id from books where user_id = $1)",
      [userId],
    );
    await client.query(
      "delete from highlights where book_id in (select id from books where user_id = $1)",
      [userId],
    );
    await client.query("delete from books where user_id = $1", [userId]);
    await client.query("delete from collections where user_id = $1", [userId]);

    // Colecciones antes que libros: books.collection_id las referencia.
    for (const [i, c] of (state.collections ?? []).entries()) {
      await client.query(
        `insert into collections (id, user_id, name, created_at, sort_order)
         values ($1,$2,$3,$4,$5)`,
        [c.id, userId, c.name, c.createdAt, i],
      );
    }

    for (const [i, b] of state.books.entries()) {
      await client.query(
        `insert into books (id, user_id, title, author, unit, total, progress, rating, cover_url, collection_id, start_date, end_date, created_at, sort_order)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [b.id, userId, b.title, b.author, b.unit, b.total, b.current, b.rating, b.coverUrl ?? "", b.collectionId ?? null, b.startDate, b.endDate, b.createdAt, i],
      );
    }

    let order = 0;
    for (const b of state.books) {
      for (const h of b.highlights) {
        await client.query(
          `insert into highlights (id, book_id, body, location, color, created_at, sort_order)
           values ($1,$2,$3,$4,$5,$6,$7)`,
          [h.id, b.id, h.text, h.location, h.color, h.createdAt, order++],
        );
      }
      for (const n of b.notes) {
        await client.query(
          `insert into chapter_notes (id, book_id, unit_number, title, comment, rating, note_date, created_at, sort_order)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [n.id, b.id, n.unitNumber, n.title, n.comment, n.rating, n.date, n.createdAt, order++],
        );
      }
    }

    for (const [i, s] of state.sessions.entries()) {
      await client.query(
        `insert into reading_sessions (id, book_id, session_date, seconds, unit_value, started_at, ended_at, user_id, sort_order)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [s.id, s.bookId, s.date, s.seconds, s.unitValue, s.startedAt ?? "", s.endedAt ?? "", userId, i],
      );
    }

    await client.query(
      `insert into app_settings (key, value) values ($1, $2::jsonb), ($3, 'true'::jsonb)
       on conflict (key) do update set value = excluded.value`,
      [keys.timer, JSON.stringify(state.timer), keys.seeded],
    );
    await client.query("commit");
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function isStoreShape(body: unknown): body is Store {
  if (typeof body !== "object" || body === null) return false;
  const s = body as Partial<Store>;
  return (
    Array.isArray(s.books) &&
    Array.isArray(s.sessions) &&
    typeof s.timer === "object" &&
    s.timer !== null
  );
}

export const GET: APIRoute = async ({ request }) => {
  // Modo demo (deploy público): solo ejemplos, jamás se leen las tablas reales.
  if (isDemo) return json({ ...seedStore(), demo: true });

  const auth = await getAuthUser(request);
  if (auth.configured && !auth.user) {
    return json({ error: "Se requiere iniciar sesión.", auth: true }, 401);
  }
  const userId = auth.user?.id ?? "";

  try {
    const pool = getPool();
    let state = await readState(pool, userId);
    if (!state) {
      // Primera vez de este usuario (o de la base legacy): con login la cuenta
      // arranca vacía; sin login se siembra con los libros de ejemplo.
      state = auth.configured
        ? { books: [], collections: [], sessions: [], timer: emptyTimer() }
        : seedStore();
      await replaceState(pool, state, userId);
    }
    return json({ ...state, demo: false });
  } catch (err) {
    console.error("[api/state] GET", err);
    return json({ error: "No se pudo leer la biblioteca desde la base de datos." }, 500);
  }
};

export const PUT: APIRoute = async ({ request }) => {
  if (isDemo) {
    return json({ error: "Modo demo: los datos de ejemplo no se pueden modificar.", demo: true }, 403);
  }

  const auth = await getAuthUser(request);
  if (auth.configured && !auth.user) {
    return json({ error: "Se requiere iniciar sesión.", auth: true }, 401);
  }
  const userId = auth.user?.id ?? "";

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "El cuerpo debe ser JSON válido." }, 400);
  }
  if (!isStoreShape(body)) {
    return json({ error: "Formato de estado inválido (books/sessions/timer)." }, 400);
  }
  try {
    await replaceState(getPool(), body, userId);
    return json({ ok: true });
  } catch (err) {
    console.error("[api/state] PUT", err);
    return json({ error: "No se pudo guardar la biblioteca en la base de datos." }, 500);
  }
};
