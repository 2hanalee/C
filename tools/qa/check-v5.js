// 독자용 설정집 적용 검사 (v5). 실패가 있으면 종료 코드 1.
//   node tools/qa/check-v5.js            전체(Playwright 포함)
//   node tools/qa/check-v5.js --no-browser   1~5와 문법 검사만
// 설정집(docs/source/reader-settings.md)을 정본 JSON 이 아니라 원문 그대로 읽어 비교한다.
// 원문에 대한 정규화는 마크다운 굵은 글씨 표시(**)를 빼는 것 하나뿐이다.
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var cp = require("child_process");

var ROOT = path.join(__dirname, "..", "..");
var rd = function (f) { return fs.readFileSync(path.join(ROOT, f), "utf8"); };
var fails = [], notes = [];
var fail = function (m) { fails.push(m); };
var report = function (title, list, max) {
  if (!list.length) { console.log("  [통과] " + title); return; }
  console.log("  [실패] " + title + " (" + list.length + "건)");
  list.slice(0, max || 12).forEach(function (m) { console.log("      - " + m); });
  if (list.length > (max || 12)) console.log("      ... 외 " + (list.length - (max || 12)) + "건");
  list.forEach(function (m) { fails.push(title + ": " + m); });
};

/* ───── 원문 읽기 ───── */
var RAW = rd("docs/source/reader-settings.md");
var BOOK = RAW.replace(/\*\*/g, "");
var lines = RAW.split("\n");
var ch9 = lines.findIndex(function (l) { return /^# 제9장/.test(l); });
var bookChars = []; // { name, tail, role, alias(표), looks, ability, first }
var tables = {};
lines.forEach(function (l) {
  var m = l.match(/^\| ([^|]+?) \| ([^|]+?) \| ([^|]+?) \|$/);
  if (m && m[1] !== "이름" && !/^-+$/.test(m[1])) tables[m[1]] = m[2] === "—" ? null : m[2];
});
for (var i = 0; i < (ch9 < 0 ? lines.length : ch9); i++) {
  var h = lines[i].match(/^## (.+)$/);
  if (!h) continue;
  var j = i + 1, role = null, looks = null, ability = null, body = [];
  while (j < lines.length && !/^#{1,2} /.test(lines[j])) {
    var b;
    if ((b = lines[j].match(/^- \*\*소속·역할\*\*: (.*)$/))) role = b[1];
    else if ((b = lines[j].match(/^- \*\*외형\*\*: (.*)$/))) looks = b[1];
    else if ((b = lines[j].match(/^- \*\*고유능력\*\*: (.*)$/))) ability = b[1];
    else if (lines[j] && !/^[-|>#]/.test(lines[j]) && lines[j] !== "---" && !/^\d+\. /.test(lines[j])) body.push(lines[j]);
    j++;
  }
  if (role == null) continue;
  var parts = h[1].split(" · ");
  bookChars.push({ name: parts[0], tail: parts[1] || null, role: role, looks: looks, ability: ability, first: body[0] || "" });
}
bookChars.forEach(function (c) {
  c.alias = c.name in tables ? tables[c.name] : c.tail;
  var rk = c.role.match(/(과거 )?(?:[가-힣]+ )?랭킹 (\d+)위/);
  c.rank = rk && !rk[1] ? +rk[2] : null;
  if (!rk) { var f = c.first.match(/^[^.,]{0,30}?랭킹 (\d+)위/); if (f) c.rank = +f[1]; }
  var hm = (c.looks || "").match(/(\d{2,3})cm/); c.height = hm ? hm[1] : null;
  var am = (c.ability || "").match(/^「(.+?)」/); c.abName = am ? am[1] : null;
});

/* ───── 사이트 데이터 ───── */
var load = function (f, key) { var sb = { window: {} }; vm.runInNewContext(rd(f), sb); return sb.window[key]; };
var CH = load("assets/js/characters.js", "CHARACTERS");
var WORLD = load("assets/js/world.js", "WORLD"), TERMS = load("assets/js/world.js", "TERMS"), SEATS = load("assets/js/world.js", "SEATS");
var ERAS = load("assets/js/timeline.js", "ERAS"), PLACES = load("assets/js/timeline.js", "PLACES");
var QUOTES = load("assets/js/quotes.js", "QUOTES");
var un = function (s) { return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&"); };
var heightOf = function (c) { var m = (c.looks || "").match(/(\d{2,3})cm/); return m ? m[1] : null; };

console.log("설정집 인물 " + bookChars.length + "인, 사이트 인물 " + CH.length + "인");

/* 1) 인물 목록 */
(function () {
  var a = bookChars.map(function (c) { return c.name; }), b = CH.map(function (c) { return c.name; });
  var e = [];
  a.forEach(function (n) { if (b.indexOf(n) < 0) e.push("설정집에만 있음: " + n); });
  b.forEach(function (n) { if (a.indexOf(n) < 0) e.push("사이트에만 있음: " + n); });
  if (b.length !== new Set(b).size) e.push("사이트에 이름이 겹치는 인물이 있음");
  if (new Set(CH.map(function (c) { return c.id; })).size !== CH.length) e.push("주소(id)가 겹침");
  report("1) 설정집 인물과 사이트 인물이 서로 같다", e);
})();

/* 2) 활동명·순위·키·능력명 */
(function () {
  var e = [], by = {}; CH.forEach(function (c) { by[c.name] = c; });
  bookChars.forEach(function (b) {
    var s = by[b.name]; if (!s) return;
    if ((s.alias || null) !== (b.alias || null)) e.push(b.name + " 활동명 " + s.alias + " ≠ " + b.alias);
    if ((s.rank == null ? null : s.rank) !== b.rank) e.push(b.name + " 순위 " + s.rank + " ≠ " + b.rank);
    if (heightOf(s) !== b.height) e.push(b.name + " 키 " + heightOf(s) + " ≠ " + b.height);
    if ((s.ability ? s.ability.name : null) !== b.abName) e.push(b.name + " 능력명 " + (s.ability && s.ability.name) + " ≠ " + b.abName);
    if (s.role !== b.role.replace(/\*\*/g, "")) e.push(b.name + " 소속·역할이 다름");
  });
  var rk = CH.filter(function (c) { return c.rank != null; }).map(function (c) { return c.rank; });
  if (rk.length !== new Set(rk).size) e.push("순위가 겹침");
  report("2) 인물마다 활동명·순위·키·능력명이 설정집과 같다", e);
})();

/* 3) 문장은 설정집의 부분 문자열 */
var scanned = 0, bad = [];
var inBook = function (where, t) {
  if (t == null || t === "") return;
  scanned++;
  if (BOOK.indexOf(String(t)) < 0) bad.push(where + ": " + String(t).slice(0, 50).replace(/\n/g, "↵"));
};
CH.forEach(function (c) {
  var w = "인물 " + c.name;
  inBook(w + " 소속·역할", c.role); inBook(w + " 개요", c.summary);
  (c.story || []).forEach(function (t, i) { inBook(w + " 이야기 " + (i + 1), t); });
  inBook(w + " 대사", c.quote); inBook(w + " 외형", c.looks); inBook(w + " 말투", c.speech);
  if (c.ability) { inBook(w + " 능력명", c.ability.name); inBook(w + " 능력", c.ability.text); }
  if (c.passive) { inBook(w + " 패시브명", c.passive.name); inBook(w + " 패시브", c.passive.text); }
  (c.tags || []).forEach(function (t) { inBook(w + " 계열", t); });
});
WORLD.forEach(function (d) {
  var w = "문서 " + d.title;
  inBook(w + " 안내문", d.lead);
  d.body.forEach(function (b) {
    (b.p || []).forEach(function (t) { inBook(w + " 문단", t); });
    (b.items || []).forEach(function (it) { if (it.l) inBook(w + " 말머리", it.l); inBook(w + " 항목", it.t); });
    (b.after || []).forEach(function (t) { if (typeof t === "string") inBook(w + " 끝 문단", t); else { inBook(w + " 말머리", t.l); inBook(w + " 항목", t.t); } });
    if (b.table) { b.table.rows.forEach(function (r) { r.forEach(function (t) { inBook(w + " 표 칸", t); }); }); }
  });
});
TERMS.forEach(function (t) { inBook("용어 " + t.term, t.def); });
ERAS.forEach(function (e) { e.events.forEach(function (v) { inBook("연표 " + v.title, v.text); inBook("연표 시기", v.when); }); });
PLACES.forEach(function (p) { inBook("장소 " + p.name, p.text); });
QUOTES.forEach(function (q) { inBook("입장 대사 " + q.name, q.lines.join(" ").replace(/^“|”$/g, "")); });
var HTML = {};
["index.html", "characters.html", "world.html", "timeline.html", "webtoon.html"].forEach(function (f) { HTML[f] = rd(f); });
(HTML["index.html"].match(/<p data-mark>[^<]*<\/p>/g) || []).forEach(function (p) { inBook("메인 세계관 문장", un(p.replace(/<\/?p[^>]*>/g, ""))); });
["fig-lead", "fig-ab-text", "fig-ab-name"].forEach(function (k) {
  var m = HTML["index.html"].match(new RegExp("<!--@" + k + "-->([\\s\\S]*?)<!--/@" + k + "-->")); if (m) inBook("메인 " + k, un(m[1]));
});
(HTML["index.html"].match(/class="king-text">.*?<\/span><span>([^<]*)<\/span>/) || []).slice(1).forEach(function (t) { inBook("메인 왕 문장", un(t)); });
report("3) 사이트의 설정 문장이 모두 설정집 원문의 부분 문자열이다 (검사 " + scanned + "개)", bad, 20);

/* 3b) 전수 포함: 설정집의 모든 내용 줄이 사이트 데이터·HTML 어디엔가 그대로 있다 */
var coverage = (function () {
  // 사이트가 내보내는 글: assets/js 데이터 파일의 모든 문자열 + HTML 파일의 글(태그 제거, 문자 참조 복원)
  var corpus = [];
  var walkVal = function (v) {
    if (typeof v === "string") corpus.push(v);
    else if (Array.isArray(v)) v.forEach(walkVal);
    else if (v && typeof v === "object") Object.keys(v).forEach(function (k) { walkVal(v[k]); });
  };
  ["characters.js", "world.js", "timeline.js", "quotes.js", "webtoon.js"].forEach(function (f) {
    var sb = { window: {} };
    try { vm.runInNewContext(rd("assets/js/" + f), sb); } catch (x) { return; }
    walkVal(sb.window);
  });
  ["index.html", "characters.html", "world.html", "timeline.html", "webtoon.html"].forEach(function (f) {
    corpus.push(un(rd(f).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, "\n")));
  });
  var ws = function (t) { return t.replace(/\s+/g, " ").trim(); };
  var hay = ws(corpus.join("\n"));
  var hayNoQ = hay.replace(/[“”"]/g, "");
  var toc = lines.findIndex(function (l) { return /^## 목차/.test(l); }) + 1;
  var tocEnd = lines.findIndex(function (l, i) { return i + 1 > toc && /^# /.test(l); }) + 1;
  var r0 = lines.findIndex(function (l) { return /^## 칠좌 사이의 관계/.test(l); }) + 1;
  var r1 = r0; while (r1 <= lines.length && lines[r1 - 1] !== "---") r1++;
  var excluded = function (n) { // 1-based 줄 번호. 목차, 칠좌 사이의 관계 절(--- 까지), 제9장 이후
    return (n >= toc && n < tocEnd) || (n >= r0 && n <= r1) || (ch9 >= 0 && n >= ch9 + 1);
  };
  var misses = [], units = 0;
  var want = function (n, kind, t) {
    t = ws(String(t).replace(/\*\*/g, ""));
    if (!t) return;
    units++;
    if (hay.indexOf(t) < 0 && hayNoQ.indexOf(t.replace(/[“”"]/g, "")) < 0) misses.push({ line: n, kind: kind, text: t });
  };
  lines.forEach(function (raw, idx) {
    var n = idx + 1, l = raw.replace(/\s+$/, ""), m;
    if (excluded(n) || l === "" || l === "---") return;
    if ((m = l.match(/^# (.+)$/))) { want(n, "장 제목", m[1]); return; }
    if ((m = l.match(/^## (.+)$/))) {
      var parts = m[1].split(" · ");
      if (parts.length > 1 && hay.indexOf(ws(m[1])) < 0) parts.forEach(function (p) { want(n, "소제목", p); }); else want(n, "소제목", m[1]);
      return;
    }
    if (l.charAt(0) === "|") {
      var row = l.replace(/^\|\s*/, "").replace(/\s*\|$/, "").split(/\s*\|\s*/);
      if (/^-+$/.test(row[0])) return;
      row.forEach(function (c) { if (c !== "—") want(n, "표 칸", c); });
      return;
    }
    if ((m = l.match(/^> (.*)$/))) { want(n, "인용", m[1]); return; }
    if ((m = l.match(/^- \*\*(.+?)\*\*: (.*)$/))) {
      var key = m[1], val = m[2];
      var std = ["소속·역할", "고유능력", "능력 계열", "외형", "말투"].indexOf(key) >= 0;
      var pk = key.match(/^왕의 패시브 — (.+)$/);
      if (pk) { want(n, "프로필 패시브명", pk[1]); want(n, "프로필 패시브", val); return; }
      if (!std) want(n, "항목 말머리", key);
      if (key === "고유능력") {
        var ab = val.match(/^「(.+?)」 — ([\s\S]*)$/);
        if (ab) { want(n, "고유능력명", ab[1]); want(n, "고유능력", ab[2]); return; }
      }
      if (key === "능력 계열") { val.split(/,\s*/).forEach(function (t) { want(n, "능력 계열", t); }); return; }
      if (key === "외형" && val === "-") return;
      want(n, "프로필 " + key, val);
      return;
    }
    if ((m = l.match(/^(\d+)\. (.*)$/))) {
      var lab = m[2].match(/^\*\*(.+?)\*\*[:：]? ?(.*)$/);
      if (lab) { want(n, "번호 항목 말머리", lab[1]); want(n, "번호 항목", lab[2]); } else want(n, "번호 항목", m[2]);
      return;
    }
    want(n, "문단", l);
  });
  return { misses: misses, units: units };
})();
(function () {
  report("3b) 설정집의 모든 내용 줄이 사이트에 그대로 있다 (대조 " + coverage.units + "줄)",
    coverage.misses.map(function (m) { return "L" + m.line + " [" + m.kind + "] " + m.text.slice(0, 60); }), 80);
})();

/* 4) 제9장과 칠좌 사이의 관계 */
(function () {
  var e = [];
  var skipped = [];
  lines.slice(ch9).forEach(function (l) { skipped.push(l); });
  var s0 = lines.findIndex(function (l) { return /^## 칠좌 사이의 관계/.test(l); });
  for (var k = s0 + 1; k < lines.length && lines[k] !== "---"; k++) skipped.push(lines[k]);
  var sents = [];
  skipped.forEach(function (l) {
    l.replace(/\*\*/g, "").replace(/^\d+\. |^- /, "").split(/(?<=[.?!]['"”’]*) /).forEach(function (t) { t = t.replace(/^[^:]*: /, function (x) { return x.length < 14 ? "" : x; }).trim(); if (t.length >= 16) sents.push(t); });
  });
  var data = { "world.js": rd("assets/js/world.js"), "timeline.js": rd("assets/js/timeline.js"), "quotes.js": rd("assets/js/quotes.js"), "index.html": HTML["index.html"] };
  var jsonText = function (s) { return JSON.stringify(s).slice(1, -1); };
  var inChar = 0;
  sents.forEach(function (t) {
    Object.keys(data).forEach(function (f) { if (data[f].indexOf(t) >= 0 || data[f].indexOf(jsonText(t)) >= 0) e.push(f + "에 제9장·관계 문장이 있음: " + t.slice(0, 40)); });
    var cj = rd("assets/js/characters.js");
    if (cj.indexOf(jsonText(t)) >= 0) inChar++;
  });
  if (/"relations"|relations:/.test(rd("assets/js/characters.js"))) e.push("characters.js 에 relations 칸이 있음");
  ["얽힌 관계들", "칠좌 사이의 관계", "자리 사이의 긴장", "핵심 대립축"].forEach(function (t) {
    Object.keys(data).concat(["characters.js"]).forEach(function (f) { var src = f === "characters.js" ? rd("assets/js/characters.js") : data[f]; if (src.indexOf(t) >= 0) e.push(f + "에 「" + t + "」가 있음"); });
  });
  Object.keys(HTML).forEach(function (f) { if (/>관계<\/h2>|<h2>관계/.test(HTML[f])) e.push(f + "에 관계 구획이 있음"); });
  if (/relations|관계/.test(rd("assets/js/characters-page.js").replace(/설정집의|관계 칸은/g, ""))) notes.push("characters-page.js 에 「관계」 낱말이 남아 있는지 확인");
  report("4) 제9장·「칠좌 사이의 관계」 문장이 사이트 데이터(characters.js 제외)에 없다 (대조 문장 " + sents.length + "개)", e);
  if (inChar) notes.push("제9장·관계 문장 " + inChar + "개가 인물 본문 문단 안에도 같은 글자로 있음(인물 이야기로 허용)");
})();

/* 5) 옛 이름과 자리표시자 */
(function () {
  var e = [];
  var files = ["index.html", "characters.html", "world.html", "timeline.html", "webtoon.html"];
  fs.readdirSync(path.join(ROOT, "assets", "js")).forEach(function (f) { files.push("assets/js/" + f); });
  fs.readdirSync(path.join(ROOT, "assets", "css")).forEach(function (f) { files.push("assets/css/" + f); });
  var OLD = ["유하람", "차유리", "문보라", "윤마조", "이아름", "장유라", "민라희", "코멧 홈", "블랙 도메인"];
  var PLACE = ["견본", "자리입니다", "[확인"];
  files.forEach(function (f) {
    var t = rd(f);
    OLD.forEach(function (n) { if (t.indexOf(n) >= 0) e.push(f + " 에 「" + n + "」"); });
    PLACE.forEach(function (n) { if (t.indexOf(n) >= 0) e.push(f + " 에 자리표시자 「" + n + "」"); });
    var re = /베일/g, m;
    while ((m = re.exec(t))) { var ctx = t.slice(Math.max(0, m.index - 12), m.index + 12); if (BOOK.indexOf(ctx) < 0) e.push(f + " 에 설정집에 없는 「베일」 문맥: " + ctx.replace(/\n/g, " ")); }
  });
  CH.forEach(function (c) {
    if (c.name === "베일" || c.alias === "베일") e.push("인물 베일이 있음");
    if (["lee-areum", "jang-yura", "min-rahee"].indexOf(c.id) >= 0) e.push("지운 인물의 주소가 남음: " + c.id);
  });
  var walk = function (d) { fs.readdirSync(d, { withFileTypes: true }).forEach(function (x) { var p = path.join(d, x.name); if (x.isDirectory()) walk(p); else if (/lee-areum|jang-yura|min-rahee|areum|yura|rahee/.test(x.name)) e.push("지운 인물의 이미지 파일: " + path.relative(ROOT, p)); }); };
  walk(path.join(ROOT, "assets"));
  var cnt = {}; CH.forEach(function (c) { cnt[c.faction] = (cnt[c.faction] || 0) + 1; });
  var counts = HTML["index.html"].match(/<!--@counts-->([\s\S]*?)<!--/);
  var want = "하란 아카데미 " + cnt.academy + "인, 아카데미의 그림자 " + cnt.villain + "인, 칠왕정 " + cnt.throne + "인, 그리고 경계인과 연예계, 기업 연합, 용병 " + cnt.border + "인이 등록되어 있습니다.";
  if (!counts || counts[1] !== want) e.push("메인의 분류별 인원 문장이 명단과 다름");
  files.concat(["tools/qa/README.md"]).forEach(function (f) {
    (rd(f).match(/인물 (\d+)인|(\d+)인 모두|마법소녀 (\d+)인/g) || []).forEach(function (t) { var n = +t.match(/\d+/)[0]; if (n !== CH.length && !/README/.test(f)) e.push(f + " 의 인원수 「" + t + "」 ≠ " + CH.length); });
  });
  report("5) 옛 이름·지운 인물·자리표시자가 사이트 파일에 없고, 인원 합계가 명단과 같다", e);
})();

/* 6) 문법과 브라우저 */
(function () {
  var e = [];
  var js = [];
  var walk = function (d) { fs.readdirSync(d, { withFileTypes: true }).forEach(function (x) { if (x.name === "node_modules" || x.name === "raeon" || x.name === ".git") return; var p = path.join(d, x.name); if (x.isDirectory()) walk(p); else if (/\.js$/.test(x.name)) js.push(p); }); };
  walk(path.join(ROOT, "assets")); walk(path.join(ROOT, "tools"));
  js.forEach(function (f) { try { cp.execFileSync("node", ["--check", f], { stdio: "pipe" }); } catch (err) { e.push("문법 오류 " + path.relative(ROOT, f)); } });
  report("6a) 모든 JS 문법 검사 (" + js.length + "개)", e);
})();

var finish = function () {
  notes.forEach(function (n) { console.log("  [참고] " + n); });
  console.log(fails.length ? "\n실패 " + fails.length + "건" : "\n전체 통과");
  process.exit(fails.length ? 1 : 0);
};
if (process.argv.indexOf("--no-browser") >= 0) { finish(); return; }

(async function () {
  var port = 8793, base = "http://localhost:" + port + "/";
  var srv = cp.spawn("python3", ["-m", "http.server", String(port)], { cwd: ROOT, stdio: "ignore" });
  await new Promise(function (r) { setTimeout(r, 800); });
  var pw = require("playwright"), browser = await pw.chromium.launch();
  var e = [], pagesDone = 0, detailsDone = 0;
  var VIEWS = [["PC 1440x900", { viewport: { width: 1440, height: 900 } }], ["iPhone 13", pw.devices["iPhone 13"]]];
  try {
    for (var v = 0; v < VIEWS.length; v++) {
      var ctx = await browser.newContext(VIEWS[v][1]);
      await ctx.addInitScript(function () { try { sessionStorage.setItem("blackout.gate", "seen"); } catch (x) {} });
      var page = await ctx.newPage();
      var tag = VIEWS[v][0];
      page.on("pageerror", function (err) { e.push(tag + " " + page.url() + " 오류: " + err.message); });
      page.on("console", function (m) { if (m.type() === "error") e.push(tag + " " + page.url() + " 콘솔: " + m.text()); });
      page.on("requestfailed", function (r) { e.push(tag + " 요청 실패 " + r.url()); });
      var over = async function (label) {
        var o = await page.evaluate(function () { return document.documentElement.scrollWidth - document.documentElement.clientWidth; });
        if (o > 0) e.push(tag + " 가로 넘침 " + o + "px: " + label);
      };
      var urls = ["index.html", "world.html", "characters.html", "timeline.html", "timeline.html#map", "webtoon.html", "characters.html#board"];
      WORLD.forEach(function (d) { urls.push("world.html#" + d.id); });
      for (var u = 0; u < urls.length; u++) {
        await page.goto(base + urls[u]); await page.waitForTimeout(250); await over(urls[u]); pagesDone++;
      }
      // 모든 인물 상세(PC), 휴대폰은 이름 바뀜 포함 일부
      var ids = v === 0 ? CH.map(function (c) { return c.id; }) : ["yu-haram", "reina-de-rose", "choi-seoran", "ryu-seogyeong", "adelia", "arbel", "choi-yujin"];
      for (var k = 0; k < ids.length; k++) {
        await page.goto(base + "characters.html#" + ids[k]); await page.waitForTimeout(v === 0 ? 120 : 250);
        var c = CH.filter(function (x) { return x.id === ids[k]; })[0];
        var h1 = await page.evaluate(function () { var h = document.querySelector(".sheetcard h1"); return h ? h.textContent : null; });
        if (h1 !== c.name) e.push(tag + " 상세가 열리지 않음: " + ids[k] + " (" + h1 + ")");
        var nStory = await page.evaluate(function () { return document.querySelectorAll(".sc-story p").length; });
        if (nStory !== (c.story || []).length) e.push(tag + " " + c.name + " 이야기 문단 수 " + nStory + " ≠ " + (c.story || []).length);
        // 인물 기록에 프로필 칸이 모두 보인다
        var sheet = (await page.evaluate(function () { var h = document.querySelector(".sheetcard"); return h ? h.innerText : ""; })).replace(/\s+/g, " ");
        var shown = function (t) { return sheet.indexOf(String(t).replace(/\s+/g, " ")) >= 0; };
        [c.role.replace(/\*\*/g, ""), c.summary, c.looks, c.speech, c.epithet, c.listRole, c.chapter, c.ability && c.ability.name, c.ability && c.ability.text, c.passive && c.passive.name, c.passive && c.passive.text, c.quote]
          .concat(c.story || []).concat(c.tags && c.tags.length ? [c.tags.join(", ")] : []).forEach(function (t) { if (t && !shown(t)) e.push(tag + " " + c.name + " 기록에 안 보이는 칸: " + String(t).slice(0, 30)); });
        await over("상세 " + ids[k]); detailsDone++;
      }
      // 용병 문서: 명단 표와 용병 세 명의 프로필·이야기가 문서 안에 보인다
      await page.goto(base + "world.html#mercenary"); await page.waitForTimeout(300);
      var mtxt = (await page.evaluate(function () { return document.querySelector(".doc").innerText; })).replace(/\s+/g, " ");
      CH.filter(function (x) { return x.faction === "border" && ["한태건", "백나리", "진서윤"].indexOf(x.name) >= 0; }).forEach(function (x) {
        [x.role.replace(/\*\*/g, ""), x.summary, x.looks, x.speech, x.ability.text, x.quote].concat(x.story).forEach(function (t) { if (mtxt.indexOf(t.replace(/\s+/g, " ")) < 0) e.push(tag + " 용병 문서에 안 보임: " + x.name + " " + t.slice(0, 24)); });
      });
      // 목록에서 카드 수와 순위표
      await page.goto(base + "characters.html"); await page.waitForTimeout(250);
      var cards = await page.evaluate(function () { return document.querySelectorAll(".rcards > li").length; });
      if (cards !== CH.length) e.push(tag + " 목록 카드 수 " + cards + " ≠ " + CH.length);
      await ctx.close();
    }
  } catch (x) { e.push("브라우저 검사 중 예외: " + x.message); }
  await browser.close(); srv.kill();
  report("6b) 모든 페이지 콘솔 오류 0, 가로 넘침 0 (PC·iPhone 13, 페이지 " + pagesDone + "회, 인물 상세 " + detailsDone + "회)", e, 20);
  finish();
})();
