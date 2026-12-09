/* 입장 연출: 정전 점화. 소리 없이 4초 안에 단추까지 나온다.
   순서: 꺼진 화면 → 형광등이 켜지듯 로고가 두세 번 깜빡이며 켜진다 → 대사가 한 글자씩 찍힌다 → 말한 사람 → 「기록 열람」 단추가 떠오른다.
   바탕에는 옅은 입자와 주사선 막이 깔린다. 화면 어디를 눌러도 바로 끝 화면으로 건너뛴다.
   처음 방문하면 처음부터 보여 주고, 다시 방문하면 끝 화면부터 시작한다. 같은 방문 안에서는 다시 띄우지 않는다.
   움직임 줄이기 설정이면 깜빡임 없이 끝 화면을 바로 보여 준다. */
(function () {
  "use strict";
  var gate = document.getElementById("gate");
  if (!gate) return;
  var B = window.BLACKOUT;
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var quoteEl = $("gate-quote"), byEl = $("gate-by"), lamp = $("gate-lamp");
  var btnSkip = $("gate-skip"), btnReplay = $("gate-replay"), btnEnter = $("gate-enter");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var POOL = window.QUOTES || [];
  var outside = Array.prototype.slice.call(document.querySelectorAll("body > :not(#gate):not(script)"));

  /* ── 시간표(초, 연출 시작부터). 대사가 길면 글자 간격을 줄여 QUOTE_END 안에 맞춘다 ── */
  var IGNITE_AT = 0.15;    // 꺼진 화면 뒤 로고 점멸 시작(점멸 자체는 CSS 의 gl-ignite, 1.1초)
  var QUOTE_START = 1.2;   // 첫 글자. 로고가 다 켜진 뒤
  var QUOTE_END = 2.6;    // 마지막 글자가 켜지는 가장 늦은 시각
  var SPOKEN_AFTER = 0.2;  // 마지막 글자 뒤 말한 사람이 드러난다
  var END_AFTER = 0.15;    // 말한 사람이 드러난 뒤 단추가 떠오른다

  /* ── 대사 고르기 ── */
  var firstIdx = Math.max(0, POOL.map(function (q) { return !!q.first; }).indexOf(true));
  var lastIdx = -1;
  var pick = function (initial) {
    if (initial || POOL.length < 2) { lastIdx = firstIdx; return POOL[firstIdx]; }
    var n = (lastIdx + 1) % POOL.length;
    if (n === lastIdx) n = (n + 1) % POOL.length;
    lastIdx = n;
    return POOL[n];
  };
  var rgbOf = function (hex) {
    hex = (hex || "").replace("#", "");
    if (hex.length !== 6) return null;
    return [0, 2, 4].map(function (i) { return parseInt(hex.substr(i, 2), 16); });
  };
  var BOUNDARY = [175, 203, 209];
  var glowRgb = BOUNDARY;
  var glowFor = function (q) {
    var c = q && q.id && B.charById[q.id];
    return (c && rgbOf(c.color)) || BOUNDARY;
  };

  /* ── 글자 만들기 ── */
  var glyphs = [], chars = [];
  var build = function (q) {
    quoteEl.textContent = "";
    glyphs = []; chars = [];
    quoteEl.setAttribute("aria-label", q.lines.join(" "));
    q.lines.forEach(function (text, li) {
      var line = document.createElement("span");
      line.className = "line";
      Array.prototype.forEach.call(text, function (ch, ci) {
        var s = document.createElement("span");
        s.className = "ch";
        s.setAttribute("aria-hidden", "true");
        if (ch === " ") { s.className += " sp"; s.innerHTML = "&nbsp;"; }
        else {
          s.textContent = ch;
          if (/[.,!?…“”"'’‘]/.test(ch)) s.className += " punct";
          glyphs.push({ el: s, ch: ch, line: li, next: text.charAt(ci + 1), last: ci === text.length - 1 });
        }
        line.appendChild(s);
        chars.push(s);
      });
      quoteEl.appendChild(line);
    });
    byEl.textContent = q.name + (q.alias ? ", " + q.alias : "");
    glowRgb = glowFor(q);
    var core = glowRgb.map(function (v) { return Math.round(v + (255 - v) * 0.85); });
    gate.style.setProperty("--glow-rgb", glowRgb.join(" "));
    gate.style.setProperty("--core-rgb", core.join(" "));
    fit();
  };
  // 가장 긴 줄이 화면 폭을 넘지 않게 글자 크기를 맞춘다
  var fit = function () {
    quoteEl.style.fontSize = "";
    var room = gate.clientWidth * 0.9;
    var widest = 0;
    Array.prototype.forEach.call(quoteEl.children, function (l) { widest = Math.max(widest, l.scrollWidth); });
    if (widest > room) {
      var size = parseFloat(getComputedStyle(quoteEl).fontSize);
      quoteEl.style.fontSize = Math.floor(size * room / widest) + "px";
    }
  };

  /* ── 호흡: beats 가 없으면 띄어쓰기와 문장부호로 정한다.
     hold 다음 글자까지의 간격(ms), sweep 빛이 글자를 채우는 시간(초), e 강세(0~1), rest 마지막 밝기 ── */
  var autoBeats = function () {
    var out = [];
    var sentence = [], sentences = [];
    glyphs.forEach(function (g, i) {
      sentence.push(i);
      if (/[.!?…]/.test(g.ch) || i === glyphs.length - 1) { sentences.push(sentence); sentence = []; }
    });
    var posInSentence = {};
    sentences.forEach(function (list) {
      var syl = list.filter(function (i) { return /[가-힣]/.test(glyphs[i].ch); });
      syl.forEach(function (i, k) { posInSentence[i] = { k: k, n: syl.length }; });
    });
    glyphs.forEach(function (g, i) {
      var ch = g.ch, prev = glyphs[i - 1];
      if (ch === "“" || ch === "‘") { out.push({ hold: 170, sweep: 1.6, e: 0 }); return; }
      if (ch === "”" || ch === "’") { out.push({ hold: 0, sweep: 1.4, e: 0 }); return; }
      if (/[.!?]/.test(ch)) {
        var closing = glyphs[i + 1] && /[”’]/.test(glyphs[i + 1].ch);
        out.push({ hold: i === glyphs.length - 1 || closing ? 380 : 1000, sweep: 0.9, e: 0, rest: closing ? 0.82 : 1 });
        return;
      }
      if (ch === ",") { out.push({ hold: 450, sweep: 0.7, e: 0 }); return; }
      if (ch === "…") { out.push({ hold: 700, sweep: 1.2, e: 0 }); return; }
      if (ch === "♡") { out.push({ hold: 420, sweep: 0.9, e: 0.5 }); return; }
      var p = posInSentence[i] || { k: 0, n: 1 };
      var wordStart = !prev || prev.line !== g.line || /[ “‘]/.test(prev.ch) || (g.el.previousSibling && / sp/.test(g.el.previousSibling.className));
      var wordEnd = g.next === " " || g.last;
      var final = glyphs[i + 1] && /[.!?…,]/.test(glyphs[i + 1].ch);
      out.push({
        hold: 170 + (wordEnd ? 140 : 0) + (g.last ? 200 : 0) + (final ? 200 : 0),
        sweep: final ? 1.0 : wordStart ? 0.5 : 0.55,
        e: final ? 0.5 : p.k === 0 ? 0.9 : wordStart ? 0.55 : 0.3,
        rest: final && p.k === p.n - 1 ? 0.9 : 1,
      });
    });
    return out;
  };
  // 정해 둔 시간 안에 들어가도록 간격을 줄인다. 호흡의 비율은 그대로 둔다
  var fitBeats = function (beats) {
    var total = 0;
    for (var i = 0; i < beats.length - 1; i++) total += beats[i].hold;
    var room = (QUOTE_END - QUOTE_START) * 1000;
    var k = total > room ? room / total : 1;
    var sk = Math.max(0.6, k);
    return beats.map(function (b) {
      return { hold: b.hold * k, sweep: b.sweep * sk, e: b.e || 0, rest: b.rest };
    });
  };

  /* ── 진행 ── */
  var timers = [], phase = "idle", keyboard = false, endedAt = 0;
  gate.addEventListener("keydown", function (e) { if (e.key === "Tab" || e.key === "Enter" || e.key === " ") keyboard = true; });
  gate.addEventListener("pointerdown", function () { keyboard = false; });
  var later = function (fn, sec) { timers.push(setTimeout(fn, Math.round(sec * 1000))); };
  var clearAll = function () { timers.forEach(clearTimeout); timers = []; };
  var center = function (el) {
    var r = el.getBoundingClientRect(), g = gate.getBoundingClientRect();
    return { x: r.left - g.left + r.width / 2, y: r.top - g.top + r.height / 2 };
  };
  var setPhase = function (p) { phase = p; gate.dataset.phase = p; };
  var running = function () { return phase === "dark" || phase === "ignite" || phase === "play"; };
  // 끝 화면: 로고, 대사, 말한 사람이 모두 켜져 있고 단추가 떠오른다
  var endState = function () {
    clearAll(); setPhase("end");
    endedAt = Date.now();
    B.local.set("blackout.intro", "1");
    chars.forEach(function (c) { c.classList.remove("glow"); c.style.removeProperty("--rest"); c.classList.add("static"); });
    lamp.classList.remove("on");
    gate.classList.add("spoken");
    // 키보드로 보던 사람에게만 입장 단추로 초점을 옮긴다
    if (keyboard) btnEnter.focus({ preventScroll: true });
  };
  var lampTo = function (el) {
    var c = center(el);
    lamp.style.transform = "translate(" + Math.round(c.x) + "px, " + Math.round(c.y) + "px) translate(-50%, -50%)";
  };

  // 대사를 한 글자씩 찍는다. at 은 연출 시작부터의 시각(초)
  var typeQuote = function (at) {
    var q = POOL[lastIdx];
    var beats = fitBeats(q.beats && q.beats.length === glyphs.length ? q.beats : autoBeats());
    glyphs.forEach(function (g, i) {
      var p = beats[i];
      g.el.style.setProperty("--sweep", p.sweep + "s");
      g.el.style.setProperty("--e", p.e);
      g.el.style.setProperty("--rest", p.rest == null ? 1 : p.rest);
      later(function () {
        if (i === 0) setPhase("play");
        lampTo(g.el); lamp.classList.add("on");
        g.el.classList.add("glow");
      }, at);
      if (i < glyphs.length - 1) at += p.hold / 1000;
    });
    later(function () { lamp.classList.remove("on"); gate.classList.add("spoken"); }, at + SPOKEN_AFTER);
    later(endState, at + SPOKEN_AFTER + END_AFTER);
  };

  var play = function (initial) {
    clearAll();
    build(pick(initial));
    chars.forEach(function (c) { c.classList.remove("glow", "static"); c.style.cssText = ""; });
    gate.classList.remove("spoken");
    lamp.classList.remove("on");
    // 다시 보기 단추는 재생 중에 숨으므로 초점을 연출 화면으로 옮긴다
    gate.focus({ preventScroll: true });
    if (reduce) { endState(); return; }
    // 꺼진 화면에서 다시 시작한다. 점멸 애니메이션을 처음부터 돌리려고 한 번 끊는다
    setPhase("dark");
    void gate.offsetWidth;
    later(function () { setPhase("ignite"); }, IGNITE_AT);
    typeQuote(QUOTE_START);
  };

  /* ── 열고 닫기 ── */
  var open = function (mode) {
    gate.hidden = false;
    root.classList.add("gate-open");
    outside.forEach(function (el) { el.inert = true; });
    // 로고는 그림이라 글꼴을 기다리지 않고 바로 시작한다. 대사 글꼴이 늦게 오면 도착했을 때 폭만 다시 맞춘다
    if (mode === "end") { build(pick(true)); endState(); }
    else play(mode === "first");
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('700 40px "HeirofLightBold"', "끝난 게 아니야"), document.fonts.load('500 16px "IBM Plex Mono"')])
        .then(function () { if (!gate.hidden) fit(); }, function () {});
    }
  };
  var close = function () {
    clearAll(); setPhase("idle");
    gate.hidden = true;
    root.classList.remove("gate-open");
    outside.forEach(function (el) { el.inert = false; });
    B.session.set("blackout.gate", "seen");
    B.local.set("blackout.intro", "1");
    if (location.hash === "#gate") { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
    var main = document.getElementById("cover");
    if (main) { main.setAttribute("tabindex", "-1"); main.focus({ preventScroll: true }); }
    // 구획 표지가 첫 장의 등장을 다시 보여 주도록 알린다
    try { document.dispatchEvent(new CustomEvent("blackout:gate-closed")); } catch (e) {}
  };

  btnSkip.addEventListener("click", function () { if (running()) endState(); });
  // 연출 중에는 화면 어디를 눌러도 건너뛴다. 건너뛴 직후의 두 번째 누름이 바로 입장으로 이어지지 않게 잠깐 막는다
  gate.addEventListener("click", function () { if (running()) endState(); });
  btnReplay.addEventListener("click", function (e) { e.stopPropagation(); play(false); });
  btnEnter.addEventListener("click", function () { if (Date.now() - endedAt > 300 || keyboard) close(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || gate.hidden) return;
    e.preventDefault();
    if (running()) endState(); else close();
  });
  window.addEventListener("resize", function () { if (!gate.hidden) fit(); });
  // 대체 글꼴이 나중에 도착해 글자 폭이 바뀌어도 다시 맞춘다
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { if (!gate.hidden) fit(); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-replay-gate]"), function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); open("first"); });
  });

  // 주소 끝에 #gate 를 붙이면 처음부터 다시 본다
  var forced = location.hash === "#gate";
  if (forced) open("first");
  else if (B.session.get("blackout.gate") !== "seen") open(B.local.get("blackout.intro") === "1" ? "end" : "first");
  // 머리의 스크립트가 감춰 둔 본문을 다시 보이게 한다(연출이 열렸으면 연출이 그 위를 덮는다)
  root.classList.remove("gate-boot");
})();
