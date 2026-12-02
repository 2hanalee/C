/* 여정: 두 이야기. #story-1, #story-2. 책갈피로 스포일러를 연다.
   여정록은 펼친 책이다. 넓은 화면에서 장마다 왼쪽 쪽에 줄거리, 오른쪽 쪽에 그 지역의 그림·지도 위치·등장인물을 싣는다. */
(function () {
  "use strict";
  var R = window.RAEON, U = R.ui, esc = U.esc;
  var app = document.getElementById("app");
  var chars = U.byId(R.characters), regions = U.byId(R.regions);
  var locator = function (r) { return R.book && R.book.locator ? R.book.locator(r, 260, 150, 900) : ""; };
  var folioNo = 0;
  var folio = function () { folioNo += 1; return '<p class="folio">' + folioNo + "</p>"; };

  var who = function (id) { var c = chars[id]; return c ? '<a href="guild.html#' + id + '">' + esc(c.name) + "</a>" : ""; };
  var castRows = function (ids) {
    return (ids || []).filter(function (id) { return chars[id]; }).map(function (id) {
      var c = chars[id];
      return '<li><a href="guild.html#' + id + '"><b>' + esc(c.name) + "</b><em>" + esc(c.epithet || c.race || "") + "</em></a></li>";
    }).join("");
  };
  var title = function (s) { return s.title.replace(/^스토리 \d: /, ""); };

  var bookmark = function (s) {
    var cur = U.bm(s.id);
    return '<div class="bookmark" id="bm-' + s.id + '"><b>책갈피: 어디까지 읽었나요?</b>' +
      "<p>고른 지점까지의 비밀이 사이트 전체에서 열립니다. 아직 읽지 않았다면 비워 두십시오.</p>" +
      '<div class="chips" role="group" aria-label="책갈피 위치">' +
        '<button type="button" data-bm="' + s.id + '" data-at="" aria-pressed="' + !cur + '">비워 두기</button>' +
        U.ORDER[s.id].map(function (at) {
          return '<button type="button" data-bm="' + s.id + '" data-at="' + at + '" aria-pressed="' + (cur === at) + '">' + U.POINT_NAME[s.id][at] + "</button>";
        }).join("") + "</div></div>";
  };

  var point = function (s, p, i) {
    var r = regions[p.region];
    var read = U.reached(s.id, p.id);
    // 이 장에 따로 적힌 사람이 없으면, 제1권은 함께 다니는 동료 여섯을 싣는다
    var own = (p.cast || []).length;
    var cast = castRows(own ? p.cast : s.id === 1 ? s.cast : []);
    var castHead = own ? "이 장에서 만나는 사람" : "함께 가는 동료";
    var danger = r ? (r.monsters || []).slice().sort(function (a, b) { return "FDCBAS".indexOf(b.grade[0]) - "FDCBAS".indexOf(a.grade[0]); }).slice(0, 3)
      .map(function (m) { return esc(m.name) + " <span class=\"grade-stamp monster\">" + esc(m.grade) + "</span>"; }).join(" ") : "";
    var num = s.id === 1 ? (i === 0 ? '<img class="num-mark" src="assets/img/ui/logo-anchor.webp" alt="출발" width="395" height="512">' : String(i)) : String(i + 1);
    var where = r ? esc(r.title) : "당신의 선택";
    var art = U.art.region(p.region || "funda");
    var head = '<span class="num">' + num + "</span><div><span class=\"where\">" + where + "</span><h3>" + esc(p.title) + "</h3></div>";
    return '<li class="chapter' + (read ? " read" : "") + '" id="' + s.id + "-" + p.id + '">' +
      '<div class="art-strip" style="background-image:url(' + art + ')">' + head + "</div>" +
      '<div class="spread">' +
        '<div class="page l"><p class="runhead"><span>여행자의 여정록 · 제' + s.id + "권</span><span>" + esc(p.title) + "</span></p>" +
          '<div class="ch-head">' + head + "</div>" +
          "<p>" + U.linkTerms(esc(p.summary)) + "</p>" +
          (danger ? '<p class="ch-danger">이 장의 위험: ' + danger + "</p>" : "") +
          (r ? '<p class="links"><a href="atlas.html#' + r.id + '">이 장의 지역 펼치기 →</a></p>' : "") + folio() + "</div>" +
        '<aside class="page r" aria-label="' + esc(p.title) + ' 자료"><p class="runhead"><span>' + (r ? esc(r.name) : "갈래") + "</span><span>" + (r ? "마그히의 지도" : "") + "</span></p>" +
          '<figure class="ch-art"><img src="' + esc(art) + '" alt="" loading="lazy" width="1536" height="1024"></figure>' +
          (r && r.map ? '<div class="ch-loc">' + locator(r) + '<p class="ui">' + esc(r.name) + "의 자리. " + esc(r.land || "") + "</p></div>" :
            '<p class="ch-loc ui">' + (r ? esc(r.name) + U.josa(r.name, "는", "은") + " 대륙 지도에 그려지지 않은 땅입니다." : "이 갈래의 무대는 당신이 고릅니다.") + "</p>") +
          (cast ? '<section class="ch-cast' + (own ? "" : " brief") + '"><h4>' + castHead + "</h4>" + (own ? '<ul class="rel">' + cast + "</ul>" : '<p class="cast">' + s.cast.map(who).join("") + "</p>") + "</section>" : "") + folio() +
        "</aside>" +
      "</div></li>";
  };

  var storyHtml = function (s) {
    var spoilers = (s.spoilers || []).map(function (sp) {
      return U.seal({ level: "spoiler", unlock: sp.unlock, text: sp.text }, s.id === 1 ? "여정에 묻힌 것" : "원정의 진실");
    }).join("");
    var chat = U.hasChat() ? '<div class="section"><h2>이 이야기로 대화하기</h2><p>' + (s.id === 1 ? "당신이 용사가 되어 동료들과 여정을 떠납니다." : "당신이 원정대의 마지막 생존자가 되어 카일과 마주합니다.") + "</p>" +
      '<p style="margin-top:.8rem">' + U.chatButtons("「" + title(s) + "」") + "</p></div>" : "";
    return '<section class="section story" id="story-' + s.id + '">' +
      '<div class="on-sky story-head"><div><div class="band"><b>여행자의 여정록 · 제' + s.id + "권</b><span>" + (s.id === 1 ? "출발과 8장" : "다섯 단계") + "</span></div>" +
        '<h2 class="page-title">' + esc(title(s)) + "</h2>" +
        '<p class="lead">' + esc(s.logline) + '</p></div><img class="story-door" src="assets/img/ui/door-story' + s.id + '.webp" alt="" width="1200" height="800" loading="lazy"></div>' +
      '<div class="spread prelude">' +
        '<div class="page l"><p class="runhead"><span>여행자의 여정록 · 제' + s.id + "권</span><span>일러두기</span></p>" +
          '<div class="prose"><p>' + U.linkTerms(esc(s.intro)) + "</p></div>" +
          (s.id === 1 ? '<h4 class="ch-sub">동료 여섯</h4><ul class="rel">' + castRows(s.cast) + "</ul>"
            : '<p class="margin-note scholar">당신의 과거와 정체는 정해져 있지 않습니다. 당신이 말하는 것만이 사실이 됩니다.<cite>여정록의 일러두기</cite></p>') + folio() + "</div>" +
        '<div class="page r"><p class="runhead"><span>' + esc(title(s)) + "</span><span>책갈피</span></p>" + bookmark(s) + spoilers + chat + folio() + "</div>" +
      "</div>" +
      '<ol class="chapters' + (s.id === 2 ? " depth" : "") + '">' + (s.points || []).map(function (p, i) { return point(s, p, i); }).join("") + "</ol>" +
    "</section>";
  };

  var render = function () {
    var list = R.stories || [];
    folioNo = 0;
    app.innerHTML =
      '<div class="on-sky" style="padding-top:2rem"><div class="band"><b>여행자의 여정록</b><span>두 권</span></div>' +
      '<h1 class="page-title">여정</h1>' +
      '<p class="lead">두 이야기는 같은 세계의 서로 다른 갈래입니다. 한 이야기 안에서는 다른 이야기를 이야기하지 않습니다. 장을 따라 내려가면 하늘이 그 나라의 하늘로 바뀝니다.</p></div>' +
      '<nav class="vol-tabs" aria-label="권 고르기">' + list.map(function (s) {
        return '<a href="#story-' + s.id + '" data-vol="' + s.id + '"><img src="assets/img/ui/door-story' + s.id + '.webp" alt="" width="1200" height="800"><span><small>제' + s.id + "권</small>" + esc(title(s)) + "</span></a>";
      }).join("") + "</nav>" +
      list.map(storyHtml).join("") +
      (U.hasChat() ? '<div class="leaf section"><h2>그 밖의 방식</h2><p>정해진 이야기 없이 자유롭게 대화할 수도 있습니다. 이때 당신은 용사가 아니며, 용사는 카일입니다.</p><p style="margin-top:.8rem">' + U.chatButtons("자유 대화") + "</p></div>" : "");
    watchVolumes();
  };

  // 지금 읽는 권을 탭에 표시한다
  var io = null;
  var markVol = function (id) {
    Array.prototype.forEach.call(app.querySelectorAll("[data-vol]"), function (a) {
      if (a.getAttribute("data-vol") === String(id)) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  };
  var watchVolumes = function () {
    var m = /^#(?:story-)?(\d)/.exec(location.hash);
    markVol(m ? m[1] : 1);
    if (io) io.disconnect();
    if (!window.IntersectionObserver) return;
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) markVol(e.target.id.replace("story-", "")); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Array.prototype.forEach.call(app.querySelectorAll(".story"), function (s) { io.observe(s); });
  };

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-bm]");
    if (!b) return;
    var story = Number(b.dataset.bm), at = b.dataset.at;
    U.setBm(story, at);
    var y = window.scrollY;
    render();
    window.scrollTo(0, y);
    U.drawNav();
  });
  render();
  // 주소의 장으로 간다. 글꼴과 그림이 다 들어와 높이가 바뀐 뒤에 한 번 더 맞춘다
  var toHash = function () { var t = location.hash && document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: "instant" }); };
  toHash();
  window.addEventListener("load", toHash);
})();
