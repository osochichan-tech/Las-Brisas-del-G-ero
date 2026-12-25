# Arma los parches que llevan la app publicada (floot/) a la nueva (app/), en grupos chicos y en orden,
# y comprueba que aplicarlos dé exactamente app/. Se corre desde local/:  python3 ../subida/armar-parches.py
import sys, os, shutil, filecmp, re
sys.path.insert(0, "herramientas"); import v4a

NUNCA = {"helpers/asistenteWeb.tsx", "helpers/schema.tsx"}  # el primero es distinto en Floot; el segundo lo escribe Floot solo
# Solo para probar en la copia. En la app real no existen, y se borran de la copia antes de unirla
SOLO_COPIA = ["endpoints/__dev/mesas_POST.schema.ts", "endpoints/__dev/mesas_POST.ts", "endpoints/__dev/puente_POST.schema.ts", "endpoints/__dev/puente_POST.ts"]
# Primero lo que no depende de nadie y al último las pantallas, para que ningún paso importe algo que todavía no está
GRUPOS = [
    ("reglas", ["helpers/tablero.tsx"]),
    ("cobro", ["helpers/cobro.tsx", "helpers/cuentaDelCliente.tsx", "helpers/puestos.tsx", "helpers/timbre.tsx", "helpers/aparatos.tsx", "helpers/requirePersonal.tsx", "helpers/caja.tsx", "static/__dev/migration.js"]),
    ("servidor", ["helpers/mesas.tsx"]),
    ("puertas", ["endpoints/admin/caja_GET.schema.ts", "endpoints/admin/caja_GET.ts", "endpoints/admin/caja_POST.schema.ts", "endpoints/admin/caja_POST.ts", "endpoints/admin/tablero_POST.ts", "endpoints/admin/update_POST.ts", "endpoints/_realtime/token_POST.ts", "endpoints/mesa/cuenta_GET.schema.ts", "endpoints/mesa/cuenta_GET.ts", "endpoints/mesa/estado_GET.schema.ts", "endpoints/mesa/estado_GET.ts", "endpoints/mesa/llamada_POST.schema.ts", "endpoints/mesa/llamada_POST.ts"]),
    ("muestra", ["helpers/restauranteDeMuestra.tsx", "helpers/useMesas.tsx"]),
    ("piezas", ["components/Campo.tsx", "components/Campo.module.css", "components/Escoger.tsx", "components/Escoger.module.css", "components/Hoja.tsx", "components/Hoja.module.css", "components/Pestanas.tsx", "components/Pestanas.module.css", "components/Local.module.css"]),
    ("cobrar", ["components/Cobro.tsx", "components/Cobro.module.css", "components/HojaMesa.tsx", "components/HojaMesa.module.css"]),
    ("comandas", ["components/Comanda.tsx", "components/ComandaEditable.tsx", "components/FranjaLlamada.tsx", "components/FranjaLlamada.module.css", "components/MesaPintada.tsx", "components/MesaPintada.module.css", "components/BarraRestaurante.tsx", "components/BarraRestaurante.module.css"]),
    ("barra", ["components/Cuentas.tsx", "components/Cuentas.module.css", "components/Riel.tsx", "components/Riel.module.css"]),
    ("caja", ["components/Caja.tsx", "components/Caja.module.css", "pages/admin.tsx"]),
    ("mesas", ["pages/mesas.tsx", "pages/mesas.module.css"]),
    ("pruebas-tablero", ["helpers/tablero.spec.tsx"]),
    ("pruebas-cobro", ["helpers/cobro.spec.tsx", "helpers/cuentaDelCliente.spec.tsx", "helpers/puestos.spec.tsx", "helpers/timbre.spec.tsx", "helpers/pinturas.spec.tsx", "helpers/restauranteDeMuestra.spec.tsx"]),
]
SALIDA = "../subida/parches"

def cambiados():
    for carpeta, _, archivos in os.walk("app"):
        for a in archivos:
            nuevo = os.path.join(carpeta, a); viejo = "floot" + nuevo[3:]
            if not os.path.exists(viejo) or not filecmp.cmp(nuevo, viejo, False): yield nuevo[4:]

