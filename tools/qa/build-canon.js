// 독자용 설정집 정본(docs/source/reader-canon.json)에서 assets/js/characters.js 와 assets/js/quotes.js 를 만든다.
// 설정집의 문장은 고치지 않고 그대로 옮긴다. 이 파일이 하는 일은 칸 대응뿐이다.
//   프로필 목록: 소속·역할 → role, 고유능력 → ability, 능력 계열 → tags, 외형 → looks, 말투 → speech, 왕의 패시브 → passive
//   본문: 첫 문단 → summary, 나머지 문단 → story(설정집 순서대로), 마지막 인용문 → quote
//   순위(rank)는 소속·역할의 「랭킹 N위」에서 읽는다(「과거 랭킹」은 순위가 아니다). 관계 칸은 읽지 않는다.
// 손으로 정하는 값은 아래 표(주소 id, 꼬리표)뿐이다. 소속 분류는 장에서 정한다.
//   node tools/qa/parse-reader.js && node tools/qa/build-canon.js
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var ROOT = path.join(__dirname, "..", "..");
var SRC = path.join(ROOT, "docs", "source", "reader-canon.json");
var OUT = path.join(ROOT, "assets", "js", "characters.js");
var QUOTES = path.join(ROOT, "assets", "js", "quotes.js");

/* ───── 손으로 정하는 표 ───── */
// [이름, 주소 id, 꼬리표(순위가 없을 때 카드에 쓰는 말)] 이름이 바뀐 4명은 예전 주소를 그대로 쓴다.
var ROSTER = [
  ["레이나 드 로즈", "reina-de-rose"], ["강도윤", "kang-doyun"], ["신예린", "yu-haram"], ["오윤서", "oh-yunseo", "교관"],
  ["차예원", "cha-yuri", "연구"], ["강세아", "kang-sea"], ["문유나", "moon-bora"], ["메에", "mee"], ["서리안", "seo-rian"],
  ["이서현", "lee-seohyeon"], ["정하은", "jeong-haeun"], ["엘리제 드 아르망", "elise-de-armand"], ["이벨린 로제", "evelyn-rose", "성검"],
  ["김도아", "kim-doa"], ["유채린", "yu-chaerin"], ["윤다온", "yoon-majo"], ["천시온", "cheon-sion"], ["남세이", "nam-sei"],
  ["노아", "noah"], ["미즈노 사키", "mizuno-saki"], ["서나윤", "seo-nayun"], ["박시온", "park-sion"], ["도연화", "do-yeonhwa"],
  ["아델리아", "adelia", "사망"], ["최서란", "choi-seoran", "학장"], ["권지은", "kwon-jieun", "교관"],
  ["신유안", "shin-yuan", "말소"], ["류서경", "ryu-seogyeong", "전술"], ["강태오", "kang-taeo", "감독"], ["오필리아 진", "ophelia-jin", "외부"],
  ["셀레스티스", "celestis", "왕"], ["아르벨", "arbel", "1좌"], ["메르칸", "merkan", "2좌"], ["시트리엘", "sitriel", "3좌"],
  ["네이사", "neisa", "4좌"], ["오르감", "orgam", "5좌"], ["라그바르", "lagbar", "6좌"], ["네무리", "nemuri", "7좌"],
  ["레인 스타폴", "rain-starfall", "경계"], ["유다 이스타로드", "yuda-istarod", "경계"],
  ["이연하", "lee-yeonha", "연예"],
  ["강명주", "kang-myeongju", "기업"], ["윤세혁", "yoon-sehyeok", "기업"], ["빌리온", "billion", "기업"], ["장미령", "jang-miryeong", "기업"], ["최유진", "choi-yujin", "기업"],
  ["한태건", "han-taegeon", "용병"], ["백나리", "baek-nari", "용병"], ["진서윤", "jin-seoyun", "용병"],
];
// 소속 분류는 설정집의 장에서 정한다.
var FACTION = { 2: "academy", 3: "villain", 4: "throne", 5: "border", 6: "border", 7: "border", 8: "border" };
// 입장 연출에 쓰는 인물(설정집의 대표 대사가 있는 인물)
var QUOTE_IDS = ["jeong-haeun", "kang-doyun", "choi-seoran", "oh-yunseo"];

