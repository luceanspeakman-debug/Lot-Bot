// Working pages: today, stories, posts, copy, check, email.
{
const { esc, btn, A, D } = LB, app = LB.$("#app");
const on = name => app.classList.contains("p-" + name);
const part = (el, name) => el.querySelector(`[data-p="${name}"]`);
const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const loading = () => LB.status() === "Getting your lists";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const show = (node, block = "nearest") => node?.scrollIntoView({ block, behavior: calm() ? "auto" : "smooth" });
const ago = c => c.days === null ? "" : c.days === 0 ? "added today" : `${count(c.days, "day")} on your list`;
const whole = t => esc(t).replace(/\S+-\S+/g, m => m.length > 14 ? m : `<span class="whole">${m}</span>`);   // CX-90 never splits over two lines
const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`;

// Refill one part of a page. Keeps keyboard focus and scroll, and skips parts that didn't change.
const last = new WeakMap();
const same = n => n.id || JSON.stringify([n.tagName, n.dataset.keep || { ...n.dataset, on: "" }]);
function put(node, html) {
  const typed = /data-(draft|t=)/.test(html);
  if (!typed && last.get(node) === html) return;
  last.set(node, html);
  const f = node.contains(document.activeElement) && document.activeElement !== node ? same(document.activeElement) : "", y = node.scrollTop;
  LB.fill(node, html);
  node.scrollTop = y;
  if (f) [...node.querySelectorAll("a,button,input,textarea,select,summary")].find(n => same(n) === f)?.focus({ preventScroll: true });
}
// On a phone a button tap can leave the keyboard up, which holds back redraws. Finish the typing first.
document.addEventListener("click", e => {
  const a = document.activeElement;
  if (e.target.closest("#app [data-a]") && /^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName) && /p-(today|stories|posts|copy|check|email)/.test(app.className)) a.blur();
}, true);

// ---------- today ----------
let queue = 8, kind = "";   // kind: the "when" picked for the next plan step, kept through redraws
const jobRow = j => `<div class="row">${j.car ? `<a class="jobcar" href="${SITE.carHref(esc(j.car.stock))}">${LB.pic(j.car, "mini")}<span class="grow"><b>${esc(j.title)}</b><small>${esc([j.car.stock, ago(j.car)].filter(Boolean).join(", "))}</small></span></a>` : `<div class="grow"><b>${esc(j.title)}</b></div>`}${btn("workDone", "Done", { id: j.id }, "sm")}</div>`;
function nextJob(j, left) {
  if (!j) return `<div class="wrap next"><div><h2>${loading() ? "Getting your lists" : "That's everything done"}</h2>${loading() ? "" : `<p class="lede">Nothing is waiting on you.</p><div class="acts"><a class="btn" href="#wrapup">Write the end of day note</a></div>`}</div></div>`;
  const c = j.car;
  return `<div class="wrap next ${c ? "has" : ""}"><div><h2${j.title.length > 60 ? ' class="long"' : ""}>${whole(j.title)}</h2><p class="lede">${esc(c ? [j.kind === "remind" ? LB.title(c) : c.year, c.stock, ago(c)].filter(Boolean).join(", ") : j.kind === "plan" ? "From your day plan" : j.sub === "Reminder" ? "From your reminders" : j.sub)}</p>
    <div class="acts"><button type="button" class="btn" data-a="workDone" data-id="${esc(j.id)}" data-keep="next-done">Done</button>${left > 1 ? `<button type="button" class="btn line" data-a="workLater" data-id="${esc(j.id)}" data-keep="next-later">Later</button>` : ""}${c ? `<a class="go" href="${SITE.carHref(esc(c.stock))}" data-keep="next-car">Open this car</a>` : ""}</div></div>
    ${c ? `<a class="nextpic" href="${SITE.carHref(esc(c.stock))}" aria-label="Open ${esc(c.stock)}">${LB.pic(c)}</a>` : ""}</div>`;
}
function planList() {
  const p = LB.plan(), kinds = [["start", "Start with"], ["then", "Then"], ["ifFree", "If nothing's left"], ["anytime", "Anytime"]], first = kind || (p.length ? "then" : "start");
  const move = (x, by, label, d) => `<button type="button" class="nudge" data-a="workMove" data-id="${esc(x.id)}" data-by="${by}" aria-label="Move ${label}: ${esc(x.text)}">${svg(d)}</button>`;
  return `<ol class="rows plan">${p.map((x, i) => `<li class="row ${x.done ? "done" : ""}">${LB.tick("planTick", x.id, x.done, x.text)}<div class="grow"><b>${esc(x.text)}</b><small>${esc((kinds.find(k => k[0] === x.kind) || kinds[1])[1])}</small></div><div class="tools">${i ? move(x, -1, "up", "M4 12l6-6 6 6") : ""}${i < p.length - 1 ? move(x, 1, "down", "M4 8l6 6 6-6") : ""}${btn("planDel", "Remove", { id: x.id }, "sm")}</div></li>`).join("")}</ol>
    ${p.length ? p.every(x => x.done) ? LB.empty("The whole plan is done.") : "" : LB.empty(loading() ? "Getting your plan" : "Nothing planned yet. Add the first thing you'll do.")}
    <form class="add" data-f="planAdd"><select id="plan-kind" aria-label="When">${kinds.map(k => `<option value="${k[0]}"${k[0] === first ? " selected" : ""}>${k[1]}</option>`).join("")}</select><input id="plan-new" data-draft placeholder="What's the job?" aria-label="New step" autocomplete="off" enterkeyhint="done"><button class="btn pri">Add</button></form>`;
}
function remindList() {
  const r = LB.rems(), done = r.filter(x => x.done).length;
  return `<form class="add" data-f="remAdd"><input id="rem-new" data-draft placeholder="B26-54A needs a battery" aria-label="New reminder" autocomplete="off" enterkeyhint="done"><button class="btn pri">Add</button></form>
    <div class="rows">${r.map(x => { const c = x.stock && LB.car(x.stock), name = c ? LB.title(c) : x.vehicle || ""; return `<div class="row ${x.done ? "done" : ""}">${LB.tick("remTick", x.id, x.done, [x.text || "Check on this one", x.stock].filter(Boolean).join(" "))}<div class="grow"><b>${esc(x.text || "Check on this one")}</b>${x.stock || name ? `<small>${esc([name, x.stock].filter(Boolean).join(", "))}</small>` : ""}</div><div class="tools">${c ? `<a class="btn sm" href="${SITE.carHref(esc(c.stock))}" aria-label="Open ${esc(c.stock)}">Open</a>` : ""}${btn("remDel", "Remove", { id: x.id }, "sm")}</div></div>`; }).join("")}</div>
    ${r.length ? "" : LB.empty(loading() ? "Getting your reminders" : "No reminders. They stay here until you tick them.")}${done ? btn("remClear", `Clear ${done} done`) : ""}`;
}
SITE.page("today", {
  mount(el) {
    queue = 8; kind = "";
    el.innerHTML = `<div class="wrap pagehead"><h1></h1><p class="lede" data-p="lede"></p></div>
      <section class="sec red" data-p="next" aria-label="Next job"></section>
      <section class="sec"><div class="wrap split"><h2>Day plan</h2><div data-p="plan"></div></div></section>
      <section class="sec soft"><div class="wrap split"><h2>Reminders</h2><div data-p="remind"></div></div></section>
      <section class="sec"><div class="wrap"><div class="between"><h2>Then the cars</h2><a class="go" href="#cars">See every car</a></div><div data-p="queue"></div></div></section>`;
  },
  draw(el) {
    const all = LB.jobs(), first = all[0], cars = all.slice(1).filter(j => j.car && j.kind !== "remind");
    el.querySelector("h1").textContent = new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
    part(el, "lede").textContent = loading() && !all.length ? "Getting your lists" : all.length ? `${count(all.length, "job")} to go. Here's the next one.` : "Nothing left to do.";
    put(part(el, "next"), nextJob(first, all.length));
    put(part(el, "plan"), planList());
    put(part(el, "remind"), remindList());
    put(part(el, "queue"), (cars.length ? `<div class="rows queue">${cars.slice(0, queue).map(jobRow).join("")}</div>` : LB.empty(loading() ? "Getting your cars" : "No other cars are waiting.")) + (cars.length > queue ? btn("workMore", `Show ${Math.min(8, cars.length - queue)} more`) : ""));
  }
});
document.addEventListener("change", e => { if (e.target.id === "plan-kind") kind = e.target.value; });
document.addEventListener("submit", e => { if (e.target.dataset.f === "planAdd") kind = ""; });
// A new step goes after the last one. The engine numbers it by how many steps there are, which lands mid-list after a removal.
LB.F.planAdd = text => {
  const order = Math.max(-1, ...LB.plan().map(p => p.order || 0)) + 1;
  LB.act("Added to the plan", [["dayplan", "dp" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), { text, kind: LB.$("#plan-kind")?.value || "then", order, done: false, doneDate: "" }]], { nolog: 1 });
};
const byId = id => LB.jobs().find(j => j.id === id);
Object.assign(A, {
  workDone: d => { const j = byId(d.id); if (j) LB.finish(j); },
  workLater: d => { const j = byId(d.id); if (j) LB.skip(j); },
  workMore: () => { queue += 8; LB.emit(); },
  workMove: d => {
    const p = LB.plan(), i = p.findIndex(x => x.id === d.id), j = i + Number(d.by); if (i < 0 || !p[j]) return;
    [p[i], p[j]] = [p[j], p[i]];
    LB.act(null, p.map((x, n) => ["dayplan", x.id, { order: n }]));
  }
});

