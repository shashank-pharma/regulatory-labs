# Makes the public copy of this project in a new folder with its own fresh git history. It publishes nothing and pushes nothing.
# python3 tools/public.py [folder]      The folder is ../regulatory-labs if none is given. It must not exist yet: this script never touches a folder that is there.
import os,re,shutil,subprocess,sys
ALLOWED=['index.html','sw.js','config.js','catalog.json','files.json','manifest.webmanifest','icons/','player/','faculty/','content/','script/','tools/','supabase/setup.sql',
 'work/tts/u1.json','work/tts/u2.json','work/tts/u3.json','work/tts/u4.json','work/tts/u5.json','work/tts/time/','package.json','package-lock.json','README.md','LICENSE.txt','LICENSE-CONTENT.txt']
NEVER=re.compile(r'(^|/)(PLAN|CLAUDE)\.md$|^prompts/|^design/|^work/shots|\.(zip|onnx|bin|env|pem|key)$|(^|/)\.(env|git)',re.I)
IGNORE='node_modules/\nwork/tts/cache/\nwork/tts/*.onnx\nwork/tts/*.bin\nwork/tts/tmp.wav\nwork/asr/\n__pycache__/\n.DS_Store\n'
# config.js holds the publishable key, which is public by design, so only secret keys count. The patterns are written so that they do not find themselves.
FIND={'secret key':rb'sb_secret_\w{8,}|sbp_\w{20,}|eyJ[\w-]{15,}\.[\w-]{15,}|-----BEGIN [A-Z ]*PRIVATE KEY|gh[pousr]_\w{30,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35}|\bsk-[\w-]{20,}|postgres(ql)?://[^\s:/]+:[^\s@]+@',
 'email address':rb'[\w.%+-]{2,}@(?!example\.com\b)[a-z0-9-]{2,}(\.[a-z0-9-]+)*\.(com|org|net|edu|gov|info|io|dev|co|me|in)\b', # example.com is reserved for tests and belongs to nobody
 'path of a computer':rb'/[U]sers/\w|/[h]ome/\w|/private/[t]mp|[A-Z]:\\[U]sers|Desktop/[R]A'}
PHONE=rb'(?<![\w.+-])(\+\d{1,3}[ -]?\(?\d{2,5}\)?[ -]?\d{3,5}[ -]?\d{3,5}|0?[6-9]\d{4}[ -]?\d{5}|\(\d{3}\) ?\d{3}-\d{4}|\d{3}-\d{3}-\d{4})(?![\w.-])'
def look(name,data):
    text=b'\0' not in data # in sound and pictures ten digits in a row mean nothing
    return [(k,name,data[:m.start()].count(b'\n')+1,m[0][:60]) for k,p in {**FIND,**({'phone number':PHONE} if text else {})}.items() for m in re.finditer(p,data,re.I if k=='email address' else 0)]
def stop(*t): sys.exit('STOPPED. Nothing was published. '+' '.join(t))
def git(*a,cwd='.'): return subprocess.run(['git',*a],cwd=cwd,check=True,capture_output=True,text=True).stdout
if __name__=='__main__':
    for bad in ('sb_'+'secret_abcdefgh1234','someone@'+'gmail.com','/Us'+'ers/me','+91 '+'98765 '+'43210','98765'+'43210','eyJ'+'a'*20+'.'+'b'*20): assert look('',bad.encode()),bad # the search itself works
    assert not look('',b'sb_publishable_abc sb_secret_... test@example.com 2026-12-26 0123456789abcdef')
    to=sys.argv[1] if len(sys.argv)>1 else '../regulatory-labs'
    if os.path.exists(to): stop(to,'exists already. Move it away first, or give another folder.')
    if git('status','--porcelain'): stop('There are changes that are not committed. Test and commit them first.')
    mail=git('config','user.email').strip()
    if not mail.endswith('@users.noreply.github.com'): stop('The git email of this computer would become public:',mail)
    names=[f for f in git('ls-files','-z').split('\0') if f and any(f==a or a.endswith('/') and f.startswith(a) for a in ALLOWED)]
    gone=[a for a in ALLOWED if not any(f.startswith(a) for f in names)]
    if gone: stop('Missing:',*gone)
    if [f for f in names if NEVER.search(f)]: stop('These may never be public:',*[f for f in names if NEVER.search(f)])
    hits=[h for f in names for h in look(f,f.encode()+b'\n'+open(f,'rb').read())]
    if hits: stop('Found:',*[f'\n  {k}: {f}, line {n-1}: {m!r}' for k,f,n,m in hits])
    for f in names: os.makedirs(os.path.dirname(os.path.join(to,f)) or to,exist_ok=True); shutil.copyfile(f,os.path.join(to,f))
    open(os.path.join(to,'.nojekyll'),'w').close(); open(os.path.join(to,'.gitignore'),'w').write(IGNORE)
    git('init','-q','-b','main',cwd=to); git('add','-A',cwd=to)
    subprocess.run([sys.executable,'tools/build.py'],cwd=to,check=True,capture_output=True)
    if git('diff','--name-only',cwd=to): shutil.rmtree(to); stop('files.json is old. Run python3 tools/build.py, test, commit, then start this again.') # removes only what it made itself just now
    git('-c','user.name=Shashank Limje','-c','user.email='+mail,'commit','-q','-m','Regulatory Labs: 3D films for Regulatory Affairs',cwd=to)
    done=git('ls-files',cwd=to).split('\n')[:-1]; print(*done,sep='\n'); print(len(done),'files,',round(sum(os.path.getsize(os.path.join(to,f)) for f in done)/1e6,1),'MB in',os.path.abspath(to)+'. Not published.')
