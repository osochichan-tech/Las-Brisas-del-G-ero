# Descompone una regla a la vez y revisa que alguna prueba lo note: python3 mutar.py <archivo de cambios>
import subprocess,sys,json
casos=json.load(open(sys.argv[1])); mal=0
for archivo,antes,despues,que in casos:
    s=open(archivo).read()
    if s.count(antes)<1: print("?? no encontré",que); mal+=1; continue
    open(archivo,"w").write(s.replace(antes,despues,1))
    try:
        r=subprocess.run(["node","probar.mjs"],capture_output=True,text=True,timeout=60); t=r.stdout+r.stderr
        n=[l for l in t.splitlines() if "failure" in l]
        ok=bool(n) and " 0 failures" not in n[0]
        if not ok: mal+=1
        print("✓ lo nota" if ok else "✗ NADIE LO NOTA","·",que,"·",n[0] if n else t[-200:])
    finally: open(archivo,"w").write(s)
print("mal:",mal)
