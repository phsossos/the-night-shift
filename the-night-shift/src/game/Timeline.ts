/** A tiny scripted sequence: timed cues plus an optional per-frame update. */
export class Timeline {
  t = 0;
  done = false;
  private cues: { at: number; fn: () => void }[] = [];
  frame: (t: number, dt: number) => void = () => {};
  duration: number;
  private onEnd: () => void;
  constructor(duration: number, onEnd: () => void = () => {}) {
    this.duration = duration;
    this.onEnd = onEnd;
  }
  at(at: number, fn: () => void) {
    this.cues.push({ at, fn });
    this.cues.sort((a, b) => a.at - b.at);
    return this;
  }
  finish() {
    if (this.done) return;
    this.done = true;
    this.onEnd();
  }
  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    while (this.cues.length && this.cues[0].at <= this.t) this.cues.shift()!.fn();
    if (this.done) return;
    this.frame(this.t, dt);
    if (this.t >= this.duration) this.finish();
  }
  /** run every remaining cue immediately (used to skip) */
  skip() {
    while (this.cues.length && !this.done) this.cues.shift()!.fn();
    this.finish();
  }
}
