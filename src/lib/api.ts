import type { Store } from "./types";

/**
 * Cliente HTTP hacia la API propia (src/pages/api/state.ts).
 * La API del servidor es quien habla con Neon Postgres —
 * el navegador nunca recibe la DATABASE_URL.
 * En modo demo el servidor responde { demo: true, ...ejemplos } y
 * rechaza los PUT (403): acá solo se expone el flag para el banner.
 */
// Con trailingSlash 'always', las rutas de Astro 7 son /api/state/ (con slash);
// sin slash devuelven el 404 HTML.
const STATE_URL = "/api/state/";

export interface StateResponse {
  state: Store;
  demo: boolean;
}

export async function fetchStateWithMeta(): Promise<StateResponse> {
  const res = await fetch(STATE_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`GET /api/state -> ${res.status}`);
  const body = (await res.json()) as Store & { demo?: boolean };
  const { demo, ...state } = body;
  return { state: state as Store, demo: demo === true };
}

export async function fetchState(): Promise<Store> {
  return (await fetchStateWithMeta()).state;
}

export async function saveState(state: Store): Promise<void> {
  const res = await fetch(STATE_URL, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(state),
  });
  if (!res.ok) throw new Error(`PUT /api/state -> ${res.status}`);
}