def aplicar(parche, raiz):
    """Aplica un parche V4A como texto, sin mirar app/: es la comprobación, no puede saber la respuesta."""
    renglones = parche.split("\n"); assert renglones[0] == "*** Begin Patch" and renglones[-1] == "*** End Patch"
    partes, i = [], 1
    for r in renglones[1:-1]:
        m = re.fullmatch(r"\*\*\* (Add|Update) File: (.+)", r)
        if m: partes.append((m[1], m[2], []))
        else: partes[-1][2].append(r)
    for tipo, f, cuerpo in partes:
        ruta = os.path.join(raiz, f)
        if tipo == "Add":
            assert all(l[0] == "+" for l in cuerpo), f
            texto = "\n".join(l[1:] for l in cuerpo)
        else:
            trozos = []
            for l in cuerpo:
                if l == "@@": trozos.append([])
                else: assert l[0] in " +-", (f, l); trozos[-1].append(l)
            texto = v4a.aplicar(open(ruta, encoding="utf8").read().rstrip("\n"), trozos); assert texto is not None, f"no cabe en {f}"
        os.makedirs(os.path.dirname(ruta), exist_ok=True); open(ruta, "w", encoding="utf8").write(texto + "\n")

todos = {f for f in cambiados() if f not in NUNCA and not f.startswith("endpoints/__dev/")}; en_grupos = [f for _, fs in GRUPOS for f in fs]
assert len(en_grupos) == len(set(en_grupos)), "un archivo está en dos grupos"
assert set(en_grupos) == todos, f"faltan {todos - set(en_grupos)}; sobran {set(en_grupos) - todos}"
shutil.rmtree(SALIDA, ignore_errors=True); os.makedirs(SALIDA); shutil.rmtree("/tmp/ensayo", ignore_errors=True); shutil.copytree("floot", "/tmp/ensayo"); shutil.rmtree("/tmp/ensayo/endpoints/__dev")
total = 0
for n, (nombre, archivos) in enumerate(GRUPOS, 1):
    texto = "\n".join(["*** Begin Patch"] + [l for f in archivos for l in v4a.parche(f)[0]] + ["*** End Patch"])
    open(f"{SALIDA}/{n:02}-{nombre}.patch", "w", encoding="utf8").write(texto + "\n"); aplicar(texto, "/tmp/ensayo")
    bytes_ = len(texto.encode()); total += bytes_; print(f"{n:02} {nombre:16} {len(archivos):2} archivos {texto.count(chr(10)) + 1:5} renglones {bytes_ / 1000:6.1f} KB")
texto = "\n".join(["*** Begin Patch"] + [l for f in SOLO_COPIA for l in v4a.completo(f, v4a.lee("app/" + f))] + ["*** End Patch"])
open(f"{SALIDA}/00-solo-en-la-copia.patch", "w", encoding="utf8").write(texto + "\n"); print(f"00 solo-en-la-copia {len(SOLO_COPIA)} archivos                  {len(texto.encode()) / 1000:6.1f} KB")
igual = lambda a, b: open(a, encoding="utf8").read().rstrip("\n") == open(b, encoding="utf8").read().rstrip("\n")
malos = [f for f in en_grupos if not igual(f"/tmp/ensayo/{f}", f"app/{f}")]
print(f"{len(en_grupos)} archivos, {total / 1000:.0f} KB. Aplicados sobre lo publicado:", f"distintos {malos}" if malos else "quedan idénticos a los nuevos")
# Ningún archivo publicado que no esté en la lista cambió
otros = [os.path.relpath(os.path.join(c, a), "/tmp/ensayo") for c, _, xs in os.walk("/tmp/ensayo") for a in xs]
print("los demás archivos:", "sin tocar" if all(f in todos or filecmp.cmp(f"/tmp/ensayo/{f}", f"floot/{f}", False) for f in otros) else "ALGO CAMBIÓ")
