import json,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from c1 import C1; from c2 import C2; from c3 import C3
out=[]
for i,t in enumerate(C1+C2+C3,1):
    w,pos,df,ar,ex,syn,ant,diff,cat,ref,bf,flag,note=t
    src="My_last_Ecl_.pdf" if ref.startswith(("p.2 vocab","p.4","p.5","p.6","p.7","p.8","p.9")) or ("Listening" in ref and not ref.startswith("p.1 '")) or ref in("p.1 Listening 2 'compressed'","p.1 Listening 3 'Portable'","p.1 Listening 3 option","p.1 Listening 2 'extended'","p.2 Listening 4 'aquarium'") else "Final_MILOB_60_1.pdf"
    if ref.startswith("p.1 'Listening"): src="Final_MILOB_60_1.pdf"
    if ref.startswith("p.5-6"): src="My_last_Ecl_.pdf"
    out.append(dict(id="vm-%03d"%i,word=w,pos=pos,definition=df,arabic=ar,examples=ex,synonyms=syn,antonyms=ant,difficulty=diff,category=cat,source=src,sourceRef=ref,blankForms=bf,reviewFlag=flag,reviewNote=note))
json.dump(out,open('/home/claude/lexora/data/src/vocab_main.json','w'),ensure_ascii=False,indent=1)
ids=[o['id'] for o in out];assert len(set(ids))==len(ids)
ws=[o['word'] for o in out];assert len(set(ws))==len(ws),[w for w in ws if ws.count(w)>1]
bad=0
for o in out:
    if o['reviewFlag'] and not o['reviewNote']:print('nonote',o['id']);bad+=1
    if len(o['examples'])!=2:print('ex',o['id']);bad+=1
    for e in o['examples']:
        if not any(b.lower() in e.lower() for b in o['blankForms']):print('noblank',o['id'],o['word'],'|',e);bad+=1
print(len(out),'flagged',sum(o['reviewFlag'] for o in out),'bad',bad)
