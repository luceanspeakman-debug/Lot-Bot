// Pages, header, footer and the finder. Each page registers itself with SITE.page(name, {...}).
const SITE = window.SITE = {};
{
const { $, esc, A } = LB, app = $("#app"), P = {}, spots = {}, finder = $("#finder");
const NAV = [["today", "Today"], ["cars", "Cars"], ["lot", "The lot"], ["photos", "Photos"], ["stories", "Stories"], ["posts", "Posts"]];
const MORE = [["copy", "Quick copy"], ["check", "Quick check"], ["email", "Email"], ["keys", "Keys"], ["wrapup", "End of day"]];
const TOOL = { plan: "today", remind: "today", photos: "photos", copy: "copy", check: "check", mail: "email", keys: "keys", posts: "posts", recap: "wrapup" };
// #home, #cars ... and one page per car: #car-b26-54a
function where() { const h = location.hash.slice(1).toLowerCase(); return h.startsWith("car-") ? ["car", LB.norm(h.slice(4))] : [P[h] ? h : "home", ""]; }
SITE.page = (name, page) => { P[name] = page; };
SITE.go = hash => { if (location.hash.slice(1) !== hash) location.hash = hash; };
SITE.carHref = stock => "#car-" + String(stock).toLowerCase();
let cur = "", from = null;
function show() {
  const [name, arg] = where(), id = name + arg, page = P[name];
  if (id !== cur) {
    if (cur) spots[cur] = scrollY;
    cur = id; app.innerHTML = ""; app.className = "p-" + name;
    page?.mount?.(app, arg);
    document.querySelectorAll("#nav a").forEach(a => { const on = a.hash === "#" + name || name === "car" && a.hash === "#cars"; on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  }
  page?.draw?.(app, arg); foot();
}
let back = false; addEventListener("popstate", () => back = true);
function turn() {
  const [name, arg] = where(); if (name + arg === cur) return;
  if (finder.open) finder.close(); if ($("#sheet").open) $("#sheet").close();
  const was = back && spots[name + arg] || 0, calm = matchMedia("(prefers-reduced-motion:reduce)").matches, pic = from; from = null;
  const swap = () => { show(); scrollTo({ top: was, behavior: "instant" }); };
  if (!document.startViewTransition || calm || document.hidden) { swap(); app.focus({ preventScroll: true }); return; }
  if (pic?.isConnected) pic.style.viewTransitionName = "carphoto";
  const t = document.startViewTransition(() => { if (pic) pic.style.viewTransitionName = ""; swap(); const n = app.querySelector("[data-hero]"); if (pic && n) n.style.viewTransitionName = "carphoto"; });
  t.finished.catch(() => {}).then(() => { const n = app.querySelector("[data-hero]"); if (n) n.style.viewTransitionName = ""; app.focus({ preventScroll: true }); });
  t.ready.catch(() => {});
}
addEventListener("hashchange", () => { document.activeElement?.blur?.(); turn(); setTimeout(() => back = false, 0); });
document.addEventListener("click", e => { const a = e.target.closest('a[href^="#car-"]'); if (a) from = a.querySelector(".pic") || a.closest("[data-carcard]")?.querySelector(".pic"); if (e.target.closest("a")) back = false; }, true);
const list = L => L.map(([h, l]) => `<a href="#${h}">${l}</a>`).join("");
function foot() {
  const s = LB.status();
  if (!$("#foot .big")) $("#foot").innerHTML = `<div class="wrap"><p class="big">Lot Bot</p><div class="cols"><div><b>The lot</b>${list(NAV.slice(0, 3))}</div><div><b>Marketing</b>${list(NAV.slice(3))}</div><div><b>Tools</b>${list(MORE.slice(0, 3))}</div><div><b>Wrapping up</b>${list(MORE.slice(3))}</div></div><small></small></div>`;
  $("#foot small").textContent = s;
}
// ---------- finder ----------
const plain = t => t.toLowerCase().replace(/[^a-z0-9]/g, "");
function look() {
  const q = $("#find-q").value.trim().toLowerCase(), hit = !q ? [] : LB.cars().filter(c => plain(c.stock + " " + LB.title(c)).includes(plain(q))).slice(0, 12), pages = [["home", "Home"], ...NAV, ...MORE].filter(p => !q || p[1].toLowerCase().includes(q));
  $("#find-out").innerHTML = (hit.length ? `<div class="hits">${hit.map(c => `<a href="${SITE.carHref(esc(c.stock))}">${LB.pic(c, "mini")}<span><b>${esc(LB.title(c))}</b><small>${esc(c.stock)}</small></span></a>`).join("")}</div>` : "") + (pages.length ? `<div class="pagelist">${list(pages)}</div>` : "") + (q && !hit.length ? `<p class="say">No car matches that yet.</p>${/\d/.test(q) ? LB.btn("findAdd", "Add it to my cars", {}, "pri") : ""}` : "");
}
$("#find-q").addEventListener("input", look);
$("#find-q").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#find-out a")?.click(); } });
Object.assign(A, {
  skip: () => app.focus(), find: () => { $("#find-q").value = ""; look(); finder.showModal(); $("#find-q").focus(); }, menu: () => { $("#find-q").value = ""; look(); finder.showModal(); finder.querySelector(".pagelist a")?.focus(); },
  findClose: () => finder.close(), findAdd: () => { const v = $("#find-q").value; finder.close(); LB.addCar(v); const s = LB.norm(v.split(/\s+/)[0]); if (LB.car(s)) SITE.go("car-" + s.toLowerCase()); },
  car: d => SITE.go("car-" + String(d.s).toLowerCase()), tool: d => SITE.go(TOOL[d.t] || "home"),
  carCheck: d => { LB.draft["check-q"] = d.s; SITE.go("check"); LB.check(d.s); },
  carOut: d => { SITE.go("cars"); LB.act(`${d.s} is off the list`, [["cars", d.s, { stock: d.s, out: true }]]); }
});
finder.addEventListener("click", e => { const a = e.target.closest("a"); if (a && a.hash === location.hash) finder.close(); });
LB.redraw = show;
SITE.start = () => {
  $("#nav").innerHTML = list(NAV);
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ draft: { ...LB.draft } }));
  const go = d => { Object.assign(LB.draft, d?.draft || {}); show(); };
  if (hot?.ready) hot.ready(go); else go(hot?.data);
};
}
