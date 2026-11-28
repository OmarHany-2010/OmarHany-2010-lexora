# Lexora content schema (shared by all data authors)

All files are UTF-8 JSON arrays. NEVER invent content that contradicts the source PDF.
Source PDFs live in /mnt/user-data/uploads/ (read-only):
- Final_MILOB_60_1.pdf      (student-recalled fill-in items "stem ….. answer")
- ECL_Two-word_verb.pdf     (123 phrasal-verb multiple-choice questions, NO answer key)
- My_last_Ecl_.pdf          (handwritten notes about a real ECL test: listening, reading, vocab, grammar; Arabic mixed in; scanned images)
- Elhussieny_90_ecl.pdf     (93 grammar multiple-choice questions, NO answer key; some numbers skipped)

## Question object
```json
{
  "id": "pv-001",                    // prefix per file: pv- phrasal, gr- grammar, ec-  recalled/handwritten ECL items
  "source": "ECL_Two-word_verb.pdf", // exact PDF file name
  "sourceRef": "Q1, p.1",            // original number/page
  "category": "Phrasal Verbs",       // see per-file guidance
  "subcategory": "put",              // short topic / head verb / grammar point
  "difficulty": "easy",              // easy | medium | hard (your honest judgment)
  "type": "mcq",                     // mcq | recall   (recall = no options in the PDF: student types answer, then reveals)
  "stem": "We have to postpone the meeting until next week.",   // preserve wording; use ______ for blanks
  "options": [{"key":"A","text":"bring back"}, ...],            // mcq only; keep original wording/order/letters; [] for recall
  "answer": "C",                     // mcq: option key (for "both A and B" style options use that option's own letter). recall: the answer text from the PDF
  "answerSource": "derived",         // "pdf" (answer written in the PDF) | "derived" (the PDF has no key; you worked it out) | "student-note" (from the handwritten/student's recollection)
  "reviewFlag": false,               // TRUE whenever the answer/stem is ambiguous, garbled, has multiple defensible answers, PDF typo, layout damage, or you are not sure
  "reviewNote": "",                  // required when reviewFlag is true: say exactly what is unclear
  "explanation": {
    "correct": "Why the correct answer is correct - specific to THIS question.",
    "wrong": {"A":"Why A is wrong here (specific)", "B":"...", "D":"..."},   // one entry for EVERY non-correct option key; for recall: {} 
    "concept": "The rule / idea being tested, 1-2 sentences.",
    "tip": "A concrete strategy to solve similar questions.",
    "ar": "شرح مختصر بالعربية للقاعدة أو المعنى (1-2 جمل)"
  },
  "tags": ["postpone","delay"]
}
```
Rules: no generic explanations ("this is the right choice") - always name the actual words. Wrong-option reasons must say why
that exact option fails in that exact sentence. If a question is a layout-damaged one, repair it, explain the repair in reviewNote and set reviewFlag true.

## Vocabulary object
```json
{
  "id": "vm-001",                   // vm- = MILOB/handwritten, vp- = phrasal verbs
  "word": "colossal",
  "pos": "adjective",
  "definition": "Extremely large; enormous.",
  "arabic": "ضخم / هائل",
  "examples": ["The colossal statue towered over the square.", "..."],   // 2 natural sentences
  "synonyms": ["gigantic","enormous"],
  "antonyms": ["tiny"],
  "difficulty": "medium",
  "category": "Descriptive Adjectives",
  "source": "Final_MILOB_60_1.pdf",
  "sourceRef": "p.1 'Colossal ….. Gigantic'",
  "reviewFlag": false, "reviewNote": ""
}
```
Examples must contain the exact word/phrase (same form as `word`, or a clear inflection) so a fill-in-the-blank exercise can blank it:
also give `"blankForms": ["colossal"]` listing every surface form that appears in the examples for that word (e.g. ["put off","puts off","putting off","put it off"] would be awkward -> prefer examples using the exact base/past form listed).
