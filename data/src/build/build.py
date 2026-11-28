import re,json,sys
sys.path.insert(0,'.')
from d1 import D1; from d2 import D2; from d3 import D3; from d4 import D4
txt=open('/tmp/claude-0/pv.txt').read()
lines=[l.rstrip() for l in txt.split('\n')]
page=1; qs={}; cur=None
for l in lines:
    s=l.strip()
    if not s or s=='Phrasal Verb Review': continue
    if re.fullmatch(r'\d{1,2}',s) and cur is None or (re.fullmatch(r'\d',s) and l.startswith(' '*50)):
        page=int(s); continue
    m=re.match(r'^(\d+)\.\s+(.*)',s)
    if m and not s.startswith('a.'):
        cur=int(m.group(1)); qs[cur]={'stem':m.group(2),'opt':'','page':page}; continue
    if cur and re.match(r'^a\.',s): qs[cur]['opt']=s; continue
    if cur and qs[cur]['opt']: qs[cur]['opt']+=' '+s
# page numbers: footer sets page after content; recompute pages from known breaks
breaks=[18,36,55,73,92,110,123]
def pg(n):
    for i,b in enumerate(breaks):
        if n<=b: return i+1
def parse_opts(o):
    parts=re.split(r'(?:(?<=\s)|^)([a-d])\.\s',o)
    res=[];i=1
    while i<len(parts):
        res.append({"key":parts[i].upper(),"text":re.sub(r'\s+',' ',parts[i+1]).strip()}); i+=2
    return res
out=[]
data={d[0]:d for d in D1+D2+D3+D4}
assert sorted(data)==list(range(1,124)),[n for n in range(1,124) if n not in data]
for n in range(1,124):
    HARD={14,19,28,36,40,43,68,12}
    n_,sub,diff,ans,corr,w,concept,tip,ar,flag=data[n]
    diff='hard' if n in HARD else diff
    q=qs[n]; stem=re.sub(r'\s+',' ',q['stem']).strip()
    stem=stem.replace('my16th','my 16th'); stem=re.sub(r'_{2,}','______',stem)
    opts=parse_opts(q['opt']); 
    for o in opts: o['text']=re.sub(r'_{2,}','______',o['text'])
    assert len(opts)==4,(n,opts)
    keys=[o['key'] for o in opts]; A=ans.upper()
    wrong={k.upper():v for k,v in w.items()}
    assert set(wrong)==set(keys)-{A},(n,wrong.keys())
    atext=[o['text'] for o in opts if o['key']==A][0]
    out.append({"id":"pv-%03d"%n,"source":"ECL_Two-word_verb.pdf","sourceRef":"Q%d, p.%d"%(n,pg(n)),
     "category":"Phrasal Verbs","subcategory":sub,"difficulty":diff,"type":"mcq","stem":stem,"options":opts,"answer":A,
     "answerSource":"derived","reviewFlag":bool(flag),"reviewNote":flag or "",
     "explanation":{"correct":corr,"wrong":wrong,"concept":concept,"tip":tip,"ar":ar},
     "tags":[sub,atext.lower()]})
json.dump(out,open('/home/claude/lexora/data/src/phrasal_questions.json','w'),ensure_ascii=False,indent=1)
from collections import Counter
print(len(out),Counter(o['difficulty'] for o in out)); print([o['id'] for o in out if o['reviewFlag']])
