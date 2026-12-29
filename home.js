// The front page, the photo page and the end of day page.
{
const { esc, pic, title } = LB, href = c => esc(SITE.carHref(c.stock));
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const word = n => WORDS[n] || String(n), many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`, s = (n, one, more) => n === 1 ? one : more;
const loading = () => LB.status() === "Getting your lists";
const go = (to, text) => `<a class="go" href="#${to}">${esc(text)}</a>`;
const flagged = c => c.rems.some(r => /photo|pic/i.test(r.text || ""));
const waiting = () => LB.cars().filter(c => !c.done.photos).sort((a, b) => flagged(b) - flagged(a) || b.hot - a.hot || (b.days || 0) - (a.days || 0));
const picId = c => c.mine || carPicture(c.name, c.year), hasPic = c => picId(c) !== -1;
const doneToday = () => { const seen = new Set(); return [...(LB.D.log.get(LB.day())?.items || [])].reverse().filter(x => !/ not done$| drafted| added to/.test(x.s) && !seen.has(x.s) && seen.add(x.s)); };
const remindCar = r => { const c = r.stock && LB.car(r.stock); return c ? `<a href="${href(c)}">${esc(title(c))}, ${esc(c.stock)}</a>` : esc([r.stock, r.vehicle].filter(Boolean).join(" ")); };

// Fill a part only when it changed, and put keyboard focus back where it was.
function put(node, html, always) { // always: for parts with a box to type in, so it empties after sending
  if (node._html === html && !always) return;
  const f = node.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  LB.fill(node, html); node._html = html;
  if (!f?.a) return;
  const same = [...node.querySelectorAll(`[data-a="${f.a}"]`)];
  (same.find(b => Object.keys(f).every(k => k === "on" || b.dataset[k] === f[k])) || same[0])?.focus({ preventScroll: true });
}
const parts = (el, names) => el.innerHTML = names.map(([id, cls = ""]) => `<section class="${cls}" data-part="${id}"></section>`).join("");
const part = (el, id) => el.querySelector(`[data-part="${id}"]`);

// ---------- front page ----------
// The one thing to say first, with a car that shows it.
function headline() { // words, the cars they are about, where the button goes
  const cars = LB.cars(), wait = waiting(), first = wait.filter(c => c.hot), story = cars.filter(c => !c.done.story), jobs = LB.jobs(), shots = ["photos", "Open the shot lists"];
  if (!cars.length && loading()) return ["Getting your lists", [], null];
  if (first.length && first.length < wait.length) return [`${word(first.length)} ${s(first.length, "car needs", "cars need")} photos first`, first, shots];
  if (wait.length) return [`${word(wait.length)} ${s(wait.length, "car needs", "cars need")} photos`, wait, shots];
  if (story.length) return [`${word(story.length)} ${s(story.length, "story", "stories")} left to write`, story, ["stories", "Write the stories"]];
  if (jobs.length) return [`${word(jobs.length)} ${s(jobs.length, "job", "jobs")} left`, jobs.map(j => j.car).filter(Boolean), ["today", "See the whole day"]];
  return cars.length ? ["Everything is done", cars, ["wrapup", "Read the end of day note"]] : ["Add your first car", [], ["photos", "Add a car"]];
}
function hero() {
  const [h, from, to] = headline(), cars = LB.cars(), c = from.find(hasPic) || from[0] || cars.find(hasPic), plan = LB.plan().find(p => !p.done), w = waiting().length;
  const date = new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  const about = !cars.length ? "" : to?.[0] === "photos" && w > from.length ? `${w} cars need photos in all.` : `You have ${many(cars.length, "car")} on your list.`;
  return `<div class="wrap hero"><div class="say1"><h1>${esc(h)}</h1><p class="lede">${esc(date)}. ${about}</p>
    ${to ? `<a class="btn pri" href="#${to[0]}">${to[1]}</a>` : ""}${plan && to?.[0] !== "today" ? `<a class="first" href="#today">First on your plan: <b>${esc(plan.text)}</b></a>` : ""}</div>
    ${c ? `<a class="shot" href="${href(c)}">${pic(c)}<span><b>${esc(title(c))}</b> ${esc(c.stock)}</span></a>` : ""}</div>`;
}
function today() {
  const j = LB.jobs(), d = doneToday().length, more = j.length - 4;
  return `<div class="wrap split"><div><h2>Next today</h2><p class="lede">${d ? `${many(d, "thing")} done so far. ` : ""}${more > 0 ? `${more} more after ${s(more, "this", "these")}.` : ""}</p>${go("today", "See the whole day")}</div>
    <div class="rows big">${j.slice(0, 4).map(x => `<div class="row">${LB.tick("homeTick", x.id, false, "Done: " + x.title)}<a class="grow" href="${x.car ? href(x.car) : "#today"}"><b>${esc(x.title)}</b><small>${esc(x.kind === "plan" ? "From your plan" : x.car ? x.car.stock : x.sub)}</small></a></div>`).join("") || LB.empty(loading() ? "Getting your lists" : "Nothing left to do.")}</div></div>`;
}
function photoTaste() {
  const all = waiting(), hot = all.filter(c => c.hot).length, more = hot && hot < all.length, w = more ? all.filter(c => !c.hot) : all, seen = new Set();   // the urgent ones are named up top
  const show = w.filter(c => hasPic(c) && !seen.has(picId(c)) && seen.add(picId(c))).slice(0, 5);
  return `<div class="wrap"><div class="top"><h2>${more ? `Then ${w.length} more ${s(w.length, "needs", "need")} photos` : w.length ? `${many(w.length, "car is", "cars are")} waiting for photos` : loading() ? "Getting your cars" : LB.cars().length ? "Every car has its photos" : "No cars to shoot yet"}</h2>${go("photos", w.length ? "Open the shot lists" : "See the photos page")}</div>
    ${show.length ? `<div class="mosaic n${show.length}">${show.map(c => `<a href="${href(c)}">${pic(c)}<b>${esc(title(c))}</b></a>`).join("")}</div>` : ""}</div>`;
}
const STEP_AT = { photos: "photos", story: "stories", sticker: "cars", front: "lot", posted: "posts" };
function steps() {
  const c = LB.cars(), n = c.filter(x => !x.next).length; if (!c.length) return "";
  return `<div class="wrap"><h2>${n ? `${many(n, "car is", "cars are")} all the way through` : "Where your cars stand"}</h2>
    <div class="track">${LB.STEPS.map(([k, l]) => { const d = c.filter(x => x.done[k]).length; return `<a href="#${STEP_AT[k]}"><b>${l}</b><i><u style="width:${c.length ? d / c.length * 100 : 0}%"></u></i><span>${d} of ${c.length} done</span></a>`; }).join("")}</div></div>`;
}
function lot() {
  const c = LB.cars(), un = c.filter(x => !x.spot).length, h = !c.length ? "The lot" : !un ? "Every car has a spot" : un === c.length ? "No cars are on the map yet" : `${many(un, "car still needs", "cars still need")} a spot`;
  return `<div class="wrap split flip"><div><h2>${h}</h2><p class="lede">${un ? "Mark where each one is parked and you can find it later." : c.length ? "Look up where any car is parked." : "Your cars show here once you add them."}</p>${go("lot", un ? "Place your cars" : "Open the lot")}</div>
    ${un === c.length ? `<ul class="empties">${LB.SPOTS.map(([, l]) => `<li>${l}</li>`).join("")}</ul>` : `<div class="bays">${LB.SPOTS.filter(([k]) => c.some(x => x.spot === k)).map(([k, l]) => { const here = c.filter(x => x.spot === k); return `<div><span><b>${l}</b> ${here.length || ""}</span><ol>${[...Array(6)].map((_, i) => `<li>${here[i] ? `<a href="${href(here[i])}" aria-label="${esc(title(here[i]))}, ${esc(here[i].stock)}">${pic(here[i])}</a>` : ""}</li>`).join("")}</ol></div>`; }).join("")}</div>`}</div>`;
}
function stories() {
  const w = LB.cars().filter(c => !c.done.story).sort((a, b) => b.hot - a.hot);
  return `<div class="wrap"><h2>${w.length ? `${word(w.length)} ${s(w.length, "story", "stories")} to write` : loading() ? "Stories" : LB.cars().length ? "Every story is written" : "No stories to write yet"}</h2>
    ${w.length ? `<div class="names">${w.slice(0, 4).map(c => `<a href="${href(c)}"><b>${esc(title(c))}</b><span>${LB.storyText(c) ? "Started" : "Not started"}</span></a>`).join("")}</div>` : ""}${go("stories", w.length ? "Write the stories" : "See the stories")}</div>`;
}
function posts() {
  const all = [...LB.D.postplan.values()], days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
  const of = d => all.filter(p => p.day === LB.day(d)), n = days.reduce((t, d) => t + of(d).length, 0);
  return `<div class="wrap"><div class="top"><h2>${n ? `${many(n, "post")} this week` : "No posts planned this week"}</h2>${go("posts", n ? "Open the week" : "Plan the week")}</div>
    <ol class="week ${n ? "" : "none"}">${days.map((d, i) => `<li><b>${i ? d.toLocaleDateString("en-CA", { weekday: "long" }) : "Today"}</b><small>${d.toLocaleDateString("en-CA", { month: "short", day: "numeric" })}</small><div>${of(d).map(p => { const c = LB.car(p.stock), t = esc(p.name || p.stock) + (p.done ? "<small>Posted</small>" : ""); return c ? `<a href="${href(c)}">${pic(c)}${t}</a>` : `<span>${t}</span>`; }).join("")}</div></li>`).join("")}</ol></div>`;
}
function reminders() {
  const r = LB.rems().filter(x => !x.done);
  return `<div class="wrap"><h2>Reminders</h2>${LB.add("rem-new", "B26-54A needs a battery", "remAdd")}
    <div class="notes">${r.slice(0, 6).map(x => `<div class="row">${LB.tick("remTick", x.id, false, "Done: " + (x.text || x.stock))}<div class="grow"><b>${esc(x.text || "Check on this one")}</b><small>${remindCar(x)}</small></div></div>`).join("") || LB.empty(loading() ? "Getting your reminders" : "Nothing to remember right now.")}</div>
    ${r.length > 6 ? go("today", `See all ${r.length}`) : ""}</div>`;
}
function tools() {
  const c = LB.cars(), out = c.filter(x => x.key && x.key !== "Key board").length, un = c.filter(x => !x.key).length, sn = LB.D.snippets.size, d = doneToday().length;
  const L = [["copy", "Quick copy", sn ? `${many(sn, "saved text")} ready to paste` : "Save the lines you paste a lot"], ["check", "Quick check", "See if a car's photos and story are live"], ["email", "Email", "Your latest inbox messages"],
    ["keys", "Keys", out ? `${many(out, "key is", "keys are")} off the board` : un ? `${many(un, "key")} not marked yet` : c.length ? "Every key is on the board" : "No keys to track yet"], ["wrapup", "End of day", d ? `${many(d, "thing")} in today's note` : "Nothing in today's note yet"]];
  return `<div class="wrap split"><h2>Quick tools</h2><div class="tools">${L.map(([h, t, x]) => `<a href="#${h}"><b>${t}</b><span>${esc(x)}</span></a>`).join("")}</div></div>`;
}
LB.A.homeTick = (d, el) => {
  if (el.getAttribute("aria-checked") === "true") return;
  el.setAttribute("aria-checked", "true"); // let the tick show before the row leaves
  setTimeout(() => { const j = LB.jobs().find(x => x.id === d.id); if (j) LB.finish(j); }, 220);
};
SITE.page("home", {
  mount: el => parts(el, [["hero"], ["today", "sec"], ["photos", "sec soft"], ["steps", "sec red"], ["lot", "sec"], ["stories", "sec soft"], ["posts", "sec"], ["remind", "sec after"], ["tools", "sec soft"]]),
  draw(el) {
    for (const [id, f] of Object.entries({ hero, today, photos: photoTaste, steps, lot, stories, posts, tools })) put(part(el, id), f());
    put(part(el, "remind"), reminders(), true);
  }
});

