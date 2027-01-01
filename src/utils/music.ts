import { MusicTrack } from "../types";

export const MUSIC_TRACKS: { id: MusicTrack; label: string }[] = [
  { id: "none", label: "No Music" },
  { id: "music-box", label: "Music Box" },
  { id: "soft-piano", label: "Soft Piano" },
  { id: "dreamy-harp", label: "Dreamy Harp" },
];

interface TrackPattern {
  notes: number[];
  stepMs: number;
  decay: number;
  gain: number;
  waveform: OscillatorType;
}

const PATTERNS: Record<Exclude<MusicTrack, "none">, TrackPattern> = {
  "music-box": {
    notes: [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99],
    stepMs: 620,
    decay: 1.5,
    gain: 0.055,
    waveform: "sine",
  },
  "soft-piano": {
    notes: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66],
    stepMs: 900,
    decay: 2.1,
    gain: 0.06,
    waveform: "triangle",
  },
  "dreamy-harp": {
    notes: [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 493.88],
    stepMs: 520,
    decay: 1.7,
    gain: 0.045,
    waveform: "sine",
  },
};

export interface AmbientPlayer {
  stop: () => void;
}

export function startAmbientMusic(track: MusicTrack): AmbientPlayer | null {
  if (track === "none") return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  const pattern = PATTERNS[track];
  const ctx = new AudioCtx();
  let step = 0;

  const playNote = () => {
    const now = ctx.currentTime;
    const freq = pattern.notes[step % pattern.notes.length];
    step += 1;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = pattern.waveform;
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(pattern.gain, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + pattern.decay);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + pattern.decay + 0.05);
  };

  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  playNote();
  const timer = window.setInterval(playNote, pattern.stepMs);

  return {
    stop: () => {
      window.clearInterval(timer);
      void ctx.close().catch(() => {});
    },
  };
}
