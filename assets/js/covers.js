/* 메인 위쪽의 구획 표지. 옆으로 밀거나(휴대폰) 화살표를 눌러(넓은 화면) 넘긴다.
   넘김 자체는 CSS 의 스크롤 스냅이 맡고, 여기서는 점·화살표를 맞추고 표지가 처음 자리 잡을 때 글자를 떠오르게 한다.
   입장 연출이 떠 있으면 연출이 닫힌 뒤에 첫 표지를 보여 준다. 움직임 줄이기 설정이면 글자는 처음부터 제자리에 있다. */
(function () {
  "use strict";
  var box = document.getElementById("covers");
  if (!box) return;
  var track = box.querySelector("[data-cv-track]");
  var slides = Array.prototype.slice.call(track.querySelectorAll(".cv"));
  var dots = Array.prototype.slice.call(box.querySelectorAll(".cv-dots button"));
  var prev = box.querySelector('[data-cv-step="-1"]'), next = box.querySelector('[data-cv-step="1"]');
  var root = document.documentElement;
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var now = 0;

  // 표지를 한 번 보여 주면 .on 이 남는다. 글자가 떠오르는 것은 처음 한 번뿐이다
  var show = function (i) {
    var s = slides[i];
    if (!s || s.classList.contains("on") || root.classList.contains("gate-open")) return;
    s.classList.add("on");
  };
  // 점과 화살표는 미는 동안 바로 맞추고, 글자는 표지가 멈춘 뒤에 떠오른다
  var sync = function () {
    var w = track.clientWidth || 1;
    var i = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / w)));
    if (i === now) return;
    now = i;
    dots.forEach(function (d, k) { if (k === i) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    prev.disabled = i === 0;
    next.disabled = i === slides.length - 1;
  };
  var settle = function () { sync(); show(now); };
  var go = function (i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: still ? "auto" : "smooth" });
  };

  var ticking = false, rest = 0;
  track.addEventListener("scroll", function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { ticking = false; sync(); });
    }
    // scrollend 를 모르는 브라우저를 위해 멈춤을 직접 잰다
    clearTimeout(rest);
    rest = setTimeout(settle, 160);
  }, { passive: true });
  if ("onscrollend" in window) track.addEventListener("scrollend", settle);
  prev.addEventListener("click", function () { go(now - 1); });
  next.addEventListener("click", function () { go(now + 1); });
  dots.forEach(function (d, k) { d.addEventListener("click", function () { go(k); }); });
  // 창 크기가 바뀌면 보고 있던 표지에 다시 맞춘다
  window.addEventListener("resize", function () { track.scrollLeft = now * track.clientWidth; });

  if (still) slides.forEach(function (s) { s.classList.add("on"); });
  root.classList.add("cv-ready");
  document.addEventListener("blackout:gate-closed", function () { show(now); });
  show(0);
})();
