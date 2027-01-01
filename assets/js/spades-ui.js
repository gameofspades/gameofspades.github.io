/* Spades table: drawing, input, saving. The rules are in spades-engine.js. */
(function () {
  "use strict";
  var E = window.Spades, box = document.getElementById("spades");
  if (!E || !box) return;
  var $ = function (id) { return document.getElementById(id); };
  var NAMES = ["You", "Denise", "Ray", "Marcus"], TEAMS = ["You & Ray", "Denise & Marcus"];
  var SUIT = { S: "spades", H: "hearts", C: "clubs", D: "diamonds" };
  var RANK = { T: "10", J: "jack", Q: "queen", K: "king", A: "ace" };
  var KEY = "spades_v1_", RULES = ["target", "deck", "bags", "blind", "min4", "ten", "mercy"];

  var opts = Object.assign({ level: "normal", speed: "normal", colors: false, sound: true, felt: "blue", target: 500, deck: "classic", bags: true, blind: true, min4: false, ten: false, mercy: false }, load("opts"));
  var stats = Object.assign({ games: 0, won: 0, hands: 0, made: 0, nils: 0, nilsMade: 0, bostons: 0, best: 0 }, load("stats"));
  var g = validSave(load("game"));
  var started = false, timer = null, hinted = null, freshPlay = -1, dealing = false, audio = null, noise = null;

  function load(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} }
  function validSave(s) { return s && s.hands && s.hands.length === 4 && s.rules && s.bids && s.phase && s.phase !== "gameover" ? s : null; }

  /* ---------- Cards ---------- */
  function cardName(c) { return c === "BS" ? "big joker" : c === "LS" ? "little joker" : (RANK[c[0]] || c[0]) + " of " + SUIT[c[1]]; }
  function cls(c) { return "card r" + c[0] + " s" + c[1]; }
  function cardHTML(c) { return '<span class="' + cls(c) + '" role="img" aria-label="' + cardName(c) + '"></span>'; }
  function tilt(c, p) { return ((c.charCodeAt(0) * 7 + c.charCodeAt(1) * 13 + p * 5) % 13) - 6; }
  function sorted(h) { var o = "DCHS"; return h.slice().sort(function (a, b) { return o.indexOf(a[1]) - o.indexOf(b[1]) || E.value(a, g.rules.deck) - E.value(b, g.rules.deck); }); }
  function books(n) { return n + (n === 1 ? " book" : " books"); }
  function hidden() { return started && g.phase === "bid" && g.bids[0] === null && g.looked !== g.handNo && E.canBlind(g, 0); }

  /* ---------- Drawing ---------- */
  function seatText(p) {
    var b = g.bids[p];
    if (b === null) return "";
    if (g.phase === "bid") return b === 0 ? (g.blind[p] ? "Blind Nil" : "Nil") : "Bid " + b;
    if (b === 0) return (g.blind[p] ? "Blind Nil" : "Nil") + (g.won[p] ? ": busted" : "");
    return g.won[p] + " of " + b;
  }
  function drawSeats() {
    for (var p = 0; p < 4; p++) {
      var n = started ? g.hands[p].length : 0, backs = "";
      if (p) for (var i = 0; i < n; i++) backs += '<i class="card back" style="--n:' + (i * 2 + p / 2) + '"></i>';
      var active = started && g.turn === p && /bid|play/.test(g.phase), text = started ? seatText(p) : "";
      if (!text) text = p === 0 ? "Your seat" : p === 2 ? "Your partner" : "Opponent";
      $("seat" + p).className = "seat " + ["south", "west", "north", "east"][p] + (active ? " active" : "");
      $("seat" + p).innerHTML = '<div class="plate"><span class="face f' + p + '"></span>' + (started && g.dealer === p ? '<span class="dealer" title="Dealer">D</span>' : "") +
        '<span class="who">' + NAMES[p] + "<small>" + text + "</small></span></div>" + (backs ? '<div class="backs' + (dealing ? " deal" : "") + '" aria-hidden="true">' + backs + "</div>" : "");
    }
  }
  function drawFelt() {
    var h = "", el = $("spFelt");
    if (!started) h = '<div class="start">' + cardHTML("BS") + cardHTML("AS") + cardHTML("KS") + cardHTML("QS") + "</div>";
    else {
      var w = g.phase === "trickdone" ? E.winning(g).p : -1;
      g.trick.forEach(function (t, i) { h += '<div class="played p' + t.p + (i === freshPlay ? " fresh" : "") + (w === t.p ? " wins" : "") + '" style="--r:' + tilt(t.c, t.p) + 'deg">' + cardHTML(t.c) + "</div>"; });
    }
    el.className = "felt"; el.innerHTML = h;
  }
  function goal(t) {
    if (!started || g.phase === "bid" && g.bids[t] === null && g.bids[t + 2] === null) return "";
    var bid = E.contract(g, t), have = E.counted(g, t), pips = "", known = g.bids[t] !== null && g.bids[t + 2] !== null;
    for (var i = 0; i < Math.max(bid, have); i++) pips += '<i class="' + (i < have ? (i < bid ? "on" : "bag") : "") + '"></i>';
    return '<div class="goal" role="img" aria-label="' + TEAMS[t] + " bid " + bid + ", won " + have + '"><b>' + (t ? "Them" : "Us") + "<span>" + (g.phase === "bid" ? "bid " + bid + (known ? "" : "+") : have + " of " + bid) + '</span></b><div class="pips">' + pips + "</div></div>";
  }
  function drawInfo() {
    [["spUs", 0], ["spThem", 1]].forEach(function (x) {
      $(x[0]).textContent = g ? g.scores[x[1]] : 0;
      $(x[0] + "Bags").textContent = g && g.rules.bags ? g.bags[x[1]] + (g.bags[x[1]] === 1 ? " bag" : " bags") : "";
    });
    $("spGoalUs").innerHTML = goal(0); $("spGoalThem").innerHTML = goal(1);
  }
  var narrow = window.matchMedia("(max-width: 720px)");
  function drawHand() {
    var el = $("spHand"), had = el.contains(document.activeElement);
    el.innerHTML = "";
    if (!started) return;
    var mine = g.turn === 0 && g.phase === "play", ok = mine ? E.legal(g, 0) : g.hands[0], hand = sorted(g.hands[0]), back = hidden();
    el.className = "sp-hand" + (dealing ? " deal" : "");
    var per = narrow.matches && hand.length > 7 ? Math.ceil(hand.length / 2) : 13, rows = [];
    for (var s = 0; s < hand.length; s += per) rows.push(hand.slice(s, s + per));
    rows.forEach(function (cards, ri) {
      var row = document.createElement("div"); row.className = "row"; el.appendChild(row);
      cards.forEach(function (c, i) {
        var b = document.createElement(back ? "span" : "button"), legal = ok.indexOf(c) >= 0;
        b.style.cssText = "--k:" + (i - (cards.length - 1) / 2) + ";--n:" + (ri * per + i) * 2;
        if (back) { b.className = "card back"; row.appendChild(b); return; }
        b.type = "button";
        b.className = cls(c) + (mine && legal ? " can" : "") + (mine && !legal ? " no" : "") + (hinted === c ? " hint" : "");
        b.setAttribute("aria-label", cardName(c));
        if (!mine || !legal) b.setAttribute("aria-disabled", "true");
        b.addEventListener("click", function () { tapCard(c, legal); });
        row.appendChild(b);
      });
    });
    if (had && mine) { var f = el.querySelector(".can"); if (f) f.focus({ preventScroll: true }); }
  }
  narrow.addEventListener("change", drawHand);
  function ask(text, buttons) {
    $("spAsk").className = "sp-ask" + (buttons && buttons.length ? " panel" : "");
    if ($("spPrompt").textContent !== text) $("spPrompt").textContent = text;
    var el = $("spActions"); el.innerHTML = "";
    (buttons || []).forEach(function (b) {
      if (b.el) return el.appendChild(b.el);
      var n = document.createElement("button"); n.type = "button"; n.innerHTML = b.html; n.className = b.cls || ""; n.addEventListener("click", b.go); el.appendChild(n);
    });
  }
  function draw() { $("spSheet").innerHTML = ""; drawInfo(); drawSeats(); drawFelt(); drawHand(); }

  /* ---------- Your turn ---------- */
  function bidPanel() {
    var d = document.createElement("div"), min = E.minBid(g, 0); d.className = "bids";
    for (var i = 0; i <= 13; i++) (function (n) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = n ? n : "Nil"; b.className = (n ? "" : "nil") + (hinted === "bid" + n ? " hint" : "");
      b.setAttribute("aria-label", n ? "Bid " + n : "Bid Nil, zero books"); b.disabled = n > 0 && n < min;
      b.addEventListener("click", function () { doBid(n); }); d.appendChild(b);
    })(i);
    return d;
  }
  function promptPlayer() {
    if (g.phase === "bid") {
      if (hidden()) return ask("You are " + (g.scores[1] - g.scores[0]) + " points behind. Bid Blind Nil for 200, or look at your cards?", [
        { html: "Look at my cards", cls: "primary", go: function () { g.looked = g.handNo; step(); } },
        { html: "Blind Nil", go: function () { doBid(0, true); } }]);
      var ray = g.bids[2], t = "How many books will you win?";
      if (ray !== null) t = "Ray bid " + (ray === 0 ? "Nil" : ray) + ". How many books will you win?";
      if (E.minBid(g, 0) > 1) t += " Your team needs at least 4.";
      return ask(t, [{ el: bidPanel() }]);
    }
    if (!g.trick.length) {
      var locked = !g.broken && g.hands[0].some(function (c) { return c[1] === "S"; }) && g.hands[0].some(function (c) { return c[1] !== "S"; });
      return ask(locked ? "Your lead. Spades are not broken yet." : "Your lead. Play any card.");
    }
    var led = g.trick[0].c[1], can = E.legal(g, 0);
    ask(can[0][1] === led ? "Your turn. Follow " + SUIT[led] + "." : "No " + SUIT[led] + "? Cut with a spade or throw a card away.");
  }
  function doBid(n, blind) { hinted = null; E.bid(g, n, blind); tick(); step(); }
  function tapCard(c, legal) {
    if (g.turn !== 0 || g.phase !== "play") return;
    if (!legal) { $("spPrompt").textContent = g.trick.length ? "You must follow " + SUIT[g.trick[0].c[1]] + "." : "You can't lead a spade until spades are broken."; return; }
    clearTimeout(timer); hinted = null; E.play(g, c); freshPlay = g.trick.length - 1; snap(); step();
  }

  /* ---------- Game flow ---------- */
  var PACE = { slow: 1150, normal: 640, fast: 260 };
  function wait(ms, fn) { clearTimeout(timer); timer = setTimeout(fn, ms); }
  function levelOf(p) { return E.team(p) === 1 ? opts.level : opts.level === "hard" ? "hard" : "normal"; }
  function step() {
    clearTimeout(timer); save("game", g); draw(); freshPlay = -1;
    if (dealing) { for (var d = 0; d < 7; d++) snap(d * .1); dealing = false; }
    var pace = PACE[opts.speed] || 640;
    if (g.phase === "trickdone") {
      var w = E.winning(g), cut = w.c[1] === "S" && g.trick[0].c[1] !== "S";
      ask((w.p === 0 ? "You " + (cut ? "cut and take" : "take") : NAMES[w.p] + (cut ? " cuts and takes" : " takes")) + " the book.");
      return wait(pace * 1.6, function () {
        $("spFelt").className = "felt take to" + w.p; chime(E.team(w.p) === 0);
        wait(Math.min(300, pace * .45), function () { E.endTrick(g); if (g.phase !== "play") record(); step(); });
      });
    }
    if (g.phase === "handdone" || g.phase === "gameover") return showResult();
    if (g.turn === 0) {
      if (g.phase === "play" && g.hands[0].length === 1) { ask("Playing your last card."); return wait(pace, function () { E.play(g, g.hands[0][0]); freshPlay = g.trick.length - 1; snap(); step(); }); }
      return promptPlayer();
    }
    var p = g.turn;
    ask(NAMES[p] + (g.phase === "bid" ? " is bidding…" : " is playing…"));
    wait(pace, function () {
      if (g.phase === "bid") { var b = E.aiBid(g, levelOf(p)); E.bid(g, b.n, b.blind); tick(); }
      else { E.play(g, E.aiCard(g, levelOf(p))); freshPlay = g.trick.length - 1; snap(); }
      step();
    });
  }
  function record() {
    var r = g.result.teams[0];
    stats.hands++; if (!r.set) stats.made++;
    if (g.bids[0] === 0) { stats.nils++; if (!g.won[0]) stats.nilsMade++; }
    if (g.result.boston === 0) stats.bostons++;
    if (r.points > stats.best) stats.best = r.points;
    if (g.phase === "gameover") { stats.games++; if (g.winner === 0) stats.won++; }
    save("stats", stats);
  }
  function showResult() {
    var R = g.result.teams, over = g.phase === "gameover", us = R[0], them = R[1], head, sub;
    if (over) { head = g.winner === 0 ? "You win the game!" : "They win this one"; sub = TEAMS[g.winner] + " finish with " + g.scores[g.winner] + " points."; }
    else if (g.result.boston >= 0) { head = "Boston!"; sub = (g.result.boston ? "They" : "You and Ray") + " took all 13 books."; }
    else { head = us.set ? "You got set" : them.set ? "You set them!" : "Bid made"; sub = "You bid " + us.bid + " and took " + books(us.won) + ". They bid " + them.bid + " and took " + them.won + "."; }
    var col = function (r, t) {
      var n = function (x) { return '<dd class="' + (x < 0 ? "minus" : "") + '">' + (x > 0 ? "+" : "") + x + "</dd>"; };
      return "<div><h4>" + TEAMS[t].replace("&", "&amp;") + "</h4><dl>" + (r.lines.length ? r.lines.map(function (l) { return "<dt>" + l[0] + "</dt>" + n(l[1]); }).join("") : "<dt>No points</dt><dd>0</dd>") +
        '<dt class="sum">Total</dt><dd class="sum">' + r.total + "</dd>" + (g.rules.bags ? "<dt>Bags</dt><dd>" + r.bagTotal + " of 10</dd>" : "") + "</dl></div>";
    };
    ask(over ? "Game over." : "Hand finished.");
    $("spSheet").innerHTML = '<div class="sheet-wrap"><div class="sheet-card" role="dialog" aria-label="Score sheet"><h3>' + head + "</h3><p>" + sub + '</p><div class="cols">' + col(us, 0) + col(them, 1) + '</div><div class="go"><button type="button">' + (over ? "Play again" : "Next hand") + "</button></div></div></div>";
    var b = $("spSheet").querySelector("button");
    b.addEventListener("click", function () { if (over) return newGame(); E.nextHand(g); dealing = true; step(); });
    b.focus({ preventScroll: true });
    if (over && g.winner === 0 || g.result.boston === 0) rain();
  }
  function rain() {
    var d = document.createElement("div"), h = ""; d.className = "suit-rain";
    for (var i = 0; i < 26; i++) h += '<svg style="left:' + (i * 37 % 100) + "%;animation-delay:" + (i * 83 % 900) + 'ms"><use href="#s-S"></use></svg>';
    d.innerHTML = h; $("spTable").appendChild(d); setTimeout(function () { d.remove(); }, 3800);
  }
  function showTable() {
    setTimeout(function () {
      var b = $("spTable").parentNode.getBoundingClientRect(), low = b.bottom + 10 - window.innerHeight;
      if (low > 0) window.scrollBy({ top: low, behavior: "instant" }); else if (b.top < 0 && b.height <= window.innerHeight) window.scrollBy({ top: b.top - 8, behavior: "instant" });
    }, 80);
  }
  function newGame() {
    var rules = {}; RULES.forEach(function (k) { rules[k] = opts[k]; });
    hinted = null; started = true; dealing = true; g = E.newGame(rules); step(); showTable();
  }
  function welcome() {
    draw();
    if (g) ask("Welcome back. Your game is at " + g.scores[0] + " to " + g.scores[1] + ".", [{ html: "Continue", cls: "primary", go: function () { started = true; step(); showTable(); } }, { html: "New game", go: newGame }]);
    else ask("You and Ray play against Denise and Marcus.", [{ html: "Deal the cards", cls: "primary", go: newGame }]);
  }

  /* ---------- Buttons ---------- */
  $("spHint").addEventListener("click", function () {
    if (!started || g.turn !== 0 || !/bid|play/.test(g.phase) || hidden()) return;
    hinted = g.phase === "play" ? E.aiCard(g, "hard") : "bid" + E.aiBid(g, "hard").n;
    drawHand(); promptPlayer();
  });
  var confirming = null;
  $("spNew").addEventListener("click", function () {
    var b = this, reset = function () { clearTimeout(confirming); confirming = null; b.lastElementChild.textContent = "New game"; b.classList.remove("sure"); };
    if (!started || g.phase === "gameover" || confirming) { reset(); return newGame(); }
    b.lastElementChild.textContent = "Sure?"; b.classList.add("sure"); confirming = setTimeout(reset, 3000);
  });
  $("spFull").addEventListener("click", function () { if (document.fullscreenElement) document.exitFullscreen(); else if (box.requestFullscreen) box.requestFullscreen().catch(function () {}); });
  if (!box.requestFullscreen) $("spFull").hidden = true;
  document.addEventListener("fullscreenchange", function () { var t = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen"; $("spFull").title = t; $("spFull").setAttribute("aria-label", t); });
  var dlg = $("spDialog"), info = $("spInfo");
  function open(d) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }
  box.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { var d = b.closest("dialog"); if (d.close) d.close(); else d.removeAttribute("open"); }); });
  function look() { box.classList.toggle("four", opts.colors); box.dataset.felt = opts.felt; }
  function showStats() {
    var pc = function (a, b) { return b ? Math.round(100 * a / b) + "%" : "–"; };
    $("spInfoTitle").textContent = "Your statistics"; $("spReset").hidden = false;
    $("spInfoBody").innerHTML = "<dl>" + [["Games won", stats.won + " of " + stats.games + " (" + pc(stats.won, stats.games) + ")"], ["Team bids made", stats.made + " of " + stats.hands + " (" + pc(stats.made, stats.hands) + ")"], ["Your Nils made", stats.nilsMade + " of " + stats.nils], ["Bostons", stats.bostons], ["Best hand", stats.best + " points"]].map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>"; }).join("") + "</dl>";
  }
  $("spStatsBtn").addEventListener("click", function () { showStats(); open(info); });
  $("spLast").addEventListener("click", function () {
    var t = started && g.lastTrick;
    $("spInfoTitle").textContent = "Last book"; $("spReset").hidden = true;
    $("spInfoBody").innerHTML = t ? '<div class="last-cards">' + t.cards.map(function (x) { return '<div class="' + (x.p === t.winner ? "won" : "") + '">' + cardHTML(x.c) + NAMES[x.p] + "</div>"; }).join("") + "</div><p>" + NAMES[t.winner] + " won this book.</p>" : "<p>No book has been played in this hand yet.</p>";
    open(info);
  });
  var fields = { optLevel: "level", optSpeed: "speed", optFelt: "felt", optTarget: "target", optDeck: "deck", optColors: "colors", optSound: "sound", optBags: "bags", optBlind: "blind", optMin: "min4", optTen: "ten", optMercy: "mercy" };
  $("spOptions").addEventListener("click", function () { Object.keys(fields).forEach(function (id) { var e = $(id); if (e.type === "checkbox") e.checked = opts[fields[id]]; else e.value = opts[fields[id]]; }); open(dlg); });
  dlg.addEventListener("change", function () { Object.keys(fields).forEach(function (id) { var e = $(id); opts[fields[id]] = e.type === "checkbox" ? e.checked : id === "optTarget" ? +e.value : e.value; }); save("opts", opts); look(); });
  $("spReset").addEventListener("click", function () { Object.keys(stats).forEach(function (k) { stats[k] = 0; }); save("stats", stats); showStats(); });

  /* ---------- Sound ---------- */
  function sound(play) { if (!opts.sound) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); play(audio, audio.currentTime); } catch (e) {} }
  function snap(delay) {
    sound(function (a, t) {
      if (!noise) { noise = a.createBuffer(1, a.sampleRate * .07, a.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5); }
      var src = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain();
      src.buffer = noise; src.playbackRate.value = .8 + Math.random() * .3; f.type = "bandpass"; f.frequency.value = 1700; f.Q.value = .7; v.gain.value = .38;
      src.connect(f); f.connect(v); v.connect(a.destination); src.start(t + (delay || 0));
    });
  }
  function note(a, t, freq, len, vol) { var o = a.createOscillator(), v = a.createGain(); o.type = "sine"; o.frequency.value = freq; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0004, t + len); o.connect(v); v.connect(a.destination); o.start(t); o.stop(t + len); }
  function tick() { sound(function (a, t) { note(a, t, 230, .09, .06); }); }
  function chime(good) { sound(function (a, t) { note(a, t, good ? 494 : 247, .22, .045); note(a, t + .07, good ? 740 : 208, .28, .04); }); }

  /* ---------- Keyboard ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector("dialog[open]") || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    var r = $("spTable").getBoundingClientRect();
    if (!document.fullscreenElement && (r.bottom < 120 || r.top > window.innerHeight - 120)) return;
    var k = e.key.toLowerCase(), b = null;
    if (k === "arrowleft" || k === "arrowright") {
      var can = [].slice.call($("spHand").querySelectorAll(".can")), i = can.indexOf(document.activeElement);
      if (can.length) { can[(i < 0 ? (k === "arrowright" ? 0 : can.length - 1) : i + (k === "arrowright" ? 1 : -1) + can.length) % can.length].focus({ preventScroll: true }); e.preventDefault(); } return;
    }
    if (/^[0-9]$/.test(k)) b = $("spActions").querySelectorAll(".bids button")[+k];
    else if (k === "h") b = $("spHint");
    else if (k === "m") { opts.sound = !opts.sound; save("opts", opts); chime(true); return; }
    else if (k === "n") b = $("spSheet").querySelector("button") || $("spActions").querySelector(".primary");
    if (b && !b.disabled) { b.click(); e.preventDefault(); }
  });
  look(); welcome();
})();
