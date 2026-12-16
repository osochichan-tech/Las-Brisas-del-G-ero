"""
generar-semilla.py — Convierte data/carta.json en supabase/semilla.sql

Uso (desde la raíz del proyecto):
    python3 supabase/generar-semilla.py

La semilla es la carga inicial de datos: los 13 grupos, 26 categorías
y 150 platillos que hoy están en el JSON. Se corre una sola vez.
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
carta = json.loads((RAIZ / "data" / "carta.json").read_text(encoding="utf-8"))


def texto(valor):
    """Convierte un valor de Python en texto SQL seguro.

    En SQL una comilla simple se escribe doble ('') para que no
    "cierre" el texto antes de tiempo.
    """
    if valor is None:
        return "null"
    return "'" + str(valor).replace("'", "''") + "'"


def lista_texto(valores):
    if not valores:
        return "null"
    return "array[" + ", ".join(texto(v) for v in valores) + "]::text[]"


grupos, categorias, platillos = [], [], []

for i, g in enumerate(carta["grupos"], start=1):
    grupos.append(f"  ({texto(g['id'])}, {texto(g['nombre'])}, {i})")

for i, c in enumerate(carta["categorias"], start=1):
    categorias.append(
        f"  ({texto(c['id'])}, {texto(c['grupo'])}, {texto(c['nombre'])}, "
        f"{lista_texto(c.get('tamanos'))}, {texto(c.get('nota'))}, {i})"
    )
    # "orden" guarda la posición del platillo dentro de su categoría
    for j, p in enumerate(c["platillos"], start=1):
        precios = "array[" + ", ".join(str(int(x)) for x in p["precios"]) + "]"
        platillos.append(
            f"  ({texto(c['id'])}, {texto(p['nombre'])}, {texto(p.get('detalle'))}, {precios}, {j})"
        )

# Un solo insert por tabla con muchas filas: más corto y más rápido que uno por fila.
# begin/commit = todo o nada: si una fila falla, no se guarda ninguna.
sql = f"""-- Generado por supabase/generar-semilla.py. No editar a mano.
begin;

insert into public.grupos (id, nombre, orden) values
{",\n".join(grupos)};

insert into public.categorias (id, grupo_id, nombre, tamanos, nota, orden) values
{",\n".join(categorias)};

insert into public.platillos (categoria_id, nombre, detalle, precios, orden) values
{",\n".join(platillos)};

commit;
"""
(RAIZ / "supabase" / "semilla.sql").write_text(sql, encoding="utf-8")
print(f"semilla.sql: {len(grupos)} grupos, {len(categorias)} categorías, {len(platillos)} platillos")
