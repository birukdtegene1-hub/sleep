import type { AlarmTone, SoundKind, VibrationPattern } from "./types";

export const SOUNDS: Array<{ kind: SoundKind; name: string }> = [
  { kind: "rain", name: "Rain" },
  { kind: "brown", name: "Noise" },
  { kind: "ocean", name: "Ocean" },
  { kind: "piano", name: "Piano" },
];

export const ALARM_TONES: Array<{ id: AlarmTone; name: string; subtitle: string }> = [
  { id: "chime", name: "Soft Chime", subtitle: "Warm ascending bells" },
  { id: "dawn", name: "Warm Dawn", subtitle: "Gentle harmonic bloom" },
  { id: "harp", name: "Moon Harp", subtitle: "Tranquil evening pluck" },
  { id: "pulse", name: "Clear Pulse", subtitle: "Bright steady wake bell" },
];

export const VIBRATION_PATTERNS: Array<{ id: VibrationPattern; name: string; pattern: number[] }> = [
  { id: "gentle", name: "Gentle Wave", pattern: [300, 380, 300, 680] },
  { id: "heartbeat", name: "Calm Double", pattern: [180, 160, 260, 680] },
  { id: "steady", name: "Strong Wake", pattern: [520, 240, 520, 240] },
];

interface ToneNote {
  freq: number;
  offset: number;
  duration: number;
  wave: OscillatorType;
  decay: number;
  gain: number;
}

const TONE_DEFINITIONS: Record<AlarmTone, { intervalMs: number; notes: ToneNote[] }> = {
  chime: {
    intervalMs: 1750,
    notes: [
      { freq: 523.25, offset: 0.02, duration: 0.75, wave: "sine", decay: 5.4, gain: 0.28 },
      { freq: 659.25, offset: 0.22, duration: 0.75, wave: "sine", decay: 5.4, gain: 0.28 },
      { freq: 783.99, offset: 0.42, duration: 0.75, wave: "sine", decay: 5.4, gain: 0.28 },
      { freq: 1046.5, offset: 0.62, duration: 0.85, wave: "sine", decay: 5.0, gain: 0.28 },
    ],
  },
  dawn: {
    intervalMs: 2200,
    notes: [
      { freq: 293.66, offset: 0.02, duration: 1.4, wave: "triangle", decay: 2.8, gain: 0.24 },
      { freq: 440.0, offset: 0.35, duration: 1.35, wave: "sine", decay: 2.8, gain: 0.22 },
      { freq: 554.37, offset: 0.7, duration: 1.25, wave: "sine", decay: 3.0, gain: 0.2 },
      { freq: 659.25, offset: 1.0, duration: 1.15, wave: "sine", decay: 3.2, gain: 0.2 },
    ],
  },
  harp: {
    intervalMs: 1900,
    notes: [
      { freq: 659.25, offset: 0.02, duration: 0.65, wave: "sine", decay: 6.2, gain: 0.25 },
      { freq: 587.33, offset: 0.24, duration: 0.65, wave: "sine", decay: 6.2, gain: 0.24 },
      { freq: 493.88, offset: 0.46, duration: 0.65, wave: "sine", decay: 6.2, gain: 0.24 },
      { freq: 392.0, offset: 0.68, duration: 0.8, wave: "sine", decay: 5.4, gain: 0.26 },
      { freq: 329.63, offset: 0.92, duration: 0.95, wave: "sine", decay: 4.6, gain: 0.26 },
    ],
  },
  pulse: {
    intervalMs: 1450,
    notes: [
      { freq: 880.0, offset: 0.02, duration: 0.35, wave: "sine", decay: 7.5, gain: 0.32 },
      { freq: 1174.66, offset: 0.26, duration: 0.45, wave: "sine", decay: 6.8, gain: 0.34 },
      { freq: 880.0, offset: 0.56, duration: 0.55, wave: "sine", decay: 6.0, gain: 0.3 },
    ],
  },
};

let ringCtx: AudioContext | null = null;
let ringInterval: number | null = null;
let previewTimeout: number | null = null;

export function primeAudio(): void {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  ringCtx ||= new AudioContext();
  if (ringCtx.state === "suspended") {
    void ringCtx.resume();
  }
}

