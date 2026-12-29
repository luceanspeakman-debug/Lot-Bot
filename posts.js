// Posts: turns a car's Harris Mazda listing into a post graphic and caption.
// One record per stock number in the "posts" collection. Nothing is ever sent to social media from here.
(function () {
  const root = document.getElementById("posts"); if (!root) return;
  const $ = s => root.querySelector(s), RED = "#b5171b", CREAM = "#fff6f2", INK = "#17181a", YEL = "#f2ff3d";
  const TYPES = { arrived: "Just arrived", feature: "Feature spotlight", drop: "Price drop", sold: "Sold" };
  // Lucean picked Full throttle on Dec 16, 2026. The other two stay here, switched off.
  const LOOKS = { throttle: "Full throttle", marker: "Windshield", sticker: "Window sticker" };
  const SIZES = { post: ["Instagram", 1080, 1350], story: ["Story", 1080, 1920], square: ["Facebook", 1080, 1080] };
  let db = null, col = null, assets = null, dl = null, mcp = null, posts = {}, stories = [], shoot = [], S = null, img = null, imgKey = "", dirty = false, timer, frame, busy = false;

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === "button") e.type = "button"; return e; };
  const say = (t, bad) => { const m = $(".pst-msg"); m.textContent = t; m.classList.toggle("bad", !!bad); };
  const num = v => Number(String(v == null ? "" : v).replace(/[^\d.]/g, "")) || 0;
  const money = v => "$" + num(v).toLocaleString("en-CA");
  const flat = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
  const idOf = s => String(s).toUpperCase().replace(/[^A-Z0-9-]/g, "").replace(/-(NEW|DEMO)$/, "").replace(/^(B\d\d)(\d{1,3}[A-Z]*)$/, "$1-$2");
  const REAL = /^(B\d\d-\d|BM\d{4}|[A-Z]\d{2,}[A-Z0-9]{3,})/; // looks like one of our stock numbers, not "cx50" or "???"
  const full = c => [c.year, c.name].filter(Boolean).join(" ");

  // ---------- reading the listing ----------
  // Best selling points first; anything that matches none of these is too plain to brag about.
  const WOW = [/pano|sunroof|moonroof/i, /ventilat|cooled seat/i, /heated.*(front|seat)/i, /heated.*steering/i, /bose|premium (audio|sound)|harman/i, /360|surround view/i, /head.?s?.?up display/i, /leather (uphol|seat|int)/i, /(adaptive|radar) cruise/i, /wireless charg/i, /carplay|android auto/i, /blind.?spot/i, /power.?lift|power tailgate/i, /memory.*seat/i, /power.*seat/i, /all.?wheel|4x4|4wd/i, /\btow/i, /third row|7.?pass|captain/i, /navigation/i, /heated rear/i, /lane/i, /remote start|engine start/i, /alloy/i, /roof rail/i, /back.?up cam|rear.?view cam/i, /push.?(button|to)/i, /keyless/i, /led head/i, /fog/i, /dual.?zone|climate/i, /rain.?sens/i, /bluetooth/i];
  function rank(list) {
    const seen = {}, out = [];
    list.forEach(f => {
      f = f.replace(/\s+/g, " ").replace(/^[-*•\s]+|[.!\s]+$/g, ""); if (f.length < 3 || f.length > 42) return;
      const w = WOW.findIndex(r => r.test(f)); if (w < 0 || seen[w]) return;
      seen[w] = 1; out.push([w, f[0].toUpperCase() + f.slice(1)]);
    });
    return out.sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 16);
  }
  function parse(text, url) {
    const line = k => (text.match(new RegExp("[*-] " + k + ":[ \\t]*([^\\n]+)")) || [])[1] || "";
    const head = (text.match(/^## ((?:19|20)\d\d) ([^\n]+)/m) || []), slug = url.match(/\/vehicles\/\d{4}\/([^/]+)\/([^/]+)/) || [];
    if (!head[1]) return null;
    const SHOUT = /\s+(?:HEATED|BACK ?UP|LEATHER|SUNROOF|PANORAMIC|BLUETOOTH|NAVIGATION|POWER SEATS|TOUCHSCREEN|LOW KM).*$/; // selling words typed into the title
    let words = head[2].split(/\s\/|\/\s/)[0].replace(/!+$/, "").replace(SHOUT, "").trim().split(/\s+/), name = [], got = "";
    const un = t => { try { return decodeURIComponent(t || ""); } catch (e) { return t; } }, want = flat(un(slug[1])) + flat(un(slug[2]));
    const cash = k => num((text.match(new RegExp(k + ":\\s*\\$([\\d,]+)")) || [])[1]), cond = line("Condition"), price = cash("Final Price") || cash("Price");
    while (words.length && want.startsWith(got + flat(words[0]))) { got += flat(words[0]); name.push(words.shift()); }
    if (!name.length) name = words.splice(0, 2);
    name = name.join(" ").replace(/^Mazda (Mazda\d)/i, "$1");
    const desc = ((text.match(/## Description\s+([\s\S]*?)(?=\n## |$)/) || [])[1] || "").split(/and so much more/i);
    const feats = ((text.match(/### Features\s+([\s\S]*?)(?=\n##|$)/) || [])[1] || "").split("\n");
    return {
      stock: line("Stock #"), url, year: head[1], name, trim: words.join(" "),
      v: 2, cond, price, was: cond !== "New" && cash("Initial Price") > price ? cash("Initial Price") : 0, km: num(line("Kilometres")),
      drive: line("Drivetrain"), colour: line("Exterior Colour"),
      fee: num((text.match(/\+ \$([\d,]+) Doc/i) || [])[1]), dl: (text.match(/DL #\s*(\d+)/) || [])[1] || "",
      feats: rank((desc.length > 1 ? desc[0].split(/,|\n/) : []).concat(feats, [line("Drivetrain")]))
    };
  }
  const VDP = /https?:\/\/(?:www\.)?harrismazda\.ca(\/vehicles\/\d{4}\/[^/\s]+\/[^/\s]+\/nanaimo\/bc\/\w+)/i;
  const pathOf = url => { const m = String(url).match(VDP); return m ? m[1].replace(/^\/vehicles\//i, "").replace(/\/nanaimo\/bc\//i, "/") : ""; };
  const urlOf = p => "https://www.harrismazda.ca/vehicles/" + p.replace(/\/([^/]+)$/, "/nanaimo/bc/$1");
  let book = {}, learned = {}; // stock number -> listing: a starter list, plus what each lookup teaches us
  const bookReady = fetch("posts-stock.json").then(r => r.json()).then(j => { book = j; }).catch(() => {});
  const listing = id => learned[id] || book[id];
  class Busy extends Error {}
  async function pages(urls, opts) {
    const r = await mcp.callTool("TinyFish", "fetch_content", Object.assign({ urls, format: "markdown", purpose: "Read the dealership's own vehicle listings to write a social post" }, opts));
    const p = (r && r.payload) || {};
    if ((p.errors || []).some(e => /block|rate|429/i.test(e.error || ""))) throw new Busy(); // the site wants a breather: stop, never push
    return p.results || [];
  }
  async function read(url) {
    const m = url.match(VDP); if (!m) return null;
    const base = "https://www.harrismazda.ca" + m[1], page = (await pages([base + "/print/"], { ttl: 3600 }))[0];
    const c = page && page.text ? parse(page.text, base + "/?sale_class=" + (/Condition: New/.test(page.text) ? "new" : "used")) : null;
    if (c && c.stock) learn({ [idOf(c.stock)]: pathOf(base) });
    return c;
  }
  function learn(map) {
    const fresh = Object.keys(map).filter(k => listing(k) !== map[k]); if (!fresh.length) return;
    fresh.forEach(k => { learned[k] = map[k]; });
    if (db) db.doc("postindex/learned").set({ map: Object.assign({}, learned) }).catch(() => {});
  }
  const rankOf = id => { const m = id.match(/^B(\d\d)-(\d+)$/); return m ? m[1] * 1000 + Number(m[2]) : 0; };
  const when = p => { const i = p.split("/").pop(); return (/^ad/i.test(i) ? 1e9 : 0) + Number(i.replace(/\D/g, "")); };
  // Stock numbers are handed out in the order cars get listed, so known cars on either side show where
  // to look. Reads four small pages at a time, 20 at most.
  async function hunt(id) {
    const want = rankOf(id);
    const maps = await pages(["https://www.harrismazda.ca/new-vehicle-1-sitemap.xml", "https://www.harrismazda.ca/used-vehicle-1-sitemap.xml"], { ttl: 3600 });
    const all = p => (String((maps.find(x => x.url.includes(p)) || {}).text || "").match(/https?:\S+/g) || []).map(pathOf).filter(Boolean);
    const fresh = all("new-vehicle"), used = all("used-vehicle"), tried = {};
    for (let round = 0; round < 5; round++) {
      const known = Object.assign({}, book, learned), done = new Set(Object.values(known)); let pick;
      if (want) {
        const marks = Object.keys(known).map(k => [rankOf(k), when(known[k])]).filter(k => k[0]); let lo = 0, hi = 2e12, lr = 0, hr = 1e9;
        marks.forEach(([n, w]) => { if (n < want && n > lr) { lr = n; lo = w; } if (n > want && n < hr) { hr = n; hi = w; } });
        // Neighbours can be a dozen numbers out of order, so this starts at the likeliest spot and works outward.
        const open = fresh.concat(used).filter(p => !done.has(p) && !tried[p]).sort((a, b) => when(a) - when(b)), at = w => { const i = open.findIndex(p => when(p) >= w); return i < 0 ? open.length : i; };
        const mid = at(lo) + (at(hi) - at(lo)) * (hr === 1e9 ? .9 : (want - lr) / (hr - lr));
        pick = open.map((p, i) => [Math.abs(i + .5 - mid), p]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]);
      } else pick = used.filter(p => !done.has(p) && !tried[p]).sort((a, b) => when(b) - when(a)).slice(0, 4);
      if (!pick.length) return null;
      say("Looking through the newest listings for " + id + "…");
      const got = await pages(pick.map(p => urlOf(p) + "/print/"), { ttl: 86400, include_selectors: ["article > section:nth-of-type(2) > ul > li"] }), map = {};
      pick.forEach(p => { tried[p] = 1; });
      got.forEach(g => { const st = (String(g.text || "").match(/Stock #:\s*(\S+)/) || [])[1]; if (st) map[idOf(st)] = pathOf(g.url); });
      learn(map); if (map[id]) return map[id];
    }
    return null;
  }
  async function lookup(q) {
    if (VDP.test(q)) return read(q);
    await bookReady; const id = idOf(q), right = c => c && idOf(c.stock) === id ? c : null;
    const known = (posts[id] && posts[id].url) || (shoot.find(c => idOf(c.stock) === id) || {}).url || (listing(id) && urlOf(listing(id)));
    if (known) { const c = right(await read(known)); if (c) return c; }
    const r = await mcp.callTool("TinyFish", "search", { query: "harrismazda.ca vehicles Nanaimo stock " + id, include_domains: "harrismazda.ca", purpose: "Find one vehicle's listing page by stock number" });
    const hit = ((r && r.payload && r.payload.results) || []).filter(x => VDP.test(x.url || "") && String(x.snippet || "").toUpperCase().split(/[^A-Z0-9-]+/).includes(id))[0];
    if (hit) { const c = right(await read(hit.url)); if (c) return c; }
    const p = await hunt(id); return p ? right(await read(urlOf(p))) : null;
  }

  // ---------- caption ----------
  // Two cars can end up under one stock number, so the year has to agree too; the newest story wins.
  const storyOf = c => stories.filter(s => s.text.trim() && [s.stock, s.vehicle].some(x => idOf(x) === idOf(c.stock)) && (!/\d/.test(s.year) || !c.year || s.year.replace(/\D/g, "").slice(-2) === String(c.year).slice(-2))).sort((a, b) => b.n - a.n)[0];
  const opener = t => t.trim().split(/\n\s*\n/)[0], isList = t => opener(t).split(",").length > 4; // most stories are a comma list of features
  function feePrice(c) { return money(c.price) + (c.fee ? " + " + money(c.fee) + " doc fee & taxes" : " + fees & taxes"); }
  function caption(c) {
    const car = [full(c), c.trim].filter(Boolean).join(" "), st = storyOf(c), p = [];
    const intro = st && !isList(st.text) ? opener(st.text) : [c.cond === "New" ? "Brand new" : c.km ? c.km.toLocaleString("en-CA") + " km on it" : "", c.colour ? (c.km || c.cond === "New" ? "finished in " : "Finished in ") + c.colour.toLowerCase() : ""].filter(Boolean).join(", ") + ".";
    const tags = "#HarrisMazda #Nanaimo #VancouverIsland #" + c.name.replace(/[^A-Za-z0-9]/g, "") + (c.type === "sold" ? " #Sold" : c.cond === "New" ? " #NewCars" : " #UsedCars");
    const list = c.picks.map(f => "- " + f).join("\n");
    if (c.type === "sold") p.push("SOLD! This " + car + " is off to its new home.", "Congratulations to the new owner, and thank you for choosing Harris Mazda!", "Looking for your next one? Message us or come by 2525 Bowen Road, Nanaimo.");
    else {
      p.push(c.type === "arrived" ? "Just arrived: " + car + "!" : c.type === "drop" ? "Price drop on this " + car + "!" : (c.picks[0] || "Take a closer look") + ". Just one reason to love this " + car + "!");
      if (c.type === "drop" && c.was > c.price) p.push("Was " + money(c.was) + ", now " + money(c.price) + ". That's " + money(c.was - c.price) + " off!");
      if (c.type !== "drop" && intro.length > 1) p.push(intro);
      if (list) p.push("Features include:\n" + list + "\n...and so much more!!");
      if (c.price) p.push(feePrice(c));
      p.push("Message us to book a test drive, or come see it at 2525 Bowen Road, Nanaimo.");
    }
    p.push("Stock # " + c.stock + (c.dl ? " | DL #" + c.dl : ""), tags);
    return p.join("\n\n");
  }

  // ---------- drawing ----------
  const F = (px, style) => (style === "mark" ? `${px}px "Permanent Marker",cursive` : `${style || "800"} ${px}px "Barlow Semi Condensed",sans-serif`);
  function fit(x, t, max, w, style) { let s = max; x.font = F(s, style); const m = x.measureText(t).width; if (m > w) { s = Math.floor(s * w / m); x.font = F(s, style); } return s; }
  function text(x, t, X, Y, max, w, style, col, align) { x.textAlign = align || "left"; x.textBaseline = "alphabetic"; x.fillStyle = col; const s = fit(x, t, max, w, style); x.fillText(t, X, Y); return s; }
  function twoLines(t) { const w = t.split(" "); if (w.length < 2) return [t]; let best = [t, ""], b = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), c = w.slice(i).join(" "), d = Math.max(a.length, c.length); if (d < b) { b = d; best = [a, c]; } } return best; }
  function photo(x, X, Y, W, H, c) {
    if (!img) { x.fillStyle = "#3a3c40"; x.fillRect(X, Y, W, H); text(x, "Add a photo", X + W / 2, Y + H / 2 + 24, 84, W * .8, "italic 800", "#8e9197", "center"); return; }
    const k = Math.max(W / img.width, H / img.height) * c.zoom, w = img.width * k, h = img.height * k;
    x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.drawImage(img, X - (w - W) * c.px, Y - (h - H) * c.py, w, h); x.restore();
  }
  const headline = c => c.type === "feature" ? (c.picks[0] || "Take a look") : TYPES[c.type];
  const spec = c => [c.cond === "New" ? "Brand new" : c.km ? c.km.toLocaleString("en-CA") + " km" : "", c.drive.replace("All Wheel Drive", "AWD").replace("Front Wheel Drive", "FWD"), c.colour].filter(Boolean).join("  /  ");
  const fine = c => [c.type !== "sold" && c.price ? (c.fee ? "Plus " + money(c.fee) + " doc fee & taxes" : "Plus fees & taxes") : "", "Stock # " + c.stock, c.dl ? "DL #" + c.dl : ""].filter(Boolean).join("  |  ");
  const rest = c => (c.type === "feature" ? c.picks.slice(1) : c.picks);
  function strike(x, X, Y, w, s, col) { x.strokeStyle = col; x.lineWidth = Math.max(5, s * .09); x.beginPath(); x.moveTo(X - 6, Y - s * .2); x.lineTo(X + w + 6, Y - s * .5); x.stroke(); }

  const draw = {
    throttle(x, W, H, c, T, B) {
      const A = B - T, m = 60, sold = c.type === "sold";
      x.fillStyle = RED; x.fillRect(0, 0, W, H);
      x.fillStyle = "#971115"; x.beginPath(); x.moveTo(W * .8, 0); x.lineTo(W, 0); x.lineTo(W, H); x.lineTo(W * .62, H); x.fill();
      const ls = twoLines(headline(c)), y1 = T + A * .2, y2 = T + A * .645;
      x.save(); x.beginPath(); x.moveTo(0, y1 + 50); x.lineTo(W, y1 - 50); x.lineTo(W, y2 + 50); x.lineTo(0, y2 - 50); x.clip(); photo(x, 0, y1 - 50, W, y2 - y1 + 100, Object.assign({}, c, { py: Math.min(1, c.py + (H === W ? .08 : .2)) })); x.restore();
      const hs = Math.min(A * .186, 252); let y = T + (ls[1] ? hs * .66 : hs);
      if (ls[1]) { const s = text(x, ls[0], m - 8, y, hs, W - m * 2, "italic 800", CREAM); y += s * .78; text(x, ls[1], m - 8, y, hs, W - m * 2, "italic 800", CREAM); } else text(x, ls[0], m - 8, y, hs * 1.6, W - m * 2, "italic 800", CREAM);
      let b = y2 + 50 + A * .075; const ns = text(x, full(c), m, b, A * .075, W - m * 2, "italic 800", CREAM);
      text(x, [c.trim, spec(c)].filter(Boolean).join("  /  "), m, b + A * .036, A * .03, W - m * 2, "600", "#ffd6cd");
      const base = B - A * .06;
      if (sold) text(x, "Thank you, Nanaimo!", m, base, A * .1, W - m * 2, "italic 800", YEL);
      else {
        const cut = c.type === "drop" && c.was > c.price, f = cut ? [] : rest(c).slice(0, 3), pw = W * .5;
        if (cut) { const t = money(c.was), s = text(x, t, W - m, base, A * .07, W * .36, "700", "#ffd6cd", "right"), w = x.measureText(t).width; strike(x, W - m - w, base, w, s, YEL); }
        if (c.price) text(x, money(c.price), m - 6, base, A * .108, pw, "italic 800", YEL);
        f.forEach((t, i) => text(x, t, W - m, base - (f.length - 1 - i) * A * .036, A * .031, W * .4, "700", CREAM, "right"));
      }
      x.fillStyle = INK; x.fillRect(0, B - A * .042, W, H);
      const fs = A * .026; text(x, "Harris Mazda", m, B - A * .008, A * .032, W * .3, "italic 800", CREAM); text(x, fine(c), W - m, B - A * .009, fs, W * .6, "600", "#d8d2cf", "right");
    },
    marker(x, W, H, c, T, B) {
      const A = B - T, m = 56, sold = c.type === "sold"; x.fillStyle = "#0d0e0f"; x.fillRect(0, 0, W, H);
      const pT = T + A * .22, pH = A * .52; photo(x, 0, pT, W, pH, c);
      let g = x.createLinearGradient(0, pT, 0, pT + pH * .34); g.addColorStop(0, "#0d0e0f"); g.addColorStop(1, "#0d0e0f00"); x.fillStyle = g; x.fillRect(0, pT - 2, W, pH * .34 + 2);
      g = x.createLinearGradient(0, pT + pH * .76, 0, pT + pH * .96); g.addColorStop(0, "#0d0e0f00"); g.addColorStop(1, "#0d0e0f"); x.fillStyle = g; x.fillRect(0, pT + pH * .76, W, pH * .24 + 2);
      x.save(); x.translate(W / 2, T + A * .125); x.rotate(-.055);
      const top = c.type === "drop" && c.was > c.price ? "Was " + money(c.was) : sold ? "" : headline(c) + "!";
      const big = sold ? "SOLD!" : c.price ? money(c.price) : "Come see it!";
      if (top) { const s = text(x, top, 0, -A * .035, A * .07, W * .82, "mark", CREAM, "center"); if (c.type === "drop" && c.was > c.price) { const n = x.measureText(top).width, v = x.measureText(money(c.was)).width; strike(x, n / 2 - v, -A * .035, v, s, "#ff4b4b"); } }
      text(x, big, 0, A * .125, sold ? A * .25 : A * .17, W * .9, "mark", YEL, "center");
      const w = x.measureText(big).width / 2; x.strokeStyle = YEL; x.lineWidth = 11; x.lineCap = "round"; x.beginPath(); x.moveTo(-w, A * .152); x.quadraticCurveTo(0, A * .138, w, A * .15); x.quadraticCurveTo(w * .2, A * .156, -w * .55, A * .172); x.stroke(); x.restore();
      let y = T + A * .785; text(x, full(c), m, y, A * .078, W - m * 2, "800", CREAM);
      text(x, [c.trim, spec(c)].filter(Boolean).join("  /  "), m, y + A * .04, A * .032, W - m * 2, "600", "#c9c6c3");
      if (!sold) rest(c).slice(0, 4).forEach((t, i) => { const X = m + (i % 2) * (W / 2 - m / 2), Y = y + A * .093 + (i >> 1) * A * .038; x.fillStyle = YEL; x.fillRect(X, Y - A * .018, 14, 14); text(x, t, X + 28, Y, A * .031, W / 2 - m - 34, "700", CREAM); });
      text(x, "Harris Mazda", m, B, A * .032, W * .3, "italic 800", CREAM); text(x, fine(c), W - m, B, A * .025, W * .6, "600", "#c9c6c3", "right");
    },
    sticker(x, W, H, c, T, B) {
      const A = B - T, m = 54, sold = c.type === "sold", pB = T + A * .5;
      x.fillStyle = "#fbfaf6"; x.fillRect(0, 0, W, H); const bar = A * .115, by = pB - bar * .5; photo(x, 0, 0, W, by, Object.assign({}, c, { py: Math.min(1, c.py + .25) }));
      x.fillStyle = RED; x.fillRect(0, by, W, bar);
      text(x, headline(c), m, by + bar * .79, bar * .92, W - m * 2, "800", "#fff");
      let y = by + bar + A * .085; text(x, full(c), m, y, A * .085, W - m * 2, "800", INK); if (c.trim) { text(x, c.trim, m, y + A * .04, A * .038, W - m * 2, "600", "#55504c"); }
      y += A * .062; x.fillStyle = INK; x.fillRect(m, y, W - m * 2, 7);
      const L = W * .47, bot = B - A * .05, rows = [["Kilometres", c.km ? c.km.toLocaleString("en-CA") : ""], ["Drivetrain", c.drive], ["Colour", c.colour], ["Stock #", c.stock]].filter(r => r[1]), h = (bot - y - 7) / rows.length;
      rows.forEach((r, i) => { const Y = y + 7 + h * i; text(x, r[0], m, Y + h * .62, A * .026, L * .4, "600", "#6b6560"); text(x, r[1], m + L - 30, Y + h * .64, A * .034, L * .56, "700", INK, "right"); if (i < rows.length - 1) { x.fillStyle = "#c9c4bd"; x.fillRect(m, Y + h, L - 30, 2); } });
      const R = m + L + 6, RW = W - m - R, cut = c.type === "drop" && c.was > c.price, f = sold ? [] : rest(c).slice(0, cut ? 1 : 3), ph = A * .115;
      if (!sold) f.forEach((t, i) => text(x, t, R, y + 7 + A * .04 + i * A * .034, A * .03, RW, "700", INK));
      x.fillStyle = INK; x.fillRect(R, sold ? y + 30 : bot - ph, RW, sold ? bot - y - 40 : ph);
      if (sold) text(x, "SOLD", R + RW / 2, (y + bot) / 2 + A * .045, A * .16, RW - 50, "800", YEL, "center");
      else { text(x, c.price ? money(c.price) : "Ask us", R + RW / 2, bot - ph * .2, ph * .86, RW - 36, "800", "#fff", "center"); if (cut) { const t = money(c.was), Y = y + 7 + A * .1, z = text(x, t, R, Y, A * .042, RW * .6, "700", RED); strike(x, R, Y, x.measureText(t).width, z, INK); } }
      text(x, "Harris Mazda", m, B, A * .032, W * .3, "italic 800", RED); text(x, fine(c), W - m, B, A * .025, W * .62, "600", "#55504c", "right");
    }
  };
  function render(cv, look, size) {
    const [, W, H] = SIZES[size]; cv.width = W; cv.height = H;
    const st = size === "story"; draw[look](cv.getContext("2d"), W, H, S, st ? 240 : size === "square" ? 34 : 48, H - (st ? 300 : size === "square" ? 34 : 46));
  }
  const scratch = document.createElement("canvas");
  function redraw() {
    cancelAnimationFrame(frame); frame = requestAnimationFrame(() => {
      if (!S) return; render($(".pst-cv"), S.look, S.size);
      $(".pst-cv").setAttribute("aria-label", "Preview: " + TYPES[S.type] + ", " + full(S));
      if (!$(".pst-lookbox").hidden) root.querySelectorAll(".pst-looks button").forEach(b => { render(scratch, b.dataset.v, S.size); const t = b.firstChild; t.width = 270; t.height = Math.round(270 * scratch.height / scratch.width); const g = t.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(scratch, 0, 0, t.width, t.height); });
    });
  }

  // ---------- saving ----------
  function touch(noCaption) {
    if (!S) return; if (!S.edited && !noCaption) { S.caption = caption(S); $("#pst-cap").value = S.caption; }
    dirty = true; redraw(); clearTimeout(timer); timer = setTimeout(store, 700);
  }
  async function store() {
    clearTimeout(timer); if (!S) return; posts[idOf(S.stock)] = S; chips();
    if (!col) return; const me = S; dirty = false;
    try { await col.doc(idOf(me.stock)).set(JSON.parse(JSON.stringify(Object.assign({}, me, { at: Date.now() })))); } catch (e) { dirty = true; say("That didn't save. Check your signal; it will try again on your next change.", true); }
  }
  async function loadPhoto() {
    const key = S && S.photo || ""; if (key === imgKey) return redraw(); imgKey = key; img = null; redraw(); if (!key) return;
    try {
      const b = await (await fetch("/_blob/" + key)).blob(), i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); if (imgKey === key) { img = i; redraw(); }
    } catch (e) { if (imgKey === key) { imgKey = ""; say("Couldn't load this car's photo. Pick the car again to retry.", true); } }
  }

  // ---------- controls ----------
  const blank = { v: 0, cond: "", name: "", year: "", trim: "", price: 0, km: 0, drive: "", colour: "", fee: 0, dl: "", feats: [], picks: [], type: "arrived", look: "throttle", size: "post", was: 0, caption: "", edited: false, photo: "", px: .5, py: .5, zoom: 1, posted: [], url: "" };
  function open(c) {
    if (dirty) store(); S = Object.assign({}, blank, c); const st = storyOf(S);
    if (st) S.feats = rank((isList(st.text) ? st.text.split(/[,\n]/) : st.text.split("\n").filter(l => /^\s*[-•*]/.test(l))).concat(S.feats));
    if (!S.picks.length && !S.at) S.picks = S.feats.slice(0, 4);
    if (!S.edited) S.caption = caption(S);
    $(".pst-work").hidden = false; paint(); chips(); loadPhoto();
  }
  function paint() {
    root.querySelectorAll("[data-k]").forEach(b => b.setAttribute("aria-pressed", String(S[b.dataset.k] === b.dataset.v)));
    ["year", "name", "trim", "price", "km", "was"].forEach(k => { const i = $("#pst-" + k); if (document.activeElement !== i) i.value = S[k] ? (/price|km|was/.test(k) ? num(S[k]).toLocaleString("en-CA") : S[k]) : ""; });
    $(".pst-was").hidden = S.type !== "drop"; $("#pst-cap").value = S.caption; $("#pst-zoom").value = S.zoom;
    const f = $(".pst-feats"); f.textContent = "";
    S.feats.forEach(t => { const b = el("button", "", t); b.setAttribute("aria-pressed", String(S.picks.includes(t))); b.onclick = () => { S.picks = S.picks.includes(t) ? S.picks.filter(p => p !== t) : S.picks.concat(t); b.setAttribute("aria-pressed", String(S.picks.includes(t))); touch(); }; f.append(b); });
    if (!S.feats.length) f.append(el("p", "pst-note", "No features found on the listing yet."));
    const a = $(".pst-a"); a.hidden = !/^https:\/\/www\.harrismazda\.ca\//.test(S.url); if (!a.hidden) a.href = S.url;
    $(".pst-filet").textContent = S.photo ? "Change photo" : "Add a photo"; $(".pst-move").hidden = !S.photo;
    if (!S.photo) moving(false);
    const p = S.posted[S.posted.length - 1]; $(".pst-log").textContent = p ? "Last posted: " + TYPES[p.type] + ", " + new Date(p.at).toLocaleDateString("en-CA", { month: "short", day: "numeric" }) : "Nothing goes out from here. You post it yourself.";
    redraw();
  }
  function chips() {
    const box = $(".pst-cars"), list = [], seen = {}, add = (stock, name, note) => { stock = String(stock).trim().toUpperCase(); const id = idOf(stock); if (id && !seen[id]) { seen[id] = 1; list.push([stock, name, note]); } };
    Object.values(posts).sort((a, b) => (b.at || 0) - (a.at || 0)).forEach(c => add(c.stock, full(c), c.posted && c.posted.length ? "Posted" : c.photo ? "Ready to post" : "Needs a photo"));
    stories.filter(s => REAL.test(idOf(s.stock))).sort((a, b) => b.n - a.n).slice(0, 25).forEach(s => add(s.stock.trim(), [s.year, s.vehicle].join(" ").trim(), "Has a story")); shoot.forEach(c => add(c.stock, c.vehicle, "On Photo Day"));
    const x = box.scrollLeft; box.textContent = ""; box.hidden = !list.length;
    list.forEach(([s, n, t]) => { const b = el("button", "", s); b.append(el("small", "", n), el("small", "", t)); b.setAttribute("aria-current", String(!!S && idOf(S.stock) === idOf(s))); b.onclick = () => pick(s); box.append(b); }); box.scrollLeft = x;
  }
  async function pick(q, fresh) {
    q = q.trim(); if (!q || busy) return; const had = posts[idOf(q)];
    if (had && !fresh && had.v === 2) { open(had); say(had.photo ? full(had) + " is ready to go." : "Add a photo to finish this one."); return; }
    if (!mcp) { say("The live lookup isn't connected here. Open Lot Bot in Claude with TinyFish turned on.", true); return; }
    busy = true; $(".pst-pull").disabled = true; say("Reading the listing for " + (VDP.test(q) ? "that link" : q) + "…");
    try {
      const c = await lookup(q);
      if (!c || !c.stock) say("Couldn't find " + q + " on the site. Paste the car's listing link instead and it'll work.", true);
      else { const old = posts[idOf(c.stock)]; if (old && old.v === 2 && old.price > c.price && c.price) c.was = old.price; open(Object.assign({}, old, c, old && old.picks ? { picks: old.picks.filter(p => c.feats.includes(p)) } : {})); $("#pst-q").value = ""; store(); say(c.was ? "The listing shows a higher starting price. It's filled in under Price drop; check it before you use it." : S.photo ? full(S) + " is up to date." : "Got it. Now add a photo of this one."); }
    } catch (e) { if (had) open(had); if (e instanceof Busy) say("The website is asking for a short break. Wait a few minutes, then try again.", true); else say("The lookup didn't go through. Give it a few seconds and try again.", true); }
    busy = false; $(".pst-pull").disabled = false;
  }
  function moving(on) { $(".pst-stage").classList.toggle("move", on); $(".pst-zoom").hidden = !on; $(".pst-move").textContent = on ? "Done moving" : "Move photo"; }

  Object.entries(TYPES).forEach(([v, t]) => { const b = el("button", "", t); b.dataset.k = "type"; b.dataset.v = v; $(".pst-types").append(b); });
  Object.entries(LOOKS).forEach(([v, t]) => { const b = el("button"); b.dataset.k = "look"; b.dataset.v = v; b.append(el("canvas"), el("span", "", t)); $(".pst-looks").append(b); });
  Object.entries(SIZES).forEach(([v, t]) => { const b = el("button"), i = el("i"); i.style.height = 17 * t[2] / t[1] + "px"; b.dataset.k = "size"; b.dataset.v = v; b.append(i, el("span", "", t[0])); $(".pst-sizes").append(b); });
  root.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (!b || !S) return; S[b.dataset.k] = b.dataset.v; touch(b.dataset.k !== "type"); paint(); });
  $(".pst-pull").addEventListener("mousedown", e => e.preventDefault()); // keep focus, so the shifter coming back never moves the button mid-click
  $(".pst-find").addEventListener("submit", e => { e.preventDefault(); pick($("#pst-q").value, true); });
  ["year", "name", "trim", "price", "km", "was"].forEach(k => $("#pst-" + k).addEventListener("input", e => { if (!S) return; S[k] = /price|km|was/.test(k) ? num(e.target.value) : e.target.value.trim(); touch(); }));
  $("#pst-cap").addEventListener("input", e => { S.caption = e.target.value; S.edited = true; touch(true); });
  $(".pst-redo").onclick = () => { S.edited = false; touch(); say("Caption rewritten from the listing."); };
  $(".pst-move").onclick = () => moving(!$(".pst-stage").classList.contains("move"));
  $("#pst-zoom").addEventListener("input", e => { S.zoom = Number(e.target.value); touch(true); });
  let grab = null; const cv = $(".pst-cv");
  cv.addEventListener("pointerdown", e => { if (!$(".pst-stage").classList.contains("move")) return; grab = [e.clientX, e.clientY, S.px, S.py]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => { if (!grab) return; const r = cv.getBoundingClientRect(), lim = v => Math.max(0, Math.min(1, v)); S.px = lim(grab[2] - (e.clientX - grab[0]) / r.width * 1.6); S.py = lim(grab[3] - (e.clientY - grab[1]) / r.height * 2.4); touch(true); });
  ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { grab = null; }));
  $("#pst-file").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f || !S) return; const me = S; say("Adding the photo…");
    try {
      const i = new Image(); i.src = URL.createObjectURL(f); await i.decode();
      const k = Math.min(1, 2000 / Math.max(i.width, i.height)), c = el("canvas"); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, "image/jpeg", .9)); Object.assign(me, { px: .5, py: .5, zoom: 1 });
      if (S === me) { img = c; imgKey = "local"; redraw(); }
      if (!assets) { say("Photo added for now. It can't be kept in this view, so save the post before you leave."); if (S === me) { me.photo = ""; $(".pst-move").hidden = false; } return; }
      const r = await assets.upload(b, { type: "image/jpeg" }); me.photo = r.id;
      if (S === me) { imgKey = r.id; touch(true); paint(); } else if (col) await col.doc(idOf(me.stock)).update({ photo: r.id, px: .5, py: .5, zoom: 1 });
      say("Photo's in. Use Move photo to line it up.");
    } catch (x) { say("Couldn't add that photo. Try a JPG or a screenshot of it.", true); }
  });
  $(".pst-save").onclick = async () => {
    if (!img) return say("Add a photo first, then save the post.", true);
    if (S.type === "drop" && !(S.was > S.price && S.price)) { say("Fill in the old price first. It has to be higher than the price now.", true); $("#pst-was").focus(); return; }
    const b = await new Promise(r => cv.toBlob(r, "image/jpeg", .94)), name = [S.stock, S.type, S.size].join("-") + ".jpg";
    if (dl) { try { await dl.save({ filename: name, data: b }); say("Post saved. Copy the caption and you're set."); return; } catch (x) { if (x && x.code === "declined") return say("Not saved. Tap Save post when you're ready."); if (x && x.code === "rate_limited") return say("Wait a few seconds, then tap Save post again."); } }
    big.querySelector("img").src = URL.createObjectURL(b); big.hidden = false;
  };
  const big = $(".pst-big"); document.body.append(big); big.querySelector("button").onclick = () => { big.hidden = true; };
  $(".pst-copy").onclick = async () => { const t = $("#pst-cap"); try { await navigator.clipboard.writeText(t.value); say("Caption copied."); } catch (e) { t.focus(); t.select(); say("The caption is selected. Copy it from here."); } };
  $(".pst-done").onclick = () => { S.posted = S.posted.concat({ type: S.type, at: Date.now() }); touch(true); paint(); say("Marked as posted."); };
  addEventListener("pagehide", () => { if (dirty) store(); });

  (async () => {
    const use = n => window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
    if (document.fonts) ["800 40px", "italic 800 40px", "700 40px", "600 40px"].map(f => document.fonts.load(f + ' "Barlow Semi Condensed"')).concat(document.fonts.load('40px "Permanent Marker"')).forEach(p => p.then(redraw, () => {}));
    use("mcp").then(n => { mcp = n; }); use("assets").then(n => { assets = n; }); use("downloads").then(n => { dl = n; });
    db = await use("db"); if (!db) return say("Type a stock number to start. Saving needs Lot Bot open in Claude.");
    col = db.collection("posts"); let first = true;
    const rows = q => q.docs.map(d => Object.assign({ id: d.id }, d.data()));
    db.collection("stories").onSnapshot(q => { stories = rows(q).map(s => ({ stock: String(s.stock || ""), vehicle: String(s.vehicle || ""), year: String(s.year || ""), text: String(s.text || ""), n: Number(String(s.id).replace(/\D/g, "")) || 0 })); chips(); }, () => {});
    db.collection("photoday").onSnapshot(q => { shoot = rows(q).map(c => ({ stock: String(c.stock || c.id), vehicle: String(c.vehicle || ""), url: String(c.url || ""), order: Number(c.order) || 0 })).sort((a, b) => a.order - b.order); chips(); }, () => {});
    db.doc("postindex/learned").onSnapshot(d => { const m = d.exists && (d.data() || {}).map; if (m) learned = Object.assign({}, m, learned); }, () => {});
    col.onSnapshot(q => {
      const next = {}; rows(q).forEach(r => { const c = Object.assign({}, blank, r); delete c.id; ["feats", "picks", "posted"].forEach(k => { if (!Array.isArray(c[k])) c[k] = []; }); ["stock", "name", "year", "trim", "drive", "colour", "caption", "url", "dl", "cond"].forEach(k => { c[k] = String(c[k]); }); if (!/^[\w-]*$/.test(c.photo)) c.photo = ""; if (!TYPES[c.type]) c.type = "arrived"; c.look = "throttle"; if (!SIZES[c.size]) c.size = "post"; next[idOf(c.stock)] = c; });
      posts = next; const id = S && idOf(S.stock);
      if (S && dirty) posts[id] = S; else if (S && next[id] && (next[id].at || 0) > (S.at || 0) && !root.contains(document.activeElement)) open(next[id]);
      if (first) { first = false; const c = Object.values(posts).filter(p => p.v === 2).sort((a, b) => (b.at || 0) - (a.at || 0))[0]; if (c && !S) open(c); }
      chips();
    }, () => say("Lost the live connection. Reopen the page to keep saving.", true));
  })();
})();
