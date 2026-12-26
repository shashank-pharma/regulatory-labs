# Writes the film data of MRA 101T, then catalog.json from every subject.json in content/, then files.json:
# every file of the student site with its fingerprint and size. Run it after any change to the site, or an update is not noticed.
import json,os,glob,hashlib
T='work/tts/'; S='content/sem1/mra101t/data/'
idx=[]
for u in range(1,6):
    out=[]
    for x in json.load(open(T+f'u{u}.json')):
        f=T+f"time/{x['id']}.json"; tm=json.load(open(f)) if os.path.exists(f) else None
        if tm and len(tm['beats'])!=len(x['beats']): tm=None
        if not tm:
            t=.5; bs=[]
            for b in x['beats']:
                d=len(b['s'])/14.5; bs.append({'t':round(t,2),'e':round(t+d+.7,2),'c':[[round(t,2),round(t+d,2),b['s']]]}); t+=d+.7
            tm={'d':round(t+.5,2),'beats':bs,'est':1}
        out.append({'id':x['id'],'t':x['t'],'n':x['n'],'d':tm['d'],'est':tm.get('est',0),'beats':[{**{k:tb[k] for k in('t','e','c')},'b':b['b']} for tb,b in zip(tm['beats'],x['beats'])]})
    open(S+f'u{u}.json','w').write('[\n'+',\n'.join(json.dumps(c,ensure_ascii=False,separators=(',',':')) for c in out)+'\n]\n')
    idx.append({'u':u,'d':round(sum(c['d'] for c in out)),'ch':[{'id':c['id'],'t':c['t'],'n':c['n'],'d':c['d']} for c in out]})
    print(u,len(out),'chapters',round(sum(c['d'] for c in out)/60,1),'min','estimated:',sum(1 for c in out if c.get('est')))
open(S+'index.json','w').write('[\n'+',\n'.join(json.dumps(c,ensure_ascii=False,separators=(',',':')) for c in idx)+'\n]\n')
cat=[]
for f in sorted(glob.glob('content/*/*/subject.json')):
    s=json.load(open(f)); p=os.path.dirname(f); ix=json.load(open(p+'/data/index.json')); assert [q['u'] for q in ix]==[q['u'] for q in s['units']],(f,'units differ from data/index.json')
    cat.append({**{k:s[k] for k in('id','code','name','short','semester','checked','tasks')},'path':p,'chapters':sum(len(q['ch']) for q in ix),'minutes':round(sum(q['d'] for q in ix)/60),'units':[{'u':q['u'],'title':v['title'],'chapters':len(q['ch']),'minutes':round(q['d']/60)} for q,v in zip(ix,s['units'])]})
json.dump({'subjects':cat},open('catalog.json','w'),ensure_ascii=False,indent=1); print('catalog:',[c['id'] for c in cat])
def files(*roots):
    r={}
    for p in sorted(q for x in roots for q in ([x] if os.path.isfile(x) else glob.glob(x+'/**',recursive=True)) if os.path.isfile(q)): b=open(p,'rb').read(); r[p]=[hashlib.sha256(b).hexdigest()[:16],len(b)]
    return r
site={'app':files('index.html','config.js','catalog.json','manifest.webmanifest','LICENSE.txt','LICENSE-CONTENT.txt','icons','player'),'subjects':{c['id']:files(c['path']) for c in cat}}
v=hashlib.sha256(json.dumps(site).encode()).hexdigest()[:16]; json.dump({'v':v,**site},open('files.json','w'),indent=0); print('files: version',v)
for i,q in site['subjects'].items(): print('  save',i,'for offline:',round((sum(n for _,n in q.values())+sum(n for _,n in site['app'].values()))/1e6,1),'MB')