// ---------- stories ----------
let pick = "", place = 0, finished = false, justDone = "", oldShown = 6;
const needStory = () => LB.cars().filter(c => !c.done.story).sort((a, b) => b.hot - a.hot || (b.days || 0) - (a.days || 0));
function storyNow() { // the car on the desk; when its story is done, the next one takes its place
  const need = needStory(), i = need.findIndex(c => c.stock === pick), back = need.find(c => c.stock === justDone);
  if (back) { justDone = ""; finished = false; pick = back.stock; place = need.indexOf(back); return back; }
  if (i >= 0) { place = i; finished = false; return need[i]; }
  if (finished && LB.car(pick)) return LB.car(pick);
  if (pick && LB.car(pick)?.done.story && !finished) justDone = pick;
  const c = need[Math.min(place, need.length - 1)]; pick = c?.stock || ""; return c;
}
function writer(c) {
  const note = LB.bottom(), s = esc(c.stock);
  return `<div class="who"><a href="${SITE.carHref(s)}" aria-label="Open ${s}">${LB.pic(c)}</a><div><h2 tabindex="-1">${whole(LB.title(c))}</h2><p class="lede">${esc([c.stock, ago(c)].filter(Boolean).join(", "))}</p><label class="km">Kilometres<input id="km-${s}" data-t="info" data-s="${s}" data-k="km" inputmode="numeric" value="${esc(c.km)}" placeholder="Not set"></label></div></div>
    <div class="box">${LB.storyBox(c)}</div>
    ${note ? `<details class="note"><summary>Bottom note that gets copied with it</summary><p>${esc(LB.fillKm(note.text || "", c.km))}</p><a class="go" href="#copy">Edit the note</a></details>` : ""}`;
}
function oldStories() {
  const all = [...D.stories].filter(([, s]) => (s.text || "").trim() && (s.done || s.stored || LB.car(s.stock)?.done.story)).reverse();
  if (!all.length) return LB.empty(loading() ? "Getting your stories" : "Finished stories will be kept here.");
  return all.slice(0, oldShown).map(([id, s]) => {
    const c = LB.car(s.stock), year = String(s.year || ""), like = c || { stock: s.stock || "", name: s.vehicle || "", year: year.length === 2 ? "20" + year : year };
    return `<article>${LB.pic(like, "mini")}<div><h3>${esc(LB.title(like))}</h3><p class="stock">${esc(like.stock)}</p><p class="told">${esc(s.text)}</p><div class="acts">${btn("workOldCopy", "Copy", { id }, "sm")}${c && c.stId === id ? btn("workOpen", "Open in the writer", { s: c.stock }, "sm") : ""}</div></div></article>`;
  }).join("") + (all.length > oldShown ? btn("workOldMore", "Show more stories") : "");
}
SITE.page("stories", {
  mount(el) {
    pick = justDone = ""; place = 0; finished = false; oldShown = 6;
    el.innerHTML = `<div class="wrap pagehead"><h1>Stories</h1><p class="lede" data-p="lede"></p></div>
      <div class="wrap desk"><nav class="side" data-p="side" aria-label="Cars needing a story"></nav><div class="switch" data-p="switch"></div><section data-p="writer" aria-label="Story writer"></section></div>
      <section class="sec soft"><div class="wrap"><h2>Finished stories</h2><div class="old" data-p="old"></div></div></section>`;
  },
  draw(el) {
    const need = needStory(), was = pick, c = storyNow(), i = need.indexOf(c);
    part(el, "lede").textContent = need.length ? `${count(need.length, "car")} ${need.length === 1 ? "needs" : "need"} a story.` : loading() ? "Getting your cars" : LB.cars().length ? "Every car has its story." : "No cars on your list yet.";
    el.querySelector(".desk").classList.toggle("alone", !need.length);
    put(part(el, "side"), need.map(x => `<button type="button" data-a="workPick" data-s="${esc(x.stock)}"${x === c ? ' aria-current="true"' : ""}>${LB.pic(x, "mini")}<span class="grow"><b>${esc(LB.title(x))}</b><small>${esc(x.stock)}${LB.storyText(x).trim() ? ", started" : ""}</small></span></button>`).join(""));
    put(part(el, "switch"), need.length > 1 || need.length && i < 0 ? `<select id="work-car" aria-label="Car to write about">${i < 0 ? `<option value="" selected>Pick a car</option>` : ""}${need.map(x => `<option value="${esc(x.stock)}"${x === c ? " selected" : ""}>${esc(LB.title(x))}, ${esc(x.stock)}</option>`).join("")}</select>${btn("workNext", "Next car", {})}` : "");
    const w = part(el, "writer");
    put(w, c ? writer(c) : loading() ? "" : `<div class="clear"><p class="lede">Nothing to write right now. When you add a car that needs a story, it shows up here.</p><a class="go" href="#cars">See every car</a></div>`);
    const box = w.querySelector(".box"), text = box?.querySelector("textarea");   // text first, features under it
    if (text) { text.placeholder = "Tap features below and the story writes itself"; box.prepend(box.querySelector("label"), text); }
    if (was && c && was !== pick) { const h = w.querySelector("h2"); h.focus({ preventScroll: true }); show(w, "start"); }
    put(part(el, "old"), oldStories());
  }
});
function openStory(stock, isDone) {
  pick = stock; finished = isDone; justDone = ""; drawNow("stories");
  const w = part(app, "writer"); if (w.getBoundingClientRect().top < 60 || isDone) show(w, "start");
}
const drawNow = name => { if (on(name)) LB.redraw(); };
Object.assign(A, {
  workPick: d => openStory(d.s, false),
  workNext: () => { const need = needStory(), i = need.findIndex(c => c.stock === pick); if (need.length) openStory(need[(i + 1) % need.length].stock, false); },
  workOpen: d => { openStory(d.s, !!LB.car(d.s)?.done.story); part(app, "writer").querySelector("h2")?.focus({ preventScroll: true }); },
  workOldMore: () => { oldShown += 12; LB.emit(); },
  workOldCopy: d => { const s = D.stories.get(d.id), note = LB.bottom(); if (s) LB.copy([s.text, note && LB.fillKm(note.text || "", D.cars.get(LB.norm(s.stock))?.km)].filter(Boolean).join("\n\n"), "Story"); }
});
document.addEventListener("change", e => { if (e.target.id === "work-car" && e.target.value) { const s = e.target.value; e.target.blur(); openStory(s, false); } });

