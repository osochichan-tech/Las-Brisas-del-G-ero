# Arma parches V4A (leido -> app), comprueba que aplicarlos dé exactamente app/, y los reparte en grupos
import os,difflib,sys,json
os.chdir("/tmp/claude-0/s/326391597421/scratchpad/local")
FLOOT={"base.css":5553,"components/FlootLoginButton.tsx":1289,"components/OAuthLoginButton.module.css":1902,"components/OAuthLoginButton.tsx":6157,"components/ProtectedRoute.tsx":1460,"endpoints/__dev/mesas_POST.ts":927,"endpoints/admin/codigos_POST.schema.ts":895,"endpoints/admin/codigos_POST.ts":1139,"endpoints/admin/data_GET.ts":3713,"endpoints/admin/tablero_POST.schema.ts":756,"endpoints/admin/tablero_POST.ts":1045,"endpoints/mesa/estado_GET.ts":1281,"endpoints/mesa/llamada_POST.ts":1490,"endpoints/mesa/pedido_POST.ts":2538,"helpers/comanda.spec.tsx":3828,"helpers/comanda.tsx":3988,"helpers/mesas.tsx":7410,"helpers/tablero.spec.tsx":6615,"helpers/tablero.tsx":7278,"pages/admin.module.css":7364,"pages/admin.tsx":16279,"pages/login.module.css":1594,"pages/login.tsx":1261}
lee=lambda p:open(p,encoding="utf8").read()
def u16(s): return len(s.encode("utf-16-le"))//2
def aplicar(antes,hunks):
    L=antes.split("\n"); pos=0; sal=[]
    for h in hunks:
        viejo=[l[1:] for l in h if l[0] in " -"]; nuevo=[l[1:] for l in h if l[0] in " +"]
        i=next((k for k in range(pos,len(L)-len(viejo)+1) if L[k:k+len(viejo)]==viejo),None)
        if i is None: return None
        sal+=L[pos:i]+nuevo; pos=i+len(viejo)
    return "\n".join(sal+L[pos:])
def completo(f,b): return ["*** Add File: "+f]+["+"+l for l in b.rstrip("\n").split("\n")]
def parche(f):
    b=lee("app/"+f)
    if not os.path.exists("floot/"+f): return completo(f,b),"nuevo"
    a=lee("floot/"+f).rstrip("\n"); b=b.rstrip("\n"); A,B=a.split("\n"),b.split("\n")
    for n in (1,2,3,5):
        hunks=[]
        for l in list(difflib.unified_diff(A,B,lineterm="",n=n))[2:]:
            if l.startswith("@@"): hunks.append([])
            else: hunks[-1].append(l)
        firme=all(any(l[0] in ' -' and l[1:].strip() for l in h) for h in hunks)
        if firme and aplicar(a,hunks)==b: break
    else: return completo(f,b),"completo"
    u=["*** Update File: "+f]
    for h in hunks: u+=["@@"]+h
    c=completo(f,b)
    return (u,"cambios") if len("\n".join(u))<len("\n".join(c))*.8 else (c,"completo")
if __name__=="__main__":
    import filecmp
    for f,n in FLOOT.items():
        p="leido/"+f; s=u16(lee(p)) if os.path.exists(p) else None
        if s!=n and s!=n+1 and s!=n-1: print("DISTINTO",f,s,n)
    fs=[]
    for r,_,x in os.walk("app"):
        for n in x:
            p=os.path.join(r,n); q=p.replace("app/","floot/",1)
            if not os.path.exists(q) or not filecmp.cmp(p,q,False): fs.append(p[4:])
    tot=0
    for f in sorted(fs):
        t,c=parche(f); k=len("\n".join(t).encode()); tot+=k; print(f"{k:6} {c:9} {f}")
    print(tot)
