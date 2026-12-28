// 그리그 「산속 마왕의 궁전에서」(1875)의 주제를 8비트풍으로 연주한다. 녹음은 쓰지 않고 음표를 그때그때 소리로 만든다.
import { audio, sound } from './sound.js';

// 한 칸이 8분음표, 숫자는 미디 음높이, null은 앞 음을 끈다. 나단조.
const [B, Cs, D, E, F, Fs, G, Gs, A] = [59, 61, 62, 64, 65, 66, 67, 68, 69];
const HOLD = null;
const THEME = [
  B, Cs, D, E, Fs, D, Fs, HOLD, F, Cs, F, HOLD, E, 60, E, HOLD,
  B, Cs, D, E, Fs, D, Fs, B + 12, A, Fs, D, Fs, A, HOLD, HOLD, HOLD,
];
const ANSWER = [
  Fs, Gs, 70, 71, 73, 70, 73, HOLD, 74, 70, 74, HOLD, 73, 70, 73, HOLD,
  Fs, Gs, 70, 71, 73, 70, 73, HOLD, 74, 70, 74, HOLD, 73, HOLD, HOLD, HOLD,
];
// 4분음표마다 치는 낮은 음과, 그 사이에 끼우는 화음
const THEME_BASS = [47, 42, 47, 42, 49, 44, 48, 43, 47, 42, 47, 42, 50, 45, 50, 45];
const ANSWER_BASS = [42, 49, 42, 49, 46, 50, 42, 49, 42, 49, 42, 49, 46, 50, 42, 49];
const CHORDS = { 47: [D, Fs], 42: [D, Fs], 49: [F, Gs], 44: [F, Gs], 48: [E, G], 43: [E, G], 50: [Fs, A], 45: [Fs, A] };
const ANSWER_CHORDS = { 42: [70, 73], 49: [70, 73], 46: [70, 74], 50: [70, 74] };

export const MELODY = [THEME, THEME, ANSWER, ANSWER, THEME, THEME].flat();
const BASS = [THEME_BASS, THEME_BASS, ANSWER_BASS, ANSWER_BASS, THEME_BASS, THEME_BASS].flat();
const isAnswer = (step) => step >= 64 && step < 128;

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** 깊을수록 조금, 뜨거울수록 많이 빨라진다 */
export const bpmFor = (depth, heat) => Math.min(300, 126 + Math.min(depth, 20) * 2 + 150 * heat ** 1.4);
/** 블루스크린과 꺼진 모니터에서는 뚝 끊긴다 */
export const plays = (nest) => (nest.phase === 'boot' || nest.phase === 'play') && !['blue', 'power'].includes(nest.blocked);

/** 이 칸에 울릴 음들. 온도가 오르면 악기가 늘어난다. */
export function notesAt(step, heat) {
  const at = step % MELODY.length;
  const out = [];
  if (MELODY[at] !== HOLD) {
    let length = 1;
    while (length < 4 && at + length < MELODY.length && MELODY[at + length] === HOLD) length++;
    out.push({ type: 'square', midi: MELODY[at], length: length * 0.8, volume: 0.1 });
    if (heat > 0.6) out.push({ type: 'square', midi: MELODY[at] + 12, length: length * 0.6, volume: 0.05 });
  }
  const low = BASS[at >> 1];
  if (at % 2 === 0) out.push({ type: 'triangle', midi: low, length: 0.8, volume: 0.26 });
  else if (heat > 0.3) for (const midi of (isAnswer(at) ? ANSWER_CHORDS : CHORDS)[low]) out.push({ type: 'square', midi, length: 0.35, volume: 0.03 });
  if (heat > 0.3 && at % 2) out.push({ type: 'noise', length: 0.2, volume: 0.05 });
  if (heat > 0.6 && at % 4 === 2) out.push({ type: 'noise', length: 0.5, volume: 0.12 });
  return out;
}

export function playNote(ctx, out, note, t, eighth) {
  const seconds = note.length * eighth;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(note.volume, t + 0.004);
  gain.gain.setValueAtTime(note.volume, t + Math.max(0.005, seconds * 0.6));
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  let source;
  if (note.type === 'noise') {
    source = ctx.createBufferSource();
    source.buffer = noise(ctx);
  } else {
    source = ctx.createOscillator();
    source.type = note.type;
    source.frequency.value = hz(note.midi);
  }
  source.connect(gain).connect(out);
  source.start(t);
  source.stop(t + seconds + 0.01);
}

let hiss;
function noise(ctx) {
  if (hiss) return hiss;
  hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return hiss;
}

const AHEAD = 0.12;
export const music = { on: true, step: 0, bpm: 0, playing: false };

/** 게임 상태를 보며 조금 앞까지만 음표를 예약한다. 그래서 빠르기가 바로 따라온다. */
export function startMusic(nest) {
  let out, next = 0;
  setInterval(() => {
    const go = music.on && !sound.muted && !document.hidden && plays(nest);
    if (!go) {
      if (music.playing) out.gain.setTargetAtTime(0, audio().currentTime, 0.005);
      music.playing = false;
      if (!nest.active || nest.phase === 'crash' || nest.phase === 'result') music.step = 0;
      return;
    }
    const ctx = audio();
    if (!music.playing) {
      // 끊기 전에 예약된 음이 다시 들리지 않게 출구를 새로 만든다
      out?.disconnect();
      out = ctx.createGain();
      out.gain.value = 0.7;
      out.connect(ctx.destination);
      next = ctx.currentTime + 0.05;
      music.playing = true;
    }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.02; // 화면이 멈췄다 돌아오면 밀린 음을 버린다
    while (next < ctx.currentTime + AHEAD) {
      music.bpm = bpmFor(nest.depth, nest.heat);
      const eighth = 30 / music.bpm;
      for (const note of notesAt(music.step, nest.heat)) playNote(ctx, out, note, next, eighth);
      music.step++;
      next += eighth;
    }
  }, 30);
}