/* ───── 읽기 ───── */
var book = JSON.parse(fs.readFileSync(SRC, "utf8"));
var chars = [];
var chTable = {}; // 장의 명단 표에서 읽은 소속·역할 칸(이름 → 칸)
book.chapters.forEach(function (ch) {
  ch.characters.forEach(function (c) { c.chapterTitle = ch.title; chars.push(c); });
  var rows = (ch.table ? ch.table.rows : []).concat([].concat.apply([], ch.sections.map(function (s) { return s.table ? s.table.rows : []; })));
  rows.forEach(function (r) { chTable[r[0]] = r[2]; });
});

var rosterBy = {};
ROSTER.forEach(function (r) { rosterBy[r[0]] = r; });
chars.forEach(function (c) { if (!rosterBy[c.name]) throw new Error("명단 표에 없는 인물: " + c.name); });
ROSTER.forEach(function (r) { if (!chars.some(function (c) { return c.name === r[0]; })) throw new Error("설정집에 없는 인물: " + r[0]); });

// 예전 파일에서 손으로 붙인 값(고유색, 그림)만 이어받는다
var old = (function () {
  var sb = { window: {} };
  try { vm.runInNewContext(fs.readFileSync(OUT, "utf8"), sb); } catch (e) { return {}; }
  var o = {};
  (sb.window.CHARACTERS || []).forEach(function (c) { o[c.id] = c; });
  return o;
})();

var prof = function (c, key) { var p = c.profile.filter(function (x) { return x.key === key; })[0]; return p ? p.value : null; };

var people = chars.map(function (c, i) {
  var r = rosterBy[c.name];
  var role = prof(c, "소속·역할");
  var rk = role.match(/(과거 )?(?:[가-힣]+ )?랭킹 (\d+)위/);
  var rank = rk && !rk[1] ? +rk[2] : null;
  var out = { id: r[1], no: i + 1, name: c.name, alias: c.alias, role: role, faction: FACTION[c.chapter], rank: null, badge: r[2] || null };
  if (rank == null && !rk) {
    // 소속·역할에 순위가 없으면 첫 문단 맨 앞에 적힌 본인 순위를 읽는다
    var m = (c.paragraphs[0].text.match(/^[^.,]{0,30}?랭킹 (\d+)위/) || [])[1];
    if (m) rank = +m;
  }
  out.rank = rank;
  out.chapter = c.chapterTitle; // 수록 장 (설정집의 장 제목)
  // 표제 꼬리(「이름 · 꼬리」의 꼬리)가 활동명도 소속·역할도 아니면 그대로 싣는다
  if (c.title && c.title !== c.alias && role.indexOf(c.title) < 0) out.epithet = c.title;
  // 장 머리 명단 표의 소속·역할 칸이 인물 프로필의 소속·역할과 다르면 그대로 싣는다
  if (chTable[c.name] && chTable[c.name] !== role) out.listRole = chTable[c.name];
  if (rank == null && !out.badge) throw new Error(c.name + ": 순위도 꼬리표도 없음");
  var tags = prof(c, "능력 계열");
  out.tags = tags ? tags.split(/,\s*/) : [];
  out.summary = c.paragraphs[0].text;
  out.story = c.paragraphs.slice(1).map(function (p) { return p.text; });
  if (c.quote) out.quote = c.quote.replace(/^"|"$/g, "");
  var ab = prof(c, "고유능력");
  if (ab) {
    var m2 = ab.match(/^「(.+?)」 — ([\s\S]*)$/);
    if (!m2) throw new Error(c.name + ": 고유능력 형식을 읽지 못함");
    out.ability = { name: m2[1], text: m2[2] };
  }
  c.profile.forEach(function (p) {
    var pm = p.key.match(/^왕의 패시브 — (.+)$/);
    if (pm) out.passive = { name: pm[1], text: p.value };
  });
  var looks = prof(c, "외형"); if (looks && looks !== "-") out.looks = looks;
  var speech = prof(c, "말투"); if (speech) out.speech = speech;
  var o = old[out.id];
  if (o) ["color", "image", "imageFocus", "emotes"].forEach(function (k) { if (o[k] != null) out[k] = o[k]; });
  return out;
});

