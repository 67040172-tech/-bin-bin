let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(frequency: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playHintSound() {
  playTone(587.33, 0.14, 'triangle', 0.07);
}

export function playCorrectSound() {
  playTone(523.25, 0.18, 'sine', 0.07, 0);
  playTone(659.25, 0.2, 'sine', 0.07, 0.08);
  playTone(783.99, 0.28, 'sine', 0.06, 0.16);
}

export function playWrongSound() {
  playTone(196, 0.18, 'triangle', 0.07, 0);
  playTone(164.81, 0.22, 'triangle', 0.06, 0.09);
}

export function playCompleteSound() {
  playTone(523.25, 0.18, 'sine', 0.07, 0);
  playTone(659.25, 0.18, 'sine', 0.07, 0.1);
  playTone(783.99, 0.2, 'sine', 0.07, 0.2);
  playTone(1046.5, 0.42, 'sine', 0.08, 0.3);
}
