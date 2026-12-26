import re,json,sys,glob,os
def parse(path):
    ch=[];cur=None;beat=None;tbl=None
    for ln in open(path,encoding='utf8'):
        ln=ln.rstrip('\n')
        if not ln.strip(): continue
        c=ln[0]
        if c=='@':
            m=re.match(r'@(\S+)\s+(.*?)\s*\|\s*(.*)$',ln)
            cur={'id':m[1],'t':m[2],'n':m[3],'beats':[]};ch.append(cur);tbl=None
        elif c=='>':
            beat={'s':ln[1:].strip(),'b':[]};cur['beats'].append(beat);tbl=None
        elif c=='#':
            beat['b'].append({'h':ln[1:].strip()});tbl=None
        elif c=='-':
            t=ln[1:].strip();i=t.find(': ')
            assert i>0,(cur['id'],ln)
            beat['b'].append({'k':t[:i],'x':t[i+2:]});tbl=None
        elif c=='*':
            beat['b'].append({'x':ln[1:].strip()});tbl=None
        elif c=='|':
            head=ln.startswith('|!');row=[x.strip() for x in ln.lstrip('|!').strip().split(' | ')]
            if head: tbl={'head':row,'rows':[]};beat['b'].append(tbl)
            elif tbl is None:
                tbl={'rows':[row],'more':1};beat['b'].append(tbl)
            else: tbl['rows'].append(row)
        else: raise SystemExit('bad line '+ln)
    return ch
if __name__=='__main__':
    for u in range(1,6):
        c=parse(f'script/mra101t/u{u}.txt')
        json.dump(c,open(f'work/tts/u{u}.json','w'),ensure_ascii=False)
        print(u,len(c),sum(len(x['beats']) for x in c))
