export type SfxType =
  | 'click'
  | 'skip'
  | 'play'
  | 'win'
  | 'fever'
  | 'lose'
  | 'tick'
  | 'gameover'
  | 'koto';

let audioCtx: AudioContext | null = null;
let muted = false;

// --- Calm Japanese Ambient Story Music State (In / Sakura Pentatonic Scale) ---
// Traditional Japanese "In" (Miyako-bushi) scale in A: A, B, C, E, F
const JAPANESE_MELODY: ReadonlyArray<{ freq: number | null; beats: number; accent?: boolean }> = [
  { freq: 440.0, beats: 2, accent: true }, // A4
  { freq: 440.0, beats: 2 }, // A4
  { freq: 493.88, beats: 3, accent: true }, // B4
  { freq: null, beats: 1 },
  { freq: 440.0, beats: 2 }, // A4
  { freq: 440.0, beats: 2 }, // A4
  { freq: 493.88, beats: 3, accent: true }, // B4
  { freq: null, beats: 1 },
  { freq: 440.0, beats: 1.5 }, // A4
  { freq: 493.88, beats: 1.5 }, // B4
  { freq: 523.25, beats: 2, accent: true }, // C5
  { freq: 493.88, beats: 2 }, // B4
  { freq: 440.0, beats: 1.5 }, // A4
  { freq: 493.88, beats: 1.5 }, // B4
  { freq: 440.0, beats: 1.5 }, // A4
  { freq: 349.23, beats: 3.5, accent: true }, // F4
  { freq: 329.63, beats: 2 }, // E4
  { freq: 261.63, beats: 2 }, // C4
  { freq: 329.63, beats: 2 }, // E4
  { freq: 349.23, beats: 2 }, // F4
  { freq: 329.63, beats: 1.5 }, // E4
  { freq: 329.63, beats: 1.5 }, // E4
  { freq: 261.63, beats: 2 }, // C4
  { freq: 246.94, beats: 4, accent: true }, // B3
  { freq: null, beats: 2 },
  { freq: 329.63, beats: 2 }, // E4
  { freq: 440.0, beats: 2 }, // A4
  { freq: 493.88, beats: 2 }, // B4
  { freq: 523.25, beats: 3, accent: true }, // C5
  { freq: 493.88, beats: 2 }, // B4
  { freq: 440.0, beats: 4, accent: true }, // A4
  { freq: null, beats: 2 },
];

const SHAKUHACHI_DRONE_NOTES = [220.0, 261.63, 329.63, 246.94]; // A3, C4, E4, B3
const WIND_CHIME_NOTES = [659.25, 880.0, 1046.5]; // E5, A5, C6

interface StoryMusicEngine {
  active: boolean;
  masterGain: GainNode | null;
  delayNode: DelayNode | null;
  delayFeedback: GainNode | null;
  melodyTimer: number | null;
  droneTimer: number | null;
  stepIdx: number;
  droneIdx: number;
}

const storyMusic: StoryMusicEngine = {
  active: false,
  masterGain: null,
  delayNode: null,
  delayFeedback: null,
  melodyTimer: null,
  droneTimer: null,
  stepIdx: 0,
  droneIdx: 0,
};

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  return muted;
}

export function isStoryMusicActive(): boolean {
  return storyMusic.active && !muted;
}

function triggerKotoPluck(
  ctx: AudioContext,
  destination: AudioNode,
  freq: number,
  volume: number,
  durationSec = 2.4
): void {
  const now = ctx.currentTime;

  // Low-pass filter gives authentic plucked silk-string warmth
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(2800, freq * 5.2), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.15), now + durationSec * 0.7);
  filter.Q.setValueAtTime(1.2, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(volume, now + 0.012);
  env.gain.exponentialRampToValueAtTime(volume * 0.35, now + 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  // Fundamental (triangle) + gentle octave overtone (sine)
  const oscMain = ctx.createOscillator();
  oscMain.type = 'triangle';
  oscMain.frequency.setValueAtTime(freq, now);
  // Subtle Japanese koto pitch settle (oshide nuance)
  oscMain.frequency.exponentialRampToValueAtTime(freq * 0.996, now + 0.14);
  oscMain.frequency.exponentialRampToValueAtTime(freq, now + 0.4);

  const oscHarmonic = ctx.createOscillator();
  const harmGain = ctx.createGain();
  oscHarmonic.type = 'sine';
  oscHarmonic.frequency.setValueAtTime(freq * 2, now);
  harmGain.gain.setValueAtTime(0.22, now);
  harmGain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

  oscMain.connect(filter);
  oscHarmonic.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(env);
  env.connect(destination);

  oscMain.start(now);
  oscHarmonic.start(now);
  oscMain.stop(now + durationSec + 0.05);
  oscHarmonic.stop(now + durationSec + 0.05);
}

function triggerShakuhachiPad(ctx: AudioContext, destination: AudioNode, freq: number): void {
  const now = ctx.currentTime;
  const durationSec = 7.2;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq * 2.4, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.036, now + 2.4);
  env.gain.setValueAtTime(0.032, now + 4.4);
  env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  // Subtle slow vibrato like a bamboo flute breath
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(3.8, now);
  lfoGain.gain.setValueAtTime(1.4, now);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  osc.connect(filter);
  filter.connect(env);
  env.connect(destination);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + durationSec + 0.1);
  lfo.stop(now + durationSec + 0.1);
}

function triggerWindChime(ctx: AudioContext, destination: AudioNode): void {
  const now = ctx.currentTime;
  const freq = WIND_CHIME_NOTES[Math.floor(Math.random() * WIND_CHIME_NOTES.length)];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.022, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);

  osc.connect(gain);
  gain.connect(destination);
  osc.start(now);
  osc.stop(now + 2.35);
}

