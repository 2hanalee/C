/* 라에온 공통: 메뉴, 책갈피(스토리 진행도), 봉인, 용어 창, 도우미. */
(function () {
  "use strict";
  var R = window.RAEON = window.RAEON || {};
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  var josa = function (w, a, b) {
    var l = String(w).replace(/[^가-힣]+$/, "").slice(-1);
    if (!l) return a;
    var c = l.charCodeAt(0) - 0xac00;
    return c >= 0 && c % 28 ? b : a;
  };
  var byId = function (list) { var m = {}; (list || []).forEach(function (x) { m[x.id] = x; }); return m; };

  /* ── 책갈피: 이야기를 어디까지 읽었나 ── */
  var ORDER = {
    1: ["start", "ch1", "ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8"],
    2: ["muster", "descent", "snowfield", "found", "branch"],
  };
  var POINT_NAME = {
    1: { start: "출발", ch1: "1장", ch2: "2장", ch3: "3장", ch4: "4장", ch5: "5장", ch6: "6장", ch7: "7장", ch8: "8장" },
    2: { muster: "출정", descent: "하강", snowfield: "설원", found: "발견", branch: "갈래" },
  };
  var bm = function (story) { return store.get("raeon.bm." + story); };
  var setBm = function (story, at) { if (at) store.set("raeon.bm." + story, at); else store.del("raeon.bm." + story); };
  var warned = function () { return store.get("raeon.warn") === "1"; };
  var reached = function (story, at) {
    var cur = bm(story);
    if (!cur) return false;
    return ORDER[story].indexOf(cur) >= ORDER[story].indexOf(at);
  };
  // 비밀 하나가 지금 열려 있는가
  var isOpen = function (s) {
    if (!s || s.level === "open" || !s.level) return true;
    if (s.level === "sealed") return false;
    if (s.unlock === "warn") return warned();
    if (s.unlock && s.unlock.story) return reached(s.unlock.story, s.unlock.at);
    return false;
  };
  var condition = function (s) {
    if (s.level === "sealed") return "아직 어떤 책에도 내용이 적히지 않은 비밀입니다.";
    if (s.unlock === "warn") return "이야기의 재미를 줄일 수 있는 내용입니다. 열면 이 기기에서는 같은 종류의 비밀이 모두 열립니다.";
    if (s.unlock && s.unlock.story) {
      var st = s.unlock.story === 1 ? "용사의 여정" : "버려진 원정";
      return "「" + st + "」의 " + POINT_NAME[s.unlock.story][s.unlock.at] + "까지 읽었다고 책갈피를 꽂으면 열립니다.";
    }
    return "";
  };
  // 봉인 칸. title 은 봉인 위에 보이는 제목
  var seal = function (s, title) {
    title = title || s.title || "봉인된 기록";
    if (isOpen(s)) {
      return '<div class="seal opened"><b class="ui">' + esc(title) + '</b><p class="txt">' + esc(s.text) + "</p></div>";
    }
    var btn = "";
    if (s.unlock === "warn") btn = '<button type="button" class="open-btn" data-open-warn>경고를 읽었고, 열겠습니다</button>';
    else if (s.unlock && s.unlock.story) btn = '<a class="open-btn" href="journey.html#story-' + s.unlock.story + '">책갈피 꽂으러 가기</a>';
    return '<div class="seal"><b>' + esc(title) + "</b><p>" + esc(condition(s)) + "</p>" + btn + "</div>";
  };
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-open-warn]");
    if (!t) return;
    if (!window.confirm("스포일러가 담긴 기록을 엽니다. 이 기기에서는 경고 표시가 붙은 비밀이 모두 열립니다.")) return;
    store.set("raeon.warn", "1");
    location.reload();
  });

  /* ── 메뉴 ── */
  var NAV = [
    ["index.html", "표지", "home"],
    ["journey.html", "여정", "journey"],
    ["atlas.html", "지도", "atlas"],
    ["guild.html", "인물", "guild"],
    ["bestiary.html", "도감", "bestiary"],
    ["library.html", "서고", "library"],
  ];
  var counts = function (key) {
    if (key === "guild" && R.characters) return R.characters.length;
    if (key === "bestiary" && R.monsters) return R.monsters.length;
    if (key === "atlas" && R.regions) return R.regions.length;
    return "";
  };
  var page = document.body.getAttribute("data-page");
  var drawNav = function () {
    Array.prototype.forEach.call(document.querySelectorAll("[data-nav]"), function (el) {
      var tab = el.classList.contains("tabbar");
      el.innerHTML = NAV.filter(function (n) { return !tab || n[2] !== "home"; }).map(function (n) {
        var c = tab ? "" : counts(n[2]);
        return '<a href="' + n[0] + '"' + (n[2] === page ? ' aria-current="page"' : "") + ">" + n[1] + (c ? "<small>" + c + "</small>" : "") + "</a>";
      }).join("");
    });
  };

  /* ── 용어 창 ── */
  var termMap = {};
  (R.terms || []).forEach(function (t) { termMap[t.term] = t; });
  var sheet = null;
  var openTerm = function (name) {
    var t = termMap[name];
    if (!t) return;
    if (!sheet) {
      sheet = document.createElement("dialog");
      sheet.className = "term-sheet";
      sheet.innerHTML = '<div class="in"><span class="kicker">색인</span><h2></h2><div class="body"></div><p><button type="button" class="btn" data-close>닫기</button> <a class="btn" href="library.html#terms">색인 전체 보기</a></p></div>';
      document.body.appendChild(sheet);
      sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest("[data-close]")) sheet.close(); });
    }
    sheet.querySelector("h2").textContent = t.term;
    sheet.querySelector(".body").innerHTML = t.level && t.level !== "open" ? seal(t, t.term) : "<p>" + esc(t.def) + "</p>";
    // 용어 창은 머리띠(메뉴) 아래에서 열린다. 메뉴를 덮지 않게 머리띠 높이만큼 비운다
    var top = document.querySelector(".top");
    document.documentElement.style.setProperty("--top-h", (top ? Math.round(top.getBoundingClientRect().height) : 0) + "px");
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", "");
  };

  /* ── 크게 보기: [data-zoom] 을 누르면 그림 한 장을 화면 가득 펼친다. Esc, 아무 데나 누르면 닫힌다 ── */
  var zoom = null;
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-zoom]");
    if (!t) return;
    e.preventDefault();
    if (!zoom) {
      zoom = document.createElement("dialog");
      zoom.className = "zoom";
      zoom.setAttribute("aria-label", "그림 크게 보기");
      zoom.innerHTML = '<img alt=""><button type="button" class="zoom-close" data-close>닫기</button>';
      document.body.appendChild(zoom);
      zoom.addEventListener("click", function () { zoom.close(); });
    }
    var img = zoom.querySelector("img");
    img.src = t.getAttribute("data-zoom");
    img.alt = t.getAttribute("data-zoom-alt") || "";
    if (zoom.showModal) zoom.showModal(); else zoom.setAttribute("open", "");
    zoom.querySelector(".zoom-close").focus();
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-term]");
    if (t) { e.preventDefault(); openTerm(t.getAttribute("data-term")); }
  });
  // 본문 HTML 안의 용어를 처음 한 번씩 누를 수 있게 만든다
  var linkTerms = function (html) {
    var done = {};
    Object.keys(termMap).sort(function (a, b) { return b.length - a.length; }).forEach(function (k) {
      if (termMap[k].level && termMap[k].level !== "open") return;
      var i = html.indexOf(k);
      if (i === -1 || done[k]) return;
      if (html.lastIndexOf("<", i) > html.lastIndexOf(">", i)) return;
      if (html.lastIndexOf('<button class="term"', i) > html.lastIndexOf("</button>", i)) return;
      done[k] = 1;
      html = html.slice(0, i) + '<button class="term" type="button" data-term="' + esc(k) + '">' + k + "</button>" + html.slice(i + k.length);
    });
    return html;
  };

  /* ── 대화 시작: 링크가 없으면 대화 칸을 통째로 그리지 않는다(hasChat 으로 확인) ── */
  var hasChat = function () { return !!((R.config && R.config.chat) || []).length; };
  var chatButtons = function (label) {
    var list = (R.config && R.config.chat) || [];
    if (!list.length) return "";
    return list.map(function (p, i) {
      return '<a class="btn' + (i ? "" : " solid") + '" href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.name) + "에서 " + esc(label || "대화") + " 시작하기</a>";
    }).join(" ");
  };

  /* ── 바탕 그림: 사이트는 색을 칠하지 않는다. 지금 보는 카드 그림을 흐리고 어둡게 깔고, 바뀌면 녹여 바꾼다 ── */
  var MAP = "assets/img/map/raeon-map.webp";
  var HERO = "assets/img/ui/hero-anchors.webp";
  var PAGE_LOOK = { home: [HERO, ""], journey: [HERO, ""], atlas: [MAP, "maghi"], guild: ["assets/img/places/place-18.webp", "guild"], bestiary: ["assets/img/monsters/ogre.webp", "101"], world: [HERO, "law"], library: ["assets/img/ui/library-sealed-shelf.webp", "library"] };
  var look = PAGE_LOOK[page] || [MAP, ""];
  var reduced = function () { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; };
  var bgBox = document.createElement("div");
  bgBox.className = "bg-art";
  bgBox.setAttribute("aria-hidden", "true");
  bgBox.innerHTML = "<i></i><i></i>";
  document.body.insertBefore(bgBox, document.body.firstChild);
  var bgLayers = bgBox.children, bgFront = 0, bgNow = "", painted = false;
  // 첫 프레임이 그려진 뒤부터 바탕 그림을 녹여 바꾼다
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    painted = true;
    Array.prototype.forEach.call(bgLayers, function (x) { x.style.transition = ""; });
  }); });
  var setBg = function (src) {
    src = src || look[0];
    if (src === bgNow) return;
    bgNow = src;
    var next = bgLayers[1 - bgFront], prev = bgLayers[bgFront];
    var show = function () { next.classList.add("on"); prev.classList.remove("on"); bgFront = 1 - bgFront; };
    next.style.backgroundImage = "url(" + src + ")";
    // 쪽을 처음 그리기 전(첫 프레임 전)의 호출은 녹이지 않고 바로 깐다. 쪽 사이 이동은 뷰 트랜지션이 녹여 준다
    if (!painted) {
      next.style.transition = "none"; prev.style.transition = "none";
      show();
      return;
    }
    var probe = new Image();
    probe.onload = probe.onerror = show;
    probe.src = src;
  };
  /* ── 쪽 머리(running head)와 쪽 번호: 본문(main)은 쪽 스크립트가 통째로 다시 쓰므로 속성으로 단다 ── */
  var RUNHEAD = { guild: "모험가 길드 등록부", bestiary: "마물 도감", library: "서고 · 스스로 말하는 책", world: "교단 성도 서고 · 세계 법칙서" };
  var mainEl = document.getElementById("app");
  var runhead = function (left, right, folio) {
    if (!mainEl) return;
    mainEl.setAttribute("data-rh", (left || RUNHEAD[page] || "") + (right ? "  ·  " + right : ""));
    if (folio) mainEl.setAttribute("data-folio", folio); else mainEl.removeAttribute("data-folio");
  };
  if (RUNHEAD[page]) runhead();
  var setBook = function (book) { if (book) document.body.setAttribute("data-book", book); else document.body.removeAttribute("data-book"); };
  setBook(look[1]);

  // 그림 찾기: 지역은 지역 카드, 없으면 그 지역 첫 장소 카드, 그것도 없으면 대륙 지도
  var regionArt = {};
  (R.regions || []).forEach(function (r) { if (r.card) regionArt[r.id] = r.card; });
  (R.places || []).forEach(function (p) { if (p.region && p.image && !regionArt[p.region]) regionArt[p.region] = p.image; });
  var art = {
    region: function (id) { return regionArt[id] || MAP; },
    place: function (p) { return (p && p.image) || art.region(p && p.region); },
    monster: function (m) {
      if (!m || !isOpen(m)) return MAP;
      return m.image || art.region((m.regions || [])[0]);
    },
    book: function (kind) { return { "101": "assets/img/monsters/ogre.webp", romance: art.region("silvanir"), rift: "assets/img/places/place-35.webp" }[kind] || MAP; },
  };

  // 같은 쪽 안에서 화면이 바뀔 때: 뷰 트랜지션으로 겹쳐 바꾼다
  var transition = function (fn) {
    if (document.startViewTransition && !reduced()) document.startViewTransition(fn);
    else fn();
  };

  R.ui = {
    setBg: setBg, art: art, transition: transition, reduced: reduced, MAP: MAP,
    setBook: setBook, defaultBook: look[1],
    esc: esc, josa: josa, byId: byId, store: store,
    ORDER: ORDER, POINT_NAME: POINT_NAME, bm: bm, setBm: setBm, reached: reached,
    isOpen: isOpen, seal: seal, condition: condition, linkTerms: linkTerms, openTerm: openTerm, chatButtons: chatButtons, hasChat: hasChat,
    placeGradeMeaning: function (p) { return p && p.id !== "rift" ? { X: "비전투·치안 구역", E: "성역" }[p.grade] || "" : ""; },
    gradeClass: function (g) { return /^(S|SS|SSS)$/.test(g) ? "high" : g === "???" ? "rift" : ""; },
    drawNav: drawNav, runhead: runhead,
  };
  drawNav();
  // 쪽 스크립트가 바탕을 정하지 않았으면 쪽의 기본 그림을 첫 프레임 전에 깐다(본문을 다 읽은 직후)
  var firstBg = function () { if (!bgNow) setBg(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", firstBg); else firstBg();

  Array.prototype.forEach.call(document.querySelectorAll("[data-forget]"), function (b) {
    b.addEventListener("click", function () {
      if (!window.confirm("책갈피와 열어 본 비밀을 모두 지웁니다.")) return;
      ["raeon.bm.1", "raeon.bm.2", "raeon.warn"].forEach(store.del);
      location.reload();
    });
  });
})();
