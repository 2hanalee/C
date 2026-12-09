/* 세계관 목록과 문서 상세. 주소의 #문서id 로 화면을 바꾼다.
   목록은 문서철 묶음이고, 상세는 문서 한 건을 꺼내 펼친 화면이다. */
(function () {
  "use strict";
  var DOCS = window.WORLD || [];
  var SEATS = window.SEATS || [];
  var PLACES = window.PLACES || [];
  var BOOK = window.BOOK || {};
  var app = document.getElementById("app");
  var rail = document.getElementById("rail-docs");
  if (!app) return;
  var B = window.BLACKOUT;
  var esc = B.esc;

  var byId = {};
  DOCS.forEach(function (d) { byId[d.id] = d; });
  var placeById = {};
  PLACES.forEach(function (p) { placeById[p.id] = p; });

  // 문서 머리에 놓는 세력 기호
  var MARKS = { academy: "faction-academy", throne: "celestis", consortium: "faction-consortium", border: "faction-grey-zone" };
  var ARROW = '<svg class="go-ico" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 7h9M8 3.5 11.5 7 8 10.5"/></svg>';
  var LOCK = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2" y="5.5" width="8" height="5.5" rx="1"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg>';

  // 표제 아래 영문 장식 라벨. 사이트에 이미 있는 일곱 가지(ARCHIVE, DOSSIER, SERIES, CHRONICLE, INCHEON, RANKING, SEVEN SEATS)만 쓰고, 뜻이 맞는 문서에만 맞춘다
  var LABELS = { academy: "RANKING", chronicle: "CHRONICLE", throne: "SEVEN SEATS", fallen: "DOSSIER", mercenary: "DOSSIER", conflict: "ARCHIVE", border: "ARCHIVE", idol: "ARCHIVE", consortium: "ARCHIVE" };
  var mark = B.mark;
  var hiddenCount = function (d) { return d.internal.length + d.secret.length; };

  var renderList = function () {
    document.title = "세계관 · 블랙아웃";
    app.innerHTML =
      '<header class="page-head" data-ghost="ARCHIVE"><p class="kicker">하란 아카데미 문서철</p><h1 class="lit">세계관</h1>' +
        "<p>하란 아카데미와 이계에 관한 문서 " + DOCS.length + "건입니다. 누르면 본문이 열립니다.</p>" +
        (BOOK.title ? '<p class="book-note"><b class="mono">' + esc(BOOK.title) + "</b><br>" + esc(BOOK.preface || "") + "</p>" : "") + "</header>" +
      '<ol class="folders">' + DOCS.map(function (d) {
        var n = hiddenCount(d);
        return '<li><span class="tab" aria-hidden="true">문서 ' + d.no + "</span>" +
          '<a class="folder" href="#' + d.id + '"><span class="fd-text"><b>' + esc(d.title) + "</b><span>" + esc(d.lead) + "</span>" +
            '<span class="rc-foot"><span class="rc-hidden' + (n ? "" : " zero") + '">' + (n ? LOCK + "가려진 기록 " + n + "건" : "가려진 기록 없음") + "</span>" +
            '<span class="go">문서 열람' + ARROW + "</span></span></span>" +
            (MARKS[d.id] ? '<span class="fd-mark"><img src="assets/img/emblems/sm/' + MARKS[d.id] + '.webp" alt="" loading="lazy"></span>' : "") +
          "</a>" + (B.seen.has("w", d.id) ? '<i class="stamp-read' + (justRead === d.id ? " just" : "") + '" aria-label="열람한 문서">열람함</i>' : "") + "</li>";
      }).join("") + "</ol>" +
      '<p class="after"><a class="btn go" href="characters.html">이 세계의 인물 ' + (window.CHARACTERS || []).length + '인 보기' + ARROW + "</a>" +
      '<a class="btn go" href="timeline.html">연표와 지도 보기' + ARROW + "</a></p>";
  };

  var seatsHtml = function () {
    return '<ol class="seats">' + SEATS.map(function (s) {
      var c = B.charById[s.id] || {};
      return '<li><a class="plaque" href="characters.html#' + s.id + '" aria-label="' + esc(c.name || s.id) + ' 기록 보기"><img src="assets/img/emblems/sm/seat-' + s.id + '.webp" alt="" loading="lazy"></a>' +
        '<div class="who"><span class="seat-no">제' + s.seat + '좌</span><a href="characters.html#' + s.id + '">' + esc(c.name || s.id) + ARROW + "</a>" +
        "<span>" + esc(s.sin) + "의 자리</span></div>" +
        (c.ability ? '<p><span class="mono">고유능력</span>' + esc(c.ability.name) + "</p>" : "") +
        (c.passive ? '<p><span class="mono">왕의 패시브</span>' + esc(c.passive.name) + "</p>" : "") + "</li>";
    }).join("") + "</ol>";
  };

  // 문서 안에 펼치는 인물 기록: 프로필 칸, 이야기, 대표 대사를 인물 기록 그대로 보인다
  var charsHtml = function (ids) {
    var p = function (t) { return "<p>" + mark(esc(t)).replace(/\n/g, "<br>") + "</p>"; };
    return ids.map(function (id) {
      var c = B.charById[id]; if (!c) return "";
      var dl = [["소속·역할", c.role], c.tags && c.tags.length ? ["능력 계열", c.tags.join(", ")] : null, c.looks ? ["외형", c.looks] : null, c.speech ? ["말투", c.speech] : null].filter(Boolean);
      return '<section class="doc-char"><h2>' + esc(c.name) + (c.alias ? " · " + esc(c.alias) : "") + "</h2>" +
        '<dl class="form">' + (c.ability ? "<dt>고유능력</dt><dd>" + esc("「" + c.ability.name + "」 — " + c.ability.text) + "</dd>" : "") +
          dl.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>" +
        p(c.summary) + (c.story || []).map(p).join("") +
        (c.quote ? '<blockquote class="said"><p>' + esc(c.quote) + "</p></blockquote>" : "") +
        '<p class="doc-char-go"><a href="characters.html#' + c.id + '">' + esc(c.name) + " 인사기록카드 보기" + ARROW + "</a></p></section>";
    }).join("");
  };

  var renderDoc = function (d) {
    document.title = d.title + " · 블랙아웃";
    if (!B.seen.has("w", d.id)) justRead = d.id;
    B.seen.add("w", d.id);
    var i = DOCS.indexOf(d);
    var prev = DOCS[(i - 1 + DOCS.length) % DOCS.length];
    var next = DOCS[(i + 1) % DOCS.length];
    var body = d.body.map(function (b) {
      if (b.seats) return seatsHtml();
      if (b.chars) return charsHtml(b.chars);
      // 구획은 문단(p)과 표(table: { head, rows, note })를 함께 담을 수 있다
      var table = b.table ? '<div class="doc-table-wrap" tabindex="0" role="region" aria-label="' + esc(b.h) + ' 표"><table class="doc-table"><thead><tr>' + b.table.head.map(function (h) { return '<th scope="col">' + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        b.table.rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return i ? "<td>" + mark(esc(c)) + "</td>" : '<th scope="row">' + esc(c) + "</th>"; }).join("") + "</tr>"; }).join("") +
        "</tbody></table></div>" + (b.table.note ? '<p class="doc-table-note">' + esc(b.table.note) + "</p>" : "") : "";
      // items 는 { l, t } 목록이다. l 은 굵은 말머리이고, 없으면 번호 목록으로 그린다
      var item = function (it) { return "<p" + (it.l ? ' class="doc-item"' : "") + ">" + (it.l ? "<strong>" + esc(it.l) + "</strong> " : "") + mark(esc(it.t)) + "</p>"; };
      var items = (b.items || []).length
        ? (b.ordered ? '<ol class="doc-steps">' + b.items.map(function (it) { return "<li>" + mark(esc(it.t)) + "</li>"; }).join("") + "</ol>" : b.items.map(item).join(""))
        : "";
      var after = (b.after || []).map(function (t) { return typeof t === "string" ? "<p>" + mark(esc(t)) + "</p>" : item(t); }).join("");
      return "<section><h2>" + esc(b.h) + "</h2>" + (b.p || []).map(function (t) { return "<p>" + mark(esc(t)) + "</p>"; }).join("") + items + table + after + "</section>";
    }).join("");
    var places = (d.places || []).filter(function (id) { return placeById[id]; }).map(function (id) {
      return '<li><a href="timeline.html#' + id + '">' + esc(placeById[id].name) + "</a></li>";
    }).join("");
    var people = B.people(d.people);
    var list = B.records(d.internal, d.secret, "w:" + d.id, "「" + d.title + "」 문서의");

    app.innerHTML =
      '<nav class="crumbs" aria-label="문서 이동"><a class="back" href="#list">' +
        '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M13 8H3M7 4 3 8l4 4"/></svg>세계관 목록으로</a>' +
        '<div><a href="#' + prev.id + '" aria-keyshortcuts="ArrowLeft">이전 문서: ' + esc(prev.title) + '</a><a href="#' + next.id + '" aria-keyshortcuts="ArrowRight">다음 문서: ' + esc(next.title) + "</a></div></nav>" +
      '<article class="sheetcard docsheet">' +
        '<header class="sc-head"><span>하란 아카데미 문서</span><span class="mono">문서 ' + d.no + "</span></header>" +
        '<div class="doc">' +
          '<header class="doc-head' + (MARKS[d.id] ? " marked" : "") + '">' + ((d.chapters || []).filter(function (t) { return t !== d.lead; }).length ? '<p class="doc-chapter mono">' + d.chapters.filter(function (t) { return t !== d.lead; }).map(esc).join(" · ") + "</p>" : "") + '<p class="doc-bignum" aria-hidden="true">' + esc(d.no) + "</p><h1>" + esc(d.title) + '</h1><p class="doc-label" aria-hidden="true">' + (LABELS[d.id] || "ARCHIVE") + "</p><p>" + esc(d.lead) + "</p>" +
            (MARKS[d.id] ? '<span class="mark"><img src="assets/img/emblems/' + MARKS[d.id] + '.webp" alt=""></span>' : "") + "</header>" +
          (d.image ? '<img class="scene" src="' + esc(d.image) + '" alt="' + esc(d.title) + '">' : "") +
          body +
          (people || places ? '<dl class="form refs">' +
            (people ? "<dt>관련 인물</dt><dd>" + people + "</dd>" : "") +
            (places ? '<dt>지도에서 보기</dt><dd><ul class="people">' + places + "</ul></dd>" : "") +
          "</dl>" : "") +
        "</div>" +
      "</article>" +
      B.hiddenSection(list) +
      '<nav class="pager" aria-label="앞뒤 문서">' +
        '<a href="#' + prev.id + '"><span class="mono">이전 문서 ' + prev.no + "</span><b>" + esc(prev.title) + "</b></a>" +
        '<a href="#' + next.id + '"><span class="mono">다음 문서 ' + next.no + "</span><b>" + esc(next.title) + "</b></a></nav>";
  };

  var route = function () {
    var id = location.hash.replace(/^#/, "");
    var d = byId[id];
    if (d) renderDoc(d); else { renderList(); justRead = null; }
    current = d || null;
    if (rail) {
      Array.prototype.forEach.call(rail.querySelectorAll("a"), function (a) {
        a.classList.toggle("on", a.getAttribute("href") === "#" + id);
      });
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  // 주소가 바뀌면 전환과 함께 화면을 바꾼다. 이전과 다음 문서는 넘기는 방향으로 민다
  var current = null, justRead = null;
  var onHash = function () {
    var d = byId[location.hash.replace(/^#/, "")];
    var type = "";
    if (d && current) {
      var a = DOCS.indexOf(current), b = DOCS.indexOf(d), n = DOCS.length;
      type = b === (a + 1) % n ? "forward" : b === (a - 1 + n) % n ? "back" : b > a ? "forward" : "back";
    }
    B.swap(type, route);
  };
  B.arrows(function (step) {
    if (!current) return;
    var n = DOCS.length;
    location.hash = "#" + DOCS[(DOCS.indexOf(current) + step + n) % n].id;
  });

  if (rail) {
    rail.innerHTML = DOCS.map(function (d) {
      return '<li><a href="#' + d.id + '"><span>' + d.no + "</span>" + esc(d.title) + "</a></li>";
    }).join("");
  }
  window.addEventListener("hashchange", onHash);
  route();
})();