// ---------- photos ----------
let open = "";
function shoot(c) {
  const on = open === c.stock, r = c.rems.find(x => x.text), id = "shots-" + esc(c.stock);
  return `<article class="car ${on ? "open" : ""}" data-carcard><button type="button" class="face" data-a="homeShots" data-s="${esc(c.stock)}" aria-expanded="${on}" aria-controls="${id}">${pic(c)}<span><b>${esc(title(c))}</b><small>${esc(c.stock)}, ${c.pd ? `${c.shots} of ${LB.SHOTS.length} shots` : "no shots yet"}</small>${r ? `<em>${esc(r.text)}</em>` : ""}<strong>${on ? "Close shot list" : "Open shot list"}</strong></span></button>
    <div id="${id}" class="list" ${on ? "" : "hidden"}>${on ? `${c.pd ? `<div class="shots">${LB.SHOTS.map(([k, l]) => `<button type="button" aria-pressed="${!!c.pd.shots?.[k]}" data-a="shot" data-s="${esc(c.stock)}" data-k="${k}">${l}</button>`).join("")}</div>` : ""}
    <div class="acts">${LB.btn("step", "Got them all", { s: c.stock, k: "photos", on: 1 }, "pri")}<a class="btn" href="${href(c)}">Open car page</a></div>` : ""}</div></article>`;
}
LB.A.homeShots = d => { open = open === d.s ? "" : d.s; LB.redraw(); };
LB.A.homeGallery = () => {
  const g = part(LB.$("#app"), "gallery");
  g.querySelector("h2").focus({ preventScroll: true });
  g.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
};
function gallery() {
  const p = [...LB.D.photos].filter(([, x]) => x.asset).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0)), t = document.createElement("template");
  t.innerHTML = LB.T.photos(); // the upload button only exists where uploads work
  const up = t.content.querySelector("label.file")?.outerHTML;
  return `<div class="wrap"><div class="top"><h2 tabindex="-1">Lot photos</h2>${up || ""}</div>${up ? "" : `<p class="lede">You can add photos when this is open in Claude.</p>`}
    <div class="gallery">${p.map(([id, x]) => `<figure><img src="/_blob/${esc(x.asset)}" alt="${esc(x.note || "Lot photo")}" loading="lazy"><figcaption><input id="ph-${esc(id)}" data-t="phNote" data-id="${esc(id)}" value="${esc(x.note)}" placeholder="Add a note" aria-label="Photo note">${LB.btn("phDel", "Remove", { id }, "sm")}</figcaption></figure>`).join("") || LB.empty(loading() ? "Getting your photos" : "No lot photos yet.")}</div></div>`;
}
SITE.page("photos", {
  mount(el) { open = ""; parts(el, [["head"], ["cars"], ["gallery", "sec soft"]]); },
  draw(el) {
    const w = waiting(), hot = w.filter(c => c.hot), rest = w.filter(c => !c.hot);
    put(part(el, "head"), `<div class="wrap pagehead split"><div><h1>${w.length ? `${many(w.length, "car needs", "cars need")} photos` : loading() ? "Getting your cars" : LB.cars().length ? "Every car has its photos" : "No cars to shoot yet"}</h1>${w.length ? `<button type="button" class="go" data-a="homeGallery">Go to lot photos</button>` : ""}</div><div><h2 class="h3">Add a car to shoot</h2>${LB.add("car-new", "Stock number, then vehicle", "carAdd", "Add car")}</div></div>`, true);
    put(part(el, "cars"), `<div class="wrap">${hot.length ? `<h2>Shoot ${s(hot.length, "this one", "these")} first</h2><div class="lead">${hot.map(shoot).join("")}</div>` : ""}${rest.length ? `${hot.length ? "<h2>Then the rest</h2>" : ""}<div class="rest">${rest.map(shoot).join("")}</div>` : ""}</div>`);
    put(part(el, "gallery"), gallery());
  }
});