function playToneBurst(tone: AlarmTone, volumeScale: number): void {
  if (!ringCtx) return;
  const def = TONE_DEFINITIONS[tone] ?? TONE_DEFINITIONS.chime;
  const base = ringCtx.currentTime + 0.02;
  const clampedScale = Math.max(0.05, Math.min(1, volumeScale));

  def.notes.forEach((note) => {
    if (!ringCtx) return;
    const osc = ringCtx.createOscillator();
    const gain = ringCtx.createGain();
    const start = base + note.offset;
    const peak = Math.max(0.005, note.gain * clampedScale);
    osc.type = note.wave;
    osc.frequency.value = note.freq;
    gain.gain.setValueAtTime(1e-4, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.035);
    gain.gain.exponentialRampToValueAtTime(1e-4, start + note.duration);
    osc.connect(gain).connect(ringCtx.destination);
    osc.start(start);
    osc.stop(start + note.duration + 0.04);
  });
}

export function startRingChime(
  options: { tone?: AlarmTone; volume?: number; gentleFadeIn?: boolean } = {},
): void {
  primeAudio();
  stopRingChime();
  const tone = options.tone ?? "chime";
  const targetVol = options.volume ?? 0.85;
  const fade = options.gentleFadeIn ?? true;
  const def = TONE_DEFINITIONS[tone] ?? TONE_DEFINITIONS.chime;
  const startedAt = Date.now();

  const tick = () => {
    const elapsedSec = (Date.now() - startedAt) / 1000;
    const ramp = fade ? Math.min(1, 0.25 + (elapsedSec / 8) * 0.75) : 1;
    playToneBurst(tone, targetVol * ramp);
  };

  tick();
  ringInterval = window.setInterval(tick, def.intervalMs);
}

export function previewAlarmTone(tone: AlarmTone, volume: number): void {
  primeAudio();
  stopRingChime();
  playToneBurst(tone, volume);
  previewTimeout = window.setTimeout(() => {
    previewTimeout = null;
  }, 1600);
}

export function stopRingChime(): void {
  if (ringInterval !== null) {
    window.clearInterval(ringInterval);
    ringInterval = null;
  }
  if (previewTimeout !== null) {
    window.clearTimeout(previewTimeout);
    previewTimeout = null;
  }
}

export function triggerVibrationPattern(patternId: VibrationPattern): void {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  const found = VIBRATION_PATTERNS.find((v) => v.id === patternId) ?? VIBRATION_PATTERNS[0];
  navigator.vibrate(found.pattern);
}

let ambientCtx: AudioContext | null = null;
let ambientSource: AudioBufferSourceNode | null = null;
let ambientGain: GainNode | null = null;

function buildNoiseBuffer(ctx: AudioContext, kind: SoundKind): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 4;
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const pianoNotes = [261.63, 329.63, 392, 523.25];

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const white = Math.random() * 2 - 1;
      if (kind === "brown") {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else if (kind === "rain") {
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 2.2;
      } else if (kind === "ocean") {
        const wave = Math.sin(2 * Math.PI * 0.12 * t) * 0.5 + 0.5;
        data[i] = white * wave * 0.9;
      } else {
        let sum = 0;
        pianoNotes.forEach((freq, idx) => {
          const env = Math.exp(-0.4 * (t % (1.5 + idx * 0.3)));
          sum += Math.sin(2 * Math.PI * freq * t) * env * 0.08;
        });
        data[i] = sum;
      }
    }
  }
  return buffer;
}

const FILTER_SETTINGS: Record<SoundKind, { frequency: number; q: number }> = {
  rain: { frequency: 3000, q: 0.5 },
  brown: { frequency: 700, q: 0.4 },
  ocean: { frequency: 800, q: 0.3 },
  piano: { frequency: 8000, q: 0.1 },
};

export function stopAmbientSound(): void {
  if (ambientCtx && ambientGain) {
    const ctx = ambientCtx;
    const src = ambientSource;
    try {
      ambientGain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
      window.setTimeout(() => {
        try {
          src?.stop();
          void ctx.close();
        } catch {
          // Ignore already stopped context
        }
      }, 1200);
    } catch {
      // Ignore audio cleanup errors
    }
  }
  ambientCtx = null;
  ambientSource = null;
  ambientGain = null;
}

export function startAmbientSound(kind: SoundKind): boolean {
  stopAmbientSound();
  try {
    if (typeof window === "undefined" || !("AudioContext" in window)) return false;
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();
    src.buffer = buildNoiseBuffer(ctx, kind);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = FILTER_SETTINGS[kind].frequency;
    filter.Q.value = FILTER_SETTINGS[kind].q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(kind === "piano" ? 0.9 : 0.22, ctx.currentTime + 1.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    ambientCtx = ctx;
    ambientSource = src;
    ambientGain = gain;
    return true;
  } catch {
    stopAmbientSound();
    return false;
  }
}
