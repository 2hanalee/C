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
  dead: () => { tone(620, 60, 0.45, 0.2, 'square'); setTimeout(() => tone(120, 45, 0.3, 0.3), 260); },
  fuse: () => tone(90, 900, 2.3, 0.16, 'sawtooth'),
  explode: () => {
    if (sound.muted) return;
    const c = audio();
    const t = c.currentTime;
    const buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = Object.assign(c.createBufferSource(), { buffer });
    const low = Object.assign(c.createBiquadFilter(), { type: 'lowpass' });
    low.frequency.setValueAtTime(2400, t);
    low.frequency.exponentialRampToValueAtTime(70, t + 1.6);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    source.connect(low).connect(gain).connect(c.destination);
    source.start(t);
    tone(110, 28, 1.1, 0.4, 'sine');
  },
  pop: () => tone(260, 70, 0.12, 0.2, 'square'),
  done: () => { tone(523, 523, 0.18, 0.15); setTimeout(() => tone(784, 784, 0.3, 0.15), 130); },
};
