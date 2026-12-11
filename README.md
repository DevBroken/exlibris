# ExLibris — Diario de lectura

Espacio personal para organizar tu biblioteca: libros **pendientes**, **que estás leyendo** y **leídos**, con cronómetro de sesiones, avance por página/capítulo, comentarios y reseñas por unidad, frases destacadas con colores, fechas, calificación y un calendario de lectura estilo BookMori en su propia página.

- **Stack:** Astro 7 + React 19 (isla en el cliente) + Neon Postgres (PostgreSQL 18, rama `production`)
- **Tipografías:** Lora (títulos y citas) e Inter Variable (texto), servidas localmente vía Fontsource
- **Datos:** Neon Postgres a través de la API propia del servidor; el navegador nunca recibe la `DATABASE_URL`

## Por qué Astro + React (y no Next.js)

| | Esta app |
|---|---|
| ¿Necesita SEO / SSR pesado / rutas dinámicas complejas? | No. Es una app personal de dos páginas (biblioteca y calendario). |
| ¿Necesita login? | No. Es single-user: cualquiera con el link ve la misma biblioteca. |
| ¿Dónde viven los datos? | En **Neon Postgres**, vía la API propia del servidor (`/api/state`). |
| ¿Dónde está la complejidad? | En el cliente: cronómetro corriendo, modales, calendario, filtros. |

