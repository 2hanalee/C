// 독자용 설정집 정본(docs/source/reader-canon.json)에서 세계관·연표 데이터와 메인 화면의 목록을 만든다.
//   assets/js/world.js, assets/js/timeline.js 를 새로 쓰고, index.html 의 표시된 구간(@board, @seats, @counts)을 채운다.
// 문장은 설정집 그대로 옮긴다. 바꾸는 것은 마크다운 굵은 글씨 표시(**)를 빼는 것과 문단 안의 줄을 문단으로 나누는 것뿐이다.
// 제9장과 「칠좌 사이의 관계」는 정본에 없으므로 여기에도 없다.
//   node tools/qa/parse-reader.js && node tools/qa/build-canon.js && node tools/qa/build-site.js
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var split = require("./past-split.js");

var ROOT = path.join(__dirname, "..", "..");
var book = JSON.parse(fs.readFileSync(path.join(ROOT, "docs", "source", "reader-canon.json"), "utf8"));
var sb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "assets", "js", "characters.js"), "utf8"), sb);
var CH = sb.window.CHARACTERS;
var chById = {}; CH.forEach(function (c) { chById[c.id] = c; });

var unbold = function (s) { return String(s).replace(/\*\*/g, ""); };
var chapter = function (no) { return book.chapters.filter(function (c) { return c.no === no; })[0]; };
var section = function (no, title) {
  var s = chapter(no).sections.filter(function (x) { return x.kind === "section" && x.title === title; })[0];
  if (!s) throw new Error("절이 없음: 제" + no + "장 " + title);
  return s;
};
var paras = function (s) { // 문단 안의 줄은 문단으로 나눈다
  var out = [];
  s.blocks.filter(function (b) { return b.type === "p"; }).forEach(function (b) { b.text.split("\n").forEach(function (t) { out.push(unbold(t)); }); });
  return out;
};
var bullets = function (s) {
  return s.blocks.filter(function (b) { return b.type === "bullet"; }).map(function (b) { return { l: unbold(b.key), t: unbold(b.text) }; });
};
var nums = function (s) {
  return s.blocks.filter(function (b) { return b.type === "num"; }).map(function (b) { return { l: b.label ? unbold(b.label) : null, t: unbold(b.text) }; });
};
var tableOf = function (t) { return { head: t.head.slice(), rows: t.rows.map(function (r) { return r.map(unbold); }) }; };

// 설정집 전체의 문장 목록(문장 찾기용). 인물 문단과 세계 절을 모두 넣는다.
var SENTENCES = [];
var addText = function (t) { unbold(t).split("\n").forEach(function (line) { if (line) split(line).forEach(function (x) { SENTENCES.push(x); }); }); };
book.chapters.forEach(function (ch) {
  ch.sections.forEach(function (s) {
    if (s.kind === "character") { s.paragraphs.forEach(function (p) { addText(p.text); }); return; }
    s.blocks.forEach(function (b) { if (b.text) addText(b.text); });
  });
});
var sentenceWith = function (key) {
  var hit = SENTENCES.filter(function (t) { return t.indexOf(key) !== -1; });
  if (!hit.length) throw new Error("문장을 찾지 못함: " + key);
  return hit[0];
};
var firstSentence = function (t) { return split(t.split("\n")[0])[0]; };

// 본문에 이름이나 활동명이 나오는 인물(고유 이름만)
var mentioned = function (texts) {
  var all = texts.join("\n");
  return CH.filter(function (c) { return all.indexOf(c.name) !== -1 || (c.alias && c.alias.length >= 4 && all.indexOf(c.alias) !== -1); }).map(function (c) { return c.id; });
};
var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };
var textsOf = function (body) {
  var out = [];
  body.forEach(function (b) {
    (b.p || []).forEach(function (t) { out.push(t); });
    (b.items || []).forEach(function (i) { out.push((i.l || "") + " " + i.t); });
    (b.after || []).forEach(function (t) { out.push(typeof t === "string" ? t : t.t); });
    if (b.table) b.table.rows.forEach(function (r) { out.push(r.join(" ")); });
  });
  return out;
};

