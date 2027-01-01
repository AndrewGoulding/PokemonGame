// ---------- The card shop (Yu-Gi-Oh! GX Duel Academy's) ----------
//
// The Kame Game shop's booster packs, on GX Duel Academy's shop screen (its pieces from the cartridge:
// tools/build-gx-trunk.py, assets/yugioh/shop/): the shop's room with its translucent panels, the text box below with
// its cursor; the packs (window.YUGIOH_SETS) one above another down the left, the one you're on framed in red, its
// name, nine cards to a pack and its price beside it, and how many of it are in your basket between its arrows; your
// money by the star at the top right (where GX shows its Duel Points), what the basket costs and how many packs are
// in it, and how much of the pack you have (unique cards and copies). The basket holds any of the packs at once: up and down pick a
// pack, left and right how many of it, R adds as many more of it as you can pay for, L takes it out; START tells you
// about the pack and SELECT asks: its CARD LIST (every card in the pack on the Trunk's screen, sortable, and how many
// of each rarity you have) or the help bar; A buys the whole basket, after "Is this okay?". Each pack opens as GX
// opens one: the pack at the bottom left, its cards popping out one by one and flying into the machine at the right
// (A speeds it up, B skips it), then the list of what came out (GX's, grey): the set's name and how much of it you
// have (unique cards and copies), the cards with NEW on those you didn't have, the one under the cursor at the bottom (START shows
// it); A, B or R to the next pack. (The packs' pictures are drawn here: a card from the set in a pack's frame, as GX
// makes its own as it runs.)
//
//   await CardShop.say(lines)                       // the room and the text box
//   const i = await CardShop.choose(question, ["Buy packs.", ...])   // -> index, or -1 (B)
//   await CardShop.picker({ sets, order, money: () => n, price(key), perPack, comp(key) -> {unique, copies, total}, trunk: () => { no: count }, buy([{ key, n }]) -> { message } | { packs: [{ key, cards: [{ no, isNew }] }] } | { error } })
//   await CardShop.results({ title, cards: [{ no, isNew }], comp })   // a list of cards (a duel's prizes, too)
//   CardShop.close()
(function () {
  "use strict";
  const W = 240, H = 160;
  const canvas = document.createElement("canvas");
  canvas.className = "party-menu hidden";
  canvas.id = "card-shop";
  canvas.width = W * 2; canvas.height = H * 2;
  const overlayEl = document.getElementById("overlay");
  overlayEl.parentNode.insertBefore(canvas, overlayEl);
  const out = canvas.getContext("2d");
  out.imageSmoothingEnabled = false;
  const images = {};
  // An opening can request hundreds of scans. Only retain recent source
  // images, since the rendered anime panels already have their own cache.
  const scans = new Map();
  let repaint = 0;
  function loaded() {
    if (!st.paint || repaint) return;
    repaint = requestAnimationFrame(() => {
      repaint = 0;
      st.paint?.();
    });
  }
  function image(url) {
    if (/cards\/(scenes|individual)\//.test(url)) {
      let img = scans.get(url);
      if (img) scans.delete(url);
      else {
        img = new Image();
        img.onload = loaded;
        img.src = url;
      }
      scans.set(url, img);
      if (scans.size > 32) {
        const [first, old] = scans.entries().next().value;
        old.onload = null;
        scans.delete(first);
      }
      return img;
    }
    if (!images[url]) { const img = new Image(); img.onload = loaded; img.src = url; images[url] = img; }
    return images[url];
  }
  const ready = (img) => img && img.complete && img.naturalWidth;
  const S = (n) => image("assets/yugioh/shop/" + n + ".png");
  const TR = (n) => image("assets/yugioh/trunk/" + n + ".png");
  const WHITE = [255, 255, 255], SHADE = [40, 40, 48], YELLOW = [248, 216, 48], ORANGE = [248, 152, 56], GREY = [72, 72, 80];
  const KIND_COLOUR = { normal: "#e8d040", effect: "#e89830", fusion: "#b048b8", ritual: "#5890e8", spell: "#30c070", trap: "#d83890" };
  const RARITY = { c: "Common", r: "Rare", s: "Super Rare", u: "Ultra Rare", x: "Secret Rare" };
  let st = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const se = (n) => { if (window.GameAudio && window.GameAudio.se) window.GameAudio.se(n || "se_select"); };
  const cardsData = () => window.YUGIOH_CARDS;

  function draw(g, name, x, y, alpha) {
    const im = S(name);
    if (!ready(im)) return;
    if (alpha != null) { g.globalAlpha = alpha; g.drawImage(im, x, y); g.globalAlpha = 1; } else g.drawImage(im, x, y);
  }
  // (digits: each glyph 7 apart, right-aligned to x; white, red, blue, or the big red ones 8 apart)
  function digits(g, value, right, y, colour, width) {
    const str = String(value).padStart(width || 1, "0");
    const step = colour === "big" ? 8 : 7;
    for (let i = 0; i < str.length; i++) draw(g, (colour === "big" ? "big-" : "digit-" + (colour || "w") + "-") + str[i], right - step * (str.length - i), y);
  }
  function progressText(top, label, value, max, left, right, y) {
    const text=value+"/"+max;
    top.text(label, left, y, YELLOW, SHADE);
    top.text(text, right-top.textWidth(text), y, WHITE, SHADE);
  }
  function art(g, n, x, y, w, h, crop) {
    window.YUGIOH_CARDS.drawArt(g, image, n, x, y, w, h, crop);
  }
  // A pack's picture, as GX frames one: its border (red for the pack you're on), the card's picture in its window,
  // and the set's panel with its name below.
  function pack(g, key, x, y, on, scale) {
    const set = st.sets[key], col = set.colors;
    const pw = 52, ph = 88;
    const off = pack.c || (pack.c = Object.assign(document.createElement("canvas"), { width: pw, height: ph }));
    const p = off.getContext("2d");
    p.imageSmoothingEnabled = false;
    p.clearRect(0, 0, pw, ph);
    p.fillStyle = on ? "#c81818" : "#181818"; p.fillRect(0, 0, pw, ph);
    p.fillStyle = "#c8c8c8"; p.fillRect(2, 2, pw - 4, ph - 4);
    p.fillStyle = "#888888"; for (let i = 3; i < pw - 3; i += 2) { p.fillRect(i, 3, 1, 2); p.fillRect(i, ph - 5, 1, 2); }
    p.fillStyle = "#101010"; p.fillRect(3, 6, pw - 6, 52);
    const no = window.DuelMonsters ? window.DuelMonsters.numberOf(set.cover) : 0;
    if (no) art(p, no, 4, 7, pw - 8, 50, 6);
    p.fillStyle = col[0]; p.fillRect(3, 58, pw - 6, 22);
    p.fillStyle = col[1]; for (let i = 59; i < 80; i += 3) p.fillRect(3, i, pw - 6, 1);
    p.fillStyle = "#101010"; p.fillRect(3, 80, pw - 6, 3);
    const bars = ["#e83030", "#f0d020", "#3050e8"];
    bars.forEach((b, i) => { p.fillStyle = b; p.fillRect(5 + 5 * i, 80, 3, 3); });
    // The label is static across thousands of reveal frames. Keep only its small strip.
    if (!pack.labels) pack.labels = new Map();
    if (!pack.labels.has(set.label)) {
      const s = window.GbaMenus.Surface();
      s.text(set.label, Math.round(pw / 2 - s.textWidth(set.label) / 2), 62, WHITE, SHADE);
      const strip = Object.assign(document.createElement("canvas"), { width: pw, height: 22 });
      strip.getContext("2d").putImageData(new ImageData(s.px, W, H), 0, -58);
      pack.labels.set(set.label, strip);
    }
    p.drawImage(pack.labels.get(set.label), 0, 58);
    const k = scale || 1;
    g.drawImage(off, 0, 0, pw, ph, Math.round(x), Math.round(y), Math.round(pw * k), Math.round(ph * k));
  }
  function show() {
    canvas.classList.remove("hidden");
  }
  function present(g, top) {
    if (top) g.drawImage(top.canvas(), 0, 0);
    out.imageSmoothingEnabled = false;
    out.clearRect(0, 0, W * 2, H * 2);
    out.drawImage(g.canvas, 0, 0, W * 2, H * 2);
  }
  // The previous pack crosses the top edge of the 160-line viewport.
  // Continue its artwork into the upper 32 lines instead of stretching a row.
  const prevX = 15, prevY = -54;
  canvas.bandPaint = g => {
    if (!st.previous) return false;
    const roomImage = S("room");
    if (!ready(roomImage)) return false;
    g.drawImage(roomImage, 0, 0, W, 1, 0, 0, W, 32);
    pack(g, st.previous, prevX, prevY + 32, false);
  };
  function surface() {
    st.previous = null;
    const off = surface.c || (surface.c = Object.assign(document.createElement("canvas"), { width: W, height: H }));
    const g = off.getContext("2d");
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H);
    return g;
  }

  // ---------- The room and the text box ----------
  // The top right: your money by the star.
  function hud(g, top) {
    top.text(st.tokens ? "Tokens" : "DP", 155, 0, YELLOW, SHADE);
    digits(g, Math.min(99999999, st.money ? st.money() : 0), 237, 4, "w");
  }
  function room(g) {
    draw(g, "room", 0, 0);
    const panels = S("panels");
    if (!ready(panels)) return;
    // Repeat the full-width name strip for the price and completion row.
    g.save();
    g.globalAlpha = 0.5;
    g.drawImage(panels, 0, 0, W, 64, 0, 0, W, 64);
    // Extend the name strip to fit long cover names beside the completion percentage.
    g.drawImage(panels, 0, 64, 216, 16, 0, 64, 216, 16);
    g.drawImage(panels, 200, 64, 24, 16, 216, 64, 24, 16);
    g.drawImage(panels, 0, 64, W, 16, 0, 80, W, 16);
    g.drawImage(panels, 0, 96, W, H - 96, 0, 96, W, H - 96);
    g.drawImage(panels, 130, 64, 94, 16, 130, 96, 94, 16);
    g.restore();
  }
  function textbox(g, top, lines, cursor) {
    draw(g, "textbox", 0, 96, 0.75);
    // (a line too long for the box goes on to the next)
    const wrapped = [];
    for (const l of lines) {
      if (typeof l !== "string") { wrapped.push(l); continue; }
      let line = "";
      for (const w of l.split(" ")) { const next = line ? line + " " + w : w; if (line && top.textWidth(next) > 224) { wrapped.push(line); line = w; } else line = next; }
      wrapped.push(line);
    }
    const gap = wrapped.length > 3 ? 14 : 16;
    wrapped.forEach((l, i) => top.text(l.text != null ? l.text : l, l.x != null ? l.x : 8, 99 + gap * i, l.colour || WHITE, SHADE));
    if (cursor != null) draw(g, "cursor", 8, 99 + gap * cursor);
  }
  function paintRoom(lines, cursor) {
    st.paint = () => paintRoom(lines, cursor);
    const g = surface(), top = window.GbaMenus.Surface();
    room(g); hud(g, top); textbox(g, top, lines, cursor);
    present(g, top);
  }
  async function say(lines) {
    show();
    for (const text of [].concat(lines)) {
      paintRoom(String(text).split("\n"));
      await window.GbaMenus.keys((k) => (k === "a" || k === "b" ? k : undefined));
      se();
    }
  }
  // A question and its answers (as many as the box holds below it, the rest a line at a time as you go down).
  async function choose(question, options, opts) {
    show();
    let i = 0;
    const room2 = 3;
    const paint = () => {
      const first = Math.max(0, Math.min(i - 1, options.length - room2));
      const lines = [question].concat(options.slice(first, first + room2).map((o, k) => ({ text: o, x: 24, colour: first + k === i ? YELLOW : WHITE })));
      paintRoom(lines, 1 + i - first);
    };
    paint();
    const r = await window.GbaMenus.keys((k) => {
      if (k === "up" || k === "down") { i = (i + (k === "up" ? options.length - 1 : 1)) % options.length; se(); paint(); return undefined; }
      if (k === "a") return i;
      if (k === "b") return opts && opts.noCancel ? undefined : -1;
      return undefined;
    });
    se();
    return r;
  }

  async function quantity(max, describe) {
    show();
    let n = 1;
    const paint = () => paintRoom([...describe(n), "Left/Right 1   Up/Down 10", "A: Sell      B: Back"]);
    paint();
    const result = await GbaMenus.keys(k => {
      if (k === "a") return n;
      if (k === "b") return 0;
      const delta = {left:-1, right:1, up:10, down:-10}[k];
      if (delta) {
        n = Math.max(1, Math.min(max, n + delta));
        se(); paint();
      }
    });
    se();
    return result;
  }

  // ---------- The pack picker ----------
  async function picker(opts) {
    show();
    st.sets = opts.sets; st.money = opts.money; st.trunk = opts.trunk; st.tokens = opts.tokens;
    const order = opts.order, price = opts.price, per = opts.perPack;
    let i = Math.min(st.lastPack || 0, order.length - 1), help = false;
    const basket = {};   // (pack key -> how many)
    const cost = () => Object.entries(basket).reduce((sum, [key, n]) => sum + n * price(key), 0);
    const total = () => Object.values(basket).reduce((a, b) => a + b, 0);
    const paint = (extra) => {
      const n = basket[order[i]] || 0, all = total();
      st.paint = () => paint(extra);
      const g = surface(), top = window.GbaMenus.Surface();
      room(g); hud(g, top);
      // (the basket: what it costs, and how many packs)
      if (opts.tokens) top.text("Cost", 155, 16, WHITE, SHADE); else draw(g, "basket-dp", 153, 16); digits(g, cost(), 237, 20, "r");
      draw(g, "basket-cards", 185, 32); digits(g, all, 214, 36, "r", 2); draw(g, "slash", 215, 36); digits(g, 99, 236, 36, "w");
      // (the packs: the one before, the one you're on and the one after, with the arrows)
      const prev = order[(i + order.length - 1) % order.length], next = order[(i + 1) % order.length];
      if (order.length > 1) {
        st.previous = prev;
        pack(g, prev, prevX, prevY, false);
        pack(g, next, 15, 128, false);
      }
      pack(g, order[i], 6, 36, true);
      if (order.length > 1) { draw(g, "arrow-up", 22, 17); draw(g, "arrow-down", 22, 126); }
      // (the pack: its name, its cards and its price; how many)
      const set = st.sets[order[i]];
      // Reserve room for 100% even when the player's collection is smaller.
      const left = 69, right = 235;
      const nameWidth = right - left - top.textWidth("100%") - 6;
      const font = top.textWidth(set.name) > nameWidth ? "small" : "normal";
      top.text(set.name, left, 63, WHITE, SHADE, font);
      draw(g, "cards-x", 68, 84); digits(g, per, 98, 84, "w", 2);
      draw(g, "price", 102, 84); digits(g, price(order[i]), 141, 84, "w");
      // (how much of the pack you have)
      if (opts.comp) {
        const {unique,copies,total}=opts.comp(order[i]);
        const copyGoal=total*3;
        const percent=Math.floor(100*copies/copyGoal)+"%";
        top.text(percent,right-top.textWidth(percent),63,YELLOW,SHADE);
        progressText(top,"Cards",unique,total,145,220,80);
        if(!extra) progressText(top,"Copies",copies,copyGoal,140,220,96);
      }
      draw(g, "basket", 70, 96);
      if (n > 0 || (total() < 99 && opts.money() - cost() >= price(order[i]))) draw(g, "left", 80, 100);   // (clear of the tens digit)
      digits(g, n, 112, 96, "big", 2);
      draw(g, "right", 113, 100);
      if (help) draw(g, "help", 96, 128); else draw(g, "select", 216, 128);
      if (extra) extra(g, top);
      present(g, top);
    };
    paint();
    // (Held keys: a step at most every REPEAT_MS, each drawn on the next frame, so a held arrow counts up one at a
    // time however fast the keyboard repeats or however long a paint takes.)
    const REPEAT_MS = 70;
    let lastStep = 0, painting = 0;
    const repaint = () => { if (!painting) painting = requestAnimationFrame(() => { painting = 0; paint(); }); };
    for (;;) {
      const k = await window.GbaMenus.keys((key, e) => {
        const now = performance.now();
        if (e && e.repeat && ["up", "down", "left", "right"].includes(key)) { if (now - lastStep < REPEAT_MS) return undefined; }
        if (["up", "down", "left", "right"].includes(key)) lastStep = now;
        if (key === "up" || key === "down") { i = (i + (key === "up" ? order.length - 1 : 1)) % order.length; st.lastPack = i; se(); repaint(); return undefined; }
        // (this pack's count: the basket's packs, all told, no more than 99 or than you can pay for)
        const here = order[i], n = basket[here] || 0;
        const remaining = Math.floor((opts.money() - cost()) / price(here));
        const most = n + Math.max(0, Math.min(99 - total(), remaining));
        // (Held against the most there can be, it stays there quietly: only a fresh press buzzes.)
        const put = (m) => { if (m === n) { if (!(e && e.repeat)) se("se_failure"); return; } if (m) basket[here] = m; else delete basket[here]; se(); repaint(); };
        // A fresh Left at zero fills the remaining basket. Holding Left to clear it stops at zero.
        if (key === "left" && !n && !e?.repeat) { put(most); return undefined; }
        if (key === "left" || key === "right") { put(Math.max(0, Math.min(key === "left" ? n - 1 : n + 1, most))); return undefined; }
        if (key === "r") { put(most); return undefined; }
        if (key === "l") { put(0); return undefined; }
        if (key === "select") { if (help) { help = false; se(); paint(); return undefined; } return key; }
        return key === "a" || key === "b" || key === "start" ? key : undefined;
      }, { shoulders: true });
      // (A paint still to come is done now: else it'd draw over what comes next.)
      if (painting) { cancelAnimationFrame(painting); painting = 0; paint(); }
      se();
      if (k === "b") return;
      const key = order[i], set = st.sets[key];
      if (k === "start") {
        await describe(set.text, paint);
        continue;
      }
      if (k === "select") {
        const c = await menuOver(paint, ["Card list", "Help", "Back"]);
        if (c === 0) { await cardList(key); show(); }
        else if (c === 1) help = true;
        paint();
        continue;
      }
      if (!total()) { await describe("Pick how many packs you'd like\nwith left and right.", paint); continue; }
      const yes = await confirm(paint, "Is this okay?");
      if (!yes) { paint(); continue; }
      const r = opts.buy(order.filter((k2) => basket[k2]).map((k2) => ({ key: k2, n: basket[k2] })));
      if (r.error) { await describe(r.error, paint); continue; }
      for (const k2 of Object.keys(basket)) delete basket[k2];
      if (r.message) { await describe(r.message, paint); continue; }
      for (let p = 0; p < r.packs.length; p++) {
        const pk = r.packs[p].key;
        const skipAll = await opening(pk, r.packs[p].cards);
        await results({ title: st.sets[pk].name, cards: r.packs[p].cards, comp: opts.comp ? opts.comp(pk) : null, packKey: pk, more: p < r.packs.length - 1 });
        if (skipAll === "stop") break;
      }
      paint();
    }
  }
  // (a few choices in the text box over the picker: which, or -1 for B)
  async function menuOver(under, options) {
    let i = 0;
    const paint = () => under((g, top) => textbox(g, top, options.map((o, k) => ({ text: o, x: 24, colour: k === i ? YELLOW : WHITE })), i));
    paint();
    const r = await window.GbaMenus.keys((k) => {
      if (k === "up" || k === "down") { i = (i + (k === "up" ? options.length - 1 : 1)) % options.length; se(); paint(); return undefined; }
      return k === "a" ? i : k === "b" || k === "select" ? -1 : undefined;
    });
    se();
    return r;
  }
  // (every card in a pack, on the Trunk's screen, sortable, with how many of each rarity you have)
  async function cardList(key) {
    const set = st.sets[key], DM = window.DuelMonsters, trunk = st.trunk ? st.trunk() : {};
    const RAR = [["common", "Common"], ["rare", "Rare"], ["super", "Super Rare"], ["ultra", "Ultra Rare"], ["secret", "Secret Rare"]];
    const nos = {};
    for (const [k] of RAR) nos[k] = (set[k] || []).map((n) => DM.numberOf(n)).filter(Boolean);
    const lines = {};
    RAR.forEach(([k], r) => { lines["crsux"[r]] = nos[k].filter((no) => trunk[no] > 0).length + "/" + nos[k].length; });
    canvas.classList.add("hidden");
    await window.TrunkScreen.open({ cards: window.YUGIOH_CARDS, trunk, deck: { main: [], side: [] }, mode: "list", title: "Card List",
      only: [].concat(...RAR.map(([k]) => nos[k])), rightTitle: "Owned", rarityValues: () => lines });
  }
  // (a line or two in the text box over the picker, until A or B)
  async function describe(text, under) {
    under((g, top) => textbox(g, top, String(text).split("\n")));
    await window.GbaMenus.keys((k) => (k === "a" || k === "b" || k === "start" ? k : undefined));
    se();
    under();
  }
  async function confirm(under, question) {
    let i = 0;
    const paint = () => under((g, top) => textbox(g, top, [question, { text: "Yes", x: 24, colour: i === 0 ? YELLOW : WHITE }, { text: "No", x: 24, colour: i === 1 ? YELLOW : WHITE }], 1 + i));
    paint();
    const r = await window.GbaMenus.keys((k) => {
      if (k === "up" || k === "down") { i = 1 - i; se(); paint(); return undefined; }
      if (k === "a") return i === 0;
      if (k === "b") return false;
      return undefined;
    });
    se();
    return r;
  }

  // ---------- Opening a pack ----------
  // (its own keys, while it plays: A speeds it up, B skips it)
  function listen(onKey) {
    const KEY = { z: "a", Z: "a", " ": "a", Enter: "a", x: "b", X: "b", Escape: "b", s: "r", S: "r", Select: "select" };
    const h = (e) => { const k = KEY[e.key]; if (!k) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) onKey(k); };
    document.addEventListener("keydown", h, true);
    return () => document.removeEventListener("keydown", h, true);
  }
  // GX Duel Academy's own opening, as it plays (recorded from the game, frame by frame, at 60 a second): the shop
  // fades out and the backdrop in (frames 0-53), the machine slides in from the right (76-136), the pack in from the
  // left and down to the bottom left (144-174); then each card rises out of the pack (RISE, a card every 43 frames
  // from 193), and as the next comes up, the cards move on one place along the arc (SHIFT: from the pack's place to
  // four more, the last at the machine), a card's first move with the dots' flash over its picture (REVEAL); a card at
  // the machine turns over and drops into it (ENTER: its face narrowing, its back widening, then smaller as it
  // goes in). Once the pack's empty the cards move on every 17 frames. GX's cards are in its frames for each kind
  // (assets/yugioh/shop/frame-*.png) with their pictures in them.
  const RISE = [118, 115, 112, 110, 107, 104, 102, 99, 96, 94, 91, 88, 86, 83, 80, 78, 75, 72, 70, 67, 64, 62, 59, 56];
  const SHIFT = [
    [[16, 53], [19, 51], [22, 49], [24, 46], [27, 44], [30, 42], [32, 39], [35, 37], [38, 35], [40, 33], [43, 31], [46, 29], [48, 27], [51, 25], [54, 23], [57, 22]],
    [[59, 20], [62, 19], [65, 17], [67, 16], [70, 14], [73, 13], [75, 12], [78, 11], [81, 10], [83, 10], [86, 9], [89, 8], [91, 8], [94, 8], [97, 8], [100, 8]],
    [[102, 8], [105, 8], [108, 8], [110, 8], [113, 9], [116, 10], [118, 10], [121, 11], [124, 12], [126, 13], [129, 14], [132, 16], [134, 17], [137, 19], [140, 20], [143, 22]],
    [[145, 23], [148, 25], [151, 27], [153, 29], [156, 31], [159, 33], [161, 35], [164, 37], [167, 39], [169, 42], [172, 44], [175, 46], [177, 49], [180, 51], [183, 53], [186, 56]]];
  const SPOTS = [[14, 56], [57, 22], [100, 8], [143, 22], [186, 56]];
  // (the card going into the machine: its centre, its scale across and down, and whether it shows its back)
  const ENTER = [[216, 90, 320, 256, 0], [212, 92, 512, 256, 0], [210, 94, 832, 256, 0], [210, 97, 768, 256, 1], [212, 99, 544, 256, 1], [214, 101, 384, 256, 1],
    [217, 104, 288, 256, 1], [218, 106, 256, 256, 1], [214, 108, 384, 384, 1], [212, 110, 512, 512, 1], [211, 112, 640, 640, 1], [210, 114, 768, 768, 1],
    [210, 116, 896, 896, 1], [209, 118, 1024, 1024, 1], [209, 120, 1152, 1152, 1], [209, 121, 1280, 1280, 1]];
  const REVEAL = [0, 1, 2, 3, 4, 5, "full", 5, 4, 3, 2, 1, 0];   // (every 2 frames, from a card's first move's 6th frame)
  const FRAME_OF = { normal: "normal", effect: "effect", fusion: "fusion", ritual: "ritual", spell: "spell", trap: "trap" };
  function card(g, no, x, y, sx, sy, back) {
    const c = cardsData().cards[no], fw = 40, fh = 56;
    const off = card.c || (card.c = Object.assign(document.createElement("canvas"), { width: fw, height: fh }));
    const p = off.getContext("2d");
    p.imageSmoothingEnabled = false; p.clearRect(0, 0, fw, fh);
    if (back) draw(p, "card-back", 0, 0);
    else { draw(p, "frame-" + (FRAME_OF[c[2]] || "normal"), 0, 0); art(p, no, 4, 12, 32, 32); }
    const w = Math.max(1, Math.round(fw * (sx == null ? 1 : sx))), h = Math.max(1, Math.round(fh * (sy == null ? 1 : sy)));
    g.drawImage(off, 0, 0, fw, fh, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }
  // (packs: how many packs' cards these are, all opened at once: they come up as many times as fast, so it takes as
  // long as one pack's)
  async function opening(key, cards, packs) {
    show();
    st.paint = null;
    let speed = 1, skip = false, help = false, first = 0;
    const stop = listen((k) => { if (k === "a") speed = 4; else if (k === "b" || k === "r") skip = true; else if (k === "select") help = !help; });
    try {
      const before = document.createElement("canvas"); before.width = W; before.height = H;
      before.getContext("2d").drawImage(canvas, 0, 0, W, H);
      const n = cards.length, step = Math.max(3, 43 / (packs || 1)), after = Math.min(17, step);
      const rise = (k) => 193 + Math.round(step * k);
      const shiftAt = (j) => (j < n ? 219 + Math.round(step * j) : 219 + Math.round(step * (n - 1) + after * (j - n + 1)));
      const enterAt = (k) => shiftAt(k + 4);   // (the card at the machine goes in as the others move on)
      const end = shiftAt(n + 3) + 50;
      for (let f = 0; f <= end && !skip; f += speed) {
        const g = surface();
        if (f < 25) { g.drawImage(before, 0, 0); g.fillStyle = "rgba(0,0,0," + (f / 24) + ")"; g.fillRect(0, 0, W, H); present(g); await frame(); continue; }
        draw(g, "open-bg", 0, 0);
        draw(g, "machine", f < 76 ? W : Math.max(176, 236 - (f - 76)), 0);
        if (f >= 144) pack(g, key, Math.min(8, -44 + 4 * (f - 144)), f < 156 ? 36 : Math.min(116, 36 + 4 * (f - 156)), false);
        // Skip cards that have already cleared the machine, even at 4x speed.
        while (first < n && f >= enterAt(first) + ENTER.length) first++;
        for (let k = first; k < n && rise(k) <= f; k++) {
          const t = f - rise(k);
          let x = 14, y, sx = 1, sy = 1, back = 0, place = -1;
          if (t < RISE.length) y = RISE[t];
          else {
            // (where it is along the arc: the moves since it came up)
            let at = 0, moving = null;
            for (let j = k; j < k + 4; j++) {
              const u = f - shiftAt(j);
              if (u >= SHIFT[0].length) at = j - k + 1;
              else if (u >= 0) { moving = SHIFT[j - k][u]; at = j - k; }
            }
            [x, y] = moving || SPOTS[at];
            place = moving ? at : -1;
            const e = f - enterAt(k);
            if (at === 4 && e >= 0) {
              if (e >= ENTER.length) continue;
              const [cx, cy, pa, pd, b] = ENTER[e];
              // (GX turns the whole 64x64 sprite about its middle; the card's own middle is 12 left and 4 up of it)
              card(g, cards[k].no, cx - 12 * 256 / pa, cy - 4 * 256 / pd, 256 / pa, 256 / pd, b);
              continue;
            }
          }
          card(g, cards[k].no, x + 20, y + 28, sx, sy, back);
          // (the dots' flash over its picture, on its first move: GX shows it every other frame)
          const r = Math.floor((f - shiftAt(k) - 6) / 2);
          if (place === 0 && r >= 0 && r < REVEAL.length) {
            g.globalAlpha = 0.5;
            for (let i = 0; i < 4; i++) for (let jj = 0; jj < 4; jj++) draw(g, "dots-" + REVEAL[r], x + 4 + 8 * i, y + 12 + 8 * jj);
            g.globalAlpha = 1;
          }
        }
        draw(g, help ? "open-help" : "select", help ? 96 : 216, 128);
        if (f < 54) { g.fillStyle = "rgba(0,0,0," + (1 - (f - 25) / 28) + ")"; g.fillRect(0, 0, W, H); }
        if (f > end - 20) { g.fillStyle = "rgba(0,0,0," + Math.min(1, (f - end + 20) / 20) + ")"; g.fillRect(0, 0, W, H); }
        present(g);
        await frame();
      }
    } finally { stop(); }
    return null;
  }

  // ---------- The list of what came out ----------
  async function results(opts) {
    show();
    if (opts.sets) st.sets = opts.sets;
    const cards = opts.cards, C = cardsData().cards;
    let cur = 0, topRow = 0, blink = 0, detail = null, detailTop = 0;
    const ROWS = 5;
    // Keep results navigable even if a scan, font or offscreen canvas fails to render.
    // The cards have already been credited, so never retry the purchase or roll.
    let simple = false;
    const paint = () => {
      st.paint = paint;
      if (!simple) {
        try { return render(); }
        catch (error) {
          console.warn("Using plain booster results", error);
          simple = true;
          detail = null;
        }
      }
      out.fillStyle = "#162036"; out.fillRect(0, 0, canvas.width, canvas.height);
      out.font = "bold 22px sans-serif"; out.fillStyle = "white";
      out.fillText(opts.title, 16, 34, 448);
      for (let i = topRow; i < Math.min(cards.length, topRow + ROWS); i++) {
        const c = cards[i];
        out.fillStyle = i === cur ? "#ffcc68" : "white";
        out.fillText((c.isNew ? "NEW " : "") + C[c.no][0] + " ×" + (c.count || 1), 16, 80 + 42 * (i - topRow), 448);
      }
      out.fillStyle = "white";
      out.fillText((cur + 1) + "/" + cards.length + "     ↑ ↓ Scroll     A/B Close", 16, 298, 448);
    };
    const render = () => {
      const g = surface(), top = window.GbaMenus.Surface();
      if (detail != null) {
        const s = window.GbaMenus.Surface();
        const lines = window.TrunkScreen.detail(g, s, detail, cardsData(), detailTop);
        st.detailLines = lines;
        g.drawImage(s.canvas(), 0, 0);
        return present(g);
      }
      draw(g, "result-bg", 0, 0);
      top.text(opts.title, 3, 0, WHITE, SHADE);
      if (opts.comp) {
        const {unique,copies,total}=opts.comp;
        progressText(top,"Cards",unique,total,8,92,16);
        progressText(top,"Copies",copies,total*3,139,232,16);
      }
      if (opts.packKey) pack(g, opts.packKey, 12, 36, false, 0.8); else if (cards[cur]) { g.fillStyle = "#101010"; g.fillRect(13, 39, 42, 42); art(g, cards[cur].no, 14, 40, 40, 40); }
      for (let r = 0; r < ROWS; r++) {
        const c = cards[topRow + r];
        if (!c) break;
        const y = 33 + 16 * r;
        window.TrunkScreen.fitText(top, C[c.no][0], 66, y, 162, topRow + r === cur ? ORANGE : WHITE, SHADE);
        if (c.isNew && blink % 40 < 28) draw(g, "new", 64, y - 1);
      }
      if (cards.length > ROWS) { g.fillStyle = "#f86030"; g.fillRect(232, 33 + Math.round((cur / Math.max(1, cards.length - 1)) * 70), 6, 8); }
      // (the card under the cursor: its picture, its name and its rarity)
      const c = cards[cur];
      if (c) {
        g.fillStyle = "#202020"; g.fillRect(5, 117, 34, 34);
        art(g, c.no, 6, 118, 32, 32);
        window.TrunkScreen.fitText(top, C[c.no][0], 46, 121, 190, WHITE, SHADE);
        const rar = c.rarity || RARITY[(window.YUGIOH_RARITY || "")[c.no]] || "";
        top.text(rar + (c.count > 1 ? "  x" + c.count : ""), 46, 139, rar === "Common" ? WHITE : YELLOW, SHADE);
      }
      present(g, top);
    };
    paint();
    const timer = cards.some(c => c.isNew) ? setInterval(() => {
      blink = (blink + 1) % 40;
      if (!simple && detail == null && (blink === 0 || blink === 28)) paint();
    }, 1000 / 30) : null;
    try {
      for (;;) {
        const k = await window.GbaMenus.keys((key, event) => {
          if (key === "r" && event?.repeat) return undefined;
          if (detail != null) {
            if (key === "up" || key === "down") { detailTop = Math.max(0, Math.min((st.detailLines || 0) - 11, detailTop + (key === "up" ? -1 : 1))); paint(); return undefined; }
            if (key === "a" || key === "b" || key === "start") { detail = null; se(); paint(); }
            return undefined;
          }
          if (key === "up" || key === "down") {
            const m = Math.max(0, Math.min(cards.length - 1, cur + (key === "up" ? -1 : 1)));
            if (m !== cur) { cur = m; if (cur < topRow) topRow = cur; if (cur >= topRow + ROWS) topRow = cur - ROWS + 1; se(); paint(); }
            return undefined;
          }
          if (!simple && key === "start" && cards[cur]) { detail = cards[cur].no; detailTop = 0; se(); paint(); return undefined; }
          return key === "a" || key === "b" || key === "r" ? key : undefined;
        }, { shoulders: true });
        se();
        return k;
      }
    } finally { clearInterval(timer); st.paint = null; }
  }
  function close() {
    if (repaint) cancelAnimationFrame(repaint);
    repaint = 0;
    for (const img of scans.values()) img.onload = null;
    scans.clear();
    st = { money: st.money, sets: st.sets };
    canvas.classList.add("hidden");
  }
  // (where your money comes from, for the top right)
  function setup(opts) { st.tokens=false; st.money = opts.money; st.sets = opts.sets; }
  window.CardShop = { setup, say, choose, quantity, picker, results, opening, close };
})();