Con **Next.js** pagarías RSC y el peso de un framework full-stack sin usarlo. Con **Astro 7** los shells se prerenderizan (sitemap, `robots.txt`), **React entra solo como isla** (`client:only="react"`) y el único trabajo de servidor es la API que habla con Neon — siguiendo la [guía oficial de Neon para Astro](https://neon.com/docs/guides/astro):

- Adapter de **Vercel** (`@astrojs/vercel`), `output: 'server'`, páginas con `prerender = true` donde corresponde.
- `DATABASE_URL` declarada en `astro.config.mjs` con `astro:env` como **secreto de servidor**: no va al build ni al navegador, solo la lee `src/lib/server/db.ts` vía `astro:env/server`.
- Driver **`pg` (node-postgres)** con la URL *pooled* de Neon (`-pooler`, PgBouncer), el recomendado para un servidor Node de larga vida. Las migraciones usan la conexión *directa* (`DATABASE_URL_UNPOOLED`).

## Correr en local

Requiere [pnpm](https://pnpm.io), Node ≥22.23.4 y la CLI de Neon.

### Primera vez (setup de Neon)

```bash
pnpm i -g neon@latest
neon login            # se abre el navegador: iniciá sesión y aprobá el acceso

# Vincular un proyecto EXISTENTE (no crea nada nuevo). Reemplazá los
# placeholders por los ids de tu organización/proyecto (neon orgs list /
# neon projects list --org-id <org-id>):
neon init -y --org-id <tu-org-id> --project-id <tu-project-id> \
  --branch production --services postgres

neon deploy           # aplica neon.ts y baja las variables a .env.local
pnpm install          # dependencias de la app
pnpm db:migrate       # crea las tablas (db/schema.sql, conexión directa)
```

> `neon deploy` **no crea tablas**: solo provisiona los servicios declarados en `neon.ts`. El esquema lo aplica `pnpm db:migrate` (idempotente, se puede correr N veces).

### Día a día

```bash
pnpm dev        # http://localhost:4321 — biblioteca + API bajo /api
pnpm build      # salida de Vercel (.vercel/output); no necesita DATABASE_URL
pnpm check      # astro check (tipos)
DEMO_MODE=true pnpm dev   # modo portfolio: datos de ejemplo, sin tocar la DB
```

Las variables quedan en `.env.local` (está en `.gitignore`); plantilla en `.env.example`:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Pooled (`-pooler`) — tráfico normal de la app |
| `DATABASE_URL_UNPOOLED` | Directa — solo migraciones (`pnpm db:migrate`) |

Tip de branching: `neon checkout dev --create` crea una rama de desarrollo (copia copy-on-write de `production`) y trae su `DATABASE_URL` a `.env.local`; `neon checkout production` vuelve.

## Qué incluye

- **Biblioteca** por estado (Todos / Leyendo / Leídos / Pendientes) con buscador por título o autor, y navegación **Biblioteca ⇄ Calendario** en el header.
- **Agregar/editar libros**: título, autor, progreso por páginas o por capítulos, fechas de inicio/fin y calificación con estrellas. El estado (pendiente/leyendo/leído) se deriva del avance.
- **Avance rápido** en cada tarjeta (`+1`, `+10`, corregir con `−1`) con barra y porcentaje.
- **Ficha técnica por libro** (modal):
  - Progreso editable, «Marcar como Leído» / reabrir, fechas y calificación.
  - **Frases y Marcadores**: subrayar frases con 5 colores y ubicación (`Pág. 42`, `Cap. 3`, …).
  - **Mis Comentarios y Reseña por página/capítulo**: cada nota lleva número de unidad, título opcional, estrellas, fecha y texto. El botón **«✎ Anotar pág./cap.»** de cada tarjeta abre la ficha directo ahí, con la unidad actual precargada.
- **Cronómetro de sesión**: iniciar / pausar / reiniciar, libro asignado o lectura libre, y marca de página/capítulo actual bajo el selector. Al **Registrar**, el tiempo queda en el historial, en el calendario y en el total del libro, y el avance se actualiza a la unidad marcada. El cronómetro sobrevive a recargas.
- **Calendario de lectura** en `/calendario/`: mes navegable, intensidad por día según minutos leídos, detalle del día (sesiones, libros y tiempo), totales del mes y racha de días consecutivos. Desde el detalle del día, «Ver ficha →» vuelve al inicio y abre la ficha de ese libro (`/?ficha=<id>`).
- **Responsive**: grilla del cronómetro que apila en columnas (≤1020px / ≤640px), header con stats a todo ancho, tabs con scroll horizontal, grilla de libros en 1 columna, celdas de calendario compactas y modal con padding reducido en pantallas chicas.

## Datos: API y esquema

| Endpoint | Qué hace |
|---|---|
| `GET /api/state` | Compone el estado completo desde las tablas. Si la base nunca se sembró, inserta los libros de ejemplo y devuelve esos. En modo demo devuelve solo ejemplos (`demo: true`), sin leer la DB. |
| `PUT /api/state` | Reemplaza todo el estado en una transacción (books + frases + notas + sesiones + cronómetro). En modo demo responde **403**. |
| `GET /api/version` | `version()` de Postgres en la rama conectada — health check de conexión. En modo demo no toca la DB. |

> Las rutas de la API llevan slash final (`/api/state/`): con `trailingSlash: 'always'` el endpoint sin slash devuelve el 404 HTML de Astro.

Tablas (`db/schema.sql`): `books`, `highlights`, `chapter_notes`, `reading_sessions` (FKs con cascade/set null e índices por `book_id` y fecha) y `app_settings` (marcador de siembra + estado del cronómetro). Las fechas se guardan como texto `YYYY-MM-DD` (`''` = sin fecha) para un round-trip exacto con el estado de la app.

`localStorage` (clave `exlibris-store-v1`) quedó solo como **caché/respaldo**: si la API no responde, la app sigue con la copia local y reintenta al próximo cambio.

### Resetear / volver a los datos de ejemplo

Borra **toda** la biblioteca en Neon (SQL Editor de la consola, o `neon psql`):

```sql
delete from reading_sessions;
delete from chapter_notes;
delete from highlights;
delete from books;
delete from app_settings;
```

Al recargar el inicio, el primer `GET /api/state` vuelve a sembrar los libros de ejemplo. (Borrar el `localStorage` del navegador no toca la base.)

## Deploy (GitHub + Vercel, dos instancias)

El repo es el mismo para los dos deploys; lo que cambia son las variables de entorno de cada proyecto en Vercel:

| | **Real** (uso normal) | **Demo** (público, portfolio) |
|---|---|---|
| `DATABASE_URL` | Pooled de Neon (`neon connection-string production --pooled`) | — (no se setea) |
| `DEMO_MODE` | ausente o `false` | `true` |
| Datos | Biblioteca real en Neon | Ejemplos fijos; escrituras → 403; banner «Modo demo» |
| Acceso | URL privada/unlisted, idealmente con password del host | Pública |

Pasos:

1. Subí el repo a GitHub (`.env.local` está en `.gitignore`: las credenciales nunca entran al repo).
2. En Vercel, importá el repo **dos veces** como proyectos separados (mismo código, distinto nombre y variables). Framework *Astro*, build `pnpm build`, sin tocar nada más.
3. Una vez por rama de Neon: `DATABASE_URL_UNPOOLED=<directa> pnpm db:migrate` (crea las tablas en esa rama).
4. Verificá: en el deploy demo, `/api/version/` devuelve `{demo:true}`; en el real, la versión de Postgres.

> ⚠️ **Sin autenticación:** el deploy real es single-user. Aunque la URL no se publique, cualquiera con el link puede ver y editar la biblioteca (la credencial de la base nunca sale del servidor). Para uso público con datos propios por persona haría falta Neon Auth (cuentas por usuario) — roadmap natural si la app sale del uso personal.

## Estructura

```
neon.ts                      servicios de Neon declarados (Postgres)
db/schema.sql                migración versionada (tablas e índices)
scripts/migrate.mjs          aplica el esquema con la conexión directa
astro.config.mjs             adapter Vercel, astro:env (DATABASE_URL, DEMO_MODE), Vite
src/
  pages/index.astro          shell prerenderizado — biblioteca (/)
  pages/calendario.astro     shell prerenderizado — calendario (/calendario/)
  pages/robots.txt.ts        robots.txt + sitemap
  pages/api/state.ts         GET/PUT del estado completo; en demo, ejemplos + 403
  pages/api/version.ts       version() de Postgres (health check)
  layouts/Layout.astro       <head>, SEO, fuentes
  styles/global.css          tokens, componentes y breakpoints responsive
  components/
    ExLibrisApp.tsx          biblioteca: estado global, header, filtros, grilla
    TimerPanel.tsx           cronómetro de sesión
    BookCard.tsx             tarjeta de libro
    BookDetailModal.tsx      ficha: progreso, frases, comentarios por unidad
    BookFormModal.tsx        alta/edición de libros
    ReadingCalendar.tsx      calendario tipo BookMori
    CalendarApp.tsx          isla de la página /calendario/
    Stars.tsx                calificación con estrellas
  lib/
    types.ts                 Book, ChapterNote, Highlight, ReadingSession…
    store.ts                 seed, formato de fechas/tiempos, caché local
    api.ts                   cliente HTTP hacia /api/state
    server/db.ts             pool pg (solo servidor, lee astro:env/server)
.env.example                 plantilla de variables (DATABASE_URL…)
```

## Troubleshooting

- **`Uncaught TypeError: jsxDEV is not a function`** (solo en `pnpm dev`): la caché de dependencias de Vite quedó generada en modo production. La config ya fuerza `NODE_ENV=development` al prebundlear (`vite.optimizeDeps.rolldownOptions.transform.define` en `astro.config.mjs`); si reaparece, borrá `node_modules/.vite` y reiniciá el servidor de dev.
- **`[EnvInvalidVariables] … DATABASE_URL is missing`**: el servidor no tiene la variable. En local: `neon env pull` y reiniciar `pnpm dev`. En Vercel: cargarla en *Settings → Environment Variables* del proyecto **real** (en el demo no hace falta). En modo demo la app no toca la DB, así que no debería aparecer ahí.
- **`Another astro dev server is already running`** (Astro 7 levanta dev en background): `npx astro dev status`, `npx astro dev stop`, o `npx astro dev --force`.
- **La ruta nueva no aparece**: recargá la pestaña; si sigue, reiniciá `pnpm dev`.

