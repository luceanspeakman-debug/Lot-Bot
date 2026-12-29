// Engine: saved records, the merged car list, the job queue,
// undo, and the tools (reminders, copy, check, plan, email, photos, keys, posts, recap).
const LB = window.LB = {};
{
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const day = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const uid = p => p + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
const norm = s => String(s || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
const COLS = ["cars", "photoday", "stories", "reminders", "snippets", "dayplan", "photos", "postplan", "emaildone", "log"];
const SHOTS = [["front34", "Front corner"], ["front", "Front"], ["side", "Side"], ["rear34", "Rear corner"], ["wheel", "Wheels"], ["dash", "Dash"], ["seats", "Seats"], ["odo", "Odometer"], ["cargo", "Cargo"]];
const STEPS = [["photos", "Photos"], ["story", "Story"], ["sticker", "Sticker"], ["front", "Up front"], ["posted", "Posted"]];
const SPOTS = [["front", "Front line"], ["horse", "Horseshoe"], ["show", "Showroom"], ["back", "Back lot"], ["compound", "Compound"], ["away", "Away"]];
const KEYS = ["Key board", "Me", "Sales", "Service", "Detail"];
const KINDS = [["start", "Start with"], ["then", "Then"], ["ifFree", "If nothing's left"], ["anytime", "Anytime"]];
const FEATS = ["Sunroof", "Heated seats", "Bluetooth", "Heated steering wheel", "Ventilated seats", "Leather seats", "Power seats", "Memory seats", "Push to start", "Paddle shifters", "Power lift tailgate", "Navigation", "Touchscreen", "Backup camera", "360 view", "Cruise control", "Adaptive cruise control", "Lane assist", "Blindspot monitoring", "Voice activated commands", "Steering wheel controls", "Wireless charging pad", "Drive modes", "Keyless entry", "Remote start", "Roof rails", "Running boards", "All weather mats", "Alloy wheels", "Black alloy wheels", "Tow package", "Third row seating"];
const TOOLS = { plan: "Day plan", remind: "Reminders", photos: "Photo day", copy: "Quick copy", check: "Quick check", mail: "Email", keys: "Keys", posts: "Post week", recap: "End of day" };

// ---------- records ----------
const D = {}; COLS.forEach(c => D[c] = new Map());
const subs = new Set(), seen = {}, owed = {}, chain = {};
let db = null, assets = null, mcp = null, mode = "wait", memo = null, quiet = 0;
const CACHE = "lot-bot-site-v1";
try { const j = JSON.parse(localStorage.getItem(CACHE) || "{}"); COLS.forEach(c => (j[c] || []).forEach(([k, v]) => D[c].set(k, v))); } catch (e) {}
function emit() {
  memo = null;
  clearTimeout(quiet);
  quiet = setTimeout(() => { try { localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(COLS.map(c => [c, [...D[c]]])))); } catch (e) {} }, 400);
  subs.forEach(f => f());
}
function flush(c, id) {
  const k = c + "/" + id;
  if (!db || !seen[c]) return;               // nothing is written until the saved copy has been read
  chain[k] = (chain[k] || Promise.resolve()).then(async () => {
    const mine = owed[k]; if (!mine) return;
    try {
      if (D[c].has(id)) await db.doc(k).set(JSON.parse(JSON.stringify(D[c].get(id)))); else await db.doc(k).delete();
      if (owed[k] === mine) delete owed[k];
    } catch (e) { toast("That didn't save. Check your signal; I'll try again."); setTimeout(() => flush(c, id), 6000); }
  });
}
function write(c, id, val, patch) {
  const k = c + "/" + id;
  if (val === null) D[c].delete(id); else D[c].set(id, val);
  owed[k] = { gone: val === null, patch: Object.assign({}, val === null ? {} : owed[k]?.patch, patch || val || {}) };
  flush(c, id);
}
const timers = {};
function type(c, id, patch) { // typing: keep it at once, save after a pause, no redraw
  const k = c + "/" + id;
  D[c].set(id, { ...D[c].get(id), ...patch }); memo = null;
  owed[k] = { patch: { ...owed[k]?.patch, ...patch } };
  clearTimeout(timers[k]); timers[k] = setTimeout(() => flush(c, id), 600);
}
let last = null;
function act(label, ops, opt = {}) { // ops: [collection, id, fields or null]
  const before = ops.map(([c, id]) => [c, id, D[c].has(id) ? D[c].get(id) : null]);
  ops.forEach(([c, id, p]) => write(c, id, p === null ? null : { ...D[c].get(id), ...p }, p));
  if (label && !opt.nolog) {
    const d = day(), items = [...(D.log.get(d)?.items || []), { t: Date.now(), s: label }].slice(-150);
    before.push(["log", d, D.log.get(d) || null]); write("log", d, { items });
  }
  last = before; emit();
  if (label) toast(label, true);
}
function undo() { if (!last) return; last.forEach(([c, id, v]) => write(c, id, v)); last = null; toast("Undone."); emit(); }

(async () => {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  use("assets")?.then?.(a => { assets = a; if (a) emit(); });
  use("mcp")?.then?.(m => { mcp = m; if (m) emit(); });
  db = await use("db");
  if (!db) { mode = "local"; emit(); return; }
  COLS.forEach(c => db.collection(c).onSnapshot(snap => {
    if (snap.metadata?.fromCache && !snap.docs.length) return;
    const now = new Map(snap.docs.map(d => [d.id, d.data() || {}]));
    for (const k in owed) if (k.startsWith(c + "/")) {
      const id = k.slice(c.length + 1), o = owed[k];
      if (o.gone) now.delete(id); else now.set(id, { ...now.get(id), ...o.patch });
    }
    D[c] = now;
    if (!seen[c] && !snap.metadata?.fromCache) { seen[c] = true; for (const k in owed) if (k.startsWith(c + "/")) flush(c, k.slice(c.length + 1)); }
    mode = "live"; emit();
  }, () => { mode = "lost"; emit(); }));
})();
const status = () => ({ wait: "Getting your lists", live: "Saved", lost: "Connection lost. Reopen to refresh.", local: "Saved on this device only" }[mode]);

