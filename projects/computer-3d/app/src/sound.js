let ctx;
export const sound = { muted: false };

export function audio() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, to, seconds, volume, type = 'triangle') {
  if (sound.muted) return;
  audio();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

export const play = {
  key: () => tone(210 + Math.random() * 50, 90, 0.07, 0.25, 'square'),
  latch: () => tone(300, 620, 0.12, 0.2),
  arrive: () => tone(880, 1180, 0.12, 0.09, 'sine'),
  bump: () => tone(95, 42, 0.24, 0.6),
  lift: () => tone(240, 760, 0.2, 0.2),
  drop: () => tone(180, 60, 0.12, 0.4),
  boot: () => { tone(330, 330, 0.16, 0.12); setTimeout(() => tone(494, 660, 0.35, 0.12), 150); },
  flee: () => tone(500, 1500, 0.16, 0.16),
  close: () => tone(620, 420, 0.09, 0.14),
  error: () => { tone(220, 200, 0.16, 0.14, 'square'); setTimeout(() => tone(165, 150, 0.26, 0.14, 'square'), 170); },
  crash: () => tone(700, 40, 0.9, 0.22, 'sawtooth'),
  pop: () => tone(260, 70, 0.12, 0.2, 'square'),
  done: () => { tone(523, 523, 0.18, 0.15); setTimeout(() => tone(784, 784, 0.3, 0.15), 130); },
};