/* ───── 쓰기 ───── */
var head = [
  "// 인물 " + people.length + "인 데이터. 이 파일이 사이트의 인물 정본이다.",
  "// 원문은 docs/source/reader-settings.md(독자용 설정집)이고, docs/source/reader-canon.json 을 거쳐 tools/qa/build-canon.js 가 만든다. 손으로 고치지 않는다.",
  "// 문장은 설정집 그대로다. 칸: role 소속·역할, tags 능력 계열, ability 고유능력(name, text), passive 왕의 패시브(칠좌),",
  "//   chapter 수록 장 제목, epithet 표제 꼬리, listRole 장 머리 명단 표의 소속·역할(프로필과 다를 때만),",
  "//   looks 외형, speech 말투, summary 본문 첫 문단, story 나머지 문단(설정집 순서, 문단 안의 줄바꿈은 \\n), quote 대표 대사.",
  "// 관계 장과 인물별 관계 칸은 싣지 않는다.",
  "// color 는 인물 고유색, image 는 평상시 표정 그림 경로, emotes 는 표정 그림, imageFocus 는 목록 카드의 사진 맞춤값이다.",
  "// 표정·기술 그림 규격: 가로 3:2(권장 1536x1024), 글자 없음. 목록 카드의 작은 사진은 세로 칸이라 얼굴을 그림 가운데 절반 안에 둔다.",
  "window.CHARACTERS = " + JSON.stringify(people, null, 1) + ";",
  "",
].join("\n");
fs.writeFileSync(OUT, head);

// 입장 연출 대사: 설정집의 대표 대사를 그대로 쓰고, 두 줄로 나눌 때는 공백 하나를 줄바꿈으로 바꾼다
var byId = {}; people.forEach(function (c) { byId[c.id] = c; });
var lineOf = function (q) {
  if (q.length <= 24) return ["“" + q + "”"];
  var mid = Math.floor(q.length / 2), best = -1;
  // 문장부호 뒤의 공백을 우선하고, 없으면 가운데에 가장 가까운 공백에서 나눈다
  for (var pass = 0; pass < 2 && best < 0; pass++) {
    for (var k = 0; k < q.length; k++) {
      if (q.charAt(k) !== " " || (pass === 0 && !/[.?!,…]/.test(q.charAt(k - 1)))) continue;
      if (best < 0 || Math.abs(k - mid) < Math.abs(best - mid)) best = k;
    }
  }
  return best < 0 ? ["“" + q + "”"] : ["“" + q.slice(0, best), q.slice(best + 1) + "”"];
};
var qs = QUOTE_IDS.map(function (id, n) {
  var c = byId[id];
  if (!c || !c.quote) throw new Error("입장 대사가 없는 인물: " + id);
  return "  { id: " + JSON.stringify(id) + ", name: " + JSON.stringify(c.name) + ", alias: " + JSON.stringify(c.alias) + (n === 0 ? ", first: true" : "") + ", source: \"canon\", lines: " + JSON.stringify(lineOf(c.quote)) + " },";
});
var qOld = fs.readFileSync(QUOTES, "utf8");
var qHead = qOld.slice(0, qOld.indexOf("window.QUOTES"));
qHead = qHead.replace(/모두 [^\n]*대표 대사다\./, "모두 독자용 설정집(docs/source/reader-settings.md)의 대표 대사다.");
fs.writeFileSync(QUOTES, qHead + "window.QUOTES = [\n" + qs.join("\n") + "\n];\n");

var f = {}; people.forEach(function (c) { f[c.faction] = (f[c.faction] || 0) + 1; });
console.log("인물 " + people.length + "인 " + JSON.stringify(f) + ", 순위 있는 인물 " + people.filter(function (c) { return c.rank != null; }).length + "인");
