-- =============================================================
-- 002_mensaje_precios.sql — Mensaje más claro al validar precios
--
-- En categorías sin tamaños el mensaje decía "necesita 1 precio o 1".
-- Ahora dice "lleva un solo precio". La regla no cambia.
-- =============================================================

create or replace function public.validar_precios()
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
    if esperados = 1 then
      raise exception 'Este platillo lleva un solo precio';
    else
      raise exception 'Este platillo lleva 1 precio o % (uno por tamaño)', esperados;
    end if;
  end if;

  return new;
end;
$$;
