import { defineConfig, envField } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// SSR con adapter de Vercel: las páginas se prerenderizan (ver
// src/pages/index.astro) y solo /api/* corre en el servidor, que es quien
// habla con Neon Postgres (DATABASE_URL nunca llega al browser).
// DEMO_MODE=true (deploy público) sirve datos de ejemplo y bloquea escrituras.
export default defineConfig({
  site: 'https://exlibris.local',
  trailingSlash: 'always',
  output: 'server',
  adapter: vercel(),
  integrations: [react(), sitemap()],
  env: {
    schema: {
      // Secreto de servidor (Neon): solo lo lee código del servidor vía
      // astro:env/server. No va al build ni al navegador.
      DATABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Deploy público de portfolio: 'true' = datos de ejemplo, sin tocar la DB.
      // Enum de strings (no boolean): en Vercel la variable llega como string
      // en build y la validación de boolean rompe la compilación.
      DEMO_MODE: envField.enum({ values: ['true', 'false'], context: 'server', access: 'public', default: 'false' }),
      // Neon Auth (Punto 7): URL del servicio (base del issuer) y JWKS para
      // verificar el JWT que manda el navegador. Sin estas variables el deploy
      // funciona en modo legacy single-user (sin login). La URL también se
      // expone al cliente vía /api/auth-config/ (no es secreta).
      NEON_AUTH_BASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      NEON_AUTH_JWKS_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  vite: {
    optimizeDeps: {
      rolldownOptions: {
        transform: {
          // En dev, las dependencias deben prebundlearse con NODE_ENV=development:
          // react/jsx-dev-runtime solo exporta jsxDEV fuera de producción.
          // Sin esto, un caché generado en modo production (ej. astro check)
          // deja jsxDEV=undefined y el navegador tira
          // "Uncaught TypeError: jsxDEV is not a function".
          define: {
            'process.env.NODE_ENV': '"development"',
          },
        },
      },
    },
  },
});
