// Photo Day list. Each car is one document in the "photoday" collection,
// separate from the daily checklist, so the morning reset never clears it.
(function () {
  var SHOTS = [["front34","Front corner"],["front","Front"],["side","Side"],["rear34","Rear corner"],["wheel","Wheels"],["dash","Dash"],["seats","Seats"],["odo","Odometer"],["cargo","Cargo"]];
  var root = document.getElementById("photo-day");
  if (!root) return;
  var $ = function (s) { return root.querySelector(s); };
  var strip = $(".pday-strip"), index = $(".pday-index"), msg = $(".pday-msg"), count = $(".pday-count b");
  var col = null, cars = [], frames = {}, cur = 0, chains = {}, pending = {}, order = "";
  var calm = matchMedia("(prefers-reduced-motion: reduce)");

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; }
  function say(t, bad) { msg.textContent = t; msg.classList.toggle("bad", !!bad); }
  function taken(c) { return SHOTS.filter(function (s) { return c.shots[s[0]]; }).length; }
  function isDone(c) { return taken(c) === SHOTS.length; }
  function find(id) { return cars.filter(function (c) { return c.id === id; })[0]; }

  // One write at a time per car, always sending the newest ticks.
  function save(id) {
    pending[id] = (pending[id] || 0) + 1;
    chains[id] = (chains[id] || Promise.resolve()).then(function () {
      var c = find(id);
      return c ? col.doc(id).update({ shots: Object.assign({}, c.shots) }) : null;
    }).then(function () { say("Saved. Same list on your phone and laptop."); }, function () {
      say("That didn't save. Check your signal, then tap the shot again.", true);
    }).then(function () { pending[id]--; });
  }

  function go(i, jump) {
    if (!cars.length) return;
    cur = Math.max(0, Math.min(cars.length - 1, i));
    strip.scrollTo({ left: cur * strip.clientWidth, behavior: jump || calm.matches ? "auto" : "smooth" });
    paint();
  }
  function nextOpen(from) {
    for (var k = 1; k < cars.length; k++) { var j = (from + k) % cars.length; if (!isDone(cars[j])) return j; }
    return -1;
  }

  function makeFrame(c) {
    var f = el("article", "pday-frame"), top = el("div", "pday-name"), left = el("div");
    left.append(el("div", "pday-stock", c.stock), el("div", "pday-veh", c.vehicle));
    if (c.needsStory) left.append(el("span", "pday-flag", "Write-up still to post"));
    top.append(left);
    if (/^https:\/\/www\.harrismazda\.ca\//.test(c.url || "")) {
      var a = el("a", "pday-link", "View listing"); a.href = c.url; a.target = "_blank"; a.rel = "noopener"; top.append(a);
    }
    var grid = el("div", "pday-grid");
    SHOTS.forEach(function (s) {
      var b = el("button", "pday-shot"); b.dataset.k = s[0]; b.append(el("i"), el("span", "", s[1]));
      b.onclick = function () {
        var car = find(c.id); if (!car) return;
        car.shots[s[0]] = !car.shots[s[0]]; paint(); save(c.id);
      };
      grid.append(b);
    });
    var all = el("button", "pday-go");
    all.onclick = function () {
      var car = find(c.id); if (!car) return;
      var on = !isDone(car);
      SHOTS.forEach(function (s) { car.shots[s[0]] = on; });
      if (on) { grid.classList.remove("flash"); void grid.offsetWidth; grid.classList.add("flash"); }
      paint(); save(c.id);
      if (on) { var n = nextOpen(cars.indexOf(car)); if (n >= 0) setTimeout(function () { go(n); }, 450); }
    };
    var off = el("button", "pday-off", "Take this car off the list"), armed = 0;
    off.onclick = function () {
      if (!armed) { armed = setTimeout(function () { armed = 0; off.textContent = "Take this car off the list"; }, 4000); off.textContent = "Tap again to remove " + c.stock; return; }
      col.doc(c.id).delete().then(function () { say(c.stock + " is off the list."); }).catch(function () { say("Couldn't remove it. Try again.", true); });
    };
    f.append(top, grid, all, off);
    f._all = all; f._grid = grid;
    return f;
  }

  function paint() {
    var left = cars.filter(function (c) { return !isDone(c); }).length;
    count.textContent = left;
    cars.forEach(function (c, i) {
      var f = frames[c.id], d = isDone(c);
      f.classList.toggle("done", d);
      f.inert = i !== cur;
      f._all.textContent = d ? "Done. Tap to undo" : "Got them all";
      f._grid.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", c.shots[b.dataset.k] ? "true" : "false"); });
      var t = index.children[i];
      t.classList.toggle("done", d);
      t.setAttribute("aria-current", i === cur ? "true" : "false");
    });
    $(".pday-pos").textContent = cars.length ? "Car " + (cur + 1) + " of " + cars.length : "";
  }

  function build() {
    strip.textContent = ""; index.textContent = ""; frames = {};
    cars.forEach(function (c, i) {
      strip.append(frames[c.id] = makeFrame(c));
      var t = el("button", "", c.stock); t.onclick = function () { go(i); }; index.append(t);
    });
    if (!cars.length) strip.append(el("div", "pday-empty", "No cars on the list. Add one below."));
    $(".pday-nav").hidden = cars.length < 2;
  }

  function receive(snap) {
    var old = cars, keep = cars[cur] && cars[cur].id;
    cars = snap.docs.map(function (d) {
      var x = d.data() || {}, was = old.filter(function (c) { return c.id === d.id; })[0];
      return { id: d.id, stock: String(x.stock || d.id), vehicle: String(x.vehicle || ""), url: String(x.url || ""), needsStory: !!x.needsStory, order: Number(x.order) || 0,
        shots: pending[d.id] && was ? was.shots : Object.assign({}, x.shots) };
    }).sort(function (a, b) { return a.order - b.order; });
    var now = cars.map(function (c) { return [c.id, c.stock, c.vehicle, c.needsStory].join("|"); }).join("\n");
    if (now !== order || !strip.children.length) {
      order = now; build();
      var i = cars.findIndex(function (c) { return c.id === keep; });
      if (i < 0) i = old.length ? Math.min(cur, cars.length - 1) : Math.max(0, cars.findIndex(function (c) { return !isDone(c); }));
      cur = Math.max(0, i); go(cur, true);
    }
    paint();
  }

  var settle;
  strip.addEventListener("scroll", function () {
    clearTimeout(settle);
    settle = setTimeout(function () { var i = Math.round(strip.scrollLeft / strip.clientWidth); if (i !== cur && cars[i]) { cur = i; paint(); } }, 90);
  }, { passive: true });
  var sizer = new ResizeObserver(function () { strip.scrollLeft = cur * strip.clientWidth; });
  sizer.observe(strip);
  $(".pday-prev").onclick = function () { go(cur - 1); };
  $(".pday-next").onclick = function () { go(cur + 1); };

  $(".pday-add").addEventListener("submit", function (e) {
    e.preventDefault();
    var input = $(".pday-add input"), v = input.value.trim(); if (!v) return;
    if (!col) { say("The list isn't connected yet. Try again in a moment.", true); return; }
    var m = v.match(/^(\S+)\s*(.*)$/), stock = m[1].toUpperCase(), id = stock.replace(/[^A-Z0-9-]/g, "");
    if (!id) return;
    if (find(id)) { go(cars.indexOf(find(id))); say(stock + " is already on the list."); return; }
    col.doc(id).set({ stock: stock, vehicle: m[2], url: "", needsStory: false, shots: {}, order: Date.now() })
      .then(function () { input.value = ""; say(stock + " added."); }, function () { say("Couldn't add it. Try again.", true); });
  });

  (async function () {
    var db = null;
    try { db = window.claude && window.claude.use ? await window.claude.use("db") : null; } catch (e) {}
    if (!db) { strip.append(el("div", "pday-empty", "The photo list needs Claude's saved data. Open Lot Bot Copy in Claude to see it.")); return; }
    col = db.collection("photoday");
    col.onSnapshot(receive, function () { say("Lost the live connection. Reopen the page to refresh the list.", true); });
  })();
})();
