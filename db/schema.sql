-- ExLibris — esquema Postgres (Neon) v1
-- Migración idempotente: se puede correr N veces sin romper nada.
-- Las fechas se guardan como texto 'YYYY-MM-DD' ('' = sin fecha) para
-- round-trip exacto con el estado de la app, sin conversiones de Date.
-- Los ids los genera el cliente (uid del front), por eso son text.

create table if not exists books (
  id             text primary key,
  user_id        text not null default '',
  title          text not null,
  author         text not null,
  unit           text not null check (unit in ('paginas', 'capitulos')),
  total          integer not null check (total > 0),
  progress       integer not null default 0 check (progress >= 0),
  rating         integer not null default 0 check (rating between 0 and 5),
  cover_url      text not null default '',
  start_date     text not null default '',
  end_date       text not null default '',
  created_at     text not null default '',
  sort_order     integer not null default 0
);

alter table books add column if not exists cover_url text not null default '';
alter table books add column if not exists user_id text not null default '';

-- Colecciones (Punto 5): grupos de libros, ej. una saga.
create table if not exists collections (
  id          text primary key,
  user_id     text not null default '',
  name        text not null,
  created_at  text not null default '',
  sort_order  integer not null default 0
);

alter table collections add column if not exists user_id text not null default '';
alter table books add column if not exists collection_id text references collections(id) on delete set null;

create table if not exists highlights (
  id          text primary key,
  book_id     text not null references books(id) on delete cascade,
  body        text not null,
  location    text not null default '',
  -- Preset o hex personalizado '#rrggbb' (Punto 4).
  color       text not null check (color in ('amarillo', 'rosa', 'verde', 'celeste', 'violeta') or color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  text not null default '',
  sort_order  integer not null default 0
);

-- Bases creadas antes del Punto 4: se reemplaza el check cerrado por el abierto.
alter table highlights drop constraint if exists highlights_color_check;
alter table highlights add constraint highlights_color_check
  check (color in ('amarillo', 'rosa', 'verde', 'celeste', 'violeta') or color ~ '^#[0-9a-fA-F]{6}$');

create table if not exists chapter_notes (
  id           text primary key,
  book_id      text not null references books(id) on delete cascade,
  unit_number  integer not null default 0,
  title        text not null default '',
  comment      text not null default '',
  rating       integer not null default 0 check (rating between 0 and 5),
  note_date    text not null default '',
  created_at   text not null default '',
  sort_order   integer not null default 0
);

create table if not exists reading_sessions (
  id           text primary key,
  book_id      text references books(id) on delete set null,
  session_date text not null,
  seconds      integer not null check (seconds >= 0),
  unit_value   integer,
  -- Inicio/fin reales ISO (Punto 6); '' en sesiones anteriores a la mejora.
  started_at   text not null default '',
  ended_at     text not null default '',
  user_id      text not null default '',
  sort_order   integer not null default 0
);

alter table reading_sessions add column if not exists started_at text not null default '';
alter table reading_sessions add column if not exists ended_at text not null default '';
alter table reading_sessions add column if not exists user_id text not null default '';

create table if not exists app_settings (
  key   text primary key,
  value jsonb not null
);

create index if not exists books_collection_idx on books (collection_id);
create index if not exists books_user_idx on books (user_id, sort_order);
create index if not exists collections_user_idx on collections (user_id, sort_order);
create index if not exists reading_sessions_user_idx on reading_sessions (user_id, session_date);
create index if not exists highlights_book_idx on highlights (book_id, sort_order);
create index if not exists chapter_notes_book_idx on chapter_notes (book_id, unit_number desc);
create index if not exists reading_sessions_book_idx on reading_sessions (book_id);
create index if not exists reading_sessions_date_idx on reading_sessions (session_date);