/* ───── 세계관 문서 ───── */
var DOCS = [];
var doc = function (id, title, body, extraPeople, lead, places) {
  var texts = textsOf(body);
  var d = {
    id: id, no: (DOCS.length + 1 < 10 ? "0" : "") + (DOCS.length + 1), title: title,
    lead: lead || firstSentence(texts[0]),
    body: body,
    people: uniq((extraPeople || []).concat(mentioned(texts))), places: places || [],
    internal: [], secret: [],
  };
  DOCS.push(d);
  return d;
};

// 01 하란 아카데미와 랭킹
var rankRules = section(1, "랭킹 제도의 세부 규칙");
var rb = bullets(rankRules), rp = paras(rankRules);
var isTier = function (b) { return /위$/.test(b.l); };
var tiers = rb.filter(isTier), rules = rb.filter(function (b) { return !isTier(b) && b.l !== "공석의 의미"; });
var vacancy = rb.filter(function (b) { return b.l === "공석의 의미"; });
doc("academy", "하란 아카데미와 랭킹", [
  { h: "마법소녀와 하란 아카데미", p: paras(section(1, "마법소녀와 하란 아카데미")) },
  { h: "랭킹 제도의 세부 규칙", p: [rp[0]], items: rules, table: { head: ["등수", "대우"], rows: tiers.map(function (b) { return [b.l, b.t]; }) }, after: vacancy.concat(rp.slice(1)) },
], ["choi-seoran", "kwon-jieun"]);

// 02 연표
var chron = nums(section(1, "연표"));
doc("chronicle", "연표", [
  { h: "연표", p: paras(section(1, "연표")), items: chron },
], []);

// 03 타락 마법소녀
var fall = section(1, "타락 마법소녀");
doc("fallen", "타락 마법소녀", [{ h: "타락 마법소녀", p: paras(fall), items: bullets(fall) }], []);

// 04 칠왕정과 칠좌
var rules7 = nums(section(4, "칠좌의 규칙"));
doc("throne", "칠왕정과 칠좌", [
  { h: "칠왕정과 칠좌", p: paras(section(1, "칠왕정과 칠좌")) },
  { h: "칠좌의 규칙", items: rules7, ordered: true },
  { seats: true },
], ["celestis", "arbel", "merkan", "sitriel", "neisa", "orgam", "lagbar", "nemuri"]);

// 05 세계관 핵심 갈등
doc("conflict", "세계관 핵심 갈등", [{ h: "세계관 핵심 갈등", items: nums(section(1, "세계관 핵심 갈등")) }], []);
DOCS[DOCS.length - 1].lead = nums(section(1, "세계관 핵심 갈등"))[0].t.split(/(?<=[.?!]) /)[0];

// 06 경계인
var ch5 = chapter(5);
doc("border", "경계인", [{ h: "경계인", table: tableOf(ch5.table) }], ["rain-starfall", "yuda-istarod"], "제5장 경계인");

// 07 마법소녀 아이돌 그룹
var idol = section(6, "마법소녀 아이돌 그룹");
// 절 머리의 「- **소속**: …」 목록은 profile 로 들어 있다(문단보다 앞이라서). 문단 뒤의 목록(bullets)과 함께 싣는다.
var profItems = function (s) { return s.profile.map(function (x) { return { l: unbold(x.key), t: unbold(x.value) }; }); };
doc("idol", "마법소녀 아이돌 그룹", [{ h: "마법소녀 아이돌 그룹", items: profItems(idol).concat(bullets(idol)), p: paras(idol) }], []);

// 08 기업 연합
var corp = section(7, "기업 연합이란");
doc("consortium", "기업 연합", [
  { h: "기업 연합이란", p: paras(corp) },
  { h: "기업 연합의 인물", table: tableOf(corp.table) },
], []);

