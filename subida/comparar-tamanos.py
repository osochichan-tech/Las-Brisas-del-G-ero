# Compara el tamaño de cada archivo del proyecto principal (list_files) con la copia local de lo que está en vivo
import json, os, re
ruta = "/root/.claude/projects/-home-user/b3c009ef-5e9d-5699-92e1-6784575fb144.jsonl"
lista = None
for renglon in open(ruta, encoding="utf8"):
    if "Project metadata (current values" not in renglon: continue
    d = json.loads(renglon)
    c = d.get("message", {}).get("content")
    for p in c if isinstance(c, list) else []:
        if p.get("type") != "tool_result": continue
        t = p.get("content"); t = t if isinstance(t, str) else "\n".join(x.get("text", "") for x in t if x.get("type") == "text")
        if "version: 1798080211349" in t: lista = t
assert lista, "no encontré la lista"
u16 = lambda s: len(s.encode("utf-16-le")) // 2
en_floot = {f: int(n) for f, n in re.findall(r"^(\S+) \((\d+) chars\)$", lista, re.M)}
base = "/tmp/claude-0/s/326391597421/scratchpad/local/floot"
iguales, distintos, sin_copia = [], [], []
for f, n in en_floot.items():
    p = f"{base}/{f}"
    if not os.path.exists(p): sin_copia.append(f); continue
    t = open(p, encoding="utf8").read()
    (iguales if n in (u16(t), u16(t.rstrip("\n")), len(t), len(t.rstrip("\n"))) else distintos).append((f, n, u16(t)))
locales = {os.path.relpath(os.path.join(r, x), base) for r, _, xs in os.walk(base) for x in xs}
print(len(en_floot), "archivos en Floot;", len(iguales), "del mismo tamaño;", len(distintos), "distintos;", len(sin_copia), "que no tengo aquí")
for f, n, m in distintos: print("  distinto:", f, "Floot", n, "aquí", m)
print("aquí pero no en Floot:", sorted(locales - set(en_floot))[:40])
print("no tengo:", [f for f in sin_copia if not re.search(r"\.example\.|/(Accordion|Avatar|Badge|Button|Calendar|Chart|Checkbox|Collapsible|Command|ContextMenu|Dialog|DropdownMenu|FileDropzone|Form|HoverCard|Input|Pagination|Popover|Progress|RadioGroup|Resizable|Select|Separator|Sheet|Skeleton|Slider|Spinner|Switch|Tabs|Textarea|Toaster|Toggle|ToggleGroup|Tooltip)\.", f)])
