// 예전 정본(git HEAD 의 characters.js, world.js)과 새 정본(작업 폴더의 characters.js, world.js)을 비교해 docs/diff-v5.md 를 만든다.
// 참치가 읽는 기록이다. 통과·실패를 가르는 검사가 아니다.
// 비교는 인물 주소(id)로 맞춘다. 이름이 바뀐 4명은 주소가 같아서 「이름 바뀜」으로 나온다.
//   node tools/qa/diff-canon.js
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var cp = require("child_process");

var ROOT = path.join(__dirname, "..", "..");
var load = function (src, key) { var sb = { window: {} }; vm.runInNewContext(src, sb); return sb.window[key] || []; };
var git = function (f) { return cp.execFileSync("git", ["show", "HEAD:" + f], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 }); };
var read = function (f) { return fs.readFileSync(path.join(ROOT, f), "utf8"); };

var oldC = load(git("assets/js/characters.js"), "CHARACTERS");
var newC = load(read("assets/js/characters.js"), "CHARACTERS");
var oldW = load(git("assets/js/world.js"), "WORLD");
var newW = load(read("assets/js/world.js"), "WORLD");

var by = function (a) { var o = {}; a.forEach(function (c) { o[c.id] = c; }); return o; };
var O = by(oldC), N = by(newC);
var heightOf = function (c) {
  var t = c.looks || (c.appearance || []).join(" ");
  var m = t.match(/(\d{2,3})cm/); return m ? m[1] + "cm" : "-";
};
var abOf = function (c) { return c.ability ? c.ability.name : "-"; };
var rankOf = function (c) { return c.rank == null ? "-" : String(c.rank); };
var roleOf = function (c) { return c.role || "-"; };
var nm = function (c) { return c.name + (c.alias ? " · " + c.alias : ""); };

var added = newC.filter(function (c) { return !O[c.id]; });
var removed = oldC.filter(function (c) { return !N[c.id]; });
var renamed = newC.filter(function (c) { return O[c.id] && O[c.id].name !== c.name; });
var rows = [], same = 0, roleChanged = 0;
newC.forEach(function (c) {
  var o = O[c.id]; if (!o) return;
  var d = [];
  if (o.name !== c.name) d.push("이름 " + o.name + " → " + c.name);
  if ((o.alias || "-") !== (c.alias || "-")) d.push("활동명 " + (o.alias || "-") + " → " + (c.alias || "-"));
  if (rankOf(o) !== rankOf(c)) d.push("순위 " + rankOf(o) + " → " + rankOf(c));
  if (heightOf(o) !== heightOf(c)) d.push("키 " + heightOf(o) + " → " + heightOf(c));
  if (abOf(o) !== abOf(c)) d.push("능력명 " + abOf(o) + " → " + abOf(c));
  if (roleOf(o) !== roleOf(c)) roleChanged++;
  if (d.length) rows.push("- " + nm(c) + " (" + c.id + "): " + d.join(" / ")); else same++;
});

// 세계 문서의 수치(순위, 퍼센트, 연도)
var nums = function (docs) {
  var all = JSON.stringify(docs), out = {};
  (all.match(/\d+(?:~\d+)?(?:위|%|년|명|인)/g) || []).forEach(function (t) { out[t] = 1; });
  return Object.keys(out);
};
var on = nums(oldW), nn = nums(newW);
var gone = on.filter(function (t) { return nn.indexOf(t) < 0; }), fresh = nn.filter(function (t) { return on.indexOf(t) < 0; });

var md = [
  "# 설정집 적용 차이 기록 (v5)",
  "",
  "예전 정본(git HEAD)과 새 정본(독자용 설정집)을 인물 주소(id)로 맞춰 비교한 기록입니다. 참치가 읽는 기록이며 통과·실패를 가르지 않습니다.",
  "",
  "- 인물 수: " + oldC.length + "인 → " + newC.length + "인",
  "- 이름·활동명·순위·키·능력명이 그대로인 인물: " + same + "인, 달라진 인물: " + rows.length + "인",
  "- 소속·역할 문구: " + roleChanged + "인의 문구가 설정집 표기(「 / 」로 나눈 목록)로 바뀜. 직위 줄이 아니라 설정집의 소속·역할 칸을 그대로 싣기 때문입니다.",
  "- 새로 생김 " + added.length + "인, 사라짐 " + removed.length + "인, 이름 바뀜 " + renamed.length + "인",
  "- 세계관 문서: " + oldW.length + "건 → " + newW.length + "건",
  "",
  "## 이름 바뀜 (주소는 그대로)",
  ""].concat(renamed.map(function (c) { return "- " + O[c.id].name + " → " + c.name + " (" + c.id + ")"; })).concat([
  "",
  "## 새로 생김",
  ""]).concat(added.map(function (c) { return "- " + nm(c) + " (" + c.id + "): " + c.role; })).concat([
  "",
  "## 사라짐 (설정집에 없어 사이트에서 지움)",
  ""]).concat(removed.map(function (c) { return "- " + nm(c) + " (" + c.id + "): 예전 순위 " + rankOf(c); })).concat([
  "",
  "## 인물별 달라진 값 (이름·활동명·순위·키·능력명)",
  ""]).concat(rows).concat([
  "",
  "## 세계관 문서의 수치",
  "",
  "- 새 문서에 없는 수치: " + (gone.join(", ") || "없음"),
  "- 새 문서에 새로 나온 수치: " + (fresh.join(", ") || "없음"),
  "",
  "## 제외한 것",
  "",
  "- 제9장 「얽힌 관계들」, 제4장 「칠좌 사이의 관계」, 인물별 관계 칸: 읽지도 싣지도 않았습니다.",
  "- 비밀·기밀 가림: 설정집이 본문에서 밝힌 사실은 가리지 않습니다. 인물 기록에 가려진 기록 칸은 없습니다.",
  "",
]).join("\n");
fs.writeFileSync(path.join(ROOT, "docs", "diff-v5.md"), md);
console.log("docs/diff-v5.md: 새로 " + added.length + ", 사라짐 " + removed.length + ", 이름 바뀜 " + renamed.length + ", 값 바뀜 " + rows.length);
