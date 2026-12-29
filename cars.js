// The car pages: browse, one car, the lot map and the key board.
{
const { esc, A, F, TY, STEPS, SPOTS, KEYS, SHOTS, btn, fill, pic, title } = LB;
const NEED = { photos: "Needs photos", story: "Needs a story", sticker: "Needs a sticker", front: "Needs to come up front", posted: "Ready to post", "": "All done" };
const href = c => SITE.carHref(esc(c.stock)), many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;
const waited = c => c.days === null ? "" : c.days ? `${many(c.days, "day")} waiting` : "Added today";
const big = c => esc(title(c)).replace(/\S*-\S*/g, "<span class=\"keep\">$&</span>"); // CX-5 stays on one line
const loading = () => LB.status() === "Getting your lists";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const chip = (a, s, k, label, on) => `<button type="button" class="chip" aria-pressed="${!!on}" data-a="${a}" data-s="${esc(s)}" data-k="${esc(k)}">${esc(label)}</button>`;

// Fill a part, keeping keyboard focus on the same control when it is still there.
const keyOf = n => n.id || [n.dataset.a, n.dataset.s, n.dataset.k, n.dataset.id].join("|");
function put(node, html) {
  if (node.last === html && !node.querySelector("input,textarea")) return;
  const at = document.activeElement, k = at !== node && node.contains(at) && keyOf(at);
  fill(node, html); node.last = html;
  if (k) (([...node.querySelectorAll("button,input,textarea")].find(n => keyOf(n) === k)) || node.querySelector("button"))?.focus({ preventScroll: true });
}

// ---------- browse ----------
const view = { q: "", f: "", sort: "wait" }; let trail = [];
const FILTERS = [["", "All"], ["photos", "Need photos"], ["story", "Need a story"], ["sticker", "Need a sticker"], ["front", "Not up front"], ["posted", "Not posted"], ["done", "All done"]];
const age = c => c.days ?? -1;
const SORTS = {
  wait: ["Waiting longest", (a, b) => age(b) - age(a) || a.added - b.added],
  fresh: ["Newest first", (a, b) => b.added - a.added],
  near: ["Closest to done", (a, b) => b.count - a.count || age(b) - age(a)],
  name: ["Model, A to Z", (a, b) => a.name.localeCompare(b.name) || b.year - a.year],
  stock: ["Stock number", (a, b) => a.stock.localeCompare(b.stock, "en", { numeric: true })]
};
const fits = (c, f) => !f || (f === "done" ? !c.next : !c.done[f]);
const found = () => { const words = view.q.toLowerCase().split(/\s+/).filter(Boolean); return LB.cars().filter(c => { const s = `${c.stock} ${title(c)}`.toLowerCase(), plain = s.replace(/-/g, ""); return words.every(w => s.includes(w) || plain.includes(w.replace(/-/g, "") || w)); }); }; // cx5 finds CX-5
const card = (c, lead) => `<li class="${lead ? "lead" : ""}"><a href="${href(c)}" data-carcard>${pic(c)}<span class="about"><span class="name">${big(c)}</span><span class="meta">${esc([c.stock, waited(c)].filter(Boolean).join(", "))}</span><span class="bar" aria-hidden="true">${STEPS.map((s, i) => `<i class="${i < c.count ? "on" : ""}"></i>`).join("")}</span><span class="state"><span class="need">${NEED[c.next]}</span>${c.next ? ` <span class="count">${c.count} of ${STEPS.length} done</span>` : ""}</span></span></a></li>`;
function drawList(el) {
  const hits = found(), L = hits.filter(c => fits(c, view.f)).sort(SORTS[view.sort][1]);
  trail = L.map(c => c.stock);
  put(el.querySelector(".filters"), FILTERS.map(([k, l]) => `<button type="button" class="chip" aria-pressed="${view.f === k}" data-a="carsFilter" data-k="${k}">${l} <span>${hits.filter(c => fits(c, k)).length}</span></button>`).join(""));
  el.querySelector(".found").textContent = L.length ? many(L.length, "car") : "";
  const all = LB.cars().length;
  put(el.querySelector(".results"), L.length ? `<ul class="grid">${L.map((c, i) => card(c, !i && L.length !== 2)).join("")}</ul>`
    : loading() ? `<p class="none lede">Getting your lists</p>`
    : all ? `<div class="none"><h2>No cars here</h2><p class="lede">${view.q ? `Nothing matches "${esc(view.q)}"${view.f ? " with that filter" : ""}.` : view.f === "done" ? "No car has all five steps done yet." : "Every car has this one done."}</p>${btn("carsClear", "Show all cars", {}, "pri")}</div>`
    : `<div class="none"><h2>No cars yet</h2><p class="lede">Add the first one above with its stock number.</p></div>`);
}
SITE.page("cars", {
  mount(el) {
    el.innerHTML = `<div class="wrap pagehead"><div><h1>Cars</h1><p class="lede sum"></p></div>
      <form class="add" data-f="carsAdd"><label for="cars-new">Add a car</label><input id="cars-new" data-draft placeholder="Stock number, then vehicle" autocomplete="off" enterkeyhint="done"><button class="btn pri">Add</button></form></div>
    <div class="wrap"><div class="tools"><input type="search" id="cars-q" data-t="carsQ" value="${esc(view.q)}" placeholder="Search by model or stock number" aria-label="Search cars" autocomplete="off"><select id="cars-sort" data-t="carsSort" aria-label="Sort cars">${Object.entries(SORTS).map(([k, s]) => `<option value="${k}"${view.sort === k ? " selected" : ""}>${s[0]}</option>`).join("")}</select></div>
      <div class="filters" role="group" aria-label="Filter cars"></div><p class="found" role="status"></p><div class="results"></div></div>`;
    fill(el.querySelector("form"), el.querySelector("form").innerHTML);
  },
  draw(el) {
    const L = LB.cars(), n = k => L.filter(c => !c.done[k]).length;
    el.querySelector(".sum").textContent = L.length ? `${many(L.length, "car")} on your list. ${n("photos") ? `${n("photos")} still ${n("photos") === 1 ? "needs" : "need"} photos.` : "Photos are all done."}` : loading() ? "Getting your lists" : "Nothing on your list yet.";
    drawList(el);
  }
});
const redoList = () => { const el = LB.$("#app"); if (el.classList.contains("p-cars")) drawList(el); };
TY.carsQ = (d, v) => { view.q = v; redoList(); };
TY.carsSort = (d, v) => { view.sort = v; redoList(); };
A.carsFilter = d => { view.f = d.k; redoList(); };
A.carsClear = () => { view.q = view.f = ""; LB.$("#cars-q").value = ""; redoList(); LB.$("#cars-q").focus({ preventScroll: true }); };
F.carsAdd = v => { const s = LB.norm(v.split(/\s+/)[0]); if (!LB.car(s) && !LB.D.cars.get(s)?.out) LB.addCar(v); if (LB.car(s) || LB.D.cars.get(s)?.out) SITE.go("car-" + s.toLowerCase()); };

// ---------- one car ----------
const PARTS = [["place", "Parking and key"], ["shots", "Shots"], ["story", "Story"], ["price", "Details"], ["post", "Post"], ["rems", "Reminders"]];
let watch = null, drafting = "";
const canUpload = () => LB.T.photos().includes("data-up=");
function lost(el, s) {
  const off = LB.D.cars.get(s)?.out, digits = s.replace(/\D/g, ""), near = off ? [] : LB.cars().filter(c => digits.length > 1 && c.stock.replace(/\D/g, "").includes(digits)).slice(0, 3);
  el.innerHTML = loading() ? `<div class="wrap pagehead"><h1>${esc(s)}</h1><p class="lede">Getting your lists</p></div>`
    : `<div class="wrap pagehead lost"><h1>${esc(s) || "That car"} ${off ? "is off your list" : "isn't on your list"}</h1><p class="lede">${off ? "You took it off. Its notes and story are still saved." : "Check the stock number, or add it if it's new."}</p>
      <div class="acts">${off ? btn("carsBack", "Put it back", { s }, "pri") : /\d/.test(s) ? btn("carsNew", "Add " + s, { s }, "pri") : ""}<a class="btn" href="#cars">See all cars</a></div>${near.length ? `<h2>Did you mean</h2><ul class="grid">${near.map(c => card(c)).join("")}</ul>` : ""}</div>`;
}
function neighbours(c) {
  let L = trail.filter(s => LB.car(s)); if (L.length < 2 || !L.includes(c.stock)) L = LB.cars().slice().sort(SORTS.wait[1]).map(x => x.stock);
  const i = L.indexOf(c.stock), n = L.length; return n < 2 ? [] : [LB.car(L[(i - 1 + n) % n]), LB.car(L[(i + 1) % n])];
}
function buildCar(el) {
  el.innerHTML = `<div class="wrap crumbs"></div><div class="wrap hero"><div data-hero></div><div class="who"></div></div><div class="wrap track" role="group" aria-label="Steps"></div>
  <nav class="jump" aria-label="On this page"><div class="wrap"></div></nav>
  <section class="sec" id="c-place"><div class="wrap"></div></section>
  <section class="sec soft" id="c-shots"><div class="wrap split"></div></section>
  <section class="sec" id="c-story"><div class="wrap"></div></section>
  <section class="sec soft" id="c-price"><div class="wrap split"></div></section>
  <section class="sec red" id="c-post"><div class="wrap split"></div></section>
  <section class="sec" id="c-rems"><div class="wrap split"></div></section>
  <div class="wrap ends"></div>`;
  watch?.disconnect();
  watch = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    el.querySelectorAll(".jump button").forEach(b => {
      const on = "c-" + b.dataset.k === e.target.id; on ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current");
      if (on) b.parentNode.scrollTo({ left: b.offsetLeft - b.parentNode.offsetLeft - 20 });
    });
  }), { rootMargin: "-140px 0px -65% 0px" });
  el.querySelectorAll("section").forEach(s => watch.observe(s));
}
function drawCar(el, arg) {
  const c = LB.car(arg); if (!c) return lost(el, arg);
  if (!el.querySelector(".hero")) buildCar(el);
  const s = c.stock, part = k => el.querySelector(`#c-${k} .wrap`), show = (q, html) => put(typeof q === "string" ? el.querySelector(q) : q, html), [prev, next] = neighbours(c);
  show(".crumbs", `<a class="up" href="#cars">All cars</a>${prev ? `<span><a href="${href(prev)}" aria-label="Previous car, ${esc(title(prev))}">Previous</a><a href="${href(next)}" aria-label="Next car, ${esc(title(next))}">Next</a></span>` : ""}`);
  show("[data-hero]", pic(c));
  show(".who", `<h1>${big(c)}</h1><p class="lede"><b>${esc(s)}</b>${waited(c) ? `<br>${waited(c)}` : ""}</p>${c.rems.length ? `<button type="button" class="go" data-a="carsJump" data-k="rems">${c.rems.length > 1 ? `${c.rems.length} reminders` : esc(c.rems[0].text || "1 reminder")}</button>` : ""}
    <div class="acts">${/^https:\/\/www\.harrismazda\.ca\//.test(c.url) ? `<a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener">See listing</a>` : ""}${btn("carCheck", "Check website", { s })}${canUpload() ? `<label class="btn file">Add a photo<input type="file" accept="image/jpeg,image/png,image/webp" id="up-${esc(s)}" data-up="${esc(s)}"></label>` : ""}</div>`);
  show(".track", STEPS.map(([k, l]) => `<button type="button" class="${c.next === k ? "next" : ""}" aria-pressed="${c.done[k]}" data-a="step" data-s="${esc(s)}" data-k="${k}" data-on="${c.done[k] ? "" : 1}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.5 3.5 7-8"/></svg><span>${l}</span></button>`).join(""));
  const cur = el.querySelector(".jump [aria-current]")?.dataset.k;
  show(".jump .wrap", PARTS.filter(p => p[0] !== "shots" || c.pd).map(([k, l]) => `<button type="button" data-a="carsJump" data-k="${k}"${cur === k ? ' aria-current="true"' : ""}>${l}</button>`).join(""));

  show(part("place"), `<div><h2 tabindex="-1">Where it's parked</h2><div class="spots">${SPOTS.map(([k, l]) => chip("spot", s, k, l, c.spot === k)).join("")}</div>${c.spot ? "" : `<p class="say">Not placed yet.</p>`}</div>
    <div><h2>Who has the key</h2><div class="chips">${KEYS.map(k => chip("key", s, k, k, c.key === k)).join("")}</div>${c.key ? "" : `<p class="say">Not marked yet.</p>`}</div>`);
  el.querySelector("#c-shots").hidden = !c.pd;
  if (c.pd) show(part("shots"), `<div><h2 tabindex="-1">Shot list</h2><p class="lede">${c.shots === 9 ? "All 9 shots taken." : `${c.shots} of 9 taken.`}</p>${c.done.photos ? "" : btn("step", "Got them all", { s, k: "photos", on: 1 })}</div><div class="shots">${SHOTS.map(([k, l]) => `<button type="button" aria-pressed="${!!c.pd.shots?.[k]}" data-a="shot" data-s="${esc(s)}" data-k="${k}">${l}</button>`).join("")}</div>`);
  show(part("story"), `<h2 tabindex="-1">Story</h2><p class="lede">Tap what it has and the first line writes itself.</p><div class="writer">${LB.storyBox(c)}</div>`);
  const field = (k, label, v, mode) => `<label>${label}<input id="${k}-${esc(s)}" data-t="info" data-s="${esc(s)}" data-k="${k}" inputmode="${mode}" value="${esc(v)}" placeholder="Not set" autocomplete="off"></label>`;
  show(part("price"), `<div><h2 tabindex="-1">Details</h2></div><div><label class="named">Vehicle<input id="vehicle-${esc(s)}" data-t="info" data-s="${esc(s)}" data-k="vehicle" value="${esc(c.info.vehicle || (c.name ? title(c) : ""))}" placeholder="Year, make and model" autocomplete="off"></label><div class="figures">${field("km", "Kilometres", c.km, "numeric")}${field("price", "Price", c.price, "decimal")}</div><label for="nt-${esc(s)}">Notes</label><textarea id="nt-${esc(s)}" data-t="info" data-s="${esc(s)}" data-k="note" rows="3" placeholder="Gas, battery, scratches, anything">${esc(c.note)}</textarea></div>`);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), set = [...LB.D.postplan.values()].filter(p => p.stock === s).map(p => p.day);
  show(part("post"), `<div><h2 tabindex="-1">Social post</h2><p class="lede">${c.done.posted ? "This one is posted." : set.some(d => d >= LB.day()) ? "It has a day this week." : "No day picked yet."}</p>${c.done.posted ? "" : btn("step", "Mark it posted", { s, k: "posted", on: 1 }, "line")}</div>
    <div><label for="cap-${esc(s)}">Caption</label><textarea id="cap-${esc(s)}" data-t="info" data-s="${esc(s)}" data-k="caption" rows="5" placeholder="Write a caption, or have Claude draft one">${esc(c.info.caption)}</textarea><div class="acts">${btn("capCopy", "Copy caption", { s })}${btn("carsCaption", drafting === s ? "Claude is writing" : "Have Claude draft it", { s }, "line")}</div>
    <p id="post-on">Post it on</p><div class="days" role="group" aria-labelledby="post-on">${days.map((d, i) => `<button type="button" aria-pressed="${set.includes(LB.day(d))}" data-a="postDay" data-s="${esc(s)}" data-k="${LB.day(d)}">${i ? d.toLocaleDateString("en-CA", { weekday: "short" }).replace(".", "") : "Today"}<b>${d.getDate()}</b></button>`).join("")}</div></div>`);
  show(part("rems"), `<div><h2 tabindex="-1">Reminders</h2></div><div><div class="rows">${c.rems.map(r => `<div class="row">${LB.tick("remTick", r.id, false, r.text || "Reminder")}<b class="grow">${esc(r.text || "Check on this one")}</b>${btn("remDel", "Remove", { id: r.id }, "sm")}</div>`).join("") || `<p class="empty">Nothing to remember for this car.</p>`}</div><form class="add" data-f="carsRemind"><input id="rem-${esc(s)}" data-draft placeholder="Needs a battery" aria-label="New reminder for ${esc(s)}" autocomplete="off" enterkeyhint="done"><button class="btn pri">Add reminder</button></form></div>`);
  const end = (x, l) => `<a href="${href(x)}" data-carcard>${pic(x)}<span><small>${l}</small><b>${esc(title(x))}</b></span></a>`;
  show(".ends", `${prev ? `<div class="pn">${end(prev, "Previous car")}${end(next, "Next car")}</div>` : ""}<div class="off"><p>Sold or gone?</p>${btn("carOut", "Take it off my list", { s })}</div>`);
}
SITE.page("car", { mount() { watch?.disconnect(); }, draw: drawCar });
const copyCap = A.capCopy;
A.capCopy = d => LB.car(d.s)?.info.caption?.trim() ? copyCap(d) : LB.toast("There's no caption to copy yet.");
Object.assign(A, {
  carsJump: d => { const n = document.getElementById("c-" + d.k); if (!n) return; n.scrollIntoView({ behavior: calm() ? "instant" : "smooth" }); n.querySelector("h2").focus({ preventScroll: true }); },
  carsBack: d => LB.act(`${d.s} is back on the list`, [["cars", d.s, { stock: d.s, out: false }]]),
  carsNew: d => LB.addCar(d.s),
  carsCaption: async d => { if (drafting) return; drafting = d.s; LB.emit(); try { await A.ask({ s: d.s, w: "caption" }); } finally { drafting = ""; LB.emit(); } }
});
F.carsRemind = v => {
  const c = LB.car(location.hash.slice(5)); if (!c) return;
  LB.act("Reminder added", [["reminders", "rem" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), { stock: c.stock, vehicle: c.name, year: c.year, text: v, done: false, date: LB.day() }]], { nolog: 1 });
};