// ---------- cars: every list about one stock number, joined up ----------
const yr = y => { y = String(y || "").match(/\d{4}|\d{2}/)?.[0]; return !y ? "" : y.length === 4 ? y : String((+y > 70 ? 1900 : 2000) + +y); };
function named(v, y) {
  let s = String(v || "").trim(); const m = s.match(/\b(19|20)\d\d\b/); y = yr(y) || (m ? m[0] : "");
  s = s.replace(/^\s*(19|20)\d\d\s*/, "").replace(/mazda\s+mazda/i, "Mazda");
  return { year: y, name: s };
}
const aboutPhotos = r => /photo|pic/i.test(r.text || ""), aboutStory = r => /stor(y|ies)|write.?up/i.test(r.text || "");
function cars() {
  if (memo) return memo;
  const m = new Map(), get = s => { const k = norm(s); if (!k) return null; if (!m.has(k)) m.set(k, { stock: k, rems: [], info: D.cars.get(k) || {} }); return m.get(k); };
  D.photoday.forEach((p, id) => { const c = get(p.stock || id); if (c) { c.pd = p; c.pdId = id; } });
  D.cars.forEach((v, id) => get(id));
  D.reminders.forEach((r, id) => { if (r.stock && !r.done) get(r.stock)?.rems.push({ id, ...r }); });
  D.stories.forEach((s, id) => { if (s.stock && !s.stored) { const c = get(s.stock); if (c) { c.st = s; c.stId = id; } } });
  const shots = [...D.photos.entries()];
  memo = [...m.values()].filter(c => !c.info.out).map(c => {
    const i = c.info, r = c.rems[0], n = named(i.vehicle || c.pd?.vehicle || c.st?.vehicle || r?.vehicle, i.year || (c.pd?.vehicle ? "" : c.st?.year || r?.year));
    Object.assign(c, n, { spot: i.spot || "", key: i.key || "", note: i.note || "", km: i.km || "", price: i.price || "", url: c.pd?.url || "" });
    c.shots = SHOTS.filter(s => c.pd?.shots?.[s[0]]).length;
    c.added = i.added || (c.pd?.order > 1e12 ? c.pd.order : 0) || c.pd?.added || 0;
    c.days = c.added ? Math.max(0, Math.floor((Date.now() - c.added) / 864e5)) : null;
    c.done = {
      photos: c.pd ? c.shots === SHOTS.length : !!i.photos || !c.rems.some(aboutPhotos),
      story: i.story ?? (c.st?.done || !(c.pd?.needsStory || c.rems.some(aboutStory) || c.st)),
      sticker: !!i.sticker, front: ["front", "horse", "show"].includes(c.spot), posted: !!i.posted
    };
    c.next = STEPS.find(s => !c.done[s[0]])?.[0] || "";
    c.count = STEPS.filter(s => c.done[s[0]]).length;
    c.hot = c.rems.length > 0;
    c.mine = shots.find(([, p]) => p.asset && norm(p.stock) === c.stock)?.[1].asset || "";
    return c;
  });
  return memo;
}
const car = s => cars().find(c => c.stock === norm(s));
const title = c => [c.year, c.name].filter(Boolean).join(" ") || "No name yet";
function pic(c, cls = "") {
  if (c.mine) return `<span class="pic ${cls}" role="img" aria-label="${esc(title(c))}" style="background:url(/_blob/${esc(c.mine)}) center/cover"></span>`;
  const n = window.carPicture ? carPicture(c.name, c.year) : -1;
  if (n < 0) return `<span class="pic none ${cls}"><b>${esc(c.name || c.stock)}</b></span>`;
  const i = n & 15;
  return `<span class="pic ${cls}" role="img" aria-label="Library picture of a ${esc(c.name)}" style="background-image:url(c/${n >> 4}.jpg);background-size:400% 400%;background-position:${(i % 4) / 3 * 100}% ${(i >> 2) / 3 * 100}%"></span>`;
}
const stepWord = { photos: ["Take photos of", "Photos done"], story: ["Write the story for", "Story done"], sticker: ["Put the sticker on", "Sticker on"], front: ["Bring up", "Moved up front"], posted: ["Post", "Posted"] };
function stepOps(c, step, on) {
  const ops = [], info = p => ops.push(["cars", c.stock, { stock: c.stock, ...p }]);
  const closes = r => (!aboutPhotos(r) || step === "photos" || c.done.photos) && (!aboutStory(r) || step === "story" || c.done.story) && (step === "photos" ? aboutPhotos(r) : step === "story" && aboutStory(r));
  if (step === "photos") { if (c.pd) ops.push(["photoday", c.pdId, { shots: Object.fromEntries(SHOTS.map(s => [s[0], on])) }]); else info({ photos: on }); }
  if (step === "story") { info({ story: on }); if (c.st) ops.push(["stories", c.stId, { done: on }]); }
  if (step === "sticker") info({ sticker: on });
  if (step === "front") info({ spot: on ? "front" : "back" });
  if (step === "posted") info({ posted: on ? day() : "" });
  if (on) c.rems.filter(closes).forEach(r => ops.push(["reminders", r.id, { done: true }]));
  return ops;
}
const setStep = (c, step, on) => act(on ? `${stepWord[step][1]}: ${c.stock}` : `${c.stock}: ${STEPS.find(s => s[0] === step)[1].toLowerCase()} not done`, stepOps(c, step, on));
const move = (c, spot) => act(`${c.stock} is at ${spot === "away" ? "another place" : "the " + SPOTS.find(s => s[0] === spot)[1].toLowerCase()}`, [["cars", c.stock, { stock: c.stock, spot }]]);
const key = (c, who) => act(`Key for ${c.stock}: ${who}`, [["cars", c.stock, { stock: c.stock, key: who, keyAt: Date.now() }]]);
function addCar(text) {
  const m = String(text).trim().match(/^(\S+)\s*(.*)$/); if (!m) return;
  const s = norm(m[1]); if (!/\d/.test(s)) { toast("Start with the stock number, then the vehicle."); return; }
  if (car(s)) { LB.A.car({ s }); return; }
  if (D.cars.get(s)?.out) { act(`${s} is back on the list`, [["cars", s, { out: false, ...(m[2] ? { vehicle: m[2] } : {}) }]]); return; }
  act(`${s} added`, [["photoday", s, { stock: s, vehicle: m[2], url: "", needsStory: true, shots: {}, order: Date.now() }], ["cars", s, { stock: s, added: Date.now(), out: false }]]);
}

