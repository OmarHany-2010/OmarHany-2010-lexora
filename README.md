# Lexora — ECL English Learning Platform

An interactive study platform built from four ECL PDFs: **310 questions** (phrasal verbs, grammar, real-exam recall) and **208 vocabulary items**, with flashcards, spaced repetition, timed practice, per-question stopwatch, detailed explanations, gamification and an AI tutor.

> Made by The son of the hero Hany Gad

## Run it

```bash
node --version      # 18+ (22 recommended). No npm install needed — zero runtime dependencies.
npm start           # http://localhost:3000
```

Enable the **live AI tutor** with a Groq API key in the server environment — it is never sent to the browser:

```bash
TUTOR_API_KEY=gsk_... npm start
TUTOR_BASE_URL=https://api.groq.com/openai/v1
TUTOR_MODEL=openai/gpt-oss-120b
```

Without a key the tutor runs in a clearly-labelled **demo mode** that reuses the stored explanations (it does not pretend to be an AI).

Tests: `npm test` (dataset integrity + backend API, incl. the tutor proxy against a mock Anthropic server).

## Features

| Area | What is included |
|---|---|
| **Vocabulary** | Library with search/category/level/status filters · 3D flip flashcards (tap, keys, swipe) with *Know It / Still Learning* · Leitner spaced repetition that resurfaces forgotten words · randomized quiz (definition, Arabic, synonym, cloze) · matching game · fill-in-the-blank with hints |
| **Practice** | Quick · Topic · Challenge · Mixed · Mistake Review · Timed (exam simulation, countdown, auto-submit at 0) · Full session · searchable Question Bank |
| **Stopwatch** | Independent per-question stopwatch (auto-start, stops on submit, saved with the attempt, auto-pauses when the tab is hidden) · session clock · avg time · pause/resume · final report with fastest/slowest, time per category, accuracy vs speed |
| **Explanations** | Why the answer is right · why *each* other option is wrong (your choice highlighted) · concept · strategy tip · Arabic gloss · source PDF + how the key was obtained |
| **AI Tutor** | Knows the open question/word (no copy-paste) · hints before answers · step-by-step · English/Arabic/both · beginner/intermediate/advanced · similar questions · streaming |
| **Gamification** | XP, levels, daily streaks, 16 badges, daily goals, weekly chart, confetti-lite feedback |
| **Adaptive** | Weak-topic detection · mistake-weighted selection · difficulty rises with recent accuracy · struggling-word priority |
| **UX** | Light/dark · responsive (desktop sidebar, phone bottom-tab bar, tutor bottom-sheet) · keyboard shortcuts · reduced-motion support |

## Content honesty

* The two MCQ PDFs (phrasal verbs, grammar) contain **no answer key** → answers were derived and marked `answerSource: derived`.
* The MILOB and handwritten PDFs are **student recollections** → `answerSource: student-note`.
* **106 items are flagged for review** (two defensible answers, PDF typo, damaged layout, garbled recall) with a precise `reviewNote`. They are never silently "fixed"; they show a banner in practice and can be excluded in Settings.
* Items with no usable answer (e.g. "Not recalled") are listed in the bank but excluded from practice.

## Architecture

```
public/            static SPA (vanilla ES modules, no build step)
  js/store.js      progress, XP, streaks, badges, sync        js/srs.js       spaced repetition
  js/adaptive.js   weak topics, queue building, recommendations js/timer.js   Stopwatch / Countdown
  js/tutor.js      tutor drawer (context-aware, streaming)    js/views/*      dashboard, vocab, practice, progress, about
  data/content.json  generated dataset
server/index.js    static hosting · /api/progress/:id · /api/tutor (Anthropic proxy) · /api/health
server/tutor.js    system-prompt builder + demo responder
data/src/*.json    extracted questions/vocabulary (source of truth)   scripts/build-data.mjs  merge + validate
```

Progress is stored in `localStorage` and mirrored to the server (`data/store/`) under an anonymous profile code, so it survives clearing the browser and can be opened on another device (Settings → Progress backup). Mount `data/store` on a persistent volume in production.

## Deploy

Any Node host (Render, Railway, Fly.io, a VPS) or the included `Dockerfile`. Set `ANTHROPIC_API_KEY` as a secret.
