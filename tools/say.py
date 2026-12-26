import re
NUM={'17025':'seventeen oh twenty-five','15189':'fifteen one eighty-nine','17043':'seventeen oh forty-three','17034':'seventeen oh thirty-four','20387':'twenty three eighty-seven','9001':'nine thousand one','9000':'nine thousand','10993':'ten nine ninety-three','22367':'twenty-two three sixty-seven','15216':'fifteen two sixteen','15194':'fifteen one ninety-four','18113':'eighteen one thirteen','27001':'twenty-seven thousand one','12207':'twelve two oh seven','13485':'thirteen four eighty-five','14971':'fourteen nine seventy-one','28000':'twenty-eight thousand','31000':'thirty-one thousand',
'1079.2':'ten seventy-nine point two','1079':'ten seventy-nine','1083':'ten eighty-three','659':'six fifty-nine','3911':'thirty-nine eleven','3331a':'thirty-three thirty-one eigh','3500A':'thirty-five hundred eigh','3500B':'thirty-five hundred B','3500':'thirty-five hundred','3486':'thirty-four eighty-six','222':'two twenty-two','106':'one oh six','225':'two twenty-five','224':'two twenty-four','482':'four eighty-two','483':'four eighty-three','484':'four eighty-four','20B':'twenty B','21B':'twenty-one B','316L':'three sixteen L','2003/94':'two thousand three, ninety-four','91/356':'ninety-one, three fifty-six','1A':'one eigh','1B':'one B','4a':'four eigh','4b':'four B','80/20':'eighty twenty'}
W={'ALCOA':'Alcoa','LIMS':'Limms','CAPA':'Kappa','GAMP':'Gamp','GALP':'Galp','FEFO':'Feefo','FIFO':'Fyfo','HEPA':'Heppa','STED':'Sted','MDSAP':'M D Sapp','NCAR':'en car','MACO':'Macko','DMAIC':'demayik','DMADV':'de mad V','NABET':'Nabbett','FICCI':'Ficky','ASSOCHAM':'Assow-cham','DTAB':'D tab','NAMs':'Namms','SCADA':'Skayda','MedDRA':'Med-drah','EudraLex':'Yoodra-lex','Kefauver':'Kee-fawver','cGMP':'C G M P','GxP':'G X P','eCTD':'E C T D','pH':'P H','PIC/S':'Picks','3PLs':"three P L's",'3PL':'three P L','CBE-30':'C B E thirty','CBE-0':'C B E zero','MD-3':'M D three','MD-5':'M D five','MD-7':'M D seven','MD-9':'M D nine','MD-14':'M D fourteen','MD-15':'M D fifteen','L-1':'L one','C1':'C one','Q and A':'Q and A','CV':'C V','vitro':'veetro','Metformin':'Metformin','Gujarat':'Goojaraat','lorazepam':'lorazza-pam','Pareto':'Parrayto','pharmacovigilance':'pharma-co-vigilance','semi-permeable':'semi-permiable','Counterfeit':'Counterfit','counterfeit':'counterfit','counterfeits':'counterfits','Counterfeits':'Counterfits','deionisation':'dee-ionisation','genotoxicity':'jeeno toxicity','immunotoxicity':'immuno-toxicity','organoids':'organ-oids','organ-on-chip':'organ on a chip','illegitimate':'ill-legitimate','Illegitimate':'Ill-legitimate','Hepatitis A':'Hepatitis eigh'}
def say(t):
    t=t.replace('Schedule M-III','Schedule M three').replace('e-signature','E signature')
    def rep(m):
        w=m.group(0)
        if w in W: return W[w]
        if w in NUM: return NUM[w]
        return w
    keys=sorted(list(W)+list(NUM),key=len,reverse=True)
    t=re.sub(r'(?<![A-Za-z0-9.,])('+'|'.join(re.escape(k) for k in keys)+r')(?![A-Za-z0-9]|[.,]\d)',rep,t)
    # plural acronyms then plain acronyms -> letters
    let=lambda x:' '.join('eigh' if c=='A' else c for c in x)
    t=re.sub(r'\b([A-Z]{2,6})s\b',lambda m:let(m[1])+"'s",t)
    t=re.sub(r'\b[A-Z]{2,6}\b',lambda m:let(m[0]),t)
    # lone capital letter A read as a letter name
    t=re.sub(r'\bA(?=(, | is |: | to K| to D|\.|$))','eigh',t)
    t=re.sub(r'\bA( and B|, B)',r'eigh\1',t)
    t=re.sub(r'\b([Cc]lass|[Aa]rea|[Ss]ubpart) A\b',r'\1 eigh',t)
    return t
