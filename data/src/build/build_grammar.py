import re, json, sys, collections
sys.path.insert(0, '/home/claude/lexora/data/src/build')
import gcommon
import gd1, gd2, gd3, gd4
import gd5, gd6, gd7
R = gcommon.R
txt = open('/tmp/claude-0/-home-claude/e033a0f2-6deb-5899-964c-e2bf492a8470/scratchpad/q.txt').read()
pages = txt.split('\f')
parsed = {}
cur = None
for pi, p in enumerate(pages, 1):
    lines = [l for l in p.split('\n')]
    for l in lines:
        l2 = l.replace('|', '').strip()
        if not l2 or l2 == '---' or l2.startswith('###'): continue
        m = re.match(r'^(\d+)\.\s+(.*)$', l2)
        if m and not re.match(r'^[A-D]\.', l2):
            cur = dict(n=int(m.group(1)), stem=m.group(2), opts=[], page=pi, tag=[])
            parsed[cur['n']] = cur; continue
        m = re.match(r'^([A-D])\.\s+(.*)$', l2)
        if m and cur: cur['opts'].append((m.group(1), m.group(2).strip())); continue
        if cur and not cur['opts']: cur['stem'] += ' ' + l2
DIFF = {**{n:'easy' for n in (7,11,21,22,26,53,60,79,84,88,90,91,32)}, **{n:'hard' for n in (13,42,59,75)}}
for n,d in DIFF.items(): R[n]['diff'] = d
out = []
for n in sorted(parsed):
    q = parsed[n]; r = R[n]
    stem = q['stem']
    tg = re.findall(r'\[(\d+)\]', stem)
    stem = re.sub(r'\s*(\[\d+\](,\s*)?)+\s*$', '', stem).strip()
    stem = re.sub(r'(_{2,}|\.{4,})', '______', stem)
    stem = re.sub(r'\s+', ' ', stem)
    note = ''
    if n == 81:
        stem = 'I was ______ Harvard.'
        note = 'Stem repaired: PDF prints "I was _______ at Harvard." but options already contain the preposition (accepted at / accepted to), so "at" after the blank is removed. '
    opts = [dict(key=k, text=re.sub(r'\s+', ' ', t)) for k, t in q['opts']]
    assert len(opts) == 4, n
    tags = []
    for t in tg: tags.append('point-' + t)
    for t in r['tags']:
        if t not in tags: tags.append(t)
    flag = False; rn = note
    if r['flag']:
        if r['flag'].startswith('NOTE:'): rn += r['flag'][5:].strip()
        else: flag = True; rn += r['flag']
    if note: flag = True
    out.append(dict(id='gr-%03d' % n, source='Elhussieny_90_ecl.pdf', sourceRef='Q%d, p.%d' % (n, q['page']),
        category=r['cat'], subcategory=r['sub'], difficulty=r['diff'], type='mcq', stem=stem, options=opts,
        answer=r['ans'], answerSource='derived', reviewFlag=flag, reviewNote=rn.strip(),
        explanation=dict(correct=r['correct'], wrong=r['wrong'], concept=r['concept'], tip=r['tip'], ar=r['ar']),
        tags=tags))
json.dump(out, open('/home/claude/lexora/data/src/grammar_questions.json', 'w'), ensure_ascii=False, indent=1)
# validate
errs = []
assert len(out) == len(parsed) == 92, (len(out), len(parsed))
for q in out:
    keys = [o['key'] for o in q['options']]
    if q['answer'] not in keys: errs.append((q['id'], 'answer missing'))
    need = set(keys) - {q['answer']}
    if set(q['explanation']['wrong']) != need: errs.append((q['id'], 'wrong keys', set(q['explanation']['wrong']), need))
    if q['reviewFlag'] and not q['reviewNote']: errs.append((q['id'], 'no note'))
    if not q['explanation']['ar']: errs.append((q['id'], 'ar'))
print('errors', errs)
print(collections.Counter(q['answer'] for q in out))
print(collections.Counter(q['difficulty'] for q in out))
print(collections.Counter(q['category'] for q in out))
print([q['id'] for q in out if q['reviewFlag']])
print('missing nums', sorted(set(range(1,94)) - set(parsed)))
