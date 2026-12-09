// 독자용 설정집(docs/source/reader-settings.md)을 구조화된 정본 docs/source/reader-canon.json 으로 바꾼다.
// 장(chapter) → 절(section) → 인물(character). 문장은 한 글자도 고치지 않고, 줄과 문단의 경계만 나눈다.
// 제외(참치 지시): 제9장 「얽힌 관계들」과 제4장 「칠좌 사이의 관계」는 읽지 않는다. skipped 에 줄 번호만 남긴다.
//   node tools/qa/parse-reader.js
"use strict";
var fs = require("fs");
var path = require("path");

var ROOT = path.join(__dirname, "..", "..");
var SRC = path.join(ROOT, "docs", "source", "reader-settings.md");
var OUT = path.join(ROOT, "docs", "source", "reader-canon.json");

var SKIP_CHAPTER = /^제9장/;
var SKIP_SECTION = /^칠좌 사이의 관계$/;

var lines = fs.readFileSync(SRC, "utf8").split("\n");
var book = { title: "", intro: [], chapters: [], skipped: [] };
var chapter = null, section = null, skipUntilNext = false;

// 문단 모으기: 빈 줄이나 다른 종류의 줄에서 끊는다. 문단 안의 줄은 \n 으로 잇는다(대사 줄은 문단 안에 남는다).
var open = null; // { to: array, lines: [] }
var flush = function () {
  if (open && open.lines.length) open.to.push({ type: "p", text: open.lines.join("\n"), line: open.line });
  open = null;
};
var target = function () {
  if (section) return section.blocks;
  if (chapter) return chapter.blocks;
  return book.intro;
};
var pushPara = function (text, n) {
  if (!open) open = { to: target(), lines: [], line: n };
  open.lines.push(text);
};

var parseTableRow = function (l) {
  return l.replace(/^\|\s*/, "").replace(/\s*\|$/, "").split(/\s*\|\s*/);
};

var newSection = function (title, n) {
  flush();
  section = { title: title, line: n, blocks: [], profile: [], quote: null };
  chapter.sections.push(section);
};

lines.forEach(function (raw, idx) {
  var n = idx + 1, l = raw.replace(/\s+$/, "");
  var m;
  if ((m = l.match(/^# (.+)$/))) {
    flush();
    if (!book.title) { book.title = m[1]; return; }
    section = null;
    if (SKIP_CHAPTER.test(m[1])) {
      book.skipped.push({ line: n, title: m[1], reason: "관계 장" });
      chapter = null; skipUntilNext = true; return;
    }
    skipUntilNext = false;
    chapter = { title: m[1], line: n, blocks: [], table: null, sections: [] };
    var no = m[1].match(/^제(\d+)장/);
    chapter.no = no ? +no[1] : null;
    book.chapters.push(chapter);
    return;
  }
  if (skipUntilNext) return;
  if ((m = l.match(/^## (.+)$/))) {
    flush();
    if (!chapter) { section = null; return; } // 목차
    if (SKIP_SECTION.test(m[1])) {
      book.skipped.push({ line: n, title: m[1], reason: "관계 절" });
      section = { skip: true, blocks: [], profile: [] }; // 이 절의 줄은 버린다(chapter.sections 에 넣지 않는다)
      return;
    }
    newSection(m[1], n);
    return;
  }
  if (section && section.skip) {
    // 절 끝의 --- 까지 버린다. 그 뒤의 표는 장의 표다
    if (l === "---") section = null;
    return;
  }
  if (l === "---") { flush(); return; }
  if (l === "") { flush(); return; }
  if (!chapter) { pushPara(l, n); return; } // 책 머리말, 목차
  if (l.charAt(0) === "|") {
    flush();
    var row = parseTableRow(l);
    if (/^-+$/.test(row[0])) return;
    var tbl = section ? (section.table = section.table || { head: null, rows: [] }) : (chapter.table = chapter.table || { head: null, rows: [] });
    if (!tbl.head) tbl.head = row; else tbl.rows.push(row);
    return;
  }
  if ((m = l.match(/^> (.*)$/))) { flush(); (section || chapter).blocks.push({ type: "quote", text: m[1], line: n }); return; }
  if ((m = l.match(/^- \*\*(.+?)\*\*: (.*)$/))) {
    flush();
    var item = { key: m[1], value: m[2], line: n };
    // 인물 프로필은 문단보다 앞에 있다. 문단 뒤에 나온 목록은 절의 목록(bullets)이다
    if (section && !section.blocks.some(function (b) { return b.type === "p"; })) section.profile.push(item);
    else (section || chapter).blocks.push({ type: "bullet", key: m[1], text: m[2], line: n });
    return;
  }
  if ((m = l.match(/^(\d+)\. (.*)$/))) {
    flush();
    var lab = m[2].match(/^\*\*(.+?)\*\*[:：]? ?(.*)$/);
    (section || chapter).blocks.push({ type: "num", no: +m[1], label: lab ? lab[1] : null, text: lab ? lab[2] : m[2], line: n });
    return;
  }
  pushPara(l, n);
});
flush();

/* ───── 후처리: 인물 구분, 표의 활동명 ───── */
var roleOf = function (s) { var p = s.profile.filter(function (x) { return x.key === "소속·역할"; })[0]; return p ? p.value : null; };

book.chapters.forEach(function (ch) {
  var byName = {};
  var tables = [];
  if (ch.table) tables.push(ch.table);
  ch.sections.forEach(function (s) { if (s.table) tables.push(s.table); });
  tables.forEach(function (t) { t.rows.forEach(function (r) { byName[r[0]] = r; }); });
  ch.characters = [];
  ch.sections = ch.sections.map(function (s) {
    if (roleOf(s) == null) return { kind: "section", title: s.title, line: s.line, blocks: s.blocks, profile: s.profile, table: s.table || null };
    var parts = s.title.split(" · ");
    var name = parts[0], tail = parts.slice(1).join(" · ") || null;
    var row = byName[name];
    var c = {
      kind: "character", chapter: ch.no, line: s.line, heading: s.title, name: name, title: tail,
      alias: row ? (row[1] === "—" ? null : row[1]) : tail,
      profile: s.profile.map(function (x) { return { key: x.key, value: x.value, line: x.line }; }),
      paragraphs: s.blocks.filter(function (b) { return b.type === "p"; }).map(function (b) { return { text: b.text, line: b.line }; }),
      quote: (s.blocks.filter(function (b) { return b.type === "quote"; })[0] || {}).text || null,
    };
    ch.characters.push(c);
    return c;
  });
});

fs.writeFileSync(OUT, JSON.stringify(book, null, 1) + "\n");
var total = 0; book.chapters.forEach(function (c) { total += c.characters.length; });
console.log("장 " + book.chapters.length + ", 인물 " + total + ", 제외 " + book.skipped.length + "건 → " + path.relative(ROOT, OUT));
