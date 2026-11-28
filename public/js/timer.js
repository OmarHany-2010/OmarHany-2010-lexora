// Independent stopwatch used per question, plus a session clock and an exam countdown.
export class Stopwatch {
  constructor() { this.acc = 0; this.t0 = null; }
  start() { if (this.t0 == null) this.t0 = performance.now(); return this; }
  pause() { if (this.t0 != null) { this.acc += performance.now() - this.t0; this.t0 = null; } return this; }
  reset() { this.acc = 0; this.t0 = null; return this; }
  get ms() { return this.acc + (this.t0 != null ? performance.now() - this.t0 : 0); }
  get running() { return this.t0 != null; }
}

export class Countdown {
  constructor(totalMs) { this.total = totalMs; this.sw = new Stopwatch(); }
  start() { this.sw.start(); return this; }
  pause() { this.sw.pause(); return this; }
  get left() { return Math.max(0, this.total - this.sw.ms); }
  get done() { return this.left <= 0; }
}
