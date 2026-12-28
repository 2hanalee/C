// 두벌식 한글 조합기. 3D 키는 운영체제의 한글 입력기를 거치지 않아서 직접 조합한다.
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const PAIRS = {
  ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ',
  ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};
const JOIN = Object.fromEntries(Object.entries(PAIRS).map(([whole, parts]) => [parts, whole]));

const syllable = (c, v, t) =>
  String.fromCharCode(0xac00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(v)) * 28 + JONG.indexOf(t));

export class HangulComposer {
  cho = '';
  jung = '';
  jong = '';

  /** 아직 조합 중인 글자 */
  get current() {
    return this.cho && this.jung ? syllable(this.cho, this.jung, this.jong) : this.cho || this.jung;
  }

  /** 조합을 끝내고 완성된 글자를 돌려준다. */
  flush() {
    const done = this.current;
    this.cho = this.jung = this.jong = '';
    return done;
  }

  /** 자모 하나를 넣고, 이 입력으로 확정된 글자를 돌려준다. */
  input(jamo) {
    return JUNG.includes(jamo) ? this.#vowel(jamo) : this.#consonant(jamo);
  }

  /** 조합 중이면 자모 하나를 지우고 true를 돌려준다. */
  backspace() {
    for (const slot of ['jong', 'jung', 'cho']) {
      if (!this[slot]) continue;
      this[slot] = PAIRS[this[slot]]?.[0] ?? '';
      return true;
    }
    return false;
  }

  #consonant(jamo) {
    if (this.cho && this.jung) {
      const next = this.jong ? JOIN[this.jong + jamo] : jamo;
      if (next && JONG.includes(next)) {
        this.jong = next;
        return '';
      }
    }
    const done = this.flush();
    this.cho = jamo;
    return done;
  }

  #vowel(jamo) {
    if (this.jong) {
      // 받침이 다음 글자의 첫소리로 넘어간다: 한 + ㅏ → 하나
      const [stay, move] = PAIRS[this.jong] ?? ['', this.jong];
      this.jong = stay;
      const done = this.flush();
      this.cho = move;
      this.jung = jamo;
      return done;
    }
    if (!this.jung) {
      this.jung = jamo;
      return '';
    }
    const joined = JOIN[this.jung + jamo];
    if (joined) {
      this.jung = joined;
      return '';
    }
    const done = this.flush();
    this.jung = jamo;
    return done;
  }
}
