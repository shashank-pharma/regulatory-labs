# Makes the public copy of this project in a new folder with its own fresh git history. It publishes nothing and pushes nothing.
# python3 tools/public.py [folder]            A new copy. The folder is ../regulatory-labs if none is given. It must not exist yet.
# python3 tools/public.py --update [folder]   The same checks, then the changed files go into the copy that is there, as one commit.
import datetime,os,re,shutil,subprocess,sys,tempfile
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
    args=[a for a in sys.argv[1:] if a!='--update']; update='--update' in sys.argv; to=args[0] if args else '../regulatory-labs'
    if len(args)>1 or to.startswith('-'): stop('Unknown:',*args)
    if not update and os.path.exists(to): stop(to,'exists already. Use --update, or give another folder.')
    if update and not os.path.isdir(os.path.join(to,'.git')): stop(to,'is not a public copy. Start without --update.')
    if update and git('branch','--show-current',cwd=to).strip()!='main': stop(to,'is not on the branch main.')
    if update and git('status','--porcelain',cwd=to): stop('Someone changed files in',to+'. Only this script may change them.')
    if git('status','--porcelain'): stop('There are changes that are not committed. Test and commit them first.')
    mail=git('config','user.email').strip()
    if not mail.endswith('@users.noreply.github.com'): stop('The git email of this computer would become public:',mail)
    names=[f for f in git('ls-files','-z').split('\0') if f and any(f==a or a.endswith('/') and f.startswith(a) for a in ALLOWED)]
    gone=[a for a in ALLOWED if not any(f.startswith(a) for f in names)]
    if gone: stop('Missing:',*gone)
    if [f for f in names if NEVER.search(f)]: stop('These may never be public:',*[f for f in names if NEVER.search(f)])
    hits=[h for f in names for h in look(f,f.encode()+b'\n'+open(f,'rb').read())]
    if hits: stop('Found:',*[f'\n  {k}: {f}, line {n-1}: {m!r}' for k,f,n,m in hits])
    with tempfile.TemporaryDirectory() as tmp: # nothing reaches the public folder before all checks are passed
        for f in names: os.makedirs(os.path.dirname(os.path.join(tmp,f)),exist_ok=True); shutil.copyfile(f,os.path.join(tmp,f))
        open(os.path.join(tmp,'.nojekyll'),'w').close(); open(os.path.join(tmp,'.gitignore'),'w').write(IGNORE)
        git('init','-q','-b','main',cwd=tmp); git('add','-A',cwd=tmp)
        subprocess.run([sys.executable,'tools/build.py'],cwd=tmp,check=True,capture_output=True)
        if git('diff','--name-only',cwd=tmp): stop('files.json is old. Run python3 tools/build.py, test, commit, then start this again.')
        new=git('ls-files','-z',cwd=tmp).split('\0')[:-1]
        if update:
            for f in set(git('ls-files','-z',cwd=to).split('\0')[:-1])-set(new): os.remove(os.path.join(to,f))
        else: git('init','-q','-b','main',to)
        for f in new: os.makedirs(os.path.dirname(os.path.join(to,f)),exist_ok=True); shutil.copyfile(os.path.join(tmp,f),os.path.join(to,f))
    git('add','-A',cwd=to)
    if not git('diff','--cached','--name-only',cwd=to): sys.exit('Nothing has changed since the last copy.')
    git('-c','user.name=Shashank Limje','-c','user.email='+mail,'commit','-q','-m','Update of '+datetime.date.today().isoformat() if update else 'Regulatory Labs: 3D films for Regulatory Affairs',cwd=to)
    print(git('show','--stat=120','--format=','HEAD',cwd=to) if update else '\n'.join(new)); print(len(new),'files,',round(sum(os.path.getsize(os.path.join(to,f)) for f in new)/1e6,1),'MB in',os.path.abspath(to)+'. Not pushed.')
