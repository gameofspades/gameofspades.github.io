/* Spades rules and computer players. No page code in this file. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Spades = factory();
})(this, function () {
  "use strict";
  var SUITS = ["S", "H", "C", "D"], RANKS = "23456789TJQKA";

  // Jokers are written BS (big) and LS (little): they belong to the spade suit
  function rank(c) { return c[0]; }
  function suit(c) { return c[1]; }
  function team(p) { return p % 2; }
  function next(p) { return (p + 1) % 4; }
  function partner(p) { return (p + 2) % 4; }
  function value(c, deck) {
    if (c === "BS") return 17;
    if (c === "LS") return 16;
    if (c === "2S" && deck === "deuce") return 15;
    return RANKS.indexOf(c[0]) + 2;
  }
  function power(c, led, deck) { return c[1] === "S" ? 100 + value(c, deck) : c[1] === led ? value(c, deck) : 0; }

  function newDeck(kind) {
    var d = [];
    SUITS.forEach(function (s) { RANKS.split("").forEach(function (r) { d.push(r + s); }); });
    if (kind !== "classic") d = d.filter(function (c) { return c !== "2C" && c !== "2H"; }).concat(["BS", "LS"]);
    return d;
  }
  function shuffle(a, rng) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var DEFAULTS = { target: 500, deck: "classic", bags: true, blind: true, min4: false, ten: false, mercy: false };

  function newGame(rules, rng) {
    rng = rng || Math.random;
    var g = { rules: Object.assign({}, DEFAULTS, rules), scores: [0, 0], bags: [0, 0], dealer: Math.floor(rng() * 4), handNo: 0, log: [] };
    return deal(g, rng);
  }
  function deal(g, rng) {
    rng = rng || Math.random;
    var d = shuffle(newDeck(g.rules.deck), rng);
    g.handNo++;
    g.hands = [d.slice(0, 13), d.slice(13, 26), d.slice(26, 39), d.slice(39, 52)];
    g.bids = [null, null, null, null];
    g.blind = [false, false, false, false];
    g.won = [0, 0, 0, 0];
    g.trick = []; g.lastTrick = null; g.played = []; g.broken = false; g.result = null;
    g.voids = [{}, {}, {}, {}]; g.by = [[], [], [], []];
    g.turn = next(g.dealer); g.leader = g.turn;
    g.phase = "bid";
    return g;
  }
  function nextHand(g, rng) { g.dealer = next(g.dealer); return deal(g, rng); }

  /* ---------- Bidding ---------- */
  function canBlind(g, p) { return g.rules.blind && g.phase === "bid" && g.bids[p] === null && g.scores[team(p)] <= g.scores[1 - team(p)] - 100; }
  // With a board minimum, a team without a Nil must reach 4 together
  function minBid(g, p) {
    var b = g.bids[partner(p)];
    if (!g.rules.min4 || b === null || b === 0) return 1;
    return Math.max(1, 4 - b);
  }
  function bid(g, n, blind) {
    var p = g.turn;
    if (g.phase !== "bid") throw new Error("not bidding");
    if (!(n === 0 || (n >= minBid(g, p) && n <= 13))) throw new Error("bad bid " + n);
    if (blind && !(n === 0 && canBlind(g, p))) throw new Error("no blind nil");
    g.bids[p] = n; g.blind[p] = !!blind;
    if (g.bids.every(function (b) { return b !== null; })) { g.phase = "play"; g.turn = g.leader = next(g.dealer); }
    else g.turn = next(p);
    return g;
  }
  function contract(g, t) { return (g.bids[t] || 0) + (g.bids[t + 2] || 0); }
  // Tricks that count toward the contract: a broken Nil does not help the partner
  function counted(g, t) { return (g.bids[t] === 0 ? 0 : g.won[t]) + (g.bids[t + 2] === 0 ? 0 : g.won[t + 2]); }

  /* ---------- Play ---------- */
  function legal(g, p) {
    var h = g.hands[p];
    if (g.trick.length) {
      var led = suit(g.trick[0].c), f = h.filter(function (c) { return c[1] === led; });
      return f.length ? f : h.slice();
    }
    if (g.broken) return h.slice();
    var n = h.filter(function (c) { return c[1] !== "S"; });
    return n.length ? n : h.slice();
  }
  function winning(g) {
    var led = suit(g.trick[0].c), b = g.trick[0];
    for (var i = 1; i < g.trick.length; i++) if (power(g.trick[i].c, led, g.rules.deck) > power(b.c, led, g.rules.deck)) b = g.trick[i];
    return b;
  }
  function play(g, c) {
    var p = g.turn;
    if (g.phase !== "play" || legal(g, p).indexOf(c) < 0) throw new Error("illegal card " + c);
    if (g.trick.length && c[1] !== g.trick[0].c[1]) g.voids[p][g.trick[0].c[1]] = 1;
    g.hands[p].splice(g.hands[p].indexOf(c), 1);
    g.trick.push({ p: p, c: c }); g.played.push(c); if (g.by) g.by[p].push(c);
    if (c[1] === "S") g.broken = true;
    if (g.trick.length === 4) g.phase = "trickdone"; else g.turn = next(p);
    return g;
  }
  function endTrick(g) {
    var w = winning(g).p;
    g.won[w]++; g.lastTrick = { cards: g.trick, winner: w }; g.trick = [];
    g.turn = g.leader = w;
    if (g.hands[w].length) { g.phase = "play"; return g; }
    return score(g);
  }

  /* ---------- Scoring ---------- */
  function scoreTeam(g, t) {
    var r = { bid: contract(g, t), won: g.won[t] + g.won[t + 2], lines: [], points: 0, bags: 0, penalty: 0 };
    var have = counted(g, t), add = function (text, n) { r.lines.push([text, n]); r.points += n; };
    [t, t + 2].forEach(function (p) {
      if (g.bids[p] !== 0) return;
      var v = g.blind[p] ? 200 : 100, ok = g.won[p] === 0;
      add((g.blind[p] ? "Blind Nil " : "Nil ") + (ok ? "made" : "busted"), ok ? v : -v);
    });
    if (r.bid > 0) {
      var wheels = g.rules.ten && r.bid === 10;
      if (have >= r.bid) add(wheels ? "10-for-200" : "Bid " + r.bid + " made", wheels ? 200 : r.bid * 10);
      else { add("Set on a bid of " + r.bid, wheels ? -200 : -r.bid * 10); r.set = true; }
    }
    // Extra books, including those of a busted Nil
    var extra = (r.bid > 0 ? Math.max(0, have - r.bid) : 0) + (r.won - have);
    if (r.set) extra = r.won - have;
    r.bags = extra;
    if (extra) add(extra + (extra === 1 ? " bag" : " bags"), extra);
    return r;
  }
  function score(g) {
    var res = [0, 1].map(function (t) { return scoreTeam(g, t); });
    res.forEach(function (r, t) {
      if (g.rules.bags) {
        g.bags[t] += r.bags;
        if (g.bags[t] >= 10) { g.bags[t] -= 10; r.penalty = -100; r.lines.push(["10 bags", -100]); r.points -= 100; }
      }
      g.scores[t] += r.points; r.total = g.scores[t]; r.bagTotal = g.bags[t];
    });
    g.result = { teams: res, boston: res[0].won === 13 ? 0 : res[1].won === 13 ? 1 : -1 };
    g.log.push([res[0].points, res[1].points, g.scores[0], g.scores[1]]);
    var a = g.scores[0], b = g.scores[1], over = a >= g.rules.target || b >= g.rules.target || (g.rules.mercy && (a <= -200 || b <= -200));
    g.phase = over && a !== b ? "gameover" : "handdone";
    if (g.phase === "gameover") g.winner = a > b ? 0 : 1;
    return g;
  }

  /* ---------- Computer players ---------- */
  function bySuit(h) { var o = { S: [], H: [], C: [], D: [] }; h.forEach(function (c) { o[c[1]].push(c); }); return o; }
  function est(hand, deck) {
    var o = bySuit(hand), v = function (c) { return value(c, deck); }, t = 0;
    var high = (deck === "classic" ? ["AS", "KS", "QS", "JS"] : deck === "joker" ? ["BS", "LS", "AS", "KS"] : ["BS", "LS", "2S", "AS"]);
    var sp = o.S.slice().sort(function (a, b) { return v(b) - v(a); }), n = sp.length;
    high.forEach(function (c, i) { if (sp.indexOf(c) >= 0) t += [1, n >= 2 ? .96 : .55, n >= 3 ? .8 : .3, n >= 4 ? .62 : .18][i]; });
    var low = sp.filter(function (c) { return high.indexOf(c) < 0; }).length, hi = n - low;
    t += Math.max(0, n - Math.max(3, hi)) * .86;
    var ruffs = Math.min(low, 3);
    ["H", "C", "D"].forEach(function (s) {
      var x = o[s], L = x.length, has = function (r) { return x.indexOf(r + s) >= 0; };
      if (has("A")) t += L <= 5 ? .93 : L === 6 ? .8 : .62;
      if (has("K")) t += L === 1 ? .22 : L <= 4 ? (has("A") ? .8 : .66) : L === 5 ? .5 : .3;
      if (has("Q")) t += L <= 1 ? .03 : L <= 4 ? (has("A") || has("K") ? .36 : .2) : .1;
      if (L === 0 && ruffs > 0) { var a = Math.min(ruffs, 2); t += a * .78; ruffs -= a; }
      else if (L === 1 && ruffs > 0) { t += .62; ruffs--; }
      else if (L === 2 && ruffs > 0) { t += .28; ruffs -= .5; }
    });
    return t;
  }
  // How risky is a Nil? Lower is safer
  function nilRisk(hand, deck) {
    var o = bySuit(hand), r = 0;
    o.S.forEach(function (c) { var v = value(c, deck); if (v >= 14) r += 9; else if (v === 13) r += 2.6; else if (v === 12) r += 1.3; else if (v === 11) r += .7; else if (v >= 9) r += .3; });
    r += Math.max(0, o.S.length - 3) * 1.1;
    ["H", "C", "D"].forEach(function (s) {
      var v = o[s].map(function (c) { return value(c, deck); }).sort(function (a, b) { return a - b; });
      // Each card needs enough smaller cards under it
      v.forEach(function (x, i) { var safe = 4 + i * 2.6; if (x > safe) r += (x - safe) * (i < 3 ? .085 : .03) * (v.length < 3 ? 1.25 : 1); });
    });
    return r;
  }
  function aiBid(g, level, rng) {
    rng = rng || Math.random;
    var p = g.turn, t = team(p), deck = g.rules.deck, h = g.hands[p], pb = g.bids[partner(p)], min = minBid(g, p);
    var behind = g.scores[1 - t] - g.scores[t], far = g.scores[1 - t] >= g.rules.target * .7;
    if (canBlind(g, p) && behind >= 250 && far && pb !== 0 && level !== "easy" && rng() < .35) return { n: 0, blind: true };
    var e = est(h, deck), risk = nilRisk(h, deck);
    if (level === "easy") e += (rng() - .5) * 1.6;
    if (pb !== 0 && risk < (e < 1.6 ? 1.05 : .7) && e < 2.6 && (pb === null || pb >= 3) && (level !== "easy" || rng() < .5)) return { n: 0, blind: false };
    var n = Math.round(e - .12);
    if (pb === 0) n = Math.round(e - .35);
    var said = g.bids.filter(function (b) { return b !== null; }), sum = said.reduce(function (a, b) { return a + b; }, 0);
    if (said.length === 3) {
      // The last bidder knows how many books are left
      if (sum + n > 12 && n > 1) n -= 1;
      if (sum + n < 9 && e - n > -.3) n += 1;
      if (sum + n > 13 && n > 2) n -= 1;
    }
    if (g.rules.ten && pb && pb + n === 10 && e + pb < 10.6) n -= 1;
    return { n: Math.max(min, Math.min(13, n)), blind: false };
  }

  function makeSorter(deck) { return function (a, b) { return value(a, deck) - value(b, deck); }; }
  // Rule-of-thumb card choice. Uses only what player p can know
  function policy(g, p, rng) {
    var ok = legal(g, p); if (ok.length === 1) return ok[0];
    var deck = g.rules.deck, low = makeSorter(deck), t = team(p), pa = partner(p);
    ok.sort(low);
    var left = g.hands[p].length, nil = g.bids[p] === 0 && g.won[p] === 0, pnil = g.bids[pa] === 0 && g.won[pa] === 0;
    var need = contract(g, t) - counted(g, t), oneed = contract(g, 1 - t) - counted(g, 1 - t);
    var spare = left - Math.max(0, need) - Math.max(0, oneed);
    var canSet = oneed > 0 && spare <= 1, want = need > 0 || canSet;
    var onil = [next(p), next(pa)].filter(function (q) { return g.bids[q] === 0 && g.won[q] === 0; });
    var seen = {}; g.played.forEach(function (c) { seen[c] = 1; }); g.hands[p].forEach(function (c) { seen[c] = 1; });
    var boss = function (c) { // no higher unseen card in this suit
      var all = newDeckCache(deck); for (var i = 0; i < all.length; i++) if (all[i][1] === c[1] && !seen[all[i]] && value(all[i], deck) > value(c, deck)) return false; return true;
    };
    var side = ok.filter(function (c) { return c[1] !== "S"; }), sp = ok.filter(function (c) { return c[1] === "S"; });
    var last = function (a) { return a[a.length - 1]; };

    if (!g.trick.length) {
      var o = bySuit(ok);
      if (nil) { // lead the smallest card, from the safest suit
        return ok.reduce(function (b, c) { return value(c, deck) + (c[1] === "S" ? 4 : 0) - o[c[1]].length * .3 < value(b, deck) + (b[1] === "S" ? 4 : 0) - o[b[1]].length * .3 ? c : b; });
      }
      if (pnil) { // cover the partner with high cards
        var hv = ok.filter(boss); if (hv.length) return last(hv.sort(low));
        return last(side.length ? side : ok);
      }
      if (onil.length && need <= 2) { var l = side.length ? side[0] : ok[0]; if (value(l, deck) < 8) return l; }
      if (want) {
        var b = side.filter(boss);
        if (b.length) { b.sort(function (x, y) { return o[x[1]].length - o[y[1]].length; }); return b[0]; }
        if (sp.length >= 4 && boss(last(sp))) return last(sp);
        var mine = bySuit(g.hands[p]), shorts = side.filter(function (c) { return mine[c[1]].length <= 2 && mine.S.length && value(c, deck) < 12; });
        if (shorts.length) return shorts[0];
        var sBoss = sp.filter(boss); if (sBoss.length && !side.length) return last(sBoss);
        var safe = side.filter(function (c) { return value(c, deck) < 13; });
        return (safe.length ? safe : ok)[0];
      }
      return (side.length ? side : ok)[0];
    }

    var led = g.trick[0].c[1], best = winning(g), bp = power(best.c, led, deck), pw = function (c) { return power(c, led, deck); };
    var wins = ok.filter(function (c) { return pw(c) > bp; }), loses = ok.filter(function (c) { return pw(c) <= bp; }), lastSeat = g.trick.length === 3;
    var follow = ok[0][1] === led;
    if (nil) {
      if (loses.length) {
        if (follow) return last(loses);
        var hs = loses.filter(function (c) { return c[1] === "S"; }); if (hs.length && value(last(hs), deck) > 9) return last(hs);
        var sl = loses.filter(function (c) { return c[1] !== "S"; });
        return last(sl.length ? sl : loses);
      }
      return lastSeat ? last(wins) : wins[0];
    }
    if (pnil) {
      if (best.p === pa) { if (wins.length) return last(wins); return loses[0]; }
      if (!playedBy(g, pa) && wins.length && follow) return last(wins);
      if (!playedBy(g, pa) && wins.length && need > 0) return wins[0];
    }
    // Try to push an opponent's Nil into winning
    if (onil.indexOf(best.p) >= 0 && loses.length && need <= left - 1) return follow ? last(loses) : dump(loses);
    if (want) {
      if (best.p === pa && (lastSeat || boss(best.c) || (best.c[1] === "S" && led !== "S") || (follow && value(best.c, deck) >= 12))) return loses.length ? junk(loses) : ok[0];
      if (wins.length) {
        if (lastSeat) return wins[0];
        if (!follow) return wins[0];
        var bw = wins.filter(boss); if (bw.length) return last(bw);
        if (led === "S") return need > 0 && g.trick.length === 2 ? wins[0] : ok[0];
        return g.trick.length === 2 ? last(wins) : ok[0];
      }
      return junk(loses);
    }
    // Enough books: duck and get rid of winners
    if (loses.length) return follow ? last(loses) : dump(loses);
    return lastSeat ? last(wins) : wins[0];

    function junk(a) { var n = a.filter(function (c) { return c[1] !== "S"; }); if (!n.length) return a[0]; if (n[0][1] === led) return n[0]; var m = bySuit(g.hands[p]); return n.reduce(function (x, y) { var fx = value(x, deck) + m[x[1]].length * .4, fy = value(y, deck) + m[y[1]].length * .4; return fy < fx ? y : x; }); }
    function dump(a) { var s = a.filter(function (c) { return c[1] === "S"; }), n = a.filter(function (c) { return c[1] !== "S"; }); if (n.length) return n.slice().sort(low).pop(); return last(s); }
  }
  function playedBy(g, p) { return g.trick.some(function (x) { return x.p === p; }); }
  var cache = {}; function newDeckCache(k) { return cache[k] || (cache[k] = newDeck(k)); }

  /* Strong player: imagine many possible deals of the unseen cards and play each one out */
  function clone(g) {
    return { rules: g.rules, scores: g.scores.slice(), bags: g.bags.slice(), bids: g.bids, blind: g.blind, won: g.won.slice(), trick: g.trick.slice(), played: g.played.slice(), broken: g.broken, voids: [{}, {}, {}, {}], turn: g.turn, leader: g.leader, phase: g.phase, hands: null, log: [], dealer: g.dealer };
  }
  function sample(g, p, rng) {
    var known = {}; g.played.forEach(function (c) { known[c] = 1; }); g.hands[p].forEach(function (c) { known[c] = 1; });
    var unseen = newDeckCache(g.rules.deck).filter(function (c) { return !known[c]; });
    var need = [0, 1, 2, 3].map(function (q) { return q === p ? 0 : g.hands[q].length; });
    for (var tries = 0; tries < 30; tries++) {
      var d = shuffle(unseen.slice(), rng), h = [[], [], [], []], okd = true, strict = tries < 25;
      // Hardest cards to place go first
      if (strict) d.sort(function (a, b) { return places(a) - places(b); });
      for (var i = 0; i < d.length && okd; i++) {
        var c = d[i], opt = [0, 1, 2, 3].filter(function (q) { return q !== p && h[q].length < need[q] && (!strict || !g.voids[q][c[1]]); });
        if (!opt.length) { okd = false; break; }
        // A Nil bidder rarely holds the top spades
        if (c[1] === "S" && value(c, g.rules.deck) >= 13 && opt.length > 1) { var o2 = opt.filter(function (q) { return g.bids[q] !== 0; }); if (o2.length) opt = o2; }
        var w = opt.map(function (q) { return need[q] - h[q].length; }), tot = w.reduce(function (a, b) { return a + b; }, 0), r = rng() * tot, k = 0;
        while (r >= w[k] && k < w.length - 1) { r -= w[k]; k++; }
        h[opt[k]].push(c);
      }
      if (okd) { h[p] = g.hands[p].slice(); return h; }
    }
    return null;
    function places(c) { var n = 0; for (var q = 0; q < 4; q++) if (q !== p && !g.voids[q][c[1]]) n++; return n; }
  }
  // Of a few possible deals, take the one that fits the bids best
  function fitting(g, p, rng) {
    var best = null, bs = 1e9;
    for (var i = 0; i < 4; i++) {
      var h = sample(g, p, rng), e = 0; if (!h) break;
      if (!g.by) return h;
      for (var q = 0; q < 4; q++) if (q !== p) {
        var full = h[q].concat(g.by[q]);
        if (g.bids[q] === 0) e += g.blind[q] ? 0 : nilRisk(full, g.rules.deck) * 1.2; else e += Math.pow(est(full, g.rules.deck) - g.bids[q], 2);
      }
      if (e < bs) { bs = e; best = h; }
    }
    return best;
  }
  function worth(g, t) { // points of the finished hand, with a price for bags
    var d = [0, 1].map(function (x) { var r = scoreTeam(g, x); return r.points - r.bags * (g.rules.bags ? 7 + (g.bags[x] + r.bags >= 10 ? 25 : 0) : 0); });
    return d[t] - d[1 - t];
  }
  function strong(g, p, n, rng) {
    var ok = legal(g, p); if (ok.length === 1) return ok[0];
    var deck = g.rules.deck, held = g.hands[p], all = newDeckCache(deck);
    // Equal neighbors (such as 7 and 8 of one suit) need only one test
    var gone = {}; g.played.forEach(function (c) { gone[c] = 1; }); g.trick.forEach(function (x) { delete gone[x.c]; });
    ok.sort(makeSorter(deck));
    var tests = ok.filter(function (c, i) {
      var b = ok.filter(function (x) { return x[1] === c[1] && value(x, deck) < value(c, deck); }).pop(); if (!b) return true;
      return all.some(function (x) { return x[1] === c[1] && value(x, deck) > value(b, deck) && value(x, deck) < value(c, deck) && !gone[x] && held.indexOf(x) < 0; });
    });
    var t = team(p), first = policy(g, p), res = tests.map(function () { return []; });
    if (tests.length === 1) return first;
    for (var i = 0; i < n; i++) {
      var h = fitting(g, p, rng); if (!h) return first;
      for (var k = 0; k < tests.length; k++) {
        var s = clone(g); s.hands = h.map(function (x) { return x.slice(); });
        play(s, tests[k]);
        while (true) {
          if (s.phase === "trickdone") { var w = winning(s).p; s.won[w]++; s.trick = []; s.turn = w; if (!s.hands[w].length) break; s.phase = "play"; }
          play(s, policy(s, s.turn));
        }
        res[k].push(worth(s, t));
      }
    }
    // Leave the rule of thumb only when another card is clearly better
    var base = tests.indexOf(first), pick = first, top = 0;
    if (base < 0) { var fv = value(first, deck); base = 0; tests.forEach(function (c, j) { if (c[1] === first[1] && value(c, deck) <= fv) base = j; }); }
    res.forEach(function (x, j) {
      if (j === base) return;
      var m = 0, v = 0; x.forEach(function (y, q) { m += y - res[base][q]; }); m /= n;
      x.forEach(function (y, q) { v += Math.pow(y - res[base][q] - m, 2); });
      var sure = m - 1.15 * Math.sqrt(v / n / Math.max(1, n - 1));
      if (sure > top) { top = sure; pick = tests[j]; }
    });
    return pick;
  }
  function aiCard(g, level, rng) {
    rng = rng || Math.random; var p = g.turn;
    if (level === "easy" && rng() < .22) { var ok = legal(g, p); return ok[Math.floor(rng() * ok.length)]; }
    if (level === "hard") return strong(g, p, 36, rng);
    return policy(g, p);
  }

  return { SUITS: SUITS, RANKS: RANKS, rank: rank, suit: suit, value: value, team: team, next: next, partner: partner, newDeck: newDeck, newGame: newGame, nextHand: nextHand, bid: bid, minBid: minBid, canBlind: canBlind, contract: contract, counted: counted, legal: legal, winning: winning, play: play, endTrick: endTrick, scoreTeam: scoreTeam, aiBid: aiBid, aiCard: aiCard, est: est, nilRisk: nilRisk };
});
