# ExLibris - Diario de lectura

Espacio personal para organizar tu biblioteca: libros **pendientes**, **que estás leyendo** y **leídos**, con cronómetro de sesiones, avance por página/capítulo, comentarios y reseñas por unidad, frases destacadas con colores, fechas, calificación y un calendario de lectura estilo BookMori en su propia página.

- **Stack:** Astro 7 + React 19 (isla en el cliente) + Neon Postgres (PostgreSQL 18, rama `production`) + Neon Auth (Managed Better Auth, email + contraseña)
- **Tipografías:** Lora (títulos y citas) e Inter Variable (texto), servidas localmente vía Fontsource
- **Datos:** Neon Postgres a través de la API propia del servidor; el navegador nunca recibe la `DATABASE_URL`
- **Cuentas (opcional por deploy):** con `NEON_AUTH_BASE_URL` configurado, el deploy real pide login y cada cuenta tiene su biblioteca aislada por `user_id` (arranca vacía). Sin esa variable sigue el modo legacy single-user, y el deploy demo (`DEMO_MODE=true`) nunca pide login.

## Por qué Astro + React (y no Next.js)

| | Esta app |
|---|---|
| ¿Necesita SEO / SSR pesado / rutas dinámicas complejas? | No. Es una app personal de pocas páginas (biblioteca, calendario, sesiones, login) sin contenido público indexable más allá de la demo. |
| ¿Necesita login? | Opcional por deploy: Neon Auth (email + contraseña) con biblioteca individual por cuenta. La demo pública y el modo legacy no piden login. |
| ¿Dónde viven los datos? | En **Neon Postgres**, vía la API propia del servidor (`/api/state`). |
| ¿Dónde está la complejidad? | En el cliente: cronómetro corriendo, modales, calendario, filtros. |

