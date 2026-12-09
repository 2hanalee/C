(function () {
  "use strict";
  var root = document.documentElement;
  var mem = function (area) {
    return {
      get: function (k) { try { return window[area].getItem(k); } catch (e) { return null; } },
      set: function (k, v) { try { window[area].setItem(k, v); } catch (e) {} },
      del: function (k) { try { window[area].removeItem(k); } catch (e) {} },
    };
  };
  var local = mem("localStorage");
  var session = mem("sessionStorage");

  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  };
  // 받침이 있으면 b, 없으면 a. 예: josa("레이나", "와", "과") → "와"
  var josa = function (word, a, b) {
    var last = String(word).replace(/[^가-힣0-9]+$/, "").slice(-1);
    if (!last) return a;
    if (/[0-9]/.test(last)) return "013678".indexOf(last) !== -1 ? b : a;
    var code = last.charCodeAt(0) - 0xac00;
    return code >= 0 && code <= 11171 && code % 28 ? b : a;
  };

  /* ── 열람 기록: 열어 본 기밀, 펼쳐 둔 기록, 열람한 인물과 문서를 이 기기에 남긴다 ── */
  var readSet = function (key) {
    try { var v = JSON.parse(local.get(key) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  };
  var opened = readSet("blackout.open");
  var seenList = readSet("blackout.seen");
  var saveOpen = function () { local.set("blackout.open", JSON.stringify(opened)); };
  var isOpen = function (key) { return opened.indexOf(key) !== -1; };
  var setOpen = function (key, on) {
    var i = opened.indexOf(key);
    if (on && i === -1) opened.push(key);
    if (!on && i !== -1) opened.splice(i, 1);
    saveOpen();
  };
  var seen = {
    has: function (kind, id) { return seenList.indexOf(kind + ":" + id) !== -1; },
    add: function (kind, id) {
      if (seenList.indexOf(kind + ":" + id) !== -1) return;
      seenList.push(kind + ":" + id);
      local.set("blackout.seen", JSON.stringify(seenList));
    },
  };

  // 최근에 열어 본 순서. 가장 최근 것이 맨 앞이고 여섯 개까지만 남긴다
  var recentList = readSet("blackout.recent");
  var recent = {
    add: function (kind, id) {
      var key = kind + ":" + id;
      recentList = [key].concat(recentList.filter(function (k) { return k !== key; })).slice(0, 6);
      local.set("blackout.recent", JSON.stringify(recentList));
    },
    list: function (kind) {
      return recentList.filter(function (k) { return k.indexOf(kind + ":") === 0; }).map(function (k) { return k.slice(kind.length + 1); });
    },
  };

  /* ── 가려진 기록 ──
     내부용(lv 1)은 누르면 바로 펼쳐진다.
     기밀(lv 2)은 경고를 띄우고, 열 때마다 "확인"을 입력해야 열린다. 열어 둔 기록은 이 기기에 남는다. */
  var uid = 0;
  var ICON_DOWN = '<svg class="rec-ico" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
  var ICON_LOCK = '<svg class="rec-ico" width="16" height="16" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="2" y="5.5" width="8" height="5.5" rx="1"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg>';

  // it: { lv, key, topic, text, owner, about }  about 은 경고창 첫 문장을 통째로 바꿀 때 쓴다. owner 는 "천시온의", "「칠월의 밤」 문서의" 처럼 '의'까지 붙인 말
  var rec = function (it) {
    var open = isOpen(it.key);
    var id = "rb-" + (++uid);
    var secret = it.lv === 2;
    var verb = open ? "접기" : secret ? "눌러서 열람" : "펼치기";
    return '<div class="rec' + (open ? " open" : "") + '" data-lv="' + it.lv + '" data-key="' + esc(it.key) + '"' +
      ' data-topic="' + esc(it.topic) + '" data-owner="' + esc(it.owner || "") + '"' + (it.about ? ' data-about="' + esc(it.about) + '"' : "") + ">" +
      '<button class="rec-tab" type="button" aria-expanded="' + open + '" aria-controls="' + id + '"' + (secret ? ' aria-haspopup="dialog"' : "") + ">" +
        '<span class="rec-grade">' + (secret ? "기밀" : "내부") + "</span>" +
        '<span class="rec-topic">' + esc(it.topic) + "</span>" +
        '<span class="rec-verb">' + verb + "</span>" + (secret && !open ? ICON_LOCK : ICON_DOWN) +
      "</button>" +
      '<div class="rec-body" id="' + id + '"' + (open ? "" : " hidden") + "><p>" + esc(it.text) + "</p>" +
        (secret ? '<span class="rec-stamps" aria-hidden="true"><i class="st-secret">기밀</i><i class="st-ok">열람 승인</i></span>' : "") +
      "</div></div>";
  };
  // 기록 묶음. list 는 [{topic,text}] 두 갈래를 받아 내부용 → 기밀 순서로 놓는다.
  var records = function (internal, secret, ns, owner) {
    var all = [];
    (internal || []).forEach(function (it, i) { all.push({ lv: 1, key: ns + ":i" + i, topic: it.topic, text: it.text, owner: owner }); });
    (secret || []).forEach(function (it, i) { all.push({ lv: 2, key: ns + ":s" + i, topic: it.topic, text: it.text, owner: owner }); });
    return all;
  };
  var hiddenSection = function (list, opts) {
    opts = opts || {};
    if (!list.length) {
      return opts.quietIfEmpty ? "" : '<section class="hidden-recs empty-recs"><h2>가려진 기록</h2><p>이 기록철에는 가려진 기록이 없습니다.</p></section>';
    }
    return '<section class="hidden-recs" aria-label="가려진 기록">' +
      '<header><h2>가려진 기록 ' + list.length + "건</h2>" +
      "<p>내부 기록은 누르면 펼쳐집니다. 기밀은 경고를 읽고 확인을 입력해야 열립니다.</p></header>" +
      '<div class="rec-grid">' + list.map(rec).join("") + "</div></section>";
  };

  var toggleRec = function (box, on, fresh) {
    var tab = box.querySelector(".rec-tab");
    var body = box.querySelector(".rec-body");
    var secret = box.dataset.lv === "2";
    box.classList.toggle("open", on);
    box.classList.toggle("just", !!(on && fresh && secret));
    tab.setAttribute("aria-expanded", String(on));
    body.hidden = !on;
    tab.querySelector(".rec-verb").textContent = on ? "접기" : secret ? "눌러서 열람" : "펼치기";
    var ico = tab.querySelector(".rec-ico");
    if (ico) ico.outerHTML = secret && !on ? ICON_LOCK : ICON_DOWN;
    setOpen(box.dataset.key, on);
    syncRedact(box.dataset.key, on, fresh);
  };

  /* ── 먹칠 문장 ──
     원문 문장을 그 자리에서 가린다. 같은 사실을 담은 가려진 기록과 열쇠(key)를 함께 써서,
     어느 쪽을 열든 둘 다 열린 상태가 된다. 내부용은 누르면 바로, 기밀은 경고창을 거쳐 열린다.
     it: { lv, key, topic, owner, text }  text 는 화면에 보일 문장. */
  // 막대 길이를 문장 길이에 맞춘다. 글자는 ■ 하나로, 공백은 그대로 바꾼다(막대는 투명이라 글자는 보이지 않는다)
  var bar = function (s) {
    return String(s).replace(/[\s\S]/g, function (ch) { return /\s/.test(ch) ? "\u00a0" : "\u25a0"; });
  };

  var redact = function (it) {
    var secret = it.lv === 2;
    var grade = secret ? "기밀" : "내부";
    var open = isOpen(it.key);
    return '<span class="redact' + (open ? " open" : "") + '" data-lv="' + it.lv + '" data-key="' + esc(it.key) + '"' +
      ' data-topic="' + esc(it.topic) + '" data-owner="' + esc(it.owner || "") + '"' +
      (open ? ' tabindex="-1"' : ' role="button" tabindex="0" aria-label="가려진 문장, ' + grade + '. 누르면 열람합니다"' + (secret ? ' aria-haspopup="dialog"' : "")) + ">" +
      '<span class="redact-bar" aria-hidden="true"' + (open ? " hidden" : "") + ">" + bar(it.text) + "</span>" +
      '<span class="redact-text"' + (open ? "" : " hidden") + ">" + esc(it.text) + "</span>" +
      '<i class="redact-tag" aria-hidden="true">' + grade + "</i></span>";
  };
  var setRedact = function (el, on, fresh) {
    var secret = el.dataset.lv === "2";
    el.classList.toggle("open", on);
    el.classList.toggle("just", !!(on && fresh));
    el.querySelector(".redact-bar").hidden = on;
    el.querySelector(".redact-text").hidden = !on;
    if (on) {
      el.removeAttribute("role"); el.removeAttribute("aria-label"); el.removeAttribute("aria-haspopup");
      el.setAttribute("tabindex", "-1");
    } else {
      el.setAttribute("role", "button"); el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", "가려진 문장, " + (secret ? "기밀" : "내부") + ". 누르면 열람합니다");
      if (secret) el.setAttribute("aria-haspopup", "dialog");
    }
  };
  var each = function (sel, key, fn) {
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) { if (el.dataset.key === key) fn(el); });
  };
  function syncRedact(key, on, fresh) {
    each(".redact", key, function (el) { if (el.classList.contains("open") !== on) setRedact(el, on, fresh); });
  }
  // 먹칠 문장에서 열면 같은 열쇠의 가려진 기록도 함께 연다
  var openKey = function (key) {
    setOpen(key, true);
    syncRedact(key, true, true);
    each(".rec", key, function (box) { if (!box.classList.contains("open")) toggleRec(box, true, false); });
  };
  var tryRedact = function (el) {
    if (el.classList.contains("open")) return;
    if (el.dataset.lv === "2") { askSecret(el); return; }
    openKey(el.dataset.key);
    el.focus();
  };

  /* 기밀 경고창. 페이지마다 하나만 만든다. */
  var sheet = null, pending = null, lastFocus = null;
  var buildSheet = function () {
    if (sheet) return sheet;
    sheet = document.createElement("dialog");
    sheet.className = "warn-sheet";
    sheet.setAttribute("aria-labelledby", "warn-title");
    sheet.innerHTML =
      '<form method="dialog" class="warn-in" novalidate>' +
        '<span class="stamp-secret" aria-hidden="true">기밀</span>' +
        '<h2 id="warn-title">기밀 기록을 엽니다</h2>' +
        '<p class="warn-about" id="warn-about"></p>' +
        '<label for="warn-input">열람하려면 아래 칸에 <b>확인</b>이라고 입력하세요.</label>' +
        '<input id="warn-input" name="ok" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-describedby="warn-about warn-err">' +
        '<p class="warn-err" id="warn-err" aria-live="polite"></p>' +
        '<div class="warn-acts"><button type="button" class="btn" data-warn="close">닫기</button>' +
        '<button type="submit" class="btn solid" value="ok">열람하기</button></div>' +
      "</form>";
    document.body.appendChild(sheet);
    var input = sheet.querySelector("#warn-input");
    var err = sheet.querySelector("#warn-err");
    var shut = function () { if (sheet.open) sheet.close(); };
    sheet.querySelector("[data-warn=close]").addEventListener("click", shut);
    // 한글은 입력이 조합되므로 글자마다 검사하지 않고 열람 단추를 누를 때 한 번만 비교한다
    sheet.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (input.value.replace(/\s+/g, "") !== "확인") {
        err.textContent = "확인 두 글자를 입력해야 열립니다.";
        input.focus();
        return;
      }
      var box = pending;
      pending = null;
      shut();
      if (box && box.classList.contains("redact")) openKey(box.dataset.key);
      else if (box) toggleRec(box, true, true);
    });
    // 바깥 어두운 곳을 누르면 닫는다
    sheet.addEventListener("click", function (e) { if (e.target === sheet) shut(); });
    sheet.addEventListener("close", function () {
      input.value = ""; err.textContent = "";
      if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    });
    return sheet;
  };
  var askSecret = function (box) {
    var dlg = buildSheet();
    pending = box;
    lastFocus = box.querySelector(".rec-tab") || box;
    var owner = box.dataset.owner;
    dlg.querySelector("#warn-about").textContent = (box.dataset.about ||
      "이 기록은 " + (owner ? owner + " " : "") + "「" + box.dataset.topic + "」에 관한 기밀입니다.") +
      " 대화에서 직접 알아내고 싶다면 열지 마세요.";
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    dlg.querySelector("#warn-input").focus();
  };

  document.addEventListener("click", function (e) {
    var tab = e.target.closest ? e.target.closest(".rec-tab") : null;
    if (!tab) return;
    var box = tab.parentNode;
    var on = !box.classList.contains("open");
    if (on && box.dataset.lv === "2") { askSecret(box); return; }
    toggleRec(box, on, on);
  });
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest(".redact") : null;
    if (el) tryRedact(el);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var el = e.target.closest ? e.target.closest('.redact[role="button"]') : null;
    if (!el) return;
    e.preventDefault();
    tryRedact(el);
  });

  /* ── 대화 버튼: 설정에 등록된 플랫폼만 보여 준다 ── */
  var fillChat = function (slot) {
    var list = (window.SITE && window.SITE.chat) || [];
    var who = slot.getAttribute("data-chat-with");
    slot.textContent = "";
    // 링크가 없으면 단추도, 단추를 품은 구획도 숨긴다
    slot.hidden = !list.length;
    var wrap = slot.closest ? slot.closest("[data-chat-wrap]") : null;
    if (wrap) wrap.hidden = !list.length;
    if (wrap && wrap.id && !list.length) Array.prototype.forEach.call(document.querySelectorAll('.rail a[href="#' + wrap.id + '"]'), function (l) { if (l.parentNode) l.parentNode.hidden = true; });
    if (!list.length) return;
    list.forEach(function (p, i) {
      var a = document.createElement("a");
      a.className = "btn go" + (i === 0 ? " solid" : "");
      a.href = p.url; a.target = "_blank"; a.rel = "noopener";
      a.textContent = who ? p.name + "에서 " + who + josa(who, "와", "과") + " 대화하기" : p.name + "에서 대화하기";
      slot.appendChild(a);
    });
  };
  Array.prototype.forEach.call(document.querySelectorAll("[data-chat]"), fillChat);

  /* ── 목차: 지금 보는 구획 표시 ── */
  var links = Array.prototype.slice.call(document.querySelectorAll(".rail a[href^='#']"));
  if (links.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    links.forEach(function (l) {
      var t = document.getElementById(l.getAttribute("href").slice(1));
      if (t) io.observe(t);
    });
  }

  /* ── 주 메뉴: 모든 페이지가 같은 목록을 쓴다. 세 번째 값은 좁은 하단 탭에 쓰는 짧은 이름 ── */
  var NAV = [
    ["index.html", "메인", "메인", "main"],
    ["world.html", "세계관", "세계관", "world"],
    ["characters.html", "인물", "인물", "characters"],
    ["timeline.html", "연표와 지도", "연표·지도", "timeline"],
  ];
  var page = document.body.getAttribute("data-page");
  Array.prototype.forEach.call(document.querySelectorAll("[data-nav]"), function (el) {
    var short = el.classList.contains("tabbar");
    el.innerHTML = NAV.map(function (n) {
      return '<a href="' + n[0] + '"' + (n[3] === page ? ' aria-current="page"' : "") + ">" + (short ? n[2] : n[1]) + "</a>";
    }).join("");
  });

  /* ── 열람 기록 지우기 ── */
  Array.prototype.forEach.call(document.querySelectorAll("[data-forget]"), function (btn) {
    btn.addEventListener("click", function () {
      if (!window.confirm("열람 기록을 지웁니다. 되돌릴 수 없습니다.")) return;
      ["blackout.open", "blackout.seen", "blackout.ok", "blackout.recent"].forEach(local.del);
      session.del("blackout.gate");
      location.reload();
    });
  });

  /* ── 페이지 공통 도우미 ── */
  var charById = {};
  (window.CHARACTERS || []).forEach(function (c) { charById[c.id] = c; });
  // 인물 이름 목록. 누르면 인물 기록으로 간다
  var people = function (ids) {
    var list = (ids || []).filter(function (id) { return charById[id]; });
    if (!list.length) return "";
    return '<ul class="people">' + list.map(function (id) {
      return '<li><a href="characters.html#' + id + '">' + esc(charById[id].name) + "</a></li>";
    }).join("") + "</ul>";
  };
  // 메인의 대표 인물: 인물 기록에서 읽어 채운다. 기록이 바뀌어도 메인의 글이 어긋나지 않는다
  Array.prototype.forEach.call(document.querySelectorAll("[data-figure]"), function (box) {
    var c = charById[box.getAttribute("data-figure")];
    if (!c) return;
    var set = function (key, text) { var el = box.querySelector('[data-f="' + key + '"]'); if (el && text) el.textContent = text; return el; };
    set("name", c.name);
    set("sub", [c.alias, c.role.split(" / ")[1]].filter(Boolean).join(", "));
    // 개요는 본문 첫 문단의 첫 문장만 메인에 싣는다
    set("lead", (c.summary.match(/^[\s\S]*?[.!?]['"”’]*(?= |$)/) || [c.summary])[0]);
    if (c.rank != null) { var rk = set("rk", String(c.rank)); if (rk) rk.setAttribute("aria-label", "랭킹 " + c.rank + "위"); }
    var tags = box.querySelector('[data-f="traits"]');
    if (tags) tags.innerHTML = c.tags.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    if (c.ability) { set("ab-name", c.ability.name); set("ab-text", c.ability.text); }
  });
  // 용지 위에 쓸 고유색. 밝은 색은 용지에서 읽히도록 어둡게 내린다
  var inkOn = function (hex, bg) {
    var rgb = function (h) { h = h.replace("#", ""); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
    var lum = function (c) {
      var v = c.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    var c = rgb(hex), b = lum(rgb(bg || "#E7E3D6"));
    for (var k = 0; k < 20; k++) {
      if ((b + 0.05) / (lum(c) + 0.05) >= 4.6) break;
      c = c.map(function (x) { return Math.round(x * 0.9); });
    }
    return "#" + c.map(function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  };

  /* ── 핵심어와 용어 설명 창 ──
     본문의 핵심어에 색을 준다. 한 문단에서 같은 말은 처음 한 번만.
     world.js 의 TERMS 에 정의가 있는 말은 누르면 설명 창이 열리는 단추가 되고, 없는 말은 색만 칠한다. */
  var KW = [
    ["인공 전투력 프로젝트", "b"], ["하란 아카데미", ""], ["역천의 군주", ""], ["왕의 패시브", "b"], ["별이 떨어진 밤", "r"],
    ["칠왕정", ""], ["칠좌", ""], ["경계인", ""], ["기업 연합", "b"], ["상위권 심사", "b"], ["사건 동결", "b"], ["도전전", "b"],
    ["타락 마법소녀", "r"], ["부관", ""], ["공석", "r"], ["학생위원회", ""], ["감독부", ""], ["랭킹", "b"],
  ];
  var termByName = {};
  (window.TERMS || []).forEach(function (t) { termByName[t.term] = t; });
  var kwTag = function (word, tone) {
    var cls = "kw" + (tone ? " " + tone : "");
    return termByName[word]
      ? '<button type="button" class="' + cls + ' term" data-term="' + esc(word) + '" aria-haspopup="dialog">' + word + "</button>"
      : '<em class="' + cls + '">' + word + "</em>";
  };
  // html 은 esc 를 거친 문단. 표시한 말은 자리표로 바꿔 두었다가 마지막에 되돌려서, 겹쳐 표시하지 않는다
  var mark = function (html) {
    var held = [];
    KW.forEach(function (k) {
      var i = html.indexOf(k[0]);
      if (i === -1) return;
      var end = i + k[0].length;
      var tag = kwTag(k[0], k[1]);
      // 단추는 줄바꿈이 끊기는 자리라서, 뒤에 붙은 조사가 다음 줄로 혼자 넘어가지 않게 묶는다
      if (termByName[k[0]]) {
        var tail = (html.slice(end).match(/^[가-힣]{1,3}/) || [""])[0];
        tag = '<span class="kw-w">' + tag + tail + "</span>";
        end += tail.length;
      }
      held.push(tag);
      html = html.slice(0, i) + "\u0001" + (held.length - 1) + "\u0002" + html.slice(end);
    });
    return html.replace(/\u0001(\d+)\u0002/g, function (m, n) { return held[+n]; });
  };
  // 정적인 화면(메인의 네 장면)에 박아 둔 핵심어도 정의가 있으면 단추로 바꾼다
  Array.prototype.forEach.call(document.querySelectorAll("em.kw"), function (em) {
    var word = em.textContent;
    if (!termByName[word]) return;
    var tone = em.classList.contains("r") ? "r" : em.classList.contains("b") ? "b" : "";
    var wrap = document.createElement("span");
    wrap.className = "kw-w";
    wrap.innerHTML = kwTag(esc(word), tone);
    var next = em.nextSibling;
    var tail = next && next.nodeType === 3 ? (next.data.match(/^[가-힣]{1,3}/) || [""])[0] : "";
    if (tail) { next.data = next.data.slice(tail.length); wrap.appendChild(document.createTextNode(tail)); }
    em.parentNode.replaceChild(wrap, em);
  });

  // 정적인 화면에서 data-mark 를 단 문단에도 핵심어를 표시한다
  Array.prototype.forEach.call(document.querySelectorAll("[data-mark]"), function (el) { el.innerHTML = mark(el.innerHTML); });

  var termSheet = null, termFrom = null;
  var docTitle = function (id) {
    var d = (window.WORLD || []).filter(function (x) { return x.id === id; })[0];
    return d ? d.title : "";
  };
  var buildTermSheet = function () {
    if (termSheet) return termSheet;
    termSheet = document.createElement("dialog");
    termSheet.className = "term-sheet";
    termSheet.setAttribute("aria-labelledby", "term-title");
    termSheet.innerHTML =
      '<div class="term-in">' +
        '<p class="term-kicker mono">용어 설명</p>' +
        '<h2 id="term-title"></h2>' +
        '<p class="term-def" id="term-def"></p>' +
        '<p class="term-doc"></p>' +
        '<button type="button" class="btn term-close">닫기</button>' +
      "</div>";
    termSheet.setAttribute("aria-describedby", "term-def");
    document.body.appendChild(termSheet);
    var shut = function () { if (termSheet.open) termSheet.close(); };
    termSheet.querySelector(".term-close").addEventListener("click", shut);
    termSheet.addEventListener("click", function (e) {
      if (e.target === termSheet) shut();
      // 같은 페이지 안의 문서로 가는 링크는 창을 닫고 이동한다
      if (e.target.closest && e.target.closest(".term-doc a")) shut();
    });
    termSheet.addEventListener("close", function () {
      if (termFrom && document.contains(termFrom)) termFrom.focus();
    });
    return termSheet;
  };
  var openTerm = function (btn) {
    var t = termByName[btn.getAttribute("data-term")];
    if (!t) return;
    var dlg = buildTermSheet();
    termFrom = btn;
    dlg.querySelector("#term-title").textContent = t.term;
    dlg.querySelector("#term-def").textContent = t.def;
    var title = docTitle(t.doc);
    var here = page === "world" && location.hash === "#" + t.doc;
    var ARROW = '<svg class="go-ico" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 7h9M8 3.5 11.5 7 8 10.5"/></svg>';
    dlg.querySelector(".term-doc").innerHTML = !title ? "" : here
      ? "지금 읽고 있는 문서에서 설명하는 말입니다."
      : '<a class="go" href="world.html#' + esc(t.doc) + '">문서 「' + esc(title) + "」 읽기" + ARROW + "</a>";
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    dlg.querySelector(".term-close").focus();
  };
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("button.term") : null;
    if (btn) openTerm(btn);
  });

  window.BLACKOUT = {
    local: local, session: session,
    esc: esc, josa: josa, people: people, charById: charById,
    rec: rec, records: records, hiddenSection: hiddenSection, redact: redact,
    seen: seen, recent: recent, inkOn: inkOn, fillChat: fillChat, mark: mark,
  };
  /* ── 미리 불러오기 ──
     메뉴에 손가락이나 커서를 올리면 그 페이지를 미리 받아 둔다. 지원하는 브라우저에서만 동작하고, 화면은 달라지지 않는다. */
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    var rules = document.createElement("script");
    rules.type = "speculationrules";
    rules.textContent = JSON.stringify({ prefetch: [{ where: { selector_matches: ".top-nav a, .tabbar a" }, eagerness: "moderate" }] });
    document.head.appendChild(rules);
  }

  /* ── 페이지 전환 방향 ──
     메뉴의 순서로 방향을 정한다. 오른쪽 메뉴로 가면 새 화면이 오른쪽에서, 왼쪽 메뉴로 가면 왼쪽에서 들어온다.
     전환 자체는 CSS 의 @view-transition 이 맡는다. 지원하지 않는 브라우저에서는 이 코드가 아무 일도 하지 않는다. */
  var order = NAV.map(function (n) { return n[3]; });
  var cameFrom = session.get("blackout.page");
  session.set("blackout.page", page);
  window.addEventListener("pageshow", function (e) {
    // 뒤로 가기로 되살아난 화면은 스크립트가 다시 돌지 않으므로 여기서 다시 읽는다
    if (e.persisted) { cameFrom = session.get("blackout.page"); session.set("blackout.page", page); }
  });
  window.addEventListener("pagereveal", function (e) {
    if (!e.viewTransition) return;
    // 새 화면이 늦게 준비되면 브라우저가 전환을 건너뛴다. 그때는 그냥 바로 바뀌면 되므로 오류로 남기지 않는다
    ["ready", "finished"].forEach(function (k) { if (e.viewTransition[k] && e.viewTransition[k].catch) e.viewTransition[k].catch(function () {}); });
    var a = order.indexOf(cameFrom), b = order.indexOf(page);
    var type = a === -1 || b === -1 || a === b ? "" : b > a ? "forward" : "back";
    // "page" 는 쪽을 옮기는 전환(검열 막대). 같은 쪽 안의 기록 넘김에는 붙지 않는다
    try { e.viewTransition.types.add("page"); if (type) e.viewTransition.types.add(type); } catch (err) {}
    root.setAttribute("data-vt", type || "fade");
  });

  /* ── 같은 페이지 안에서 화면을 바꿀 때의 전환 ──
     type 은 "forward", "back", 빈 문자열(떠오르기). 지원하지 않거나 움직임 줄이기 설정이면 바로 바꾼다. */
  var swap = function (type, update) {
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || still) { update(); return; }
    var t = null;
    try { t = document.startViewTransition({ update: update, types: type ? [type] : [] }); }
    catch (e) {
      // 옛 방식(함수만 받는 브라우저)
      try { t = document.startViewTransition(update); } catch (e2) { update(); return; }
    }
    ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (t && t[k] && t[k].catch) t[k].catch(function () {}); });
  };
  // 상세 화면에서 ←, → 로 이전과 다음 기록을 넘긴다. 글자를 입력하는 중이거나 창이 떠 있으면 하지 않는다
  var arrows = function (handler) {
    document.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector("dialog[open]") || root.classList.contains("gate-open")) return;
      handler(e.key === "ArrowRight" ? 1 : -1);
    });
  };
  window.BLACKOUT.swap = swap;
  window.BLACKOUT.arrows = arrows;

  /* ── 흑백→컬러 ──
     인물 카드(.rcard), 상세의 초상(.polaroid), 메인의 대표 인물(.figure)에 tone-on 을 붙이면 컬러로 돌아온다(CSS).
     커서는 CSS 의 :hover 가 맡고, 여기서는 누름과 휴대폰의 「화면 가운데」를 맡는다.
     목록은 검색할 때마다 다시 그려지므로 새로 생긴 카드를 다시 지켜본다. 움직임 줄이기 설정이면 CSS 가 처음부터 컬러로 둔다 */
  var TONE = ".rcard, .polaroid, .figure";
  var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  if (!mq("(prefers-reduced-motion: reduce)")) {
    document.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      var t = e.target.closest ? e.target.closest(TONE) : null;
      if (t) t.classList.add("tone-on");
    }, { passive: true });
    if (mq("(hover: none)") && "IntersectionObserver" in window && "MutationObserver" in window) {
      // 화면 높이의 가운데 4분의 1 띠에 걸친 카드만 컬러로
      var toneIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle("tone-on", e.isIntersecting); });
      }, { rootMargin: "-38% 0px -38% 0px" });
      var toneQueued = false;
      var toneScan = function () {
        toneQueued = false;
        toneIO.disconnect();
        Array.prototype.forEach.call(document.querySelectorAll(TONE), function (el) { toneIO.observe(el); });
      };
      new MutationObserver(function () {
        if (toneQueued) return;
        toneQueued = true;
        requestAnimationFrame(toneScan);
      }).observe(document.body, { childList: true, subtree: true });
      toneScan();
    }
  }

  /* ── 전체 화면 메뉴 (V5) ──
     머리띠의 「메뉴」 단추가 뒤 화면을 흐리게 하고 어둡게 덮은 판을 연다. 큰 한글 메뉴가 위에서부터 60ms 간격으로 떠오르고,
     지금 있는 쪽만 녹빛으로 표시한다. 움직임 줄이기 설정이면 한꺼번에 나타난다(CSS). 판은 dialog 라서 Esc 로 닫히고 초점이 갇힌다 */
  (function () {
    var bar = document.querySelector(".top-in");
    if (!bar || !document.createElement("dialog").showModal) return;
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "menu-btn";
    btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 5h14M2 9h14M2 13h14"/></svg><span>메뉴</span>';
    bar.appendChild(btn);
    var dlg = document.createElement("dialog");
    dlg.className = "menu-sheet";
    dlg.setAttribute("aria-label", "주 메뉴");
    dlg.innerHTML = '<div class="mn-in"><p class="mn-kicker mono">BLACKOUT</p><ol class="mn-list">' + NAV.map(function (n, i) {
      var here = n[3] === page;
      return '<li style="--i:' + i + '"><a href="' + n[0] + '"' + (here ? ' aria-current="page"' : "") + '><span class="mn-no mono">' + (i < 9 ? "0" : "") + (i + 1) + "</span><b>" + n[1] + "</b></a></li>";
    }).join("") + '</ol><button type="button" class="btn mn-close">닫기</button></div>';
    document.body.appendChild(dlg);
    var shut = function () {
      if (!dlg.open) return;
      if (mq("(prefers-reduced-motion: reduce)")) { dlg.close(); return; }
      dlg.classList.add("out");
      setTimeout(function () { dlg.classList.remove("out"); if (dlg.open) dlg.close(); }, 160);
    };
    btn.addEventListener("click", function () { dlg.showModal(); btn.setAttribute("aria-expanded", "true"); dlg.querySelector("a[aria-current]") ? dlg.querySelector("a[aria-current]").focus() : dlg.querySelector("a").focus(); });
    dlg.querySelector(".mn-close").addEventListener("click", shut);
    dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.classList.contains("mn-in")) shut(); });
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); shut(); });
    dlg.addEventListener("close", function () { btn.setAttribute("aria-expanded", "false"); btn.focus({ preventScroll: true }); });
    // 지금 쪽의 항목을 누르면 그냥 닫는다
    dlg.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a[aria-current]") : null;
      if (a) { e.preventDefault(); shut(); }
    });
  })();

  /* ── 기록 복원 문구 (V7) ──
     큰 그림이 들어오는 동안 빈 칸 대신 「기록을 복원하는 중…」 한 줄과 옅은 주사선을 보인다. 칸 크기는 CSS 의 aspect-ratio 가 이미 잡아 둔다.
     문구 층은 그림 위에 겹쳐 놓기만 하므로 자리를 바꾸지 않는다. 그림이 오거나 실패하면 걷는다 */
  (function () {
    var BIG = "img.scene, img#portrait, img.art";
    var mk = function () {
      var s = document.createElement("span");
      s.className = "restore"; s.setAttribute("aria-hidden", "true");
      s.innerHTML = "<i></i><em>기록을 복원하는 중…</em>";
      return s;
    };
    var watch = function (img) {
      if (img.__restore || (img.complete && img.naturalWidth)) return;
      img.__restore = true;
      var host = img.parentNode;
      var layer = mk();
      if (img.classList.contains("scene")) {
        // 그림 자체가 칸이라서 위치 기준이 될 감싸개를 둔다
        var w = document.createElement("span");
        w.className = "restore-wrap";
        host.insertBefore(w, img); w.appendChild(img); host = w;
      }
      host.classList.add("restore-host");
      host.appendChild(layer);
      var done = function () { img.removeEventListener("load", done); img.removeEventListener("error", done); layer.classList.add("gone"); setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 400); };
      img.addEventListener("load", done); img.addEventListener("error", done);
    };
    var scan = function (node) {
      if (!node || node.nodeType !== 1) return;
      if (node.matches && node.matches(BIG)) watch(node);
      if (node.querySelectorAll) Array.prototype.forEach.call(node.querySelectorAll(BIG), watch);
    };
    scan(document.body);
    if ("MutationObserver" in window) new MutationObserver(function (ms) {
      ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, scan); });
    }).observe(document.body, { childList: true, subtree: true });
  })();

  root.classList.add("js");
})();
