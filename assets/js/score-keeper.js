/* Spades score keeper */
(function () {
  "use strict";
  var f = document.getElementById("keeper"); if (!f) return;
  var $ = function (id) { return document.getElementById(id); }, KEY = "spades_keeper_v1", data = { names: ["Team 1", "Team 2"], hands: [] };
  try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.hands && d.names) data = d; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
  var NIL = { none: 0, made: 100, bust: -100, bmade: 200, bbust: -200 };
  function points(t) {
    var n = NIL[t.nil] || 0, lost = n < 0 ? t.nilBooks : 0, have = t.won - lost, p = n, bags = lost, set = false;
    if (t.bid > 0) { if (have >= t.bid) { p += t.bid * 10; bags += have - t.bid; } else { p -= t.bid * 10; set = true; } } else bags = t.won;
    return { p: p + bags, bags: bags, set: set };
  }
  function draw() {
    var tot = [0, 0], bag = [0, 0], rows = "", penal = $("kBags").checked;
    data.hands.forEach(function (h, i) {
      var c = h.map(function (t, x) { var r = points(t), cut = 0; bag[x] += r.bags; if (penal && bag[x] >= 10) { bag[x] -= 10; cut = -100; } tot[x] += r.p + cut; return "<td>" + t.bid + "/" + t.won + (t.nil !== "none" ? " Nil" : "") + "</td><td>" + (r.p + cut > 0 ? "+" : "") + (r.p + cut) + "</td><td><strong>" + tot[x] + "</strong></td>"; });
      rows += '<tr><th scope="row">' + (i + 1) + "</th>" + c.join("") + "</tr>";
    });
    [0, 1].forEach(function (x) { $("kTot" + x).textContent = tot[x]; $("kBag" + x).textContent = bag[x] + (bag[x] === 1 ? " bag" : " bags"); document.querySelectorAll("[data-name='" + x + "']").forEach(function (e) { e.textContent = data.names[x]; }); });
    $("kRows").innerHTML = rows || '<tr><td colspan="7">No hands yet. Add your first one above.</td></tr>';
    $("kUndo").disabled = !data.hands.length;
  }
  [0, 1].forEach(function (x) {
    $("kName" + x).value = data.names[x];
    $("kName" + x).addEventListener("input", function () { data.names[x] = this.value.trim() || "Team " + (x + 1); save(); draw(); });
    $("kNil" + x).addEventListener("change", function () { $("kNilBox" + x).hidden = !/bust/.test(this.value); });
  });
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = "", h = [0, 1].map(function (x) {
      var nil = $("kNil" + x).value, t = { bid: +$("kBid" + x).value, won: +$("kWon" + x).value, nil: nil, nilBooks: /bust/.test(nil) ? +$("kNB" + x).value : 0 };
      if ($("kBid" + x).value === "" || $("kWon" + x).value === "") bad = "Fill in the bid and the books won for both teams.";
      if (t.nilBooks > t.won) bad = "The Nil player can't have more books than the whole team.";
      if (/bust/.test(nil) && t.nilBooks < 1) bad = "A busted Nil took at least 1 book.";
      return t;
    });
    if (!bad && h[0].won + h[1].won !== 13) bad = "The books won must add up to 13. You have " + (h[0].won + h[1].won) + ".";
    $("kErr").textContent = bad; if (bad) return;
    data.hands.push(h); save(); draw();
    [0, 1].forEach(function (x) { $("kBid" + x).value = $("kWon" + x).value = ""; $("kNil" + x).value = "none"; $("kNilBox" + x).hidden = true; });
    $("kBid0").focus();
  });
  $("kUndo").addEventListener("click", function () { data.hands.pop(); save(); draw(); });
  $("kClear").addEventListener("click", function () { var b = this; if (b.dataset.sure) { data.hands = []; save(); draw(); b.textContent = "New game"; delete b.dataset.sure; } else { b.dataset.sure = 1; b.textContent = "Sure? Tap again"; setTimeout(function () { b.textContent = "New game"; delete b.dataset.sure; }, 3000); } });
  $("kBags").addEventListener("change", draw);
  draw();
})();
