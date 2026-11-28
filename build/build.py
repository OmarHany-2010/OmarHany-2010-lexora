import sys, re, json
sys.path.insert(0,'.')
from p2 import E
E[:] = [e for e in E if e[0] != "fall asleep"]
H = {"put":["put","puts","putting"],"show":["show","shows","showed","shown","showing"],"bring":["bring","brings","brought","bringing"],
"take":["take","takes","took","taken","taking"],"talk":["talk","talks","talked","talking"],"stand":["stand","stands","stood","standing"],
"turn":["turn","turns","turned","turning"],"call":["call","calls","called","calling"],"hold":["hold","holds","held","holding"],
"come":["come","comes","came","coming"],"drop":["drop","drops","dropped","dropping"],"get":["get","gets","got","gotten","getting"],
"go":["go","goes","went","gone","going"],"throw":["throw","throws","threw","thrown","throwing"],"toss":["toss","tosses","tossed","tossing"],
"give":["give","gives","gave","given","giving"],"cut":["cut","cuts","cutting"],"cross":["cross","crosses","crossed","crossing"],
"do":["do","does","did","done","doing"],"check":["check","checks","checked","checking"],"run":["run","runs","ran","running"],
"pop":["pop","pops","popped","popping"],"hand":["hand","hands","handed","handing"],"look":["look","looks","looked","looking"],
"send":["send","sends","sent","sending"],"chip":["chip","chips","chipped","chipping"],"point":["point","points","pointed","pointing"],
"pick":["pick","picks","picked","picking"],"lie":["lie","lies","lay","lain","lying"],"wake":["wake","wakes","woke","woken","waking"],
"think":["think","thinks","thought","thinking"],"keep":["keep","keeps","kept","keeping"],"hang":["hang","hangs","hung","hanged","hanging"],
"try":["try","tries","tried","trying"],"cheer":["cheer","cheers","cheered","cheering"],"wait":["wait","waits","waited","waiting"],
"find":["find","finds","found","finding"],"see":["see","sees","saw","seen","seeing"],"carry":["carry","carries","carried","carrying"],
"catch":["catch","catches","caught","catching"],"be":["be","is","are","am","was","were","been","being","'re","'m","'s"]}
out=[]; bad=0
for i,(w,sep,d,ar,ex,syn,ant,diff,fam,refs,note) in enumerate(E,1):
    t=w.split(); head=H[t[0]]; rest=r"\s+".join(re.escape(x) for x in t[1:])
    pat=re.compile(r"(?<![\w'])(?:%s)(?:\s+\w+){0,2}?\s+%s(?!\w)"%("|".join(re.escape(h) for h in sorted(head,key=len,reverse=True)),rest),re.I)
    forms=[]
    for s in ex:
        m=pat.search(s)
        if not m: print("NO MATCH",w,"|",s); bad+=1; continue
        f=m.group(0)
        if f not in forms: forms.append(f)
    out.append({"id":"vp-%03d"%i,"word":w,"pos":"phrasal verb","separable":sep,"definition":d,"arabic":ar,
     "examples":ex,"blankForms":forms,"synonyms":syn,"antonyms":ant,"difficulty":diff,
     "category":"Phrasal Verbs: %s family"%fam,"source":"ECL_Two-word_verb.pdf","sourceRef":refs,
     "reviewFlag":bool(note),"reviewNote":note})
ids=[o["id"] for o in out]; assert len(set(ids))==len(ids)
words=[o["word"] for o in out]; assert len(set(words))==len(words), [x for x in words if words.count(x)>1]
for o in out:
    for s in o["examples"]:
        assert any(f.lower() in s.lower() for f in o["blankForms"]), o["word"]
    assert len(o["examples"])==2
json.dump(out,open("/home/claude/lexora/data/src/vocab_phrasal.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)
print(len(out),bad,sum(o["reviewFlag"] for o in out))
for o in out:
    if any(len(f.split())>len(o["word"].split())+1 for f in o["blankForms"]): print(o["word"],o["blankForms"])
