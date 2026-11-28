GI="Grammar: Gerunds & Infinitives"; PR="Grammar: Prepositions"; TE="Grammar: Tenses"
CO="Grammar: Conditionals & Wishes"; RC="Grammar: Relative Clauses"; MO="Grammar: Modals"
AG="Grammar: Agreement & Countability"; WF="Grammar: Word Forms & Vocabulary"
QT="Grammar: Questions & Tags"; CA="Grammar: Comparatives & Adverbs"; CJ="Grammar: Conjunctions & Connectors"
R = {}
def E(n, cat, sub, diff, ans, correct, wrong, concept, tip, ar, flag=None, tags=None):
    R[n] = dict(n=n, cat=cat, sub=sub, diff=diff, ans=ans, correct=correct, wrong=wrong,
                concept=concept, tip=tip, ar=ar, flag=flag, tags=tags or [])