// ---------- posts ----------
let sel, addTo = "", asking = "";   // sel: undefined picks the next unposted one, "" means closed
const week = () => [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + i); return { key: LB.day(d), name: i ? d.toLocaleDateString("en-CA", { weekday: "long" }) : "Today", short: i ? d.toLocaleDateString("en-CA", { weekday: "short" }) : "Today", date: d.toLocaleDateString("en-CA", { month: "short", day: "numeric" }) }; });
const posts = () => [...D.postplan].map(([id, p]) => ({ id, ...p, car: LB.car(p.stock) || { stock: p.stock || "", name: p.name || "", year: "", gone: true } }));
const isReady = c => c.done.photos && c.done.story;
const lacks = c => [!c.done.photos && "photos", !c.done.story && "a story"].filter(Boolean).join(" and ");
const parts = c => c.done.photos + c.done.story, nearest = (a, b) => parts(b) - parts(a) || b.shots - a.shots || (b.days || 0) - (a.days || 0);
const tile = (p, open) => `<div class="post ${p.done ? "done" : ""}"><button type="button" class="tile" data-a="workSel" data-id="${esc(p.id)}" aria-expanded="${open}">${LB.pic(p.car)}<span><b>${esc(p.car.name || p.stock)}</b><small>${esc(p.stock)}${p.done ? ", posted" : ""}</small></span></button></div>`;
function postDesk(p, days) {
  const c = p.car, s = esc(c.stock), busy = asking === c.stock;
  return `<div class="panel edit" id="work-panel"><div>${c.gone ? LB.pic(c) : `<a href="${SITE.carHref(s)}" aria-label="Open ${s}">${LB.pic(c)}</a>`}<h3>${whole(LB.title(c))}</h3><p class="stock">${s}</p>${!c.gone && !p.done && lacks(c) ? `<p>Still needs ${lacks(c)}.</p>` : ""}</div>
    <div>${c.gone ? "<p>This car is off your list.</p>" : `<label for="cap-${s}">Caption</label><textarea id="cap-${s}" data-t="info" data-s="${s}" data-k="caption" rows="5" placeholder="Write a caption, or have Claude draft one">${esc(c.info.caption)}</textarea><div class="acts">${btn("capCopy", "Copy caption", { s: c.stock })}${btn("workAsk", busy ? "Claude is writing" : "Have Claude draft it", { s: c.stock, w: "caption" })}</div>`}
    <p class="lab">Post it on</p><div class="chips">${days.map(d => `<button type="button" class="chip" aria-pressed="${p.day === d.key}" data-a="workDay" data-id="${esc(p.id)}" data-k="${d.key}">${d.short}</button>`).join("")}</div>
    <div class="acts end">${btn("postTick", p.done ? "Posted. Undo" : "Mark as posted", { id: p.id }, p.done ? "" : "pri")}${btn("workUnplan", "Remove", { id: p.id })}${btn("workSel", "Close", { id: "" })}</div></div></div>`;
}
function picker(d, all) {
  const cars = LB.cars().filter(c => !all.some(p => p.day === d.key && p.stock === c.stock)).sort((a, b) => a.done.posted - b.done.posted || nearest(a, b));
  return `<div class="panel" id="work-panel"><div class="between"><h3>Add a car to ${d.name === "Today" ? "today" : d.name}</h3>${btn("workAdd", "Close", { k: "" }, "sm")}</div>
    ${cars.length ? `<input id="work-q" type="search" data-draft placeholder="Stock number or model" aria-label="Find a car to add" autocomplete="off"><div class="picklist">${cars.map(c => `<button type="button" data-a="workPost" data-s="${esc(c.stock)}" data-k="${d.key}" data-find="${esc((c.stock + " " + LB.title(c)).toLowerCase())}">${LB.pic(c, "mini")}<span class="grow"><b>${esc(LB.title(c))}</b><small>${esc(c.stock)}, ${c.done.posted ? "posted before" : isReady(c) ? "ready to post" : "needs " + lacks(c)}</small></span></button>`).join("")}</div><p class="empty" id="work-none" hidden>No car matches that.</p>` : LB.empty(loading() ? "Getting your cars" : LB.cars().length ? "Every car is already on this day." : "No cars on your list yet.")}</div>`;
}
function suggest(days, all) {
  const cars = LB.cars(), ahead = new Set(all.filter(p => !p.done && p.day >= days[0].key).map(p => p.stock)), open = cars.filter(c => !c.done.posted), ready = open.filter(c => isReady(c) && !ahead.has(c.stock));
  const cards = L => `<div class="ready">${L.map(c => `<article data-carcard><a href="${SITE.carHref(esc(c.stock))}">${LB.pic(c)}<h3>${whole(LB.title(c))}</h3></a><p class="stock">${esc(c.stock)}${lacks(c) ? `, needs ${lacks(c)}` : ""}</p><div class="chips">${days.map(d => `<button type="button" class="chip" data-a="workPost" data-s="${esc(c.stock)}" data-k="${d.key}" aria-label="Post ${esc(c.stock)} ${d.name === "Today" ? "today" : "on " + d.name}">${d.short}</button>`).join("")}</div></article>`).join("")}</div>`;
  if (ready.length) return `<h2>Ready to post</h2><p class="lede">Photos and story are both done.</p>${cards(ready)}`;
  if (loading()) return `<h2>Getting your cars</h2>`;
  const ph = open.filter(c => !c.done.photos).length, st = open.filter(c => !c.done.story).length, planned = open.some(c => isReady(c)), close = open.filter(c => !isReady(c) && !ahead.has(c.stock)).sort(nearest).slice(0, 3);
  const why = [ph && `${count(ph, "car")} ${ph === 1 ? "needs" : "need"} photos`, st && `${ph ? st : count(st, "car")} ${st === 1 ? "needs" : "need"} a story`].filter(Boolean).join(" and ");
  return `<h2>${planned ? "Every ready car has a day" : open.length ? "No cars are ready to post yet" : "Nothing left to post"}</h2>${why ? `<p class="lede">${why}.</p><div class="acts links">${ph ? `<a class="go" href="#photos">Take photos</a>` : ""}${st ? `<a class="go" href="#stories">Write stories</a>` : ""}</div>` : ""}${close.length ? `<h3 class="close">Closest to ready</h3>${cards(close)}` : ""}`;
}
SITE.page("posts", {
  mount(el) {
    sel = undefined; addTo = "";
    el.innerHTML = `<div class="wrap pagehead"><h1>Posts</h1><p class="lede" data-p="lede"></p></div><div class="wrap"><div data-p="late"></div><div class="week" data-p="week"></div></div><section class="sec soft"><div class="wrap" data-p="ready"></div></section>`;
  },
  draw(el) {
    const days = week(), all = posts(), now = all.filter(p => days.some(d => d.key === p.day)), late = all.filter(p => !p.done && p.day < days[0].key), left = now.filter(p => !p.done).length;
    if (sel === undefined) { const n = days.flatMap(d => now.filter(p => p.day === d.key && !p.done))[0]; if (n) sel = n.id; }
    const open = !addTo && all.find(p => p.id === sel);
    part(el, "lede").textContent = loading() && !all.length ? "Getting your week" : left ? `${count(left, "post")} planned for the next seven days.` : now.length ? "Everything planned this week is posted." : "Nothing is planned for the next seven days.";
    put(part(el, "late"), late.length ? `<div class="late"><h3>Missed their day</h3><div class="lates">${late.map(p => tile(p, open === p)).join("")}</div>${late.includes(open) ? postDesk(open, days) : ""}</div>` : "");
    put(part(el, "week"), days.map(d => { const mine = now.filter(p => p.day === d.key); return `<section class="day ${addTo === d.key ? "here" : ""}"><h3>${d.name}<small>${d.date}</small></h3><div class="tiles">${mine.map(p => tile(p, open === p)).join("")}<button type="button" class="plus" data-a="workAdd" data-k="${d.key}" aria-label="Add a car to ${d.name === "Today" ? "today" : d.name}" aria-expanded="${addTo === d.key}">Add a car</button></div></section>${addTo === d.key ? picker(d, all) : mine.includes(open) ? postDesk(open, days) : ""}`; }).join(""));
    put(part(el, "ready"), suggest(days, all));
    filterPicks();
  }
});
function filterPicks() {
  const q = LB.$("#work-q"); if (!q) return;
  const want = q.value.trim().toLowerCase(); let n = 0;
  app.querySelectorAll(".picklist button").forEach(b => { b.hidden = !b.dataset.find.includes(want); n += !b.hidden; });
  LB.$("#work-none").hidden = n > 0;
}
document.addEventListener("input", e => { if (e.target.id === "work-q") filterPicks(); });
const redrawPosts = () => { drawNow("posts"); show(LB.$("#work-panel")); };
Object.assign(A, {
  workSel: d => { sel = sel === d.id && !addTo ? "" : d.id; addTo = ""; redrawPosts(); },
  workAdd: d => { addTo = addTo === d.k ? "" : d.k; delete LB.draft["work-q"]; redrawPosts(); },
  workPost: d => { A.postDay({ s: d.s, k: d.k }); addTo = ""; sel = posts().find(p => p.stock === d.s && p.day === d.k)?.id || ""; redrawPosts(); },
  workUnplan: d => { sel = ""; LB.act("Post taken off the week", [["postplan", d.id, null]], { nolog: 1 }); },
  workDay: d => { const day = week().find(x => x.key === d.k); const p = D.postplan.get(d.id); if (!p || p.day === d.k) return;
    if (posts().some(x => x.stock === p.stock && x.day === d.k)) return LB.toast(`${p.stock} is already on that day.`);
    LB.act(`Post moved to ${day.name === "Today" ? "today" : day.name}`, [["postplan", d.id, { day: d.k }]], { nolog: 1 }); },
  workAsk: async d => { if (asking) return; asking = d.s; LB.emit(); await A.ask(d); asking = ""; LB.emit(); }
});

