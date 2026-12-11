/**
 * Aplica db/schema.sql contra Neon.
 * Usa la conexión DIRECTA (sin -pooler): las migraciones no van por PgBouncer.
 * Uso: pnpm db:migrate   (lee DATABASE_URL_UNPOOLED/DATABASE_URL de .env.local)
 */
import pg from "pg";

const { Pool } = pg;
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rawConnectionString =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
// pg >= 8.23 advierte con sslmode=require; verify-full verifica igual, sin warning.
const connectionString = rawConnectionString?.replace(
  "sslmode=require",
  "sslmode=verify-full",
);
if (!connectionString) {
  console.error(
    "Falta DATABASE_URL_UNPOOLED (o DATABASE_URL) en el entorno.\n" +
      "Corré `neon deploy` o `neon env pull` para traerlas a .env.local.",
  );
  process.exit(1);
}

const schemaPath = join(dirname(fileURLToPath(import.meta.url)), "..", "db", "schema.sql");
const schema = await readFile(schemaPath, "utf8");
const statements = schema
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter(Boolean);

const pool = new Pool({ connectionString });
try {
  for (const statement of statements) {
    await pool.query(statement);
  }
  const { rows } = await pool.query(
    `select table_name from information_schema.tables
     where table_schema = 'public' order by table_name`,
  );
  console.log(`Migración aplicada: ${statements.length} sentencias de db/schema.sql`);
  console.log(`Tablas en public: ${rows.map((r) => r.table_name).join(", ")}`);
} finally {
  await pool.end();
}
