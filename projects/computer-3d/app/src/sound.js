let ctx;
export const sound = { muted: false };

function tone(freq, to, seconds, volume, type = 'triangle') {
  if (sound.muted) return;
  ctx ??= new AudioContext();
  ctx.resume();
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
  done: () => { tone(523, 523, 0.18, 0.15); setTimeout(() => tone(784, 784, 0.3, 0.15), 130); },
};