// ---------- end of day ----------
function note() { // the exact text that gets copied, set as a letter
  const [first, ...lines] = LB.recap().split("\n"); let out = `<h2 class="h3">${esc(first)}</h2>`, list = false;
  for (const l of lines) {
    const li = l.startsWith("- "); if (li !== list) { out += li ? "<ul>" : "</ul>"; list = li; }
    if (l) out += li ? `<li>${esc(l.slice(2))}</li>` : `<h3>${esc(l)}</h3>`;
  }
  return out + (list ? "</ul>" : "");
}
function left() {
  const c = LB.cars(), n = k => c.filter(x => !x.done[k]).length, r = LB.rems().filter(x => !x.done).length, out = c.filter(x => x.key && x.key !== "Key board").length;
  return [...LB.plan().filter(p => !p.done).map(p => ["today", p.text]),
    ...[["photos", n("photos"), "car needs photos", "cars need photos"], ["stories", n("story"), "car needs a story", "cars need a story"], ["cars", n("sticker"), "car needs a sticker", "cars need a sticker"], ["today", r, "reminder still open", "reminders still open"], ["keys", out, "key to get back", "keys to get back"]].filter(x => x[1]).map(([h, k, one, more]) => [h, many(k, one, more)])];
}
SITE.page("wrapup", {
  mount: el => parts(el, [["head"], ["body", "end"]]),
  draw(el) {
    const d = doneToday(), l = left(), wait = loading() && !LB.cars().length;
    put(part(el, "head"), `<div class="wrap pagehead"><h1>${wait ? "Getting your day" : d.length ? `${many(d.length, "thing")} done today` : "Nothing ticked yet today"}</h1></div>`);
    put(part(el, "body"), wait ? "" : `<div class="wrap split"><div class="letter"><div>${note()}</div>${LB.btn("recapCopy", "Copy the note", {}, "pri")}</div>
      <div>${d.length ? `<ul class="did" aria-label="Done today">${d.map(x => `<li><b>${esc(x.s.replace(/^Done: /, ""))}</b><time>${new Date(x.t).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" })}</time></li>`).join("")}</ul>` : ""}
      <h2>${l.length ? "Left for tomorrow" : "Nothing left for tomorrow"}</h2><div class="todo">${l.map(([h, t]) => `<a href="#${h}">${esc(t)}</a>`).join("")}</div></div></div>`);
  }
});
}
