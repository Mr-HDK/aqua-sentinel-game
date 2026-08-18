import type { GameSettings } from "../types";

export class AudioSystem {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastFootstep = 0;

  constructor(private readonly settings: () => GameSettings) {}

  ensure(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = this.settings().muted ? 0 : 0.32;
    this.master.connect(this.context.destination);
  }

  setMuted(muted: boolean): void {
    if (!this.master || !this.context) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.32, this.context.currentTime, 0.04);
  }

  play(cue: string): void {
    this.ensure();
    if (!this.context || !this.master || this.settings().muted) return;
    const presets: Record<string, [number, number, number, OscillatorType, number]> = {
      start: [180, 420, 0.32, "triangle", 0.14],
      hover: [520, 620, 0.07, "sine", 0.045],
      talk: [310, 440, 0.14, "sine", 0.08],
      choice: [470, 720, 0.2, "triangle", 0.11],
      locked: [145, 105, 0.2, "sawtooth", 0.07],
      action: [240, 850, 0.44, "triangle", 0.15],
      chapter: [220, 660, 0.75, "sine", 0.14],
      storm: [88, 54, 0.8, "triangle", 0.12],
      ending: [330, 990, 0.9, "triangle", 0.14]
    };
    const preset = presets[cue] ?? presets.hover;
    this.tone(...preset);
    if (cue === "action" || cue === "chapter" || cue === "ending") {
      window.setTimeout(() => this.tone(preset[1], preset[1] * 1.25, 0.3, "sine", preset[4] * 0.75), 150);
    }
  }

  footstep(surface: "stone" | "soil" | "grass", speed: number): void {
    const now = performance.now();
    const interval = speed > 6 ? 260 : 390;
    if (now - this.lastFootstep < interval) return;
    this.lastFootstep = now;
    this.ensure();
    if (!this.context || !this.master || this.settings().muted) return;
    const frequencies = { stone: 155, soil: 105, grass: 78 };
    this.noise(0.055, frequencies[surface], 0.035);
  }

  natureCue(zone: string): void {
    if (Math.random() > 0.006) return;
    this.ensure();
    if (!this.context || !this.master || this.settings().muted) return;
    if (zone.includes("River") || zone.includes("Wetland")) this.noise(0.32, 1400, 0.018);
    else if (zone.includes("Farm")) this.tone(1700, 2200, 0.1, "sine", 0.018);
  }

  private tone(start: number, end: number, duration: number, type: OscillatorType, volume: number): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, end), now + duration);
    filter.type = "lowpass";
    filter.frequency.value = 2100;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(filter).connect(gain).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.05);
  }

  private noise(duration: number, cutoff: number, volume: number): void {
    if (!this.context || !this.master) return;
    const length = Math.ceil(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
  }
}
