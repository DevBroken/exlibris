import type { APIRoute } from "astro";
import { DEMO_MODE, NEON_AUTH_BASE_URL } from "astro:env/server";

export const prerender = false;

/**
 * Config pública para el navegador (Punto 7): le dice a la UI si este deploy
 * requiere login y contra qué URL de Neon Auth autenticar. La base URL no es
 * secreta (es el issuer público del servicio).
 * Demo → sin login. Sin NEON_AUTH_BASE_URL → legacy single-user, sin login.
 */
export const GET: APIRoute = async () => {
  const demo = DEMO_MODE === "true";
  const authUrl = !demo && NEON_AUTH_BASE_URL ? NEON_AUTH_BASE_URL : null;
  return new Response(
    JSON.stringify({ demo, authEnabled: authUrl !== null, authUrl }),
    { headers: { "content-type": "application/json" } },
  );
};
