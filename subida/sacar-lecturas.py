# Junta el texto de las últimas lecturas de Floot (read_files) que quedaron en la bitácora de la sesión
import json, sys
ruta = "/root/.claude/projects/-home-user/b3c009ef-5e9d-5699-92e1-6784575fb144.jsonl"
desde, salida = sys.argv[1], sys.argv[2]
juntos = []
for renglon in open(ruta, encoding="utf8"):
    if "sha256: " not in renglon: continue
    try: d = json.loads(renglon)
    except ValueError: continue
    if d.get("timestamp", "") < desde: continue
    contenido = d.get("message", {}).get("content")
    if not isinstance(contenido, list): continue
    for parte in contenido:
        if parte.get("type") != "tool_result": continue
        c = parte.get("content")
        juntos.append(c if isinstance(c, str) else "\n".join(x.get("text", "") for x in c if x.get("type") == "text"))
open(salida, "w", encoding="utf8").write("\n".join(juntos))
print(len(juntos), "lecturas")
