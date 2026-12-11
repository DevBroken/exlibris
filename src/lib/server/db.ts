import pg from "pg";
import { DATABASE_URL } from "astro:env/server";

/**
 * Pool de Postgres (Neon) — SOLO servidor.
 * Nunca importar esto desde componentes del cliente: DATABASE_URL
 * no debe llegar al navegador. El front habla con /api/state.
 *
 * Driver: node-postgres (pg) sobre la URL *pooled* de Neon (-pooler,
 * PgBouncer en modo transaction) — el recomendado para un servidor
 * Node de larga vida (guía Neon × Astro). Las migraciones usan la
 * conexión directa: ver scripts/migrate.mjs.
 */
let cachedPool: pg.Pool | undefined;

export function getPool(): pg.Pool {
  if (cachedPool) return cachedPool;
  if (!DATABASE_URL) {
    throw new Error(
      "Falta DATABASE_URL (en Vercel: Settings → Environment Variables; en local: .env.local). En modo demo no se usa la base.",
    );
  }
  // pg >= 8.23 advierte con sslmode=require; verify-full mantiene la
  // misma verificación de certificado sin el warning.
  const connectionString = DATABASE_URL.replace(
    "sslmode=require",
    "sslmode=verify-full",
  );
  cachedPool = new pg.Pool({ connectionString });
  return cachedPool;
}