Con **Next.js** pagarías RSC y el peso de un framework full-stack sin usarlo. Con **Astro 7** los shells se prerenderizan (sitemap, `robots.txt`), **React entra solo como isla** (`client:only="react"`) y el único trabajo de servidor es la API que habla con Neon - siguiendo la [guía oficial de Neon para Astro](https://neon.com/docs/guides/astro):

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
pnpm dev        # http://localhost:4321 - biblioteca + API bajo /api
pnpm build      # salida de Vercel (.vercel/output); no necesita DATABASE_URL
pnpm check      # astro check (tipos)
DEMO_MODE=true pnpm dev   # modo portfolio: datos de ejemplo, sin tocar la DB
```

Las variables quedan en `.env.local` (está en `.gitignore`); plantilla en `.env.example`:

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Pooled (`-pooler`) - tráfico normal de la app |
| `DATABASE_URL_UNPOOLED` | Directa - solo migraciones (`pnpm db:migrate`) |
| `NEON_AUTH_BASE_URL` / `NEON_AUTH_JWKS_URL` | Neon Auth de la rama (las trae `neon deploy` con `auth: true` en `neon.ts`). Presentes = login obligatorio; ausentes = legacy sin login |

Tip de branching: `neon checkout dev --create` crea una rama de desarrollo (copia copy-on-write de `production`) y trae su `DATABASE_URL` a `.env.local`; `neon checkout production` vuelve.

## Qué incluye

- **Biblioteca** por estado (Todos / Leyendo / Leídos / Pendientes) con buscador por título o autor, filtro por colección (desde la vista Colecciones) y navegación **Biblioteca ⇄ Calendario ⇄ Sesiones ⇄ Colecciones** en el header.
- **Agregar/editar libros**: título, autor, colección opcional, **portada por URL** (con preview; si no hay o falla, se muestra la inicial del título), progreso por páginas o por capítulos, fechas de inicio/fin y calificación con estrellas. El estado (pendiente/leyendo/leído) se deriva del avance. El botón **＋ Agregar libro** es flotante, abajo a la derecha.
- **Colecciones** en su propia vista `/colecciones/`: grupos como «Harry Potter» para juntar sagas o autores, con tarjetas por colección (portadas, cantidad, tiempo leído; crear/renombrar/borrar ahí mismo). Asignás cada libro al editarlo y «Ver libros» abre la biblioteca filtrada por esa colección (con aviso y ✕ para quitar el filtro).
- **Estadísticas** junto a la sesión de lectura: leyendo / leídos / pendientes / tiempo total.
- **Avance rápido** en cada tarjeta (`+1`, `+10`, corregir con `−1`) con barra y porcentaje.
- **Ficha técnica por libro** (modal):
  - Progreso editable, «Marcar como Leído» / reabrir, fechas y calificación.
  - **Frases y Marcadores**: subrayar frases con los 5 colores predefinidos **o un color personalizado** (selector de color) y ubicación (`Pág. 42`, `Cap. 3`, …).
  - **Mis Comentarios y Reseña por página/capítulo**: cada nota lleva número de unidad, título opcional, estrellas, fecha y texto. El botón **«✎ Anotar pág./cap.»** de cada tarjeta abre la ficha directo ahí, con la unidad actual precargada.
- **Cronómetro de sesión**: iniciar / pausar / reiniciar, libro asignado o lectura libre, y marca de página/capítulo actual bajo el selector. Al **Registrar**, el tiempo queda en el historial, en el calendario y en el total del libro, y el avance se actualiza a la unidad marcada. El cronómetro sobrevive a recargas.
- **Calendario de lectura** en `/calendario/`: mes navegable, intensidad por día según minutos leídos, detalle del día (sesiones, libros y tiempo), totales del mes y racha de días consecutivos. Desde el detalle del día, «Ver ficha →» vuelve al inicio y abre la ficha de ese libro (`/?ficha=<id>`).
- **Registro de sesiones** en `/sesiones/`: tabla completa (título, autor, inicio, finalización, total y porcentaje avanzado: progreso al registrar + cuánto sumó esa sesión), más reciente primero. Las sesiones nuevas guardan inicio/fin reales; las anteriores solo muestran la fecha.
- **Login con Neon Auth** en `/login/` (solo deploys con auth configurado): registro e inicio con email + contraseña; sin sesión las páginas redirigen ahí y la API responde `401`. Cada cuenta arranca con la biblioteca vacía y aislada.
- **Responsive**: la fila sesión + estadísticas se apila (≤1020px), grilla del cronómetro en columnas (≤640px), tabs con scroll horizontal, grilla de libros en 1 columna, celdas de calendario compactas, tabla de sesiones con scroll horizontal y modal con padding reducido en pantallas chicas.

## Datos: API y esquema

| Endpoint | Qué hace |
|---|---|
| `GET /api/state` | Compone el estado completo (la biblioteca del usuario) desde las tablas. Legacy sin sembrar: inserta los ejemplos. Con login, cuenta nueva: arranca vacía. En modo demo devuelve solo ejemplos (`demo: true`), sin leer la DB. |
| `PUT /api/state` | Reemplaza todo el estado del usuario en una transacción (books + frases + notas + sesiones + colecciones + cronómetro). En modo demo responde **403**. |
| `GET /api/version` | `version()` de Postgres en la rama conectada - health check de conexión. En modo demo no toca la DB. |
| `GET /api/auth-config` | `{demo, authEnabled, authUrl}` públicos para que la UI sepa si pedir login y contra qué Neon Auth autenticar. |

> Las rutas de la API llevan slash final (`/api/state/`): con `trailingSlash: 'always'` el endpoint sin slash devuelve el 404 HTML de Astro.

**Auth:** con Neon Auth configurado, cada llamada a `/api/state` exige `Authorization: Bearer <JWT>` (lo pide el navegador tras iniciar sesión; lo verifica el servidor contra el JWKS con EdDSA). Sin token válido → **401**. Los datos se acotan por `user_id` (columna en `books`, `collections` y `reading_sessions`; frases/notas vía el libro dueño). En legacy (sin auth) el alcance es `user_id = ''`, donde quedaron los datos históricos.

Tablas (`db/schema.sql`): `books` (con `cover_url`, `collection_id`, `user_id`), `collections`, `highlights` (color preset o hex `#rrggbb`), `chapter_notes`, `reading_sessions` (con `started_at`/`ended_at` y `user_id`) y `app_settings` (siembra + cronómetro, con clave por usuario cuando hay login: `<userId>:timer`). Las fechas se guardan como texto `YYYY-MM-DD` (`''` = sin fecha) para un round-trip exacto; los horarios de sesión, como ISO datetime.

`localStorage` (clave `exlibris-store-v1`) quedó solo como **caché/respaldo en modo legacy**: si la API no responde, la app sigue con la copia local. En modo demo no persiste nada; **con login tampoco se guarda copia local** (la API es la única fuente, para no mezclar usuarios en el mismo navegador).

### Resetear / volver a los datos de ejemplo

Borra **toda** la biblioteca en Neon (SQL Editor de la consola, o `neon psql`):

```sql
delete from reading_sessions;
delete from chapter_notes;
delete from highlights;
delete from books;
delete from collections;
delete from app_settings;
```

En modo legacy, al recargar el inicio el primer `GET /api/state` vuelve a sembrar los libros de ejemplo. Con login, borrar las filas de un usuario hace que su cuenta vuelva a arrancar vacía (las claves de `app_settings` por usuario son `<userId>:seeded`). (Borrar el `localStorage` del navegador no toca la base.)

## Deploy (GitHub + Vercel, dos instancias)

El repo es el mismo para los dos deploys; lo que cambia son las variables de entorno de cada proyecto en Vercel:

| | **Real** (uso normal) | **Demo** (público, portfolio) |
|---|---|---|
| `DATABASE_URL` | Pooled de Neon (`neon connection-string production --pooled`) | - (no se setea) |
| `NEON_AUTH_BASE_URL` + `NEON_AUTH_JWKS_URL` | Neon Auth de la rama `production` (ver rollout abajo) | - (no se setean) |
| `DEMO_MODE` | ausente o `false` | `true` |
| Datos | Biblioteca por usuario en Neon (cuenta nueva = vacía) | Ejemplos fijos; escrituras → 403; banner «Modo demo» |
| Acceso | Login obligatorio (registro abierto con la URL); la demo nunca pide login | Pública |

Pasos:

1. Subí el repo a GitHub (`.env.local` está en `.gitignore`: las credenciales nunca entran al repo).
2. En Vercel, importá el repo **dos veces** como proyectos separados (mismo código, distinto nombre y variables). Framework *Astro*, build `pnpm build`, sin tocar nada más.
3. Una vez por rama de Neon: `DATABASE_URL_UNPOOLED=<directa> pnpm db:migrate` (crea/actualiza las tablas en esa rama; es idempotente). **Ojo:** sin migrar `production`, un deploy nuevo falla al leer/escribir (faltarían columnas y la tabla `collections`).
4. Verificá: en el deploy demo, `/api/version/` devuelve `{demo:true}`; en el real, la versión de Postgres y `/api/auth-config/` el estado de login.

### Activar el login en producción (rollout de Neon Auth)

El código ya lo soporta en los dos modos; falta habilitar el servicio en la rama `production` y cargar sus variables en Vercel **antes de pushear** estos cambios (si se pushea primero, el deploy real queda en legacy hasta que cargues las variables, pero las escrituras necesitan la migración del paso 3 aplicada):

```bash
# 1) Habilitar Neon Auth en production (alterna: Consola → Better Auth → Enable Auth,
#    con la rama production seleccionada). Esto baja las vars de production a .env.local:
neon deploy --branch production

# 2) Migrar production (usa la DATABASE_URL_UNPOOLED que bajó el paso anterior):
pnpm db:migrate

# 3) Volver tu .env.local a la rama de trabajo:
neon checkout dev

# 4) Registrar el dominio público del deploy real como origen confiable:
neon neon-auth domain add https://<tu-dominio-en-vercel>.vercel.app --branch production
```

En Vercel (proyecto **real**): `DATABASE_URL` (pooled production) + `NEON_AUTH_BASE_URL` + `NEON_AUTH_JWKS_URL` (mismos valores que bajó el paso 1). El proyecto **demo** no cambia: solo `DEMO_MODE=true`.

Notas del rollout:

- Las filas históricas quedan con `user_id = ''`: **no las ve ninguna cuenta** (cada registro arranca vacío, como se definió). Podés borrarlas cuando quieras desde el SQL Editor.
- En local, `pnpm dev` contra una rama con Auth redirige a `/login/` (localhost está permitido por defecto en Neon Auth).
- Producción con SMTP compartido: los códigos de verificación funcionan, pero los *links* de verificación/restablecimiento necesitan SMTP propio (ver production checklist de Neon Auth). El login con email + contraseña no depende de eso para entrar si la verificación de email al registrarse está apagada (default).

> ⚠️ La credencial de la base nunca sale del servidor: aunque alguien adivine la URL, sin cuenta no lee ni escribe datos (`401`), y con cuenta solo ve los suyos.

## Estructura

```
neon.ts                      servicios de Neon declarados (Postgres + Auth)
db/schema.sql                migración versionada (tablas e índices)
scripts/migrate.mjs          aplica el esquema con la conexión directa
astro.config.mjs             adapter Vercel, astro:env (DATABASE_URL, DEMO_MODE, NEON_AUTH_*), Vite
src/
  pages/index.astro          shell prerenderizado - biblioteca (/)
  pages/calendario.astro     shell prerenderizado - calendario (/calendario/)
  pages/sesiones.astro       shell prerenderizado - registro de sesiones (/sesiones/)
  pages/colecciones.astro    shell prerenderizado - colecciones (/colecciones/)
  pages/login.astro          shell prerenderizado - login/registro (/login/)
  pages/robots.txt.ts        robots.txt + sitemap
  pages/api/state.ts         GET/PUT del estado (por usuario); demo: ejemplos + 403
  pages/api/version.ts       version() de Postgres (health check)
  pages/api/auth-config.ts   config pública de login para la UI
  layouts/Layout.astro       <head>, SEO, fuentes
  styles/global.css          tokens, componentes y breakpoints responsive
  components/
    ExLibrisApp.tsx          biblioteca: estado global, header, filtros, grilla
    TimerPanel.tsx           cronómetro de sesión (inicio/fin reales)
    BookCard.tsx             tarjeta de libro (portada + colección)
    BookCover.tsx            portada por URL / placeholder con inicial
    BookDetailModal.tsx      ficha: progreso, frases (color propio), comentarios
    BookFormModal.tsx        alta/edición de libros (colección + portada)
    CollectionsApp.tsx       isla de la página /colecciones/ (tarjetas)
    CollectionIcon.tsx       ícono de línea para colecciones
    ReadingCalendar.tsx      calendario tipo BookMori
    CalendarApp.tsx          isla de la página /calendario/
    SessionsApp.tsx          isla de la página /sesiones/ (tabla)
    LoginApp.tsx             isla de la página /login/
    AuthWidget.tsx           email de la sesión + Salir, en el header
    Stars.tsx                calificación con estrellas
  lib/
    types.ts                 Book, Collection, ChapterNote, Highlight, ReadingSession…
    store.ts                 seed, formato de fechas/tiempos, caché local
    api.ts                   cliente HTTP hacia /api/state (adjunta el JWT)
    auth.ts                  cliente Neon Auth del navegador (sesión + token)
    server/db.ts             pool pg (solo servidor, lee astro:env/server)
    server/auth.ts           verificación JWT (JWKS) - solo servidor
.env.example                 plantilla de variables (DATABASE_URL…)
```

## Troubleshooting

- **`Uncaught TypeError: jsxDEV is not a function`** (solo en `pnpm dev`): la caché de dependencias de Vite quedó generada en modo production. La config ya fuerza `NODE_ENV=development` al prebundlear (`vite.optimizeDeps.rolldownOptions.transform.define` en `astro.config.mjs`); si reaparece, borrá `node_modules/.vite` y reiniciá el servidor de dev.
- **`[EnvInvalidVariables] … DATABASE_URL is missing`**: el servidor no tiene la variable. En local: `neon env pull` y reiniciar `pnpm dev`. En Vercel: cargarla en *Settings → Environment Variables* del proyecto **real** (en el demo no hace falta). En modo demo la app no toca la DB, así que no debería aparecer ahí.
- **`Another astro dev server is already running`** (Astro 7 levanta dev en background): `npx astro dev status`, `npx astro dev stop`, o `npx astro dev --force`.
- **La ruta nueva no aparece**: recargá la pestaña; si sigue, reiniciá `pnpm dev`.
- **`401` al abrir la app / loop hacia `/login/`**: con Neon Auth activo, `/api/state` exige sesión. Verificá en `/api/auth-config/` que `authEnabled` sea el esperado y que el JWT no esté vencido (duran 15 min; el cliente pide uno fresco en cada llamada - si el loop persiste, borrá cookies del dominio de la app y del `*.neonauth.*`).
- **`invalid domain` al iniciar sesión**: el origen del deploy no está en los dominios confiables de esa rama de Neon Auth: `neon neon-auth domain add https://<dominio> --branch <rama>` (incluir esquema, sin barra final; localhost está permitido por defecto).

