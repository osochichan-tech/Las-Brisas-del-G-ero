# Descompone una regla a la vez y revisa que alguna prueba chica (*.spec.tsx) lo note.
#   python3 mutar.py <casos.json> [carriles]    cada carril trabaja en su propia copia
import json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from queue import Empty, Queue

AQUI = Path.cwd(); RAIZ = AQUI.parent / "carriles-specs"
casos = json.load(open(sys.argv[1])); fila = Queue(); lineas = [None] * len(casos); mal = []
for n, caso in enumerate(casos): fila.put((n, caso))

def carril(n):
    cwd = RAIZ / str(n); shutil.rmtree(cwd, ignore_errors=True); cwd.mkdir(parents=True)
    for f in ["app", "dobles"]: shutil.copytree(AQUI / f, cwd / f)
    for f in ["probar.mjs", "carta-supabase.json", "package.json", "tsconfig.json"]: shutil.copy(AQUI / f, cwd / f)
    os.symlink(AQUI / "node_modules", cwd / "node_modules")
    while True:
        try: i, (archivo, antes, despues, que) = fila.get_nowait()
        except Empty: return
        ruta = cwd / archivo; s = ruta.read_text()
        if s.count(antes) < 1: lineas[i] = f"?? no encontré el texto · {que}"; mal.append(que); continue
        ruta.write_text(s.replace(antes, despues, 1))
        r = subprocess.run(["node", "probar.mjs"], cwd=cwd, capture_output=True, text=True, timeout=60); t = r.stdout + r.stderr
        ruta.write_text(s)
        cuantas = next((l for l in t.splitlines() if "failure" in l), None)
        nota = bool(cuantas) and " 0 failures" not in cuantas
        if not nota: mal.append(que)
        lineas[i] = f"{'✓ lo nota' if nota else '✗ NADIE LO NOTA'} · {que} · {cuantas or t[-200:]}"

carriles = int(sys.argv[2]) if len(sys.argv) > 2 else 3
with ThreadPoolExecutor(carriles) as grupo: list(grupo.map(carril, range(carriles)))
print("\n".join(l for l in lineas if l and not l.startswith("✓"))); print(f"{len(casos)} reglas rotas a propósito. {f'{len(mal)} sin notar' if mal else 'Todas se notan'}")