// 09 용병
var ch8 = chapter(8);
var ch8Id = function (name) { return CH.filter(function (c) { return c.name === name; })[0].id; };
// 제8장은 명단 표 뒤에 용병 세 명의 프로필과 이야기가 이어진다. 문서 안에서 인물 기록을 그대로 펼쳐 보인다(chars 구획).
doc("mercenary", "용병", [
  { h: "용병", table: tableOf(ch8.table) },
  { chars: ch8.characters.map(function (c) { return chById[ch8Id(c.name)].id; }) },
], ["han-taegeon", "baek-nari", "jin-seoyun"], "제8장 용병");

// 문서가 담은 설정집의 장 제목(문서 머리에 보인다)
var DOC_CHAPTERS = { academy: [1], chronicle: [1], fallen: [1], throne: [1, 4], conflict: [1], border: [5], idol: [6], consortium: [7], mercenary: [8] };
DOCS.forEach(function (d) { d.chapters = (DOC_CHAPTERS[d.id] || []).map(function (n) { return chapter(n).title; }); });

// 용어 설명. 정의는 설정집의 문장 그대로다. [용어, 문서, 문장에 들어 있는 말]
var itemText = function (doc, label) {
  var out = null;
  DOCS.filter(function (d) { return d.id === doc; })[0].body.forEach(function (b) {
    (b.items || []).concat(b.after || []).forEach(function (i) { if (typeof i !== "string" && i.l === label) out = i.t; });
  });
  if (!out) throw new Error("항목 없음 " + label);
  return out;
};
var TERMS = [
  ["하란 아카데미", "academy", sentenceWith("하란 아카데미는 인천에 있는")],
  ["랭킹", "academy", sentenceWith("랭킹은 매월 갱신되며")],
  ["도전전", "academy", itemText("academy", "도전전")],
  ["상위권 심사", "academy", itemText("academy", "상위권 심사")],
  ["사건 동결", "academy", itemText("academy", "사건 동결")],
  ["공석", "academy", split(itemText("academy", "공석의 의미"))[0]],
  ["학생위원회", "academy", itemText("academy", "상위권 심사")],
  ["감독부", "academy", itemText("academy", "상위권 심사")],
  ["타락 마법소녀", "fallen", sentenceWith("라고 부른다.")],
  ["칠왕정", "throne", sentenceWith("이계 침략 조직의 정식 명칭은")],
  ["칠좌", "throne", sentenceWith("이계의 왕은 강력한 이계인들을")],
  ["왕의 패시브", "throne", sentenceWith("왕에게서 죄악에 대응하는 패시브를 부여받는다")],
  ["부관", "throne", sentenceWith("각 좌는 직접 거느리는 부관을")],
  ["역천의 군주", "throne", sentenceWith("그를 '역천의 군주'라 부르지요")],
  ["경계인", "border", sentenceWith("어느 편에도 서지 않는 '경계인'")],
  ["기업 연합", "consortium", firstSentence(corp.blocks.filter(function (b) { return b.type === "p"; })[0].text)],
  ["인공 전투력 프로젝트", "consortium", sentenceWith("'인공 전투력 프로젝트'를 공동 추진")],
].map(function (t) { return { term: t[0], doc: t[1], def: t[2] }; });
// 정의가 긴 항목은 용어 창에서 읽기 어려우므로 그대로 두되, 상위권 심사처럼 두 문장인 것은 문서에서 읽게 한다

var SEATS = CH.filter(function (c) { return c.faction === "throne" && /^\d좌$/.test(c.badge); }).map(function (c) {
  return { seat: +c.badge[0], id: c.id, sin: c.role.match(/제\d좌 (\S+)$/)[1] };
});