// ---------- plan, reminders, and the one queue ----------
const plan = () => [...D.dayplan].filter(([, p]) => !p.deleted).map(([id, p]) => ({ id, ...p, done: !!p.done && p.doneDate === day() })).sort((a, b) => (a.order || 0) - (b.order || 0));
const rems = () => [...D.reminders].map(([id, r]) => ({ id, ...r })).sort((a, b) => !!a.done - !!b.done || a.id.localeCompare(b.id));
const later = {};
function jobs(kind) {
  const out = [];
  plan().filter(p => !p.done).forEach(p => out.push({ id: "p" + p.id, kind: "plan", rank: { start: 0, then: 30, ifFree: 70, anytime: 40 }[p.kind] ?? 30, title: p.text, sub: KINDS.find(k => k[0] === p.kind)?.[1] || "Then", ops: () => [["dayplan", p.id, { done: true, doneDate: day() }]], label: "Done: " + p.text }));
  rems().filter(r => !r.done && !(r.stock && (aboutPhotos(r) || aboutStory(r)) && car(r.stock))).forEach(r => {
    const c = r.stock && car(r.stock);
    out.push({ id: "r" + r.id, kind: "remind", rank: 20, title: r.text || "Check on " + [r.stock, r.vehicle].filter(Boolean).join(" "), sub: [r.stock, yr(r.year), r.vehicle].filter(Boolean).join(" ") || "Reminder", car: c || null, ops: () => [["reminders", r.id, { done: true }]], label: "Reminder done" });
  });
  cars().forEach(c => { if (!c.next) return; const s = c.next, i = STEPS.findIndex(x => x[0] === s);
    out.push({ id: "c" + c.stock + s, kind: s, car: c, rank: c.hot && i < 2 ? 10 : 45 + i * 4 - (c.days || 0) / 30, title: `${stepWord[s][0]} the ${c.name || c.stock}`, sub: c.stock, ops: () => stepOps(c, s, true), label: `${stepWord[s][1]}: ${c.stock}` }); });
  return out.filter(j => !kind || j.kind === kind).sort((a, b) => (later[a.id] || 0) - (later[b.id] || 0) || a.rank - b.rank);
}
const finish = j => act(j.label, j.ops());
const skip = j => { later[j.id] = Date.now(); toast("Moved to the back of the line."); emit(); };

// ---------- story and bottom note ----------
const feats = c => c.info.feats || FEATS.filter(f => (c.st?.text || "").toLowerCase().includes(f.toLowerCase()));
const storyText = c => c.st?.text || "";
function putStory(c, text, extra = {}) {
  const id = c.stId || "story-" + Date.now();
  return ["stories", id, { stock: c.stock, vehicle: c.name, year: c.year.slice(2), done: false, stored: false, storedAt: 0, ...D.stories.get(id), text, ...extra }];
}
const bottom = () => [...D.snippets.values()].find(s => /bottom/i.test(s.label || ""));
const fillKm = (text, km) => km ? text.replace(/(\bhas)\s+(km\b)/i, `$1 ${Number(String(km).replace(/\D/g, "")).toLocaleString("en-CA")} $2`) : text;
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); toast((what || "Text") + " copied."); }
  catch (e) { const t = document.createElement("textarea"); t.value = text; ($("dialog[open]") || document.body).append(t); t.select(); const ok = document.execCommand("copy"); t.remove(); toast(ok ? (what || "Text") + " copied." : "Couldn't copy here. Press and hold the text instead."); }
}
let writing = "";
async function askClaude(c, want) {
  if (writing) return; writing = c.stock + want; emit();
  try {
    const sample = await window.claude?.use?.("sample"); if (!sample) throw { code: "none" };
    const facts = `Vehicle: ${title(c)}\nStock: ${c.stock}\nKilometres: ${c.km || "not given"}\nPrice: ${c.price || "not given"}\nFeatures: ${feats(c).join(", ") || storyText(c) || "not given"}`;
    const r = await sample((want === "caption"
      ? "Write one social media caption for a used vehicle at Harris Mazda in Nanaimo. Friendly, plain, under 60 words, end with the stock number and a short invite to come see it. At most 3 hashtags."
      : "Rewrite these features as the opening paragraph of a used vehicle listing. Two or three plain, friendly sentences, lead with sunroof, heated seats and Bluetooth if present.")
      + " Use only the facts given. Do not invent condition, history, price or features. Return only the text.\n\n" + facts);
    act(`${want === "caption" ? "Caption" : "Story"} drafted: ${c.stock}`, want === "caption" ? [["cars", c.stock, { stock: c.stock, caption: r.text.trim() }]] : [putStory(c, r.text.trim())]);
  } catch (e) { toast(e?.code === "rate_limited" ? "Claude is busy. Try again in a minute." : "Claude can't write in this view. Your own text still works."); }
  writing = ""; emit();
}

