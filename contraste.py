import json, re; import numpy as np; from PIL import Image
lin=lambda c: np.where(c<=0.04045, c/12.92, ((c+0.055)/1.055)**2.4)
def lum(a): a=lin(np.asarray(a,float)/255); return a[...,0]*.2126+a[...,1]*.7152+a[...,2]*.0722
n=0; peor={}
for t in json.load(open('../contraste-lab/trabajos.json')):
    im=np.asarray(Image.open(t['archivo']).convert('RGB'))
    for x in t['textos']:
        z=im[int(x['y']):int(x['y']+x['h']), int(x['x']):int(x['x']+x['w'])]
        if z.size==0: continue
        c=[float(v) for v in re.findall(r'[\d.]+', x['color'])]; a=(c[3] if len(c)>3 else 1)*x['o']; medio=z.reshape(-1,3).mean(0); c=np.array(c[:3])*a+medio*(1-a)
        lt=float(lum(c[None,None])[0,0]); L=lum(z); lb=np.percentile(L, 90 if lt>np.median(L) else 10); r=(max(lt,lb)+.05)/(min(lt,lb)+.05); n+=1
        grande=x['px']>=24 or (x['px']>=18.66 and x['peso']>=700); pide=3 if grande else 4.5
        k=(t['archivo'].split('/')[-1][:-4], x['t']); q=r/pide
        if k not in peor or q<peor[k][0]: peor[k]=(q,round(float(r),2),pide,x['px'],x['apagado'])
print(n,'letreros medidos,',sum(v[0]<1 and not v[4] for v in peor.values()),'por debajo')
for k,v in sorted(peor.items(), key=lambda q:q[1][0])[:16]: print('  ', '✗' if v[0]<1 else '✓', v[1], 'pide', v[2], k, f'{v[3]:.0f}px', '(apagado)' if v[4] else '')
