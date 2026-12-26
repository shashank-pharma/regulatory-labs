# Listens to every narration file with a speech recogniser and compares it, sentence by sentence, with the script.
import sherpa_onnx, json, glob, subprocess, numpy as np, re, sys, difflib, time
M='work/asr/model/'; R=sherpa_onnx.OfflineRecognizer.from_moonshine(preprocessor=M+'preprocess.onnx',encoder=M+'encode.int8.onnx',uncached_decoder=M+'uncached_decode.int8.onnx',cached_decoder=M+'cached_decode.int8.onnx',tokens=M+'tokens.txt',num_threads=2)
only=sys.argv[1:]; out=open('work/asr/out.jsonl','a'); done=set()
try: done={json.loads(l)['id'] for l in open('work/asr/out.jsonl')}
except Exception: pass
def norm(t): return re.sub(r'[^a-z0-9 ]',' ',t.lower().replace('-',' ')).split()
for f in sorted(glob.glob('content/sem1/mra101t/data/u?.json')):
    for c in json.load(open(f)):
        if c['id'] in done or (only and c['id'] not in only): continue
        t0=time.time(); pcm=subprocess.run(['ffmpeg','-v','error','-i',f"content/sem1/mra101t/audio/{c['id']}.mp3",'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout; a=np.frombuffer(pcm,np.float32); rows=[]; dur=len(a)/16000
        S=[s for b in c['beats'] for s in b['c']]; G=[]; 
        for s in S:   # join short sentences so that each piece is 4 to 22 seconds
            if G and s[1]-G[-1][0]<14: G[-1][1]=s[1]; G[-1][2]+=' '+s[2]
            else: G.append(list(s))
        for s,e,x in G:
            st=R.create_stream(); st.accept_waveform(16000,a[int(max(0,s-.12)*16000):int((e+.18)*16000)]); R.decode_stream(st); h=st.result.text.strip(); A,B=norm(x),norm(h); m=difflib.SequenceMatcher(None,A,B,autojunk=False); r=sum(k.size for k in m.get_matching_blocks())/max(1,len(A)); rows.append([round(s,1),round(r,2),x,h])
        out.write(json.dumps({'id':c['id'],'dur':round(dur,2),'d':c['d'],'rows':rows},ensure_ascii=False)+'\n'); out.flush(); print(c['id'],round(dur,1),c['d'],'mean',round(sum(r[1] for r in rows)/len(rows),2),round(time.time()-t0,1),'s',flush=True)