// ---------- the lot ----------
let held = "", placedAt = 0; // the car picked up, waiting for a place
const token = c => `<button type="button" class="token" draggable="true" aria-pressed="${held === c.stock}" data-a="carsHold" data-s="${esc(c.stock)}">${pic(c)}<b>${esc(c.stock)}</b><small>${esc(c.name || "No name yet")}</small></button>`;
SITE.page("lot", {
  mount(el) {
    held = "";
    el.innerHTML = `<div class="wrap pagehead"><h1>The lot</h1><p class="lede"></p></div><div class="wrap yard"><section class="loose" data-zone=""></section><div class="map">${SPOTS.map(([k]) => `<section class="zone z-${k}" data-zone="${k}"></section>`).join("")}</div></div><div class="tray" role="group" aria-label="Pick a place" hidden></div>`;
  },
  draw(el) {
    const L = LB.cars().slice().sort(SORTS.wait[1]), loose = L.filter(c => !SPOTS.some(s => s[0] === c.spot)), c = held && LB.car(held);
    if (!c) held = "";
    el.querySelector(".lede").textContent = !L.length ? loading() ? "Getting your lists" : "No cars on your list yet." : !loose.length ? "Every car has a place. Tap one to move it." : `${loose.length} of ${many(L.length, "car")} not placed yet. Tap a car, then its place.${loose.length > 1 ? " The next one comes up by itself." : ""}`;
    const box = el.querySelector(".loose"); box.hidden = !loose.length; el.querySelector(".yard").classList.toggle("full", !loose.length); el.classList.toggle("holding", !!held);
    const across = box.querySelector(".tokens")?.scrollLeft || 0;
    put(box, `<h2>Not placed yet</h2><div class="tokens">${loose.map(token).join("")}</div>`);
    box.querySelector(".tokens").scrollLeft = across;
    SPOTS.forEach(([k, l]) => { const here = L.filter(x => x.spot === k); put(el.querySelector(".z-" + k), `<h3>${l} <span>${here.length || ""}</span></h3>${here.length ? `<div class="tokens">${here.map(token).join("")}</div>` : `<p>No cars marked here</p>`}`); });
    const tray = el.querySelector(".tray"); tray.hidden = !c;
    if (c) put(tray, `<div class="wrap"><div class="asking">${pic(c, "mini")}<p>Where is the <b>${esc(c.name || "car")}</b>?<br>${esc(c.stock)}</p></div><div class="spots">${SPOTS.map(([k, l]) => chip("carsPlace", c.stock, k, l, c.spot === k)).join("")}</div><div class="more"><a class="go" href="${href(c)}">Open this car</a>${c.spot ? btn("carsPlace", "Clear its place", { s: c.stock, k: "" }, "sm") : ""}${btn("carsDrop", "Close", {}, "sm")}</div></div>`);
  }
});
const tokenOf = s => [...document.querySelectorAll(".p-lot .token")].find(t => t.dataset.s === s);
const seen = s => tokenOf(s)?.scrollIntoView({ block: "nearest", inline: "nearest" });
// Tapping a place picks up the next unplaced car, so a whole row takes one tap each.
function place(s, k, onward) {
  const c = LB.car(s); if (!c) return;
  const order = [...document.querySelectorAll(".p-lot .loose .token")].map(t => t.dataset.s), i = order.indexOf(s), after = i < 0 ? "" : order[i + 1] || order.find(x => x !== s) || "";
  held = onward && k ? after : ""; placedAt = Date.now();
  if (c.spot !== k) k ? LB.move(c, k) : LB.act(`${s} has no place marked`, [["cars", s, { stock: s, spot: "" }]]);
  LB.redraw();
  if (held) { seen(held); LB.$(".p-lot .tray .chip")?.focus({ preventScroll: true }); } else tokenOf(after || s)?.focus({ preventScroll: true });
}
const tapped = (s, k) => { if (Date.now() - placedAt > 350) place(s, k, true); }; // a double tap must not place the next car too
Object.assign(A, {
  carsHold: d => { held = held === d.s ? "" : d.s; LB.redraw(); if (held) { seen(held); LB.$(".p-lot .tray .chip")?.focus({ preventScroll: true }); } },
  carsDrop: () => { const s = held; held = ""; LB.redraw(); tokenOf(s)?.focus({ preventScroll: true }); },
  carsPlace: d => tapped(d.s, d.k)
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && held && LB.$("#app.p-lot") && !document.querySelector("dialog[open]")) A.carsDrop(); });
// With a car picked, the map itself is tappable too. The tray holds the same places as real buttons.
const zoneOf = e => e.target.closest?.(".p-lot [data-zone]");
document.addEventListener("click", e => { const z = zoneOf(e); if (held && z?.dataset.zone && !e.target.closest("[data-a]")) tapped(held, z.dataset.zone); });
let dragging = "";
const unmark = () => document.querySelectorAll(".p-lot .over").forEach(z => z.classList.remove("over"));
document.addEventListener("dragstart", e => { const t = e.target.closest?.(".token"); if (!t) return; dragging = t.dataset.s; e.dataTransfer.setData("text/plain", dragging); e.dataTransfer.effectAllowed = "move"; });
document.addEventListener("dragover", e => { const z = dragging && zoneOf(e); if (!z) return unmark(); e.preventDefault(); if (!z.classList.contains("over")) { unmark(); z.classList.add("over"); } });
document.addEventListener("drop", e => { const z = dragging && zoneOf(e); if (!z) return; e.preventDefault(); const s = dragging; dragging = ""; unmark(); place(s, z.dataset.zone); });
document.addEventListener("dragend", () => { dragging = ""; unmark(); });

