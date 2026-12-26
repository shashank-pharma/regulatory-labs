import sys,os,json,re,hashlib,time,subprocess,numpy as np,soundfile as sf
sys.path.insert(0,'tools')
from say import say
import openvino as ov
from kokoro_onnx.tokenizer import Tokenizer
T='work/tts/'; OUT='content/sem1/mra101t/audio/'; C=T+'cache/'; os.makedirs(C,exist_ok=True); os.makedirs(T+'time',exist_ok=True)
SR=24000; SPEED=0.95; VOICE='af_heart'
TK=Tokenizer(); V=np.load(T+'voices-v1.0.bin')[VOICE]
core=ov.Core(); m=core.read_model(T+'kokoro-v1.0.onnx')
c=core.compile_model(m,'CPU',{'INFERENCE_PRECISION_HINT':'bf16','PERFORMANCE_HINT':'LATENCY','NUM_STREAMS':'1'})
def synth(txt):
    h=hashlib.md5((VOICE+str(SPEED)+txt).encode()).hexdigest(); f=C+h+'.npy'
    if os.path.exists(f): return np.load(f)
    ph=TK.phonemize(say(txt),'en-us'); tok=TK.tokenize(ph)[:508]
    r=c({'tokens':np.array([[0,*tok,0]],dtype=np.int64),'style':np.asarray(V[len(tok)],dtype=np.float32).reshape(1,256),'speed':np.array([SPEED],dtype=np.float32)})[0].reshape(-1).astype(np.float32)
    a=np.abs(r); w=240; e=np.array([a[i:i+w].max() for i in range(0,len(a)-w,w)]); on=np.where(e>0.012)[0]
    if len(on): r=r[max(0,on[0]*w-480):min(len(r),(on[-1]+1)*w+1400)]
    n=min(400,len(r)//4); r[:n]*=np.linspace(0,1,n); r[-n:]*=np.linspace(1,0,n)
    np.save(f,r); return r
def chunks(s):
    parts=re.findall(r'.+?[.?!](?=\s+[A-Z0-9"]|$)|.+$',s); parts=[p.strip() for p in parts if p.strip()]
    out=[]
    for p in parts:
        if out and (len(out[-1])<48 or len(p)<26) and len(out[-1])+len(p)<170: out[-1]+=' '+p
        else: out.append(p)
    return out
def sil(t): return np.zeros(int(SR*t),dtype=np.float32)
only=sys.argv[1:]
for u in range(1,6):
    ch=json.load(open(T+f'u{u}.json')); 
    for x in ch:
        if only and not any(x['id'].startswith(o) for o in only): continue
        if os.path.exists(T+f"time/{x['id']}.json") and '-f' not in only and json.load(open(T+f"time/{x['id']}.json")).get('h')==hashlib.md5(json.dumps(x['beats'],default=str).replace('b','').encode()).hexdigest(): continue
        t0=time.time(); buf=[sil(.5)]; t=.5; beats=[]
        for b in x['beats']:
            cs=chunks(b['s']); st=t; cc=[]
            for i,q in enumerate(cs):
                a=synth(q); d=len(a)/SR; cc.append([round(t,2),round(t+d,2),q]); buf.append(a); t+=d
                g=.26 if i<len(cs)-1 else .7
                buf.append(sil(g)); t+=g
            beats.append({'t':round(st,2),'e':round(t,2),'c':cc})
        buf.append(sil(.5)); t+=.5
        y=np.concatenate(buf); y=y/max(1e-6,np.abs(y).max())*.89; w=T+'tmp.wav'; sf.write(w,y,SR,subtype='PCM_16')
        o=OUT+x['id']+'.mp3'; subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-af','loudnorm=I=-17:TP=-1.5:LRA=9','-ar','24000','-ac','1','-c:a','libmp3lame','-b:a','40k',o],check=True)
        json.dump({'id':x['id'],'h':hashlib.md5(json.dumps(x['beats'],default=str).replace('b','').encode()).hexdigest(),'d':round(t,2),'beats':beats},open(T+f"time/{x['id']}.json",'w'),ensure_ascii=False)
        import resource; print(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss//1024,'MB',x['id'],round(t,1),'s audio',round(time.time()-t0,1),'s work',os.path.getsize(o)//1024,'KB',flush=True)
print('ALL DONE')
