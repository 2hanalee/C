/* 살아 있는 배경 (V8). 어두운 바탕 위에 아주 느린 먼지 입자가 떠다니고, 가끔 탐조등 빛이 한 번 지나간다.
   층은 캔버스 하나뿐이고(먼지와 빛을 같은 층에 그린다), 다음 경우에는 멈춘다.
   탭이 숨었을 때 / 어두운 머리 구획(메인의 표지, 목록 화면의 머리)이 화면 밖일 때 / 입장 연출·메뉴·창이 떠 있을 때 / 용지 위 상세 화면.
   움직임 줄이기 설정이면 먼지를 한 장면으로만 그린다. 해상도는 1배로 고정해 가볍게 둔다. */
(function () {
  "use strict";
  var root = document.documentElement;
  var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var cv = document.createElement("canvas");
  cv.className = "fx-dust"; cv.setAttribute("aria-hidden", "true");
  var ctx = cv.getContext && cv.getContext("2d");
  if (!ctx) return;
  document.body.appendChild(cv);

  var W = 0, H = 0, dots = [];
  var size = function () {
    W = cv.width = Math.max(1, window.innerWidth);
    H = cv.height = Math.max(1, window.innerHeight);
    var n = W < 700 ? 26 : 44;
    dots = [];
    for (var i = 0; i < n; i++) dots.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.6 + Math.random() * 1.3, a: 0.08 + Math.random() * 0.2,
      vx: (Math.random() - 0.5) * 5, vy: -(1.5 + Math.random() * 4), ph: Math.random() * 6.28,
    });
  };
  size();

  var BEAM_LEN = 9000;         // 빛이 지나가는 시간(ms)
  var beamAt = 0;              // 지금 지나가는 빛의 시작 시각, 없으면 0
  var nextBeam = performance.now() + 18000 + Math.random() * 14000;
  var draw = function (t, dt) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#AFCBD1";
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      d.x += (d.vx + Math.sin(t / 4000 + d.ph) * 2) * dt; d.y += d.vy * dt;
      if (d.y < -4) { d.y = H + 4; d.x = Math.random() * W; }
      if (d.x < -4) d.x = W + 4; else if (d.x > W + 4) d.x = -4;
      ctx.globalAlpha = d.a * (0.65 + 0.35 * Math.sin(t / 2500 + d.ph));
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.2832); ctx.fill();
    }
    if (!still) {
      if (!beamAt && t >= nextBeam) beamAt = t;
      if (beamAt) {
        var k = (t - beamAt) / BEAM_LEN;
        if (k >= 1) { beamAt = 0; nextBeam = t + 30000 + Math.random() * 30000; }
        else {
          // 기울어진 띠가 왼쪽에서 오른쪽으로 천천히 지나간다. 양 끝에서는 투명하다
          var cx = -0.3 * W + k * 1.6 * W, half = Math.max(90, W * 0.09);
          var g = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
          g.addColorStop(0, "rgba(175,203,209,0)"); g.addColorStop(0.5, "rgba(175,203,209,1)"); g.addColorStop(1, "rgba(175,203,209,0)");
          ctx.globalAlpha = 0.07 * Math.sin(Math.PI * k);
          ctx.fillStyle = g;
          ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(0.32); ctx.translate(-W / 2, -H / 2);
          ctx.fillRect(cx - half, -H * 0.5, half * 2, H * 2);
          ctx.restore();
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  /* ── 돌려도 되는 때인가 ── */
  var darkSeen = false;        // 어두운 머리 구획이 화면에 있다
  var raf = 0, last = 0, running = false;
  var blocked = function () {
    return document.hidden || root.classList.contains("gate-open") || root.classList.contains("gate-boot") || !!document.querySelector("dialog[open]");
  };
  var want = function () { return darkSeen && !blocked(); };
  var frame = function (now) {
    raf = 0;
    if (!want()) { running = false; return; }
    // 30fps 로 줄여 그린다
    if (now - last >= 33) { var dt = Math.min(0.1, (now - last) / 1000); last = now; draw(now, dt); }
    raf = requestAnimationFrame(frame);
  };
  var sync = function () {
    cv.style.visibility = want() ? "visible" : "hidden";
    if (still) { if (want()) { draw(0, 0); } return; }
    if (want() && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!want() && raf) { cancelAnimationFrame(raf); raf = 0; running = false; }
  };
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("resize", function () { size(); if (still) sync(); });
  // 창이 열리고 닫히는 것과 입장 연출 상태를 지켜본다
  if ("MutationObserver" in window) {
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["open"], subtree: true });
    new MutationObserver(function () { watchDark(); }).observe(document.body, { childList: true });
  }
  document.addEventListener("close", sync, true);
  document.addEventListener("toggle", sync, true);

  // 어두운 머리 구획: 메인의 표지, 목록 화면의 .page-head. 상세(용지 카드)에는 없으므로 자연히 멈춘다
  var seenSet = [];
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { var i = seenSet.indexOf(e.target); if (e.isIntersecting && i === -1) seenSet.push(e.target); if (!e.isIntersecting && i !== -1) seenSet.splice(i, 1); });
    darkSeen = seenSet.length > 0; sync();
  }) : null;
  var watched = [];
  var watchDark = function () {
    if (!io) { darkSeen = true; sync(); return; }
    var now = Array.prototype.slice.call(document.querySelectorAll("#covers, .page-head"));
    watched.forEach(function (el) { if (now.indexOf(el) === -1) { io.unobserve(el); var i = seenSet.indexOf(el); if (i !== -1) seenSet.splice(i, 1); } });
    now.forEach(function (el) { if (watched.indexOf(el) === -1) io.observe(el); });
    watched = now;
    darkSeen = seenSet.length > 0; sync();
  };
  // 목록과 상세가 같은 쪽 안에서 바뀌므로(#app) 그 안의 바뀜도 지켜본다
  var app = document.getElementById("app");
  if (app && "MutationObserver" in window) new MutationObserver(function () { watchDark(); }).observe(app, { childList: true });
  watchDark();
  window.BLACKOUT = window.BLACKOUT || {};
  window.BLACKOUT.fx = { beam: function () { nextBeam = 0; }, state: function () { return { running: running, visible: cv.style.visibility !== "hidden", dark: darkSeen, beam: !!beamAt }; } };
})();