// ---------- quick check: the live website ----------
const chk = { q: "", busy: false, msg: "", hit: null, list: null };
const isId = v => { const s = v.replace(/\s+/g, ""); return /\d{6,}/.test(s) || /^[A-Za-z]{1,3}\d{2}-\d{1,4}[A-Za-z]{0,2}$/.test(s) || /^[A-Za-z]{1,3}\d{3,6}[A-Za-z]?(-[A-Za-z0-9]+)?$/.test(s); };
const SITE = "https://www.harrismazda.ca/vehicles/";
const MODELS = { rogue: "nissan", kicks: "nissan", murano: "nissan", sentra: "nissan", frontier: "nissan", pathfinder: "nissan", civic: "honda", "cr-v": "honda", passport: "honda", escape: "ford", bronco: "ford", "f-150": "ford", elantra: "hyundai", kona: "hyundai", tucson: "hyundai", "santa-fe": "hyundai", sportage: "kia", forte: "kia", sorento: "kia", jetta: "volkswagen", tiguan: "volkswagen", taos: "volkswagen", outback: "subaru", forester: "subaru", crosstrek: "subaru", rav4: "toyota", corolla: "toyota", camry: "toyota", tacoma: "toyota", silverado: "chevrolet", equinox: "chevrolet", wrangler: "jeep", cherokee: "jeep", compass: "jeep" };
const MAKES = ["bmw", "buick", "cadillac", "chevrolet", "chrysler", "dodge", "ford", "gmc", "honda", "hyundai", "jeep", "kia", "land rover", "lincoln", "mazda", "mercedes-benz", "mitsubishi", "nissan", "polestar", "ram", "subaru", "tesla", "toyota", "volkswagen"];
function pagesFor(q) {
  const v = q.toLowerCase().replace(/\b(19|20)\d{2}\b/g, "").replace(/\s+/g, " ").trim(), slug = t => t.trim().replace(/\s+/g, "-");
  let m = v.match(/^(?:mazda )?(cx|mx)[ -]?(\d{1,2})/); if (m) return [SITE + `mazda/${m[1]}-${m[2]}/`];
  m = v.match(/^mazda ?3(?: (sport|sedan))?/); if (m) return m[1] ? [SITE + `mazda/mazda3-${m[1]}/`] : [SITE + "mazda/mazda3-sport/", SITE + "mazda/mazda3-sedan/"];
  for (const k of MAKES) { if (v === k) return [SITE + slug(k) + "/"]; if (v.startsWith(k + " ")) return [SITE + slug(k) + "/" + slug(v.slice(k.length)) + "/", SITE + slug(k) + "/"]; }
  return MODELS[slug(v)] ? [SITE + MODELS[slug(v)] + "/" + slug(v) + "/"] : [];
}
function listings(text) {
  const had = {};
  return text.split(/\n### (?=\d{4} )/).slice(1).map(c => {
    const st = c.match(/Stock #:\s*([A-Za-z0-9-]+)/), h = c.split("\n")[0], km = c.match(/Kilometres:\s*([\d,]+)/);
    if (!st || had[st[1]]) return null; had[st[1]] = 1; return { stock: st[1], name: h.split(" / ")[0], km: km ? km[1] : "" };
  }).filter(Boolean);
}
async function check(q) {
  q = q.trim(); if (!q || chk.busy) return chk;
  Object.assign(chk, { q, busy: true, msg: "Looking on the website. This takes about 10 seconds.", hit: null, list: null }); emit();
  const read = async (url, imgs) => (await mcp.callTool("TinyFish", "fetch_content", { urls: [url], format: "markdown", image_links: !!imgs, include_selectors: ["main"], ttl: 1800, purpose: "Read a dealership inventory page for a lot checklist." })).payload?.results?.[0] || {};
  try {
    if (!mcp) throw { code: "none" };
    let done = false;
    if (!isId(q)) for (const u of pagesFor(q)) { const r = await read(u), l = listings(r.text || ""); if (l.length) { chk.list = l; chk.url = u; chk.msg = `${l.length} on the page`; done = true; break; } }
    if (!done) {
      const known = isId(q) && car(q)?.url;
      let url = known;
      if (!url) {
        const s = (await mcp.callTool("TinyFish", "search", { query: q + " harrismazda.ca", include_domains: "harrismazda.ca", purpose: "Find one vehicle listing by stock number or name." })).payload?.results || [];
        const v = s.filter(r => /\/vehicles\/\d{4}\/[^/]+\/[^/]+\/.*\/(?:ad)?\d+\/?(?:[?#].*)?$/i.test(r.url || ""));
        url = (v.find(r => ((r.snippet || "") + r.title).toLowerCase().includes(q.toLowerCase())) || v[0])?.url;
      }
      if (!url) chk.msg = `No listing found for ${q}. It may not be posted yet.`;
      else {
        const r = await read(url, true), t = r.text || "", pics = new Set((r.image_links || []).filter(x => /\/listing-images\//.test(x)).map(x => x.split(".jpg")[0]));
        const story = t.split(/\n### (?:Standard equipment|Options)/)[0].split(/\n\s*\n/).map(p => p.trim()).find(p => p.length > 120 && !/^[*#]/.test(p)) || "";
        chk.hit = { url, title: t.match(/\n# ([^\n]+)/)?.[1] || r.title || q, stock: t.match(/Stock #:\s*([A-Za-z0-9-]+)/)?.[1] || "", pics: pics.size, story: story.replace(/\s+/g, " "), sure: !isId(q) || t.toLowerCase().includes(q.toLowerCase()) };
        chk.msg = "";
      }
    }
  } catch (e) {
    chk.msg = { none: "The live lookup only works when you open this in Claude.", needs_reauth: "TinyFish needs reconnecting in Claude's settings, under Connectors.", server_not_connected: "Add TinyFish in Claude's settings, under Connectors.", consent_required: "Allow TinyFish for this page, then try again." }[e?.code] || "The lookup didn't work this time. Try again in a moment.";
  }
  chk.busy = false; emit(); return chk;
}

// ---------- email ----------
const mail = { on: false, list: [], msg: "Getting your inbox" };
function startMail() {
  if (mail.on) return; if (!mcp) { mail.msg = "Email shows when you open this in Claude with Microsoft 365 connected."; return; }
  mail.on = true;
  try {
    mcp.watchTool("Microsoft 365", "outlook_email_search", { folderName: "Inbox", order: "newest", limit: 15 }, ev => {
      if (ev.type === "data") {
        mail.list = (ev.result?.content || []).map(b => { try { return JSON.parse(b.text); } catch (e) { return null; } }).filter(m => m && m.subject).map(m => {
          const raw = String(m.id || m.webLink || m.subject + "|" + m.receivedDateTime); let h = 5381; for (const ch of raw) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
          const s = m.sender || m.from || ""; return { k: "e" + h.toString(36) + "x" + raw.length.toString(36), subject: String(m.subject), from: String(typeof s === "string" ? s : s.emailAddress?.name || s.name || "").replace(/<.*/, "").replace(/"/g, "").trim(), url: String(m.webLink || "") };
        });
        mail.msg = mail.list.length ? "" : "No recent email.";
      } else mail.msg = { needs_reauth: "Reconnect Microsoft 365 in Claude's settings, under Connectors.", server_not_connected: "Connect Microsoft 365 in Claude's settings, under Connectors.", consent_required: "Allow Microsoft 365 for this page to see your email." }[ev.error?.code] || "Couldn't load email. It will try again by itself.";
      emit();
    }, { refetchInterval: 60000 });
  } catch (e) { mail.msg = "Email isn't available in this view."; }
}

// ---------- tools, drawn as plain HTML and coloured by each version ----------
const btn = (a, label, d = {}, cls = "") => `<button type="button" class="btn ${cls}" data-a="${a}"${Object.entries(d).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("")}>${esc(label)}</button>`;
const add = (id, ph, a, label = "Add") => `<form class="add" data-f="${a}"><input id="${id}" data-draft aria-label="${esc(ph)}" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="done"><button class="btn pri">${label}</button></form>`;
const tick = (a, id, on, label) => `<button type="button" class="tick" role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}" data-a="${a}" data-id="${esc(id)}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg></button>`;
const empty = t => `<p class="empty">${esc(t)}</p>`;
let copyKm = "";
const T = {
  plan() {
    const p = plan(), left = p.filter(x => !x.done).length;
    return `<div class="rows">${p.map((x, i) => `<div class="row ${x.done ? "done" : ""}">${tick("planTick", x.id, x.done, x.text)}<div class="grow"><small>${esc(KINDS.find(k => k[0] === x.kind)?.[1] || "Then")}</small><b>${esc(x.text)}</b></div>${i ? btn("planUp", "Up", { id: x.id }, "sm") : ""}${btn("planDel", "Remove", { id: x.id }, "sm")}</div>`).join("") || empty("Nothing planned yet. Add the first thing you'll do.")}</div>
    <form class="add" data-f="planAdd"><select id="plan-kind" aria-label="When">${KINDS.map(k => `<option value="${k[0]}"${k[0] === (p.length ? "then" : "start") ? " selected" : ""}>${k[1]}</option>`).join("")}</select><input id="plan-new" data-draft placeholder="What's the job?" aria-label="New step" autocomplete="off"><button class="btn pri">Add</button></form>${p.length && !left ? empty("The whole plan is done.") : ""}`;
  },
  remind() {
    const r = rems(), done = r.filter(x => x.done).length;
    return `${add("rem-new", "B26-54A needs a battery", "remAdd")}<div class="rows">${r.map(x => `<div class="row ${x.done ? "done" : ""}">${tick("remTick", x.id, x.done, x.text || x.stock)}<div class="grow"><b>${esc(x.text || "Check on this one")}</b><small>${esc([x.stock, yr(x.year), x.vehicle].filter(Boolean).join(" "))}</small></div>${x.stock ? btn("car", "Open", { s: x.stock }, "sm") : ""}${btn("remDel", "Remove", { id: x.id }, "sm")}</div>`).join("") || empty("No reminders. They stay here until you tick them.")}</div>${done ? btn("remClear", `Clear ${done} done`) : ""}`;
  },
  copy() {
    const s = [...D.snippets];
    return `${s.map(([id, x]) => { const wants = /\bhas\s+km\b/i.test(x.text || ""); return `<div class="snip"><input class="lab" id="sn-l-${esc(id)}" data-t="snLabel" data-id="${esc(id)}" value="${esc(x.label)}" aria-label="Name"><textarea id="sn-t-${esc(id)}" data-t="snText" data-id="${esc(id)}" rows="5" aria-label="Text">${esc(x.text)}</textarea>${wants ? `<label class="inline">Kilometres to drop in <input id="copy-km" data-t="km" inputmode="numeric" value="${esc(copyKm)}" placeholder="48,200"></label>` : ""}<div class="acts">${btn("snCopy", "Copy", { id }, "pri")}${btn("snDel", "Remove", { id })}</div></div>`; }).join("") || empty("Save the lines you paste all the time.")}${btn("snAdd", "New saved text")}`;
  },
  check() {
    const h = chk.hit, have = s => car(s);
    return `<form class="add" data-f="check"><input id="check-q" data-draft placeholder="Stock number, VIN or model" aria-label="Stock number, VIN or model" autocomplete="off" enterkeyhint="search"><button class="btn pri" ${chk.busy ? "disabled" : ""}>Check</button></form>
    <p class="say" role="status">${esc(chk.msg || (h ? "" : "See if a car has photos and a story on the website."))}</p>
    ${h ? `<div class="hit"><h3>${esc(h.title)}</h3><p>${esc(h.stock)}</p>${h.sure ? "" : "<p>This is the closest match, so check it's the right car.</p>"}<div class="two"><div><b>${h.pics || "No"}</b> photo${h.pics === 1 ? "" : "s"} listed</div><div><b>${h.story ? "Yes" : "No"}</b> story posted</div></div>${h.story ? `<p>${esc(h.story.slice(0, 260))}${h.story.length > 260 ? "…" : ""}</p>` : ""}${h.pics ? "<p>Open it to be sure they aren't the Coming Soon ones.</p>" : ""}<div class="acts">${h.stock ? have(h.stock) ? btn("car", "Open this car", { s: h.stock }, "pri") : btn("addHit", "Add to my cars", { s: h.stock, n: h.title }, "pri") : ""}${/^https:\/\//.test(h.url) ? `<a class="btn" href="${esc(h.url)}" target="_blank" rel="noopener">See listing</a>` : ""}</div></div>` : ""}
    ${chk.list ? `<div class="rows">${chk.list.map(x => `<div class="row"><div class="grow"><b>${esc(x.stock)}</b><small>${esc(x.name)}${x.km ? ", " + esc(x.km) + " km" : ""}</small></div>${have(x.stock) ? btn("car", "Open", { s: x.stock }, "sm") : btn("addHit", "Add", { s: x.stock, n: x.name }, "sm pri")}</div>`).join("")}</div>` : ""}`;
  },
  mail() {
    startMail();
    return `${mail.msg ? `<p class="say">${esc(mail.msg)}</p>` : ""}<div class="rows">${mail.list.map(m => { const d = D.emaildone.get(m.k)?.done; return `<div class="row ${d ? "done" : ""}">${tick("mailTick", m.k, d, m.subject)}<div class="grow"><b>${esc(m.subject)}</b><small>${esc(m.from)}</small></div>${btn("mailRem", "Remind me", { s: m.subject, w: m.from }, "sm")}</div>`; }).join("")}</div><a class="btn" href="https://outlook.office.com/mail/" target="_blank" rel="noopener">Open Outlook</a>`;
  },
  photos() {
    const c = cars().filter(x => !x.done.photos).sort((a, b) => b.hot - a.hot || (b.days || 0) - (a.days || 0)), lot = [...D.photos];
    return `${add("car-new", "Stock # then vehicle", "carAdd")}<div class="rows">${c.map(x => `<div class="row">${pic(x, "mini")}<div class="grow"><b>${esc(title(x))}</b><small>${esc(x.stock)}${x.shots ? `, ${x.shots} of 9 shots` : ""}</small></div>${btn("car", "Shots", { s: x.stock }, "sm")}${btn("step", "Got them all", { s: x.stock, k: "photos", on: 1 }, "sm pri")}</div>`).join("") || empty("Every car has its photos.")}</div>
    <h3>Lot photos</h3><div class="lotpics">${lot.map(([id, p]) => p.asset ? `<figure><img src="/_blob/${esc(p.asset)}" alt="${esc(p.note || "Lot photo")}" loading="lazy"><input id="ph-${esc(id)}" data-t="phNote" data-id="${esc(id)}" value="${esc(p.note)}" placeholder="Note" aria-label="Photo note">${btn("phDel", "Remove", { id }, "sm")}</figure>` : "").join("")}</div>${upload("")}`;
  },
  keys() {
    const c = cars(), off = c.filter(x => x.key && x.key !== "Key board"), none = c.filter(x => !x.key);
    const row = x => `<div class="row wrap"><div class="grow"><b>${esc(x.stock)}</b><small>${esc(title(x))}</small></div><div class="chips">${KEYS.map(k => `<button type="button" class="chip" aria-pressed="${x.key === k}" data-a="key" data-s="${esc(x.stock)}" data-k="${esc(k)}">${esc(k)}</button>`).join("")}</div></div>`;
    return `<h3>Off the board</h3><div class="rows">${off.map(row).join("") || empty("No keys are marked as out.")}</div><h3>Not marked yet</h3><div class="rows">${none.map(row).join("") || empty("Every key is accounted for.")}</div>`;
  },
  posts() {
    const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
    return `<div class="rows">${days.map((d, i) => { const k = day(d), p = [...D.postplan].filter(([, x]) => x.day === k); return `<div class="row wrap"><div class="grow"><b>${i === 0 ? "Today" : d.toLocaleDateString("en-CA", { weekday: "long" })}</b><small>${d.toLocaleDateString("en-CA", { month: "short", day: "numeric" })}</small></div><div class="chips">${p.map(([id, x]) => `<button type="button" class="chip" aria-pressed="${!!x.done}" data-a="postTick" data-id="${esc(id)}">${esc(x.stock)} ${esc(x.name || "")}</button>`).join("") || "<small>Nothing set</small>"}</div></div>`; }).join("")}</div><p class="say">Pick a day from any car's page. Tap a car here once it's posted.</p>`;
  },
  recap() {
    const t = recap();
    return `<textarea id="recap" rows="12" readonly aria-label="End of day note">${esc(t)}</textarea><div class="acts">${btn("recapCopy", "Copy the note", {}, "pri")}</div><p class="say">Built from what you ticked today. Paste it in an email or a text.</p>`;
  }
};
const upload = s => assets ? `<label class="btn file">Add a photo<input type="file" accept="image/jpeg,image/png,image/webp" id="up-${esc(s || "lot")}" data-up="${esc(s)}"></label>` : "";
function recap() {
  const d = new Date(), it = [...new Set((D.log.get(day())?.items || []).map(x => x.s))].filter(s => !/ not done$| drafted| added to/.test(s)), c = cars(), n = k => c.filter(x => !x.done[k]).length, out = c.filter(x => x.key && x.key !== "Key board");
  return [`Lot update, ${d.toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}`, "", "Done today", ...(it.length ? it.map(s => "- " + s) : ["- Nothing ticked yet"]), "", "Still to do", ...[["photos", "photos"], ["story", "a story"], ["sticker", "a sticker"]].filter(([k]) => n(k)).map(([k, w]) => `- ${n(k)} car${n(k) === 1 ? " needs" : "s need"} ${w}`), ...plan().filter(p => !p.done).map(p => "- " + p.text), ...(out.length ? ["", "Keys out", ...out.map(x => `- ${x.stock}: ${x.key}`)] : [])].join("\n");
}
function storyBox(c) {
  const on = feats(c), km = c.km, b = bottom();
  return `<div class="chips feats">${FEATS.map(f => `<button type="button" class="chip" aria-pressed="${on.includes(f)}" data-a="feat" data-s="${esc(c.stock)}" data-k="${esc(f)}">${esc(f)}</button>`).join("")}</div>
  <label for="st-${esc(c.stock)}">Story</label><textarea id="st-${esc(c.stock)}" data-t="story" data-s="${esc(c.stock)}" rows="4" placeholder="Tap features above and the story writes itself">${esc(storyText(c))}</textarea>
  <div class="acts">${btn("storyCopy", b ? "Copy with bottom note" : "Copy story", { s: c.stock }, "pri")}${btn("step", c.done.story ? "Story is done. Undo" : "Story done", { s: c.stock, k: "story", on: c.done.story ? "" : 1 })}${btn("ask", writing === c.stock + "story" ? "Claude is writing" : "Have Claude smooth it out", { s: c.stock, w: "story" })}</div>`;
}
function carView(s) {
  const c = car(s); if (!c) return empty("That car isn't on your list any more.");
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), has = k => [...D.postplan].find(([, p]) => p.stock === c.stock && p.day === k);
  return `<div class="carhead">${pic(c)}<div><p class="stk">${esc(c.stock)}</p><p>${c.days !== null ? `${c.days} day${c.days === 1 ? "" : "s"} on your list` : ""}</p><div class="acts">${/^https:\/\/www\.harrismazda\.ca\//.test(c.url) ? `<a class="btn" href="${esc(c.url)}" target="_blank" rel="noopener">See listing</a>` : ""}${btn("carCheck", "Check website", { s: c.stock })}${upload(c.stock)}</div></div></div>
  ${c.rems.map(r => `<div class="row flag">${tick("remTick", r.id, false, r.text)}<b class="grow">${esc(r.text || "Reminder")}</b></div>`).join("")}
  <div class="steps">${STEPS.map(([k, l]) => `<button type="button" aria-pressed="${c.done[k]}" data-a="step" data-s="${esc(c.stock)}" data-k="${k}" data-on="${c.done[k] ? "" : 1}">${l}</button>`).join("")}</div>
  <h3>Where it's parked</h3><div class="chips">${SPOTS.map(([k, l]) => `<button type="button" class="chip" aria-pressed="${c.spot === k}" data-a="spot" data-s="${esc(c.stock)}" data-k="${k}">${l}</button>`).join("")}</div>
  <h3>Who has the key</h3><div class="chips">${KEYS.map(k => `<button type="button" class="chip" aria-pressed="${c.key === k}" data-a="key" data-s="${esc(c.stock)}" data-k="${esc(k)}">${esc(k)}</button>`).join("")}</div>
  ${c.pd ? `<h3>Shot list</h3><div class="shots">${SHOTS.map(([k, l]) => `<button type="button" aria-pressed="${!!c.pd.shots?.[k]}" data-a="shot" data-s="${esc(c.stock)}" data-k="${k}">${l}</button>`).join("")}</div>` : ""}
  <h3>Story</h3>${storyBox(c)}
  <div class="pair"><label>Kilometres<input id="km-${esc(c.stock)}" data-t="info" data-s="${esc(c.stock)}" data-k="km" inputmode="numeric" value="${esc(c.km)}"></label><label>Price<input id="pr-${esc(c.stock)}" data-t="info" data-s="${esc(c.stock)}" data-k="price" inputmode="decimal" value="${esc(c.price)}"></label></div>
  <h3>Social post</h3><textarea id="cap-${esc(c.stock)}" data-t="info" data-s="${esc(c.stock)}" data-k="caption" rows="4" aria-label="Caption" placeholder="Write a caption, or have Claude draft one">${esc(c.info.caption)}</textarea>
  <div class="acts">${btn("ask", writing === c.stock + "caption" ? "Claude is writing" : "Have Claude draft it", { s: c.stock, w: "caption" })}${btn("capCopy", "Copy caption", { s: c.stock })}</div>
  <p class="lbl">Post it on</p><div class="chips">${days.map((d, i) => `<button type="button" class="chip" aria-pressed="${!!has(day(d))}" data-a="postDay" data-s="${esc(c.stock)}" data-k="${day(d)}">${i ? d.toLocaleDateString("en-CA", { weekday: "short" }) : "Today"}</button>`).join("")}</div>
  <label for="nt-${esc(c.stock)}">Notes</label><textarea id="nt-${esc(c.stock)}" data-t="info" data-s="${esc(c.stock)}" data-k="note" rows="2" placeholder="Gas, battery, scratches, anything">${esc(c.note)}</textarea>
  <div class="acts">${btn("carOut", "Sold or gone: take off my list", { s: c.stock })}</div>`;
}

// ---------- the sheet that tools and cars open in ----------
const sheet = $("#sheet"), toastEl = $("#toast"); let stack = [];
const viewHtml = v => v.car ? carView(v.car) : T[v.tool]();
const viewName = v => v.car ? (car(v.car) ? title(car(v.car)) : v.car) : TOOLS[v.tool];
function drawSheet(top) {
  const v = stack[stack.length - 1]; if (!v) return;
  const body = $("#sheet-body"), y = body.scrollTop;
  $("#sheet-title").textContent = viewName(v); $("#sheet-back").hidden = stack.length < 2;
  fill(body, viewHtml(v)); body.scrollTop = top ? 0 : y;
}
function open(v) { stack.push(v); if (!sheet.open) sheet.showModal(); drawSheet(true); }
const openCar = s => open({ car: norm(s) }), openTool = t => open({ tool: t });
sheet.addEventListener("close", () => { stack = []; document.body.append(toastEl); LB.redraw?.(); });
sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close(); });
let tt; function toast(t, canUndo) {
  (sheet.open ? sheet : document.body).append(toastEl);
  toastEl.innerHTML = `<span>${esc(t)}</span>${canUndo && last ? '<button type="button" data-a="undo">Undo</button>' : ""}`; toastEl.classList.add("on");
  clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove("on"), canUndo ? 6000 : 3500);
}
// Unsent typing survives a redraw and a new version of the page.
const draft = {};
function fill(el, html) {
  el.innerHTML = html;
  el.querySelectorAll("[data-draft]").forEach(i => { if (draft[i.id]) i.value = draft[i.id]; });
}
const typing = el => { const a = document.activeElement; return a && el.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "file"; };

// ---------- one set of taps for every version ----------
const A = {
  undo, tool: d => openTool(d.t), car: d => openCar(d.s), close: () => sheet.close(), back: () => { stack.pop(); drawSheet(true); },
  step: d => { const c = car(d.s); if (c) setStep(c, d.k, !!d.on); },
  spot: d => { const c = car(d.s); if (c) move(c, d.k); }, key: d => { const c = car(d.s); if (c) key(c, d.k); },
  shot: d => { const c = car(d.s); if (!c?.pd) return; const on = !c.pd.shots?.[d.k], n = c.shots + (on ? 1 : -1); if (on && n === SHOTS.length) { setStep(c, "photos", true); return; } act(null, [["photoday", c.pdId, { shots: { ...c.pd.shots, [d.k]: on } }]]); },
  planTick: d => { const p = plan().find(x => x.id === d.id); act(p.done ? null : "Done: " + p.text, [["dayplan", d.id, { done: !p.done, doneDate: p.done ? "" : day() }]]); },
  planUp: d => { const p = plan(), i = p.findIndex(x => x.id === d.id); if (i > 0) act(null, [["dayplan", p[i].id, { order: i - 1 }], ["dayplan", p[i - 1].id, { order: i }]]); },
  planDel: d => act("Taken off the plan", [["dayplan", d.id, null]], { nolog: 1 }),
  remTick: d => { const r = D.reminders.get(d.id); if (r) act(r.done ? null : "Reminder done: " + [r.stock, r.text].filter(Boolean).join(" "), [["reminders", d.id, { done: !r.done }]]); },
  remDel: d => act("Reminder removed", [["reminders", d.id, null]], { nolog: 1 }),
  remClear: () => act("Cleared", rems().filter(r => r.done).map(r => ["reminders", r.id, null]), { nolog: 1 }),
  snCopy: d => { const x = D.snippets.get(d.id); copy(fillKm(x.text || "", copyKm), x.label || "Text"); }, snDel: d => act("Saved text removed", [["snippets", d.id, null]], { nolog: 1 }),
  snAdd: () => act(null, [["snippets", uid("sn-"), { label: "New text", text: "", done: false }]]),
  addHit: d => addCar(d.s + " " + d.n), mailTick: d => act(null, [["emaildone", d.id, { done: !D.emaildone.get(d.id)?.done, at: Date.now() }]]),
  mailRem: d => act("Reminder added", [["reminders", uid("rem"), { text: `Email from ${d.w}: ${d.s}`, done: false, date: day(), stock: "", vehicle: "", year: "" }]], { nolog: 1 }),
  phDel: d => act("Photo removed from the list", [["photos", d.id, null]], { nolog: 1 }),
  recapCopy: () => copy(recap(), "End of day note"),
  feat: d => { // hand-typed words stay; only the tapped feature is added or taken out
    const c = car(d.s); if (!c) return;
    const old = feats(c), on = !old.includes(d.k), f = FEATS.filter(x => x === d.k ? on : old.includes(x)), line = l => l.length ? l.join(", ") + ", and so much more!!" : "", text = storyText(c);
    let next;
    if (!text.trim() || text === line(old)) next = line(f);
    else if (old.length && text.includes(line(old))) next = text.replace(line(old), () => line(f));
    else if (on) next = text.toLowerCase().includes(d.k.toLowerCase()) ? text : /,?\s*and so much more/i.test(text) ? text.replace(/,?\s*and so much more/i, m => ", " + d.k + (m[0] === "," ? m : "," + m)) : text.trimEnd().replace(/,$/, "") + ", " + d.k;
    else next = text.replace(new RegExp("(^|,\\s*)" + d.k.replace(/[^\w ]/g, "\\$&") + "(?=\\s*(,|$))", "i"), "").replace(/^,\s*/, "");
    act(null, [["cars", c.stock, { stock: c.stock, feats: f }], putStory(c, next, { done: !!c.st?.done })]);
  },
  storyCopy: d => { const c = car(d.s), b = bottom(); copy([storyText(c), b && fillKm(b.text, c.km)].filter(Boolean).join("\n\n"), "Story"); },
  capCopy: d => copy(car(d.s)?.info.caption || "", "Caption"), ask: d => askClaude(car(d.s), d.w),
  carCheck: d => { openTool("check"); draft["check-q"] = d.s; check(d.s); },
  carOut: d => { const ops = [["cars", d.s, { stock: d.s, out: true }]]; sheet.close(); act(`${d.s} is off the list`, ops); },
  postDay: d => { const h = [...D.postplan].find(([, p]) => p.stock === d.s && p.day === d.k); act(h ? "Post taken off the week" : "Post added to the week", [["postplan", h ? h[0] : uid("po"), h ? null : { stock: d.s, name: car(d.s)?.name || "", day: d.k, done: false }]], { nolog: 1 }); },
  postTick: d => { const p = D.postplan.get(d.id), c = car(p.stock); act(p.done ? null : `Posted: ${p.stock}`, [["postplan", d.id, { done: !p.done }], ...(c ? [["cars", c.stock, { stock: c.stock, posted: p.done ? "" : day() }]] : [])]); }
};
function remind(v) {
  const m = v.match(/^([A-Za-z]{1,3}\d[\w-]*)\b\s*(.*)$/), c = m && car(m[1]);
  act("Reminder added", [["reminders", uid("rem"), { stock: m ? norm(m[1]) : "", vehicle: c?.name || "", year: c?.year || "", text: m ? m[2] : v, done: false, date: day() }]], { nolog: 1 });
}
const planAdd = (text, kind = "then") => act("Added to the plan", [["dayplan", uid("dp"), { text, kind, order: Math.max(-1, ...plan().map(p => p.order || 0)) + 1, done: false, doneDate: "" }]], { nolog: 1 });
const F = { remAdd: remind, carAdd: addCar, check, planAdd: v => planAdd(v, $("#plan-kind", sheet.open ? sheet : document)?.value) };
const TY = {
  snLabel: (d, v) => type("snippets", d.id, { label: v }), snText: (d, v) => type("snippets", d.id, { text: v }), km: (d, v) => copyKm = v, phNote: (d, v) => type("photos", d.id, { note: v }),
  story: (d, v) => { const c = car(d.s), o = putStory(c, v); type(o[0], o[1], o[2]); }, info: (d, v) => type("cars", d.s, { stock: d.s, [d.k]: v })
};
document.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && A[b.dataset.a]) { e.preventDefault(); A[b.dataset.a](b.dataset, b); } });
document.addEventListener("submit", e => {
  const f = e.target.closest("[data-f]"); if (!f) return; e.preventDefault();
  const i = $("input", f), v = i.value.trim(), id = i.id; if (!v) return;
  delete draft[id]; if (f.dataset.f === "check") draft[id] = v; i.blur(); F[f.dataset.f](v);
  setTimeout(() => { if (matchMedia("(hover:hover)").matches) document.getElementById(id)?.focus(); }, 60);
});
document.addEventListener("input", e => { const i = e.target; if (i.dataset.draft !== undefined) draft[i.id] = i.value; if (i.dataset.t) TY[i.dataset.t](i.dataset, i.value); });
document.addEventListener("change", async e => {
  const i = e.target; if (i.dataset.up === undefined || !i.files?.[0]) return;
  toast("Adding the photo");
  try { const a = await assets.upload(i.files[0]); act("Photo added", [["photos", uid("ph-"), { asset: a.id, note: "", stock: i.dataset.up, createdAt: Date.now(), done: false }]], { nolog: 1 }); }
  catch (x) { toast(x?.message || "That photo didn't upload. Try a JPEG."); }
});
// Redraws wait while someone is typing or mid-tap, so nothing jumps under a finger.
let due = false, down = false;
function paint() {
  if (down) { due = true; return; }
  const app = $("#app");
  // An empty add box can be redrawn safely: the page updates and the cursor goes back in.
  const box = document.activeElement, idle = box?.dataset?.draft !== undefined && box.id && !box.value;
  if (idle && app.contains(box) && !sheet.open) { due = false; const id = box.id; LB.redraw?.(); if (document.activeElement?.id !== id) document.getElementById(id)?.focus({ preventScroll: true }); return; }
  if (typing(app) || typing(sheet)) { due = true; if (sheet.open && !typing(sheet)) drawSheet(); return; }
  due = false; LB.redraw?.(); if (sheet.open) drawSheet();
}
let q = 0; subs.add(() => { cancelAnimationFrame(q); q = requestAnimationFrame(paint); });
addEventListener("pointerdown", () => down = true, true);
for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => setTimeout(() => { down = false; if (due) paint(); }, 30), true);
addEventListener("focusout", () => setTimeout(() => { if (due) paint(); }, 60));

Object.assign(LB, { $, esc, day, D, cars, car, title, pic, jobs, finish, skip, plan, planAdd, rems, remind, setStep, stepOps, move, key, addCar, act, emit, toast, copy, check, chk, openCar, openTool, T, A, F, TY, fill, btn, add, tick, empty, storyBox, storyText, feats, bottom, fillKm, recap, status, draft, STEPS, SPOTS, KEYS, TOOLS, SHOTS, norm, stepWord, get claude() { return window.claude; }, views: {} });
}
