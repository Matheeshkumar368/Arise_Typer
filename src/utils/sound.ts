import { loadSettings } from './storage';

let audioCtx: AudioContext | null = null;
let lastKeyAt = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freqFrom: number,
  freqTo: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainStart = 0.14,
  delay = 0,
) {
  const ctx = getCtx();
  const settings = loadSettings();
  if (!ctx || settings.volume <= 0) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const startAt = ctx.currentTime + delay;

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqFrom), startAt);
  if (freqTo !== freqFrom) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), startAt + duration);
  }

  const level = Math.max(0.0001, gainStart * settings.volume);
  gain.gain.setValueAtTime(level, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

export function playTypingSound() {
  const settings = loadSettings();
  if (!settings.typingSound) return;
  const now = performance.now();
  if (now - lastKeyAt < 18) return;
  lastKeyAt = now;
  const pitchOffset = (Math.random() - 0.5) * 100;
  playTone(1050 + pitchOffset, 880, 0.03, 'square', 0.06);
  playTone(260 + pitchOffset * 0.4, 180, 0.04, 'triangle', 0.09);
}

export function playErrorSound() {
  const settings = loadSettings();
  if (!settings.errorSound) return;
  playTone(190, 140, 0.12, 'sawtooth', 0.14);
}

export function playResultSound() {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  playTone(523.25, 523.25, 0.14, 'sine', 0.13, 0);
  playTone(659.25, 659.25, 0.16, 'sine', 0.13, 0.08);
  playTone(783.99, 783.99, 0.2, 'sine', 0.13, 0.16);
  playTone(1046.5, 1046.5, 0.28, 'sine', 0.15, 0.24);
}

export function playStartSound() {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  playTone(330, 440, 0.1, 'sine', 0.12, 0);
  playTone(660, 880, 0.14, 'triangle', 0.12, 0.06);
}

export function playCountdownSound() {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  playTone(380, 340, 0.07, 'square', 0.1);
}

export function playVictorySound() {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    playTone(freq, freq, 0.26, 'triangle', 0.16, idx * 0.1);
  });
}

export function playDefeatSound() {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  [260, 210, 160].forEach((freq, idx) => {
    playTone(freq, freq * 0.85, 0.22, 'sawtooth', 0.13, idx * 0.13);
  });
}

export function playCoinSound() {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  playTone(988, 988, 0.07, 'square', 0.11, 0);
  playTone(1318.5, 1318.5, 0.12, 'square', 0.13, 0.05);
}

export function playShootSound(isPlayer = true) {
  const settings = loadSettings();
  if (!settings.resultSound) return;
  playTone(isPlayer ? 840 : 420, isPlayer ? 220 : 120, 0.14, isPlayer ? 'sine' : 'sawtooth', 0.13);
}

export function playImpactSound() {
  const ctx = getCtx();
  const settings = loadSettings();
  if (!ctx || !settings.resultSound || settings.volume <= 0) return;

  const bufferSize = Math.floor(ctx.sampleRate * 0.16);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.22 * settings.volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
  src.connect(gain).connect(ctx.destination);
  src.start();
}

export function playBounceSound(pitch = 480) {
  const settings = loadSettings();
  if (!settings.typingSound) return;
  playTone(pitch, pitch * 1.18, 0.05, 'triangle', 0.09);
}

export function playJumpSound() {
  const settings = loadSettings();
  if (!settings.typingSound) return;
  playTone(220, 520, 0.11, 'sine', 0.11);
}
