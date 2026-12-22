"use client";

/** Tiny WebAudio synthesizer: background loops and effects, no audio files needed. */

type LoopKind = "lobby" | "question";

const LOOPS: Record<LoopKind, { bpm: number; notes: number[]; bass: number[] }> = {
  // Notes as semitone offsets from A4 (440 Hz); NaN = rest.
  lobby: {
    bpm: 112,
    notes: [3, 7, 10, 7, 12, 10, 7, 3, 5, 8, 12, 8, 15, 12, 8, 5],
    bass: [-21, -21, -16, -16, -19, -19, -14, -14],
  },
  question: {
    bpm: 150,
    notes: [0, 3, 7, 3, 0, 3, 8, 3, -2, 2, 5, 2, -2, 2, 7, 2],
    bass: [-24, -24, -24, -24, -26, -26, -26, -26],
  },
};

const freq = (semitone: number) => 440 * Math.pow(2, semitone / 12);

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private current: LoopKind | null = null;
  muted = false;

  private ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.25;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(f: number, start: number, duration: number, type: OscillatorType, volume: number) {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(this.master!);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(muted ? 0 : 0.25, this.ctx.currentTime, 0.05);
  }

  unlock() {
    this.ensure();
  }

  loop(kind: LoopKind) {
    if (this.current === kind) return;
    this.stop();
    const ctx = this.ensure();
    const { bpm, notes, bass } = LOOPS[kind];
    const step = 60 / bpm / 2;
    let i = 0;
    let next = ctx.currentTime + 0.05;
    this.current = kind;
    this.timer = setInterval(() => {
      while (next < ctx.currentTime + 0.2) {
        const n = notes[i % notes.length];
        if (!Number.isNaN(n)) this.tone(freq(n), next, step * 0.9, "triangle", 0.35);
        if (i % 2 === 0)
          this.tone(freq(bass[(i / 2) % bass.length]), next, step * 1.8, "sine", 0.5);
        next += step;
        i++;
      }
    }, 50);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.current = null;
  }

  effect(kind: "reveal" | "gong" | "podium" | "join") {
    const ctx = this.ensure();
    const t = ctx.currentTime + 0.02;
    if (kind === "join") {
      this.tone(freq(12), t, 0.12, "square", 0.15);
      this.tone(freq(19), t + 0.08, 0.15, "square", 0.15);
    } else if (kind === "gong") {
      this.tone(freq(-17), t, 1.4, "sine", 0.8);
      this.tone(freq(-5), t, 1, "triangle", 0.3);
    } else if (kind === "reveal") {
      [0, 4, 7, 12].forEach((n, k) => this.tone(freq(n), t + k * 0.09, 0.3, "triangle", 0.4));
    } else {
      [0, 4, 7, 12, 7, 12, 16].forEach((n, k) =>
        this.tone(freq(n), t + k * 0.14, 0.4, "square", 0.2),
      );
    }
  }
}

let engine: SoundEngine | null = null;
export function getSound() {
  if (!engine) engine = new SoundEngine();
  return engine;
}
