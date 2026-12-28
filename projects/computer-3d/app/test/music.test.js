import test from 'node:test';
import assert from 'node:assert/strict';
import { MELODY, bpmFor, hz, notesAt, plays } from '../src/music.js';

test('주제는 스물네 마디이고 모든 칸의 음이 제대로 된 높이다', () => {
  assert.equal(MELODY.length, 24 * 8);
  for (const heat of [0, 0.5, 1]) for (let i = 0; i < 400; i++) for (const n of notesAt(i, heat)) {
    if (n.type !== 'noise') assert.ok(hz(n.midi) > 80 && hz(n.midi) < 1300, `${i}: ${n.midi}`);
    assert.ok(n.length > 0 && n.volume > 0);
  }
});
test('뜨거울수록 빨라지고 악기가 늘어난다', () => {
  assert.ok(bpmFor(2, 0) < bpmFor(2, 0.5) && bpmFor(2, 0.5) < bpmFor(2, 1));
  assert.ok(bpmFor(99, 1) <= 300);
  const count = (heat) => Array.from({ length: 64 }, (_, i) => notesAt(i, heat).length).reduce((a, b) => a + b);
  assert.ok(count(0) < count(0.5) && count(0.5) < count(0.9));
});
test('블루스크린, 꺼진 모니터, 과열에서는 끊긴다', () => {
  assert.equal(plays({ phase: 'play', blocked: null }), true);
  assert.equal(plays({ phase: 'play', blocked: 'ad' }), true);
  for (const s of [{ phase: 'play', blocked: 'blue' }, { phase: 'play', blocked: 'power' }, { phase: 'crash' }, { phase: 'result' }, { phase: 'off' }]) assert.equal(plays(s), false);
});