// ---------- copy ----------
let km = "", fresh = "";
const setKm = LB.TY.km;
LB.TY.km = (d, v) => { km = v; setKm(d, /\d/.test(v) ? v : ""); app.querySelectorAll('[data-t="km"]').forEach(i => { if (i !== document.activeElement) i.value = v; }); };
const hasKmGap = t => /\bhas\s+km\b/i.test(t || "");
SITE.page("copy", {
  mount(el) { el.innerHTML = `<div class="wrap pagehead between"><h1>Quick copy</h1>${btn("workNewText", "New saved text")}</div><div class="wrap saved" data-p="saved"></div>`; },
  draw(el) {
    const all = [...D.snippets];
    put(part(el, "saved"), all.map(([id, x]) => { const i = esc(id), text = x.text || "", name = x.label || "saved text"; return `<article><div class="say-what"><input class="name" id="sn-l-${i}" data-t="snLabel" data-id="${i}" value="${esc(x.label)}" placeholder="Name" aria-label="Name">${hasKmGap(text) ? `<label class="km">Kilometres to drop in<input id="km-${i}" data-t="km" inputmode="numeric" value="${esc(km)}" placeholder="48,200"></label>` : ""}<div class="acts">${`<button type="button" class="btn pri" data-a="snCopy" data-id="${i}" aria-label="Copy ${esc(name)}">Copy</button><button type="button" class="btn" data-a="snDel" data-id="${i}" aria-label="Remove ${esc(name)}">Remove</button>`}</div></div><textarea id="sn-t-${i}" data-t="snText" data-id="${i}" rows="${Math.max(3, text.split("\n").length + Math.ceil(text.length / 55))}" placeholder="Type or paste the text" aria-label="Text of ${esc(name)}">${esc(text)}</textarea></article>`; }).join("") || LB.empty(loading() ? "Getting your saved text" : "Nothing saved yet. Add the lines you paste all the time."));
    if (fresh) { const n = document.getElementById("sn-l-" + fresh); if (n) { fresh = ""; show(n, "center"); n.focus({ preventScroll: true }); n.select(); } }
  }
});
A.workNewText = () => { const had = new Set(D.snippets.keys()); A.snAdd(); fresh = [...D.snippets.keys()].find(k => !had.has(k)) || ""; };