// ---------- keys ----------
const since = c => { const t = c.info.keyAt; if (!t) return ""; const d = new Date(t); return LB.day(d) === LB.day() ? `since ${d.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })}` : `since ${d.toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`; };
const keyRow = c => `<li><a href="${href(c)}">${pic(c, "mini")}<span><b>${esc(title(c))}</b><small>${esc([c.stock, c.key && since(c)].filter(Boolean).join(", "))}</small></span></a><div class="holders" role="group" aria-label="Key for ${esc(c.stock)}">${KEYS.map(k => chip("key", c.stock, k, k, c.key === k)).join("")}</div></li>`;
SITE.page("keys", {
  mount(el) { el.innerHTML = `<div class="wrap pagehead"><h1>Keys</h1><p class="lede"></p></div><div class="lists"></div>`; },
  draw(el) {
    const L = LB.cars().slice().sort(SORTS.stock[1]), out = L.filter(c => c.key && c.key !== "Key board"), none = L.filter(c => !c.key), home = L.filter(c => c.key === "Key board");
    const who = [...new Set([...KEYS, ...out.map(c => c.key)])].filter(k => out.some(c => c.key === k));
    el.querySelector(".lede").textContent = !L.length ? loading() ? "Getting your lists" : "No cars on your list yet." : `${out.length ? many(out.length, "key") : "No keys"} off the board. ${none.length ? `${none.length} not marked yet.` : "Every key is accounted for."}`;
    put(el.querySelector(".lists"), !L.length ? "" : `<section class="sec soft"><div class="wrap"><h2>Off the board</h2>${who.map(k => `<div class="person"><h3>${esc(k)}</h3><ul>${out.filter(c => c.key === k).map(keyRow).join("")}</ul></div>`).join("") || `<p class="lede">No keys are marked as out.</p>`}</div></section>
      ${none.length ? `<section class="sec"><div class="wrap"><h2>Not marked yet</h2><ul>${none.map(keyRow).join("")}</ul></div></section>` : ""}
      ${home.length ? `<section class="sec${none.length ? " soft" : ""}"><div class="wrap"><h2>On the board</h2><ul>${home.map(keyRow).join("")}</ul></div></section>` : ""}`);
  }
});
}
