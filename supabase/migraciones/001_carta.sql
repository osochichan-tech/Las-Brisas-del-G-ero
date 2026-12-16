-- =============================================================
-- 001_carta.sql — Tablas de la carta y reglas de acceso (RLS)
--
-- Idea general:
--   · Cualquiera (incluso sin sesión) puede LEER la carta.
--   · Solo un usuario que esté en "administradores" puede
--     agregar, cambiar o borrar platillos.
--   · Esas reglas las revisa PostgreSQL en el servidor, así que
--     nadie se las salta aunque escriba su propio JavaScript.
-- =============================================================

-- ---------- Tablas ----------

-- Grupos: los filtros de la carta (Entradas, Camarones, ...)
create table public.grupos (
  id     text primary key,          -- ej. "camarones" (se usa en la URL: carta.html#camarones)
  nombre text not null,
  orden  integer not null
);

-- Categorías: cada tarjeta de la carta. Algunas tienen tamaños
-- (ej. Chico / Mediano / Grande) y entonces cada platillo lleva un precio por tamaño.
create table public.categorias (
  id       text primary key,
  grupo_id text not null references public.grupos (id),
  nombre   text not null,
  tamanos  text[],                  -- null = un solo precio
  nota     text,                    -- ej. "Incluye ensalada, espagueti, arroz y papas fritas"
  orden    integer not null
);

-- Platillos: lo que el dueño edita desde el panel.
create table public.platillos (
  id           bigint generated always as identity primary key,
  categoria_id text not null references public.categorias (id),
  nombre       text not null check (length(trim(nombre)) > 0),
  detalle      text,
  -- Pesos enteros. Debe haber al menos uno y todos mayores a 0.
  precios      integer[] not null check (array_length(precios, 1) >= 1 and 0 < all (precios)),
  orden        integer not null,
  actualizado  timestamptz not null default now()
);

-- Índice para pedir rápido "los platillos de esta categoría, en orden"
create index platillos_categoria_orden on public.platillos (categoria_id, orden);

-- Quién puede editar. Solo guarda el id del usuario de Supabase Auth.
create table public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- ---------- Reglas que una "check" sencilla no puede revisar ----------

-- La cantidad de precios tiene que coincidir con los tamaños de su categoría,
-- o ser un solo precio (ej. "Botella de agua natural" en Aguas, que tiene
-- tamaños Vaso/Jarra pero se vende de un solo tamaño).
-- Como hay que consultar OTRA tabla, se hace con un trigger.
create function public.validar_precios()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  esperados integer;
begin
  select coalesce(array_length(c.tamanos, 1), 1)
    into esperados
    from public.categorias c
   where c.id = new.categoria_id;

  if array_length(new.precios, 1) not in (1, esperados) then
    raise exception 'Este platillo necesita 1 precio o % (uno por tamaño)', esperados;
  end if;

  return new;
end;
$$;

create trigger platillos_validar_precios
  before insert or update of precios, categoria_id on public.platillos
  for each row execute function public.validar_precios();

-- Guarda solo la fecha del último cambio
create function public.marcar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado := now();
  return new;
end;
$$;

create trigger platillos_marcar_actualizado
  before update on public.platillos
  for each row execute function public.marcar_actualizado();

-- ---------- ¿El usuario actual es administrador? ----------
-- "security definer" = se ejecuta con permisos del dueño de la función,
-- para poder leer "administradores" sin abrir esa tabla a todos.
-- "search_path = ''" evita que alguien engañe a la función con tablas falsas.
create function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.administradores a
     where a.user_id = (select auth.uid())
  );
$$;

-- Supabase publica las funciones como API (/rpc/es_admin). Un visitante sin
-- sesión no la necesita, así que solo la pueden llamar usuarios con sesión.
revoke execute on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- ---------- Row Level Security (RLS) ----------
-- Al activar RLS, TODO queda prohibido hasta que una política lo permita.
alter table public.grupos          enable row level security;
alter table public.categorias      enable row level security;
alter table public.platillos       enable row level security;
alter table public.administradores enable row level security;

-- Lectura pública de la carta
create policy "Cualquiera lee los grupos"
  on public.grupos for select to anon, authenticated using (true);

create policy "Cualquiera lee las categorías"
  on public.categorias for select to anon, authenticated using (true);

create policy "Cualquiera lee los platillos"
  on public.platillos for select to anon, authenticated using (true);

-- Escritura solo para administradores
create policy "Administradores agregan platillos"
  on public.platillos for insert to authenticated
  with check ((select public.es_admin()));

create policy "Administradores cambian platillos"
  on public.platillos for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));

create policy "Administradores borran platillos"
  on public.platillos for delete to authenticated
  using ((select public.es_admin()));

-- Cada usuario solo puede ver SU fila (el panel la usa para saber si es admin)
create policy "Cada quien ve si es administrador"
  on public.administradores for select to authenticated
  using (user_id = (select auth.uid()));