// ---------- check ----------
const listing = u => /^https:\/\//.test(u || "");
function checkResult() {
  const k = LB.chk, h = k.hit;
  if (k.busy) return `<p class="lede" role="status">${esc(k.msg)}</p>`;
  if (h) {
    const c = h.stock && LB.car(h.stock), y = (h.title.match(/\b(?:19|20)\d\d\b/) || [""])[0], pic = LB.pic(c || { stock: h.stock, name: h.title.replace(y, "").trim(), year: y });
    return `<div class="found"><div>${c ? `<a href="${SITE.carHref(esc(c.stock))}" aria-label="Open ${esc(c.stock)}">${pic}</a>` : pic}</div><div><h2>${whole(h.title)}</h2><p class="lede">${esc(h.stock)}</p>${h.sure ? "" : "<p>This is the closest match, so check it's the right car.</p>"}
      <dl><div><dt>Photos</dt><dd>${h.pics ? `${h.pics} listed` : "None listed"}</dd></div><div><dt>Story</dt><dd>${h.story ? "Posted" : "Not posted"}</dd></div></dl>${h.pics ? "<p>Open the listing to be sure they aren't the Coming Soon ones.</p>" : ""}
      <div class="acts">${listing(h.url) ? `<a class="btn pri" href="${esc(h.url)}" target="_blank" rel="noopener">See the listing</a>` : ""}${c ? `<a class="btn" href="${SITE.carHref(esc(c.stock))}">Open this car</a>` : h.stock ? btn("addHit", "Add to my cars", { s: h.stock, n: h.title }) : ""}</div></div></div>${h.story ? `<blockquote>${esc(h.story)}</blockquote>` : ""}`;
  }
  if (k.list) return `<div class="between"><h2>${count(k.list.length, "car")} on the website</h2>${listing(k.url) ? `<a class="go" href="${esc(k.url)}" target="_blank" rel="noopener">See that page</a>` : ""}</div><div class="rows">${k.list.map(x => { const c = LB.car(x.stock); return `<div class="row"><div class="grow"><b>${esc(x.name)}</b><small>${esc(x.stock)}${x.km ? `, ${esc(x.km)} km` : ""}</small></div>${c ? `<a class="btn sm" href="${SITE.carHref(esc(c.stock))}" aria-label="Open ${esc(c.stock)}">Open</a>` : `<button type="button" class="btn sm" data-a="addHit" data-s="${esc(x.stock)}" data-n="${esc(x.name)}" aria-label="Add ${esc(x.stock)} to my cars">Add to my cars</button>`}</div>`; }).join("")}</div>`;
  return k.msg ? `<div class="missed"><h2>${/^No listing/.test(k.msg) ? "Not found" : "Couldn't look it up"}</h2><p class="lede" role="status">${esc(k.msg)}</p>${/^No listing/.test(k.msg) ? "" : `<a class="go" href="https://www.harrismazda.ca/" target="_blank" rel="noopener">Open harrismazda.ca</a>`}</div>` : "";
}
function drawCheck() {
  if (!on("check")) return;
  const cars = [...LB.cars()].sort((a, b) => b.hot - a.hot).slice(0, 8);
  app.querySelector("form button").disabled = LB.chk.busy;
  put(part(app, "result"), checkResult());
  put(part(app, "mine"), cars.length ? `<h2>Check one of yours</h2><div class="mine">${cars.map(c => `<button type="button" data-a="workCheckCar" data-s="${esc(c.stock)}">${LB.pic(c)}<b>${esc(LB.title(c))}</b><small>${esc(c.stock)}</small></button>`).join("")}</div>` : "");
}
// The search box can hold focus while the answer comes in, so the answer is drawn straight away.
async function runCheck(q) { if (LB.chk.busy) return; LB.draft["check-q"] = q; const i = LB.$("#check-q", app); if (i) i.value = q; const wait = LB.check(q); drawCheck(); await wait; drawCheck(); }
LB.F.workCheck = runCheck;
SITE.page("check", {
  mount(el) {
    el.innerHTML = `<div class="wrap pagehead"><h1>Is it on the website?</h1><p class="lede">Look up any car on harrismazda.ca and see its photos and story.</p><form data-f="workCheck"><input id="check-q" data-draft type="search" placeholder="Stock number, VIN or model" aria-label="Stock number, VIN or model" autocomplete="off" enterkeyhint="search"><button class="btn pri">Check</button></form></div>
      <div class="wrap" data-p="result" aria-live="polite"></div><section class="sec"><div class="wrap" data-p="mine"></div></section>`;
    LB.$("#check-q", el).value = LB.draft["check-q"] || "";
  },
  draw: drawCheck
});
A.workCheckCar = d => { runCheck(d.s); scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); };