var js = function (v) { return JSON.stringify(v, null, 1); };
fs.writeFileSync(path.join(ROOT, "assets", "js", "world.js"), [
  "// 세계관 문서 " + DOCS.length + "건. 이 파일은 tools/qa/build-site.js 가 독자용 설정집(docs/source/reader-settings.md)에서 만든다. 손으로 고치지 않는다.",
  "// 문장은 설정집 그대로다(마크다운 굵은 글씨 표시만 뺐다). 관계를 다루는 장과 절은 싣지 않는다.",
  "// body 구획: { seats: true } 칠좌 일람, 그 밖에는 { h, p?, items?, table?, after? }, { chars: [인물 id] } 는 인물 기록을 문서 안에 펼친다. chapters 는 문서가 담은 장 제목.",
  "//   items 는 { l, t } 목록(l 은 굵은 말머리, 없을 수 있다), table 은 { head, rows }, ordered 가 true 면 번호 목록이다.",
  "window.WORLD = " + js(DOCS) + ";",
  "",
  "// 설정집의 책 제목과 머리말(세계관 목록 머리에 보인다).",
  "window.BOOK = " + js({ title: book.title, preface: book.intro[0].text }) + ";",
  "",
  "// 칠좌 일람. 고유능력과 왕의 패시브 이름은 인물 기록에서 읽어 온다.",
  "window.SEATS = " + js(SEATS) + ";",
  "",
  "// 용어 설명 창에 쓰는 말. def 는 설정집의 문장이고, doc 은 더 읽을 문서의 id 다.",
  "window.TERMS = " + js(TERMS) + ";",
  "",
].join("\n"));

/* ───── 연표와 지도 ───── */
var ERAS = chron.map(function (it, i) {
  var m = it.l.match(/^(.+?) \((.+)\)$/);
  if (!m) throw new Error("연표 항목 형식: " + it.l);
  return { id: "e" + (i + 1), title: m[1], events: [{ when: m[2], title: m[1], level: 0, text: it.t, people: mentioned([it.t]), topic: "chronicle" }] };
});
var PLACES = [{
  id: "academy", name: "하란 아카데미", x: 52, y: 50, note: "인천",
  text: sentenceWith("하란 아카데미는 인천에 있는"), people: ["choi-seoran", "kwon-jieun", "ryu-seogyeong", "kang-taeo"], topic: "academy",
}];
fs.writeFileSync(path.join(ROOT, "assets", "js", "timeline.js"), [
  "// 연표와 지도 데이터. 이 파일은 tools/qa/build-site.js 가 독자용 설정집의 「연표」에서 만든다. 손으로 고치지 않는다.",
  "// 연표에는 설정집의 네 시기를 그대로 싣는다. when 은 설정집이 적은 대략적인 거리(현재 기준)다.",
  "window.ERAS = " + js(ERAS) + ";",
  "",
  "// 장소. id 는 주소(timeline.html#id)로 쓰이므로 이름이 바뀌어도 그대로 둔다.",
  "window.PLACES = " + js(PLACES) + ";",
  "",
].join("\n"));

/* ───── 메인 화면 ───── */
var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
var ARROW = '<svg class="go-ico" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 7h9M8 3.5 11.5 7 8 10.5"/></svg>';
var fill = function (html, name, inner) {
  var a = "<!--@" + name + "-->", b = "<!--/@" + name + "-->";
  var i = html.indexOf(a), j = html.indexOf(b);
  if (i < 0 || j < 0) throw new Error("index.html 에 표시가 없음: " + name);
  return html.slice(0, i + a.length) + inner + html.slice(j);
};
var idx = path.join(ROOT, "index.html");
var html = fs.readFileSync(idx, "utf8");

