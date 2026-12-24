# Une los cuadros con su duración real y vuelve a tocar el timbre en el segundo exacto en que sonó
import json, subprocess, sys, numpy as np, wave
d=json.load(open("cuadros/datos.json")); c=d["cuadros"]; t0=c[0][1]; fin=d["fin"]; sal=sys.argv[1]
with open("cuadros/lista.txt","w") as f:
    for i,(n,t) in enumerate(c): f.write(f"file '{n}'\nduration {max(0.001,(c[i+1][1] if i+1<len(c) else fin)-t):.4f}\n")
    f.write(f"file '{c[-1][0]}'\n")
R=44100; s=np.zeros(int((fin-t0+2)*R)); fuerza={1.6:.5,.8:.25,.35:.12}
for hz,t,dura in d["golpes"]:
    i=int((t-t0)*R); 
    if i<0: continue
    x=np.arange(int(dura*R))/R; v=min(fuerza,key=lambda k:abs(k-dura)); y=fuerza[v]*(0.001/fuerza[v])**(x/dura)*np.sin(2*np.pi*hz*x); s[i:i+len(y)]+=y[:max(0,len(s)-i)]
s=s/max(1,abs(s).max())*.6; w=wave.open("cuadros/timbre.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((s*32767).astype("<i2").tobytes()); w.close()
subprocess.run(["ffmpeg","-y","-loglevel","error","-f","concat","-safe","0","-i","cuadros/lista.txt","-i","cuadros/timbre.wav","-vf","fps=30,scale=1920:1080:flags=lanczos","-c:v","libx264","-crf","21","-preset","medium","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-shortest","-movflags","+faststart",sal],check=True)
