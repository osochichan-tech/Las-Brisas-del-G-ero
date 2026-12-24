# Compara la huella de cada archivo leído de Floot con app/ (lo nuevo), leido/ (lo de antes) y la versión de antes del rediseño
import re,sys,hashlib,os
t=open(sys.argv[1],encoding='utf8').read()
os.chdir('/tmp/claude-0/s/326391597421/scratchpad/local')
def h(p):
    if not os.path.exists(p): return set()
    b=open(p,'rb').read(); return {hashlib.sha256(x).hexdigest() for x in (b,b.rstrip(b'\n'),b.rstrip(b'\n')+b'\n')}
for f,s in re.findall(r'^(\S+) — lines [^\n]*sha256: ([0-9a-f]{64})\)',t,re.M):
    donde=[n for n,d in (('NUEVO','app'),('antes-del-redisenio','../app-antes-del-redisenio'),('viejo','leido')) if s in h(f'{d}/{f}')]
    print(f"{f:44} {' = '.join(donde) or 'NINGUNO'}")
