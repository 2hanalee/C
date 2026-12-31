import test from 'node:test';
import assert from 'node:assert/strict';
import { HangulComposer } from '../src/hangul.js';

const type = (keys) => {
  const c = new HangulComposer();
  let out = '';
  for (const k of keys) {
    if (k === '<') { if (!c.backspace()) out = out.slice(0, -1); } else out += c.input(k);
  }
  return out + c.current;
};

for (const [keys, want] of [
  ['ㅎㅏㄴ', '한'],
  ['ㅎㅏㄴㅏ', '하나'],
  ['ㅇㅏㄴㄴㅕㅇ', '안녕'],
  ['ㄱㅗㅏ', '과'],
  ['ㅇㅜㅓㄴ', '원'],
  ['ㅇㅡㅣ', '의'],
  ['ㄱㅏㅂㅅ', '값'],
  ['ㄱㅏㅂㅅㅣ', '갑시'],
  ['ㅇㅏㄴㅈㄷㅏ', '앉다'],
  ['ㅇㅣㄹㄱㅇㅓ', '읽어'],
  ['ㅇㅣㅆㄷㅏ', '있다'],
  ['ㅇㅣㅆㅓ', '이써'],
  ['ㅃㅏㄹㄹㅣ', '빨리'],
  ['ㄸㅏㄸ', '따ㄸ'],
  ['ㅋㅋㅋ', 'ㅋㅋㅋ'],
  ['ㅏㅏ', 'ㅏㅏ'],
  ['ㅏㄱ', 'ㅏㄱ'],
  ['ㅎㅏㄴ<', '하'],
  ['ㅎㅏㄴ<<', 'ㅎ'],
  ['ㅎㅏㄴ<<<', ''],
  ['ㄱㅏㅂㅅ<', '갑'],
  ['ㄱㅗㅏ<', '고'],
  ['ㅎㅏㄴㅏ<<<', ''],
  ['ㄱㅏㄴㅏ<ㅣ', '가니'],
]) test(`${keys} → ${want}`, () => assert.equal(type(keys), want));