// ---------- email ----------
// The inbox itself is private to the engine, so its list is read from the markup it draws.
function inbox() {
  const t = document.createElement("template"); t.innerHTML = LB.T.mail();
  return { msg: t.content.querySelector(".say")?.textContent || "", list: [...t.content.querySelectorAll(".row")].map(r => ({ id: r.querySelector(".tick").dataset.id, subject: r.querySelector("b").textContent, from: r.querySelector("small").textContent, done: r.classList.contains("done") })) };
}
const mailRow = m => `<div class="row ${m.done ? "done" : ""}">${LB.tick("mailTick", m.id, m.done, "Handled: " + m.subject)}<div class="grow"><b>${esc(m.subject)}</b><small>${esc(m.from)}</small></div>${m.done ? "" : m.noted ? `<small class="noted">Reminder set</small>` : btn("mailRem", "Remind me", { s: m.subject, w: m.from }, "sm")}</div>`;
SITE.page("email", {
  mount(el) { el.innerHTML = `<div class="wrap pagehead between"><div><h1>Email</h1><p class="lede" data-p="lede"></p></div><a class="btn" href="https://outlook.office.com/mail/" target="_blank" rel="noopener">Open Outlook</a></div><div class="wrap inbox" data-p="inbox"></div>`; },
  draw(el) {
    const { msg, list } = inbox(), open = list.filter(m => !m.done), done = list.filter(m => m.done), wait = loading() || /^Getting/.test(msg), noted = new Set(LB.rems().filter(r => !r.done).map(r => r.text));
    list.forEach(m => m.noted = noted.has(`Email from ${m.from}: ${m.subject}`));
    part(el, "lede").textContent = list.length ? open.length ? `${count(open.length, "email")} to handle.` : "Everything recent is handled." : wait ? "Getting your inbox" : /^No recent/.test(msg) ? msg : "Your inbox isn't showing yet.";
    put(part(el, "inbox"), list.length ? `${msg ? `<p class="say" role="status">${esc(msg)}</p>` : ""}<div class="rows">${open.map(mailRow).join("")}</div>${done.length ? `<h2>Handled</h2><div class="rows">${done.map(mailRow).join("")}</div>` : ""}` : wait || /^No recent/.test(msg) ? "" : `<div class="off"><h2>Connect your inbox</h2><p class="lede">${esc(msg)}</p><p>Your last 15 emails will list here, to tick off or turn into reminders.</p><a class="go" href="#today">See your reminders</a></div>`);
  }
});
}