// 순위표: 12위까지와 공석(3, 5, 10위). 공석은 설정집의 「공석의 의미」에 적힌 세 자리다.
var VOIDS = [{ rank: 3, struck: true, note: "삭제" }, { rank: 5, name: "공석", note: "사망" }, { rank: 10, name: "공석", note: "실종" }];
var rows = CH.filter(function (c) { return c.rank != null && c.rank >= 1 && c.rank <= 12; }).map(function (c) {
  return { key: c.rank, html: '          <li><a class="row" href="characters.html#' + c.id + '"><span class="rk">' + c.rank + '</span><span class="who"><b>' + esc(c.name) + "</b><span>" + esc(c.alias || "") + '</span></span><span class="st"><span>' + esc(c.ability ? c.ability.name : "") + "</span></span>" + ARROW + "</a></li>" };
}).concat(VOIDS.map(function (v) {
  return { key: v.rank, html: '          <li class="void"><span class="row"><span class="rk">' + v.rank + '</span><span class="who">' + (v.struck ? '<i class="struck" role="img" aria-label="기록 삭제"></i>' : "<b>" + v.name + "</b>") + '</span><span class="st"><span>' + v.note + "</span></span></span></li>" };
}));
rows.sort(function (a, b) { return a.key - b.key; });
html = fill(html, "board", "\n" + rows.map(function (r) { return r.html; }).join("\n") + "\n        ");

// 칠좌
var king = chById.celestis;
var kingLine = firstSentence(king.looks);
var seatLis = SEATS.map(function (s) {
  var c = chById[s.id];
  return '        <li><a class="seat" href="characters.html#' + c.id + '"><span class="plaque"><img src="assets/img/emblems/seat-' + c.id + '.webp" alt="" width="512" height="512" loading="lazy"></span><span class="seat-no">제' + s.seat + "좌</span><b>" + esc(c.name) + "</b><span>" + esc(s.sin) + "의 자리, " + esc(c.ability.name) + '</span><span class="go">기록 열람' + ARROW + "</span></a></li>";
});
html = fill(html, "seats", "\n" +
  '        <li class="king"><a class="seat" href="characters.html#celestis"><span class="plaque king-plaque"><img src="assets/img/emblems/celestis.webp" alt="" width="512" height="512" loading="lazy"></span><span class="king-text"><span class="seat-no">이계의 왕</span><b>' + esc(king.name) + "</b><span>" + esc(kingLine) + '</span><span class="go">기록 열람' + ARROW + "</span></span></a></li>\n" +
  seatLis.join("\n") + "\n      ");

// 세계관 네 장면. 문장은 설정집 그대로다.
var scenes = [
  ["기관", "하란 아카데미", sentenceWith("하란 아카데미는 인천에 있는")],
  ["제도", "랭킹", sentenceWith("랭킹은 매월 갱신되며")],
  ["침략", "칠왕정", sentenceWith("이계 침략 조직의 정식 명칭은")],
  ["공석", "비어 있는 자리", sentenceWith("과거 기록에서 3위는")],
];
html = fill(html, "scenes", "\n" + scenes.map(function (s, i) {
  return "        <li" + (i === 3 ? ' class="now"' : "") + '>\n          <span class="when">' + s[0] + "</span>\n          <div><h3>" + s[1] + '</h3><p data-mark>' + esc(s[2]) + "</p></div>\n        </li>";
}).join("\n") + "\n      ");

// 인물 수와 분류별 인원
var f = {}; CH.forEach(function (c) { f[c.faction] = (f[c.faction] || 0) + 1; });
html = fill(html, "counts", "하란 아카데미 " + f.academy + "인, 아카데미의 그림자 " + f.villain + "인, 칠왕정 " + f.throne + "인, 그리고 경계인과 연예계, 기업 연합, 용병 " + f.border + "인이 등록되어 있습니다.");

// 대표 인물 대체 문장(스크립트가 없을 때 보이는 사본)
var rn = chById["reina-de-rose"];
html = fill(html, "fig-sub", esc([rn.alias, rn.role.split(" / ")[1]].filter(Boolean).join(", ")));
html = fill(html, "fig-tags", rn.tags.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join(""));
html = fill(html, "fig-lead", esc(firstSentence(rn.summary)));
html = fill(html, "fig-ab-name", esc(rn.ability.name));
html = fill(html, "fig-ab-text", esc(rn.ability.text));
fs.writeFileSync(idx, html);

console.log("세계관 문서 " + DOCS.length + "건, 용어 " + TERMS.length + "개, 연표 " + ERAS.length + "시기, 칠좌 " + SEATS.length + "자리, 인원 " + JSON.stringify(f));
