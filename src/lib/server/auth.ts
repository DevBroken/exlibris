import { createRemoteJWKSet, jwtVerify } from "jose";
import { NEON_AUTH_BASE_URL, NEON_AUTH_JWKS_URL } from "astro:env/server";

/**
 * Verificación de identidad contra Neon Auth (Managed Better Auth) - SOLO servidor.
 *
 * El navegador inicia sesión contra el servicio de Neon Auth y manda su JWT
 * (Authorization: Bearer, 15 min) a nuestra API. Acá se verifica la firma con
 * el JWKS público del servicio; `sub` es el id del usuario y se usa para
 * acotar todos los datos (biblioteca individual por cuenta).
 *
 * - Sin NEON_AUTH_BASE_URL: auth no configurado → modo legacy single-user.
 * - Configurado pero token ausente/inválido: `user: null` → la API responde 401.
 */
export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthResult {
  configured: boolean;
  user: AuthUser | null;
}

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let cachedJwksUrl = "";

function getJwks() {
  const base = NEON_AUTH_BASE_URL ?? "";
  const url = NEON_AUTH_JWKS_URL || `${base.replace(/\/$/, "")}/.well-known/jwks.json`;
  if (!cachedJwks || cachedJwksUrl !== url) {
    cachedJwks = createRemoteJWKSet(new URL(url));
    cachedJwksUrl = url;
  }
  return cachedJwks;
}

export async function getAuthUser(request: Request): Promise<AuthResult> {
  const base = NEON_AUTH_BASE_URL;
  if (!base) return { configured: false, user: null };

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return { configured: true, user: null };

  try {
    // Managed Better Auth firma con EdDSA y usa el origin como iss y aud.
    const origin = new URL(base).origin;
    const { payload } = await jwtVerify(token, getJwks(), {
      algorithms: ["EdDSA"],
      issuer: origin,
      audience: origin,
    });
    if (typeof payload.sub !== "string" || !payload.sub) {
      return { configured: true, user: null };
    }
    return {
      configured: true,
      user: {
        id: payload.sub,
        email: typeof payload.email === "string" ? payload.email : "",
      },
    };
  } catch {
    return { configured: true, user: null };
  }
}
