// 58키 배열. w는 키 폭(1 = 기본 키 한 개).
const key = (code, en, shift, ko, koShift, w = 1) => ({ code, en, shift, ko, koShift, w });
const letters = (row, ko, koShift = {}) =>
  [...row].map((ch, i) => key(`Key${ch}`, ch.toLowerCase(), ch, ko[i], koShift[ko[i]] ?? ko[i]));
const symbols = (pairs) => pairs.map(([code, a, b]) => key(code, a, b));
const special = (code, label, w = 1) => ({ code, label, w });

export const ROWS = [
  [
    ...[...'1234567890'].map((n, i) => key(`Digit${n}`, n, '!@#$%^&*()'[i])),
    ...symbols([['Minus', '-', '_'], ['Equal', '=', '+']]),
    special('Backspace', '지우기', 2),
  ],
  [
    special('Tab', 'Tab', 1.5),
    ...letters('QWERTYUIOP', 'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', { ㅂ: 'ㅃ', ㅈ: 'ㅉ', ㄷ: 'ㄸ', ㄱ: 'ㄲ', ㅅ: 'ㅆ', ㅐ: 'ㅒ', ㅔ: 'ㅖ' }),
    key('BracketLeft', '[', '{'),
    { ...key('BracketRight', ']', '}'), w: 1.5 },
  ],
  [
    special('CapsLock', 'Caps', 1.5),
    ...letters('ASDFGHJKL', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ'),
    ...symbols([['Semicolon', ';', ':'], ['Quote', "'", '"']]),
    special('Enter', 'Enter', 1.5),
  ],
  [
    special('ShiftLeft', 'Shift', 2.25),
    ...letters('ZXCVBNM', 'ㅋㅌㅊㅍㅠㅜㅡ'),
    ...symbols([['Comma', ',', '<'], ['Period', '.', '>'], ['Slash', '/', '?']]),
    special('ShiftRight', 'Shift', 1.75),
  ],
  [
    special('ControlLeft', 'Ctrl', 1.5),
    special('Lang', '한/영', 1.5),
    special('Space', '', 7),
    special('ArrowLeft', '←'),
    special('ArrowUp', '↑'),
    special('ArrowDown', '↓'),
    special('ArrowRight', '→'),
  ],
];
export const UNITS_WIDE = 14;
export const KEYS = new Map(ROWS.flat().map((k) => [k.code, k]));
