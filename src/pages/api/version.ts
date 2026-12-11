import type { APIRoute } from "astro";
import { DEMO_MODE } from "astro:env/server";

const isDemo = DEMO_MODE === "true";
import { getPool } from "@/lib/server/db";

export const prerender = false;

/** Versión de Postgres en la rama conectada — prueba de conexión end-to-end. */
export const GET: APIRoute = async () => {
  if (isDemo) {
    return new Response(JSON.stringify({ demo: true, version: null }), {
      headers: { "content-type": "application/json" },
    });
  }
  try {
    const { rows } = await getPool().query<{ version: string }>(
      "select version() as version",
    );
    return new Response(JSON.stringify({ demo: false, version: rows[0].version }), {
      headers: { "content-type": "application/json" },
    });
  } catch (err) {
    console.error("[api/version]", err);
    return new Response(
      JSON.stringify({ error: "No se pudo consultar la base de datos." }),
      { status: 500, headers: { "content-type": "application/json" } },
    );
  }
};
