import { createAuthClient } from "@neon/auth";
import {
  BetterAuthReactAdapter,
  type BetterAuthReactAdapterInstance,
} from "@neon/auth/react/adapters";

/**
 * Cliente de Neon Auth (Managed Better Auth) para el navegador - Punto 7.
 * La URL del servicio llega desde /api/auth-config/ (según el deploy) y el
 * cliente habla directo con Neon Auth (email + contraseña). La sesión vive en
 * cookies del servicio de auth; para nuestra API se pide un JWT corto
 * (15 min) y se manda como Authorization: Bearer en cada llamada.
 */
export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
}

export interface AuthConfig {
  demo: boolean;
  authEnabled: boolean;
  authUrl: string | null;
}

type Client = ReturnType<typeof createAuthClient<BetterAuthReactAdapterInstance>>;

let client: Client | null = null;
let clientUrl = "";

export function configureAuth(url: string): Client {
  if (client && clientUrl === url) return client;
  clientUrl = url;
  client = createAuthClient(url, {
    adapter: BetterAuthReactAdapter({
      fetchOptions: { credentials: "include" },
    }),
  }) as unknown as Client;
  return client;
}

export async function fetchAuthConfig(): Promise<AuthConfig> {
  const res = await fetch("/api/auth-config/", { cache: "no-store" });
  if (!res.ok) throw new Error(`GET /api/auth-config/ -> ${res.status}`);
  return (await res.json()) as AuthConfig;
}

/** Configura el cliente si el deploy requiere login. Devuelve el config. */
export async function initAuth(): Promise<AuthConfig> {
  const cfg = await fetchAuthConfig();
  if (cfg.authEnabled && cfg.authUrl) configureAuth(cfg.authUrl);
  return cfg;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!client) return null;
  try {
    const res = await client.getSession();
    const user = res.data?.user;
    if (!user) return null;
    return { id: user.id, email: user.email, name: user.name ?? null };
  } catch {
    return null;
  }
}

/** JWT fresco para Authorization: Bearer (token() del plugin JWT o session.token). */
export async function getBearerToken(): Promise<string | null> {
  if (!client) return null;
  try {
    const maybeToken = (client as unknown as {
      token?: () => Promise<{ data?: { token?: string } | null }>;
    }).token;
    if (typeof maybeToken === "function") {
      const res = await maybeToken.call(client);
      if (res?.data?.token) return res.data.token;
    }
  } catch {
    /* sigue con getSession */
  }
  try {
    const res = (await client.getSession()) as unknown as {
      data?: { session?: { token?: string } | null } | null;
    };
    return res?.data?.session?.token ?? null;
  } catch {
    return null;
  }
}

function errorMessage(res: unknown, fallback: string): string {
  const err = (res as { error?: { message?: string } | null })?.error;
  return err?.message?.trim() ? err.message : fallback;
}

/** Devuelve mensaje de error legible, o null si salió bien. */
export async function signInWithEmail(email: string, password: string): Promise<string | null> {
  if (!client) return "El login no está configurado en este deploy.";
  const res = await client.signIn.email({ email, password });
  return res.error ? errorMessage(res, "No se pudo iniciar sesión. Revisá tu email y contraseña.") : null;
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<string | null> {
  if (!client) return "El login no está configurado en este deploy.";
  const res = await client.signUp.email({ name, email, password });
  return res.error ? errorMessage(res, "No se pudo crear la cuenta.") : null;
}

export async function signOutCurrent(): Promise<void> {
  if (!client) return;
  try {
    await client.signOut();
  } catch {
    /* la sesión igual se descarta abajo */
  }
  client = null;
  clientUrl = "";
}

/** Redirige a /login/ conservando el destino (solo rutas internas). */
export function redirectToLogin(next?: string): void {
  const dest =
    next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  window.location.href = `/login/?next=${encodeURIComponent(dest)}`;
}

export function safeNextPath(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}
