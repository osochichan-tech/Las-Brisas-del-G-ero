-- =============================================================
-- 003_esquema_privado.sql — Mover es_admin() fuera de la API
--
-- Supabase publica como API todo lo que está en el esquema "public".
-- Por eso public.es_admin() se podía llamar desde /rest/v1/rpc/es_admin.
-- Las reglas (políticas) la necesitan, pero nadie debe llamarla directo,
-- así que se mueve a un esquema "privado" que la API no publica.
-- =============================================================

create schema if not exists privado;

-- Los usuarios con sesión necesitan "usage" para que las políticas
-- puedan usar la función, pero la API no expone este esquema.
grant usage on schema privado to authenticated;

create function privado.es_admin()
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

revoke execute on function privado.es_admin() from public, anon;
grant execute on function privado.es_admin() to authenticated;

-- Las políticas se vuelven a crear apuntando a la nueva función
drop policy "Administradores agregan platillos" on public.platillos;
drop policy "Administradores cambian platillos" on public.platillos;
drop policy "Administradores borran platillos" on public.platillos;

create policy "Administradores agregan platillos"
  on public.platillos for insert to authenticated
  with check ((select privado.es_admin()));

create policy "Administradores cambian platillos"
  on public.platillos for update to authenticated
  using ((select privado.es_admin()))
  with check ((select privado.es_admin()));

create policy "Administradores borran platillos"
  on public.platillos for delete to authenticated
  using ((select privado.es_admin()));

drop function public.es_admin();

-- Índice para la llave foránea categorias → grupos (sugerencia del revisor)
create index if not exists categorias_grupo on public.categorias (grupo_id);