function scheduleStoryMelodyStep(): void {
  if (!storyMusic.active) return;

  const note = JAPANESE_MELODY[storyMusic.stepIdx % JAPANESE_MELODY.length];
  storyMusic.stepIdx += 1;

  if (!muted && note.freq && storyMusic.masterGain) {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      const vol = note.accent ? 0.125 : 0.085;
      triggerKotoPluck(ctx, storyMusic.masterGain, note.freq, vol, note.beats >= 3 ? 2.9 : 2.1);

      // Gentle bass koto drone note on phrase accents
      if (note.accent && storyMusic.stepIdx % 4 === 1) {
        triggerKotoPluck(ctx, storyMusic.masterGain, note.freq / 2, 0.055, 3.2);
      }

      // Delicate sakura wind chime occasionally
      if (storyMusic.stepIdx % 7 === 0) {
        triggerWindChime(ctx, storyMusic.masterGain);
      }
    }
  }

  // Calm meditative tempo (~680ms per beat)
  const delayMs = Math.round(note.beats * 660);
  storyMusic.melodyTimer = window.setTimeout(scheduleStoryMelodyStep, delayMs);
}

function scheduleStoryDroneStep(): void {
  if (!storyMusic.active) return;

  const freq = SHAKUHACHI_DRONE_NOTES[storyMusic.droneIdx % SHAKUHACHI_DRONE_NOTES.length];
  storyMusic.droneIdx += 1;

  if (!muted && storyMusic.masterGain) {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      triggerShakuhachiPad(ctx, storyMusic.masterGain, freq);
    }
  }

  storyMusic.droneTimer = window.setTimeout(scheduleStoryDroneStep, 5600);
}

export function startJapaneseStoryMusic(): void {
  if (typeof window === 'undefined') return;
  if (storyMusic.active) {
    // Ensure gain reflects current mute state and AudioContext is resumed
    const ctx = getAudioContext();
    if (ctx && storyMusic.masterGain) {
      const now = ctx.currentTime;
      storyMusic.masterGain.gain.cancelScheduledValues(now);
      storyMusic.masterGain.gain.setTargetAtTime(muted ? 0 : 0.82, now, 0.25);
    }
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.82, ctx.currentTime, 0.45);

    // Subtle temple-hall stereo echo for atmospheric depth
    const delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.setValueAtTime(0.36, ctx.currentTime);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1400, ctx.currentTime);

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.24, ctx.currentTime);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.28, ctx.currentTime);

    masterGain.connect(ctx.destination);
    masterGain.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(wetGain);
    wetGain.connect(ctx.destination);

    storyMusic.active = true;
    storyMusic.masterGain = masterGain;
    storyMusic.delayNode = delayNode;
    storyMusic.delayFeedback = delayFeedback;
    storyMusic.stepIdx = 0;
    storyMusic.droneIdx = 0;

    // Start bamboo pad and koto melody gently
    scheduleStoryDroneStep();
    storyMusic.melodyTimer = window.setTimeout(scheduleStoryMelodyStep, 220);
  } catch {
    // Ignore audio restriction errors
  }
}

export function stopJapaneseStoryMusic(): void {
  storyMusic.active = false;

  if (storyMusic.melodyTimer !== null) {
    window.clearTimeout(storyMusic.melodyTimer);
    storyMusic.melodyTimer = null;
  }
  if (storyMusic.droneTimer !== null) {
    window.clearTimeout(storyMusic.droneTimer);
    storyMusic.droneTimer = null;
  }

  const masterGain = storyMusic.masterGain;
  const delayNode = storyMusic.delayNode;
  const delayFeedback = storyMusic.delayFeedback;
  storyMusic.masterGain = null;
  storyMusic.delayNode = null;
  storyMusic.delayFeedback = null;

  if (masterGain && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
      window.setTimeout(() => {
        try {
          masterGain.disconnect();
          delayNode?.disconnect();
          delayFeedback?.disconnect();
        } catch {
          // Already disconnected
        }
      }, 650);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function setSoundMuted(next: boolean): void {
  muted = next;
  if (storyMusic.active && storyMusic.masterGain && audioCtx) {
    try {
      if (!next && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      const now = audioCtx.currentTime;
      storyMusic.masterGain.gain.cancelScheduledValues(now);
      storyMusic.masterGain.gain.setTargetAtTime(next ? 0.0001 : 0.82, now, 0.2);
    } catch {
      // Ignore audio errors
    }
  }
}

export function playSfx(type: SfxType): void {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (type === 'koto') {
      const inScaleNotes = [329.63, 349.23, 440.0, 493.88, 523.25, 659.25];
      const pick = inScaleNotes[Math.floor(Math.random() * inScaleNotes.length)];
      triggerKotoPluck(ctx, ctx.destination, pick, 0.085, 0.95);
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    switch (type) {
      case 'click':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.055);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.start(now);
        osc.stop(now + 0.06);
        break;
      case 'skip':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(460, now);
        osc.frequency.linearRampToValueAtTime(330, now + 0.11);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      case 'play':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(660, now + 0.08);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
        break;
      case 'win':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.31);
        break;
      case 'fever':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(783.99, now + 0.07);
        osc.frequency.setValueAtTime(1046.5, now + 0.14);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.37);
        break;
      case 'lose':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.linearRampToValueAtTime(130, now + 0.26);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.27);
        break;
      case 'tick':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.055);
        break;
      case 'gameover':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(349.23, now + 0.14);
        osc.frequency.setValueAtTime(261.63, now + 0.28);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        osc.start(now);
        osc.stop(now + 0.53);
        break;
    }
  } catch {
    // Ignore audio restriction errors
  }
}
