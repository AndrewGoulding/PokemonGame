// ---------- The Trunk (the Yu-Gi-Oh! realm's) ----------
//
// Yu-Gi-Oh! GX Duel Academy's Trunk, drawn the way that game draws it at 240x160 (assets/yugioh/trunk/,
// tools/build-gx-trunk.py), with its controls: your cards on the left, your deck on the right, the bar of filters
// along the top, and the card under the cursor along the bottom (its number, level, name, how many you have and
// how many are in the deck, its attribute, type and ATK/DEF).
//   - The filters: ALL, LOW LEVEL (1-4), MIDDLE LEVEL (5-6), HIGH LEVEL (7 and up), SPELL, TRAP, NORMAL, EFFECT,
//     FUSION, RITUAL, each with how many of the column's cards it has. Up from the top of a column (or B) goes to
//     the bar; left and right pick a filter, and the column shows only those.
//   - A on a card: its menu. TO MAIN DECK (or, in the deck, TO TRUNK), TO SIDE DECK, FILTER, SORT (by NUMBER, NAME,
//     ATTACK, DEFENSE, CATEGORY, TYPE, ATTRIBUTE, ICON or LEVEL, and this game's own QUANTITY: how many you have),
//     CHANGE VIEW (names, or the cards as little coloured cards, seven a row), DECK MODE (the deck, or its side deck)
//     and EXIT; and this game's own INVENTORY (below) and DECKS (opts.decks: your deck slots, as GX Duel Academy
//     keeps several; A on one to build it, and it's the deck you duel with).
//   - R puts the card in the deck, L takes it out; START shows the card itself, with its text.
// A deck has at most 60 cards (Fusion Monsters go to the Fusion Deck, up to 20), its side deck 15, and three of
// any card in all.
//
//   await TrunkScreen.open({
//     cards,     // window.YUGIOH_CARDS
//     trunk,     // { cardNumber: how many you have }
//     deck,      // { main: [cardNumber, ...], side: [...] }: changed here as you build it
//     deckName,  // shown at the top right (or the deck's own name)
//     decks, slot, selectDeck(i),  // (all your decks, the one you're on, and what changing it does)
//     mode, // "sell" for spare copies, "list" for the catalog
//   })
// In shop modes rarityValues() supplies the right column. In sell mode
// action(no) supplies a confirmation or quantity prompt and the sale callback.
(function () {
  "use strict";

  const W = 240, H = 160;
  const canvas = document.createElement("canvas");
  canvas.className = "party-menu hidden";
  canvas.width = W * 2; canvas.height = H * 2;
  const overlayEl = document.getElementById("overlay");
  overlayEl.parentNode.insertBefore(canvas, overlayEl);
  const out = canvas.getContext("2d");
  out.imageSmoothingEnabled = false;
  const images = {};
  function image(url) {
    if (!images[url]) { const img = new Image(); img.src = url; img.onload = () => st && paint(); images[url] = img; }
    return images[url];
  }
  const T = (n) => image("assets/yugioh/trunk/" + n + ".png");
  const ready = (img) => img && img.complete && img.naturalWidth;
  const WHITE = [255, 255, 255], DARK = [64, 56, 56], SHADE = [40, 40, 48], YELLOW = [248, 216, 48], BLUE_BOX = "#2830a8";

  const MAX = { main: 60, fusion: 20, side: 15, copies: 3 };
  const FILTERS = [
    { name: "ALL", x: 22, w: 21, test: () => true },
    { name: "LOW LEVEL", x: 47, w: 17, test: (c) => c[5] >= 1 && c[5] <= 4 },
    { name: "MIDDLE LEVEL", x: 64, w: 16, test: (c) => c[5] === 5 || c[5] === 6 },
    { name: "HIGH LEVEL", x: 80, w: 17, test: (c) => c[5] >= 7 },
    { name: "SPELL", x: 97, w: 15, test: (c) => c[2] === "spell" },
    { name: "TRAP", x: 113, w: 15, test: (c) => c[2] === "trap" },
    { name: "NORMAL", x: 129, w: 15, test: (c) => c[2] === "normal" },
    { name: "EFFECT", x: 145, w: 15, test: (c) => c[2] === "effect" },
    { name: "FUSION", x: 161, w: 15, test: (c) => c[2] === "fusion" },
    { name: "RITUAL", x: 177, w: 15, test: (c) => c[2] === "ritual" }
  ];
  // (Where each filter's count goes: its right edge, and its line.)
  const COUNT_AT = [[42, 23], [63, 22], [79, 22], [95, 22], [111, 19], [127, 19], [143, 19], [159, 19], [175, 19], [191, 19]];
  const CATEGORY = { normal: 0, effect: 1, fusion: 2, ritual: 3, spell: 4, trap: 5 };
  const KIND_COLOUR = { normal: "#e8d040", effect: "#e89830", fusion: "#b048b8", ritual: "#5890e8", spell: "#30c070", trap: "#d83890" };
  // (The thumbnail's frame is the Normal Monster's yellow: the others' colours by turning its hue.)
  const KIND_HUE = { normal: 0, effect: -22, fusion: 240, ritual: 160, spell: 80, trap: 275 };
  const SORTS = [
    { name: "NUMBER", key: (n) => n },
    { name: "NAME", key: (n, c) => c[0].toLowerCase() },
    { name: "ATTACK", key: (n, c) => -c[6] },
    { name: "DEFENSE", key: (n, c) => -c[7] },
    { name: "CATEGORY", key: (n, c) => CATEGORY[c[2]] },
    { name: "TYPE", key: (n, c) => (c[3] || 99) },
    { name: "ATTRIBUTE", key: (n, c) => (c[4] === 7 ? 6.5 : c[4] || (c[2] === "spell" ? 7 : 8)) },   // (DIVINE after WIND)
    { name: "ICON", key: (n, c) => (c[2] === "spell" || c[2] === "trap" ? c[8] + (c[2] === "trap" ? 10 : 0) : 99) },
    { name: "LEVEL", key: (n, c) => -c[5] },
    { name: "QUANTITY", key: (n) => -(st.opts.trunk[n] || 0) },
    { name: "RARITY", key: (n, card, col)=>st.opts.limited?ArenaDraft.rarityRank(st.opts.limited,n,st.opts.draft && col === 0 ? "pack" : null):KameGame.rarityRank(n) }
  ];
  const descending = (sort,reverse) => [2,3,8,9,10].includes(sort) !== !!reverse;
  const willReverse = sort => sort === (st.review ? st.picksSort : st.sort) && !st.reverse;
  const draftOptions = ["Sort", "Filter", "Change view", "Card details", "Pause draft"];
  const listOptions = () => st.opts.draftCounts ? ["Back to pack", ...draftOptions] : st.opts.draft ? draftOptions : current() == null ? ["Search"] : ["Card details", "Sources", "Search"];
  const COMMANDS = ["TO MAIN DECK", "FILTER", "SORT", "CHANGE VIEW", "DECK MODE", "EXIT", "TO SIDE DECK", "INVENTORY", "DECKS", "SEARCH", "SOURCES"];
  // (the menu's second row: TO SIDE DECK, and INVENTORY and DECKS when the Trunk has them)
  const row2 = () => [6].concat(st.opts.inventory ? [7] : [], st.opts.decks ? [8] : [], [9], current() != null ? [10] : []);

  let st = null, raf = 0;

  // ---------- The lists ----------
  const card = (n) => st.opts.cards.cards[n];
  const inDeck = (n) => st.deck.main.filter((m) => m === n).length + st.deck.side.filter((m) => m === n).length;
  const isFusion = (n) => card(n)[2] === "fusion";
  function sorted(list, col, sort = st.sort) {
    const s = SORTS[sort], key = (n) => s.key(n, card(n), col);
    const reverse = col === 1 && st.opts.draft ? st.picksReverse : st.reverse;
    const result = list.slice().sort((a, b) => { const ka = key(a), kb = key(b); return ka < kb ? -1 : ka > kb ? 1 : a - b; });
    return reverse ? result.reverse() : result;
  }
  // (The trunk: each card you have, once; the deck: each copy in it, its main deck's and Fusion Deck's, or its side deck's.)
  // (never the six cards GX made up: "-" for their rarity)
  const inGame = (n) => n > 0 && card(n) && (window.YUGIOH_RARITY || "")[n] !== "-";
  const trunkAll = () => (st.opts.only ? st.opts.only.filter(inGame)
    : Object.keys(st.opts.trunk).map(Number).filter((n) => st.opts.trunk[n] > 0 && inGame(n)));
  const RARITY_NAME = KameGame.RARITY_NAME;
  const deckAll = () => (st.side ? st.deck.side : st.deck.main).slice();
  function viewPicks() {
    // Keep the pack visible and restore its exact cursor and filters on return.
    const review = {picker:st, pack:column(0)};
    st = {...st, review, col:1, filter:0, sort:st.picksSort ?? st.sort, reverse:!!st.picksReverse, cur:[{...st.cur[0]}, {i:0, top:0}]};
  }
  function searched(c) {
    const all = c === 0 ? trunkAll() : deckAll();
    return st.matches ? all.filter(n => st.matches.has(n)) : all;
  }
  function column(c) {
    if (st.review && c === 0) return st.review.pack;
    // A pack filter must never hide cards the player has already picked.
    const picks = st.opts.draft && c === 1;
    const all = searched(c);
    const filter = FILTERS[picks && !st.review ? 0 : st.filter];
    const visible = all.filter(n => filter.test(card(n)));
    if (picks && st.picksSort == null) return visible.reverse();
    return sorted(visible, c, picks ? st.picksSort : st.sort);
  }
  function counts(c) {
    const all = searched(c);
    return FILTERS.map((f) => all.filter((n) => f.test(card(n))).length);
  }
  const ROWS = 5, GRID = 7;
  function clamp() {
    for (const c of [0, 1]) {
      const n = column(c).length, m = st.cur[c], page = c === 0 && st.grid ? GRID : 1, shown = c === 0 && st.grid ? ROWS * GRID : ROWS;
      m.i = Math.max(0, Math.min(m.i, n - 1));
      m.top = Math.max(0, Math.min(m.top, m.i - (m.i % page)));
      while (m.i >= m.top + shown) m.top += page;
      if (m.top < 0) m.top = 0;
    }
  }
  const current = () => column(st.col)[st.cur[st.col].i];

  // ---------- Deck building ----------
  function add(n, to) {
    const c = card(n), owned = st.opts.trunk[n] || 0;
    if (inDeck(n) >= Math.min(MAX.copies, owned)) return owned > MAX.copies - 1 ? "You can only have three of a card\nin your deck." : "You have no more of this card.";
    if (to === "side") { if (st.deck.side.length >= MAX.side) return "Your side deck is full."; st.deck.side.push(n); return null; }
    const main = st.deck.main, fusions = main.filter(isFusion).length;
    if (c[2] === "fusion" ? fusions >= MAX.fusion : main.length - fusions >= MAX.main) return c[2] === "fusion" ? "Your Fusion Deck is full." : "Your deck is full.";
    main.push(n);
    return null;
  }
  function remove(n) {
    const list = st.side ? st.deck.side : st.deck.main, i = list.lastIndexOf(n);
    if (i >= 0) { list.splice(i, 1); return true; }
    const other = st.side ? st.deck.main : st.deck.side, j = other.lastIndexOf(n);
    if (j >= 0) { other.splice(j, 1); return true; }
    return false;
  }

  // ---------- Drawing ----------
  function draw(g, name, x, y) { const im = T(name); if (ready(im)) g.drawImage(im, x, y); }
  // (an attribute's icon: GX's six; DIVINE, the Egyptian Gods', its own, as GX's 7 and 8 are the Spells' and Traps')
  const attrIcon = (a) => (a === 7 ? "attr-divine" : "attr-" + a);
  // Reuse the GX frame for the card stack and rarity gem.
  function sortIcon(g, i, x, y) {
    if (i < 9) return draw(g, "sort-" + i, x, y);
    draw(g, "sort-0", x, y);
    g.fillStyle = "#bdb5bd"; g.fillRect(x + 2, y + 3, 12, 9);
    if (SORTS[i].name === "RARITY") {
      for (let row = 0; row < 9; row++) {
        const width = 5 - Math.abs(row - 4);
        g.fillStyle = "#181038"; g.fillRect(x + 8 - width, y + 3 + row, width * 2, 1);
        g.fillStyle = row < 4 ? "#80f8ff" : "#3890e8";
        g.fillRect(x + 9 - width, y + 3 + row, width - 1, 1);
        g.fillStyle = row < 4 ? "#3888f8" : "#6830c0";
        g.fillRect(x + 8, y + 3 + row, width - 1, 1);
      }
      return;
    }
    for (let k = 0; k < 3; k++) {
      g.fillStyle = "#000000"; g.fillRect(x + 3 + 3 * k, y + 3 + k, 5, 7);
      g.fillStyle = ["#e89830", "#30c070", "#d83890"][k]; g.fillRect(x + 4 + 3 * k, y + 4 + k, 3, 5);
    }
  }
  function digits(g, value, right, y, big) {
    const s = String(value), step = big ? 8 : s.length >= 3 ? 4 : 5;
    for (let i = 0; i < s.length; i++) draw(g, (big ? "digit-" : "small-") + s[i], right - (s.length - i) * step - (big ? 0 : 8 - step), y);
  }
  function art(g, n, x, y, w, h) {
    window.YUGIOH_CARDS.drawArt(g, image, n, x, y, w, h);
  }
  function box(g, x, y, w, h, colour) {
    g.strokeStyle = colour; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  // (A label in the game's blue box, edged gold, with its point down at x.)
  function tooltip(s, g, label, x, y) {
    const w = s.textWidth(label, "small") + 10, left = Math.max(2, Math.min(W - w - 2, Math.round(x - w / 2)));
    g.fillStyle = "#c8a020"; g.fillRect(left, y, w, 13);
    g.fillStyle = BLUE_BOX; g.fillRect(left + 1, y + 1, w - 2, 11);
    g.fillStyle = "#c8a020"; g.fillRect(x - 2, y + 13, 5, 1); g.fillRect(x - 1, y + 14, 3, 1); g.fillRect(x, y + 15, 1, 1);
    s.text(label, left + 5, y + 1, WHITE, SHADE, "small");
  }
  // (A name cut to fit its row, as the game's are.)
  function fit(s, str, width, font) {
    if (s.textWidth(str, font) <= width) return str;
    while (str && s.textWidth(str, font) > width) str = str.slice(0, -1);
    return str;
  }
  // (A name drawn in the width it has: in the small font if the usual one's too wide, cut only if that is too. The
  // small font's line sits 2 lower, to stay on the usual one's.)
  function fitText(s, str, x, y, width, colour, shade, font) {
    if (s.textWidth(str, font) <= width) return s.text(str, x, y, colour, shade, font);
    s.text(fit(s, str, width, "small"), x, font === "small" ? y : y + 2, colour, shade, "small");
  }
  function paint() {
    if (!st) return;
    // (Two layers of text: the screen's, then the menus' and labels' over the pictures drawn over it.)
    const s = window.GbaMenus.Surface(), top = window.GbaMenus.Surface();
    const off = paint.c || (paint.c = Object.assign(document.createElement("canvas"), { width: W, height: H }));
    const g = off.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    g.filter = "none";
    if (st.detail != null) { paintDetail(g, top, st.detail); return finish(g, null, top); }
    draw(g, "bg", 0, 0); draw(g, "bar", 0, 0);
    // The top: "Trunk", the deck's counts (its main deck, Fusion Deck and side deck) and its name.
    if (st.query) {
      g.fillStyle = "#fff6c0";
      for (let i=0;i<5;i++) g.fillRect(9+i,8+i,2,2);
      g.fillRect(3,2,8,8); g.fillStyle="#205ca4"; g.fillRect(4,3,6,6);
      s.text(fit(s, st.query, 68), 16, 0, YELLOW, SHADE);
    }
    else fitText(s, st.review ? "B  Back to pack" : st.opts.title || "Trunk", 3, 0, 82, WHITE, SHADE);
    const fus = st.deck.main.filter(isFusion).length;
    if (!st.opts.mode) { digits(g, st.deck.main.length - fus, 111, 3); digits(g, fus, 135, 3); digits(g, st.deck.side.length, 159, 3); }
    const tally = st.opts.draftCounts;
    if (tally) {
      // Replace the normal deck icons with Main Deck totals for Circuit picks.
      g.fillStyle = "#17243d"; g.fillRect(87, 0, 90, 15);
      const badge = (x, label, count, color) => {
        s.text(label, x, 0, color, SHADE);
        const value = String(count);
        s.text(value, x + 24 - s.textWidth(value), 0, WHITE, SHADE);
      };
      badge(90, "M", tally.monsters, YELLOW);
      badge(120, "S", tally.spells, [96, 248, 192]);
      badge(150, "T", tally.traps, [255, 152, 216]);
    }
    const dn = st.opts.mode ? st.opts.rightTitle || "Owned" : st.side ? "Side Deck" : st.deck.name || st.opts.deckName || "Deck";
    s.text(dn, 237 - s.textWidth(dn), 0, WHITE, SHADE);
    // The filters' counts, for the column the cursor's in, and the sort's icon.
    counts(st.col).forEach((v, i) => digits(g, v, COUNT_AT[i][0], COUNT_AT[i][1]));
    sortIcon(g, st.sort, 200, 16);
    // The arrow reflects the actual order, including high-first numeric sorts.
    const down = descending(st.sort,st.reverse);
    g.fillStyle = "#f8d830";
    for (let i=0;i<4;i++) g.fillRect(207-i, down ? 31-i : 16+i, 1+i*2, 1);
    if (st.query && !column(0).length) s.text("No matches", 6, 33, WHITE, SHADE);
    // The columns.
    if (st.opts.draft) {
      if (!column(1).length) fitText(s, st.deck.main.length ? "No matches" : "No picks yet", 123, 33, 112, WHITE, SHADE);
    } else if (st.opts.mode) {
      const t = st.opts.rarityValues();
      ["c", "r", "s", "u", "x"].forEach((k, r) => {
        s.text(RARITY_NAME[k], 123, 33 + 16 * r, WHITE, SHADE);
        const v = String(t[k] || 0); s.text(v, 237 - s.textWidth(v), 33 + 16 * r, YELLOW, SHADE);
      });
    }
    for (const c of st.opts.mode && !st.opts.draft ? [0] : [0, 1]) {
      const list = column(c), m = st.cur[c], x0 = c === 0 ? 0 : 120;
      if (c === 0 && st.grid) {
        for (let k = 0; k < ROWS * GRID; k++) {
          const n = list[m.top + k];
          if (n == null) break;
          const x = 6 + (k % GRID) * 16, y = 35 + Math.floor(k / GRID) * 16;
          g.fillStyle = "#302820"; g.fillRect(x, y, 10, 11);
          g.fillStyle = KIND_COLOUR[card(n)[2]]; g.fillRect(x + 1, y + 1, 8, 9);
          g.fillStyle = "#302820"; g.fillRect(x + 3, y + 3, 4, 4);
          if (st.col === 0 && m.top + k === m.i && !st.bar) box(g, x - 3, y - 2, 16, 15, "#f8a038");
        }
      } else {
        for (let r = 0; r < ROWS; r++) {
          const n = list[m.top + r];
          if (n == null) break;
          fitText(s, card(n)[0], x0 + 3, 33 + 16 * r, 110, WHITE, SHADE);
          if (st.col === c && m.top + r === m.i && !st.bar) draw(g, "cursor-row", x0, 32 + 16 * r);
        }
      }
      // (Where you are in the column: the orange mark down its edge.)
      const pages = Math.max(1, list.length), at = list.length ? m.i / Math.max(1, list.length - 1) : 0;
      if ((c === 0 || st.opts.draft) && pages > (c === 0 && st.grid ? ROWS * GRID : ROWS)) { g.fillStyle = "#f86030"; g.fillRect(x0 + 113, 33 + Math.round(at * 70), 6, 8); }
    }
    // The card under the cursor.
    const n = current();
    if (n != null) {
      const c = card(n);
      g.filter = "hue-rotate(" + KIND_HUE[c[2]] + "deg)"; draw(g, "frame", 0, 112); g.filter = "none";
      art(g, n, 4, 124, 32, 32);
      const num = String(n).padStart(4, "0");
      for (let i = 0; i < 4; i++) draw(g, "digit-" + num[i], 48 + 8 * i, 120);
      for (let i = 0; i < c[5]; i++) draw(g, "star", 88 + 8 * i, 120);
      fitText(s, c[0], 48, 128, 188, WHITE, SHADE);
      const rar = st.opts.limited ? ArenaDraft.rarity(st.opts.limited,n,st.opts.draft && !st.review ? "pack" : null) : RARITY_NAME[(window.YUGIOH_RARITY || "")[n]];
      if (rar) s.text(rar, 237 - s.textWidth(rar, "small"), 118, rar === "Common" ? WHITE : YELLOW, SHADE, "small");
      draw(g, "in-trunk", 48, 144); draw(g, "in-deck", 48, 152);
      digits(g, st.opts.trunk[n] || 0, 72, 144, true); digits(g, inDeck(n), 72, 152, true);
      if (c[2] === "spell" || c[2] === "trap") {
        draw(g, "attr-" + (c[2] === "spell" ? 7 : 8), 80, 144);
        if (c[8]) draw(g, c[2] + "-" + c[8], 96, 144);
      } else {
        if (c[4]) draw(g, attrIcon(c[4]), 80, 144);
        if (c[3] && c[3] <= 21) draw(g, "type-" + c[3], 96, 144);
        draw(g, "atk", 120, 144); draw(g, "def", 120, 152);
        digits(g, c[6], 160, 144, true); digits(g, c[7], 160, 152, true);
      }
    }
    // (the screen's text, under the menus)
    g.drawImage(s.canvas(), 0, 0);
    // The bar's cursor and its label.
    if (st.bar) {
      const f = FILTERS[st.filter];
      box(g, f.x - 2, 15, f.w + 4, 16, "#f8d830");
      tooltip(top, g, f.name, f.x + f.w / 2, 33);
    }
    // The card's menu, and the sort menu.
    if (st.menu) {
      draw(g, "cmd-menu", 16, 64);
      // (INVENTORY, this game's own: a second slot below, the menu's own slot and edge copied along, a pack for its icon)
      if (st.opts.inventory) {
        const m = T("cmd-menu"), pk = image("assets/sprites/items/booster/red-eyes-pack.png");
        if (ready(m)) g.drawImage(m, 8, 24, 32, 32, 16 + 32, 64 + 24, 32, 32);
        if (ready(pk)) g.drawImage(pk, 4, 2, 24, 28, 50, 92, 20, 24);
      }
      // (and DECKS, a third: three cards' backs fanned for its icon)
      if (st.opts.decks) {
        const m = T("cmd-menu"), back = image("assets/yugioh/shop/card-back.png");
        if (ready(m)) g.drawImage(m, 8, 24, 32, 32, 16 + 56, 64 + 24, 32, 32);
        if (ready(back)) for (let k = 0; k < 3; k++) g.drawImage(back, 75 + 5 * k, 94 + k, 11, 16);
      }
      {
        const m = T("cmd-menu");
        if (ready(m)) g.drawImage(m, 8, 24, 32, 32, 96, 88, 32, 32);
        // Magnifying glass
        g.fillStyle = "#f8d830";
        for (let i = 0; i < 7; i++) g.fillRect(109 + i, 105 + i, 4, 4);
        g.fillStyle = "#e8f8ff"; g.fillRect(99, 97, 14, 10); g.fillRect(101, 95, 10, 14);
        g.fillStyle = "#4080c8"; g.fillRect(101, 99, 10, 6); g.fillRect(103, 97, 6, 10);
      }
      if (current() != null) {
        const m = T("cmd-menu");
        if (ready(m)) g.drawImage(m, 8, 24, 32, 32, 120, 88, 32, 32);
        // Open guidebook for card sources.
        g.fillStyle = "#183060"; g.fillRect(125, 98, 22, 15);
        g.fillStyle = "#fff4bf"; g.fillRect(126, 96, 9, 14); g.fillRect(137, 96, 9, 14);
        g.fillStyle = "#b08451";
        for (const x of [128,139]) for (const y of [99,102,105]) g.fillRect(x,y,5,1);
        g.fillStyle = "#e03840"; g.fillRect(138,96,3,7);
      }
      draw(g, "cmd-icons", 16, 64);
      const i = st.menu.i, [x, y] = i < 6 ? [24 + 24 * i, 68] : [24 + 24 * (i - 6), 92];
      box(g, x - 1, y - 1, 26, 26, "#f8d830"); box(g, x, y, 24, 24, "#b07818");
      const label = i === 0 && st.col === 1 ? "TO TRUNK" : COMMANDS[i];
      tooltip(top, g, label, x + 12, 50);
    }
    if (st.listMenu != null) {
      const items = listOptions(), height = 10 + 17 * items.length, y = Math.floor(((tally ? 128 : H) - height) / 2);
      g.fillStyle = "#c8a020"; g.fillRect(72, y, 96, height);
      g.fillStyle = BLUE_BOX; g.fillRect(73, y+1, 94, height-2);
      items.forEach((label, i) =>
        top.text(label, 85, y+4 + i * 17, i === st.listMenu ? YELLOW : WHITE, SHADE));
      top.text(">", 75, y+4 + st.listMenu * 17, YELLOW, SHADE);
      if (st.opts.draft) {
        const d = st.opts.draft;
        g.fillStyle = BLUE_BOX; g.fillRect(0, 128, W, 32);
        const low = st.deck.main.filter(ArenaDraft.starter).length;
        if (tally) {
          fitText(top, "Monsters "+tally.monsters+"   Spells "+tally.spells+"   Traps "+tally.traps, 5, 128, W-10, WHITE, SHADE);
          fitText(top, "Low-level monsters "+low+"   Fusion "+fus+"/20", 5, 144, W-10, YELLOW, SHADE);
        } else {
          top.text("Low-level monsters  " + low, 5, 128, WHITE, SHADE);
          fitText(top, d.last ? "Rival picked " + card(d.last)[0] : "You pick first", 5, 144, W-10, YELLOW, SHADE);
        }
      }
    }
    if (st.sortMenu) {
      draw(g, "sort-menu", 16, 64);
      // Extend the middle of the original nine-icon strip before drawing its end cap.
      const m = T("sort-menu");
      if (ready(m)) {
        for (let i = 9; i < SORTS.length; i++) g.drawImage(m, 16, 0, 16, 32, 16 + 16*i, 64, 16, 32);
        g.drawImage(m, 144, 0, 16, 32, 16 + 16*SORTS.length, 64, 16, 32);
      }
      for (let i = 0; i < SORTS.length; i++) sortIcon(g, i, 24 + 16 * i, 72);
      const x = 24 + 16 * st.sortMenu.i;
      box(g, x - 2, 70, 20, 20, "#f8d830");
      const selected = st.sortMenu.i;
      const order = descending(selected,willReverse(selected)) ? "DESC" : "ASC";
      tooltip(top, g, SORTS[selected].name + "  " + order, x + 8, 54);
    }
    if (st.inv && !st.message) {
      // (INV_ROWS at a time, from st.inv.top, with marks for more above and below)
      const rows = st.inv.rows, shown = Math.min(INV_ROWS, rows.length), h = 24 + 11 * shown;
      g.fillStyle = "#c8a020"; g.fillRect(16, 8, 208, h); g.fillStyle = BLUE_BOX; g.fillRect(17, 9, 206, h - 2);
      top.text("Inventory", 24, 10, YELLOW, SHADE);
      for (let r = 0; r < shown; r++) {
        const k = st.inv.top + r, row = rows[k], c = k === st.inv.i ? YELLOW : WHITE, y = 26 + 11 * r;
        const v = String(row.count), countX = 216 - top.textWidth(v, "small");
        fitText(top, row.label, 32, y, countX - 32 - 6, c, SHADE, "small");
        top.text(v, countX, y, c, SHADE, "small");
        if (k === st.inv.i) top.text("▶", 22, y, c, SHADE, "small");
      }
      g.fillStyle = YELLOW_CSS;
      if (st.inv.top > 0) g.fillRect(116, 12, 8, 2);
      if (st.inv.top + shown < rows.length) g.fillRect(116, 8 + h - 4, 8, 2);
    }
    if (st.deckList && !st.message) {
      const d = st.deckList, decks = st.opts.decks, h = 24 + 11 * DECK_ROWS;
      g.fillStyle = "#c8a020"; g.fillRect(16, 8, 208, h); g.fillStyle = BLUE_BOX; g.fillRect(17, 9, 206, h - 2);
      top.text("Decks", 24, 10, YELLOW, SHADE);
      top.text("Main/Fusion/Side", 216 - top.textWidth("Main/Fusion/Side", "small"), 12, WHITE, SHADE, "small");
      for (let r = 0; r < DECK_ROWS && d.top + r < decks.length; r++) {
        const k = d.top + r, dk = decks[k], c = k === d.i ? YELLOW : WHITE, y = 26 + 11 * r;
        const fus = dk.main.filter(isFusion).length, v = (dk.main.length - fus) + "/" + fus + "/" + dk.side.length;
        top.text(dk.name + (dk === st.deck ? " (in use)" : ""), 32, y, c, SHADE, "small");
        top.text(v, 216 - top.textWidth(v, "small"), y, c, SHADE, "small");
        if (k === d.i) top.text("▶", 22, y, c, SHADE, "small");
      }
    }
    if (st.message) {
      const ml = st.message.split("\n"), mh = 12 + 14 * ml.length;
      g.fillStyle = "#c8a020"; g.fillRect(16, 60, 208, mh); g.fillStyle = BLUE_BOX; g.fillRect(17, 61, 206, mh - 2);
      ml.forEach((l, i) => {
        const y = 64 + 14 * i;
        if (st.inv) fitText(top, l, 24, y, 192, WHITE, SHADE);
        else top.text(l, 24, y, WHITE, SHADE);
      });
    }
    finish(g, null, top);
  }
  function finish(g, s, top) {
    const off = g.canvas;
    if (s) g.drawImage(s.canvas(), 0, 0);
    g.drawImage(top.canvas(), 0, 0);
    out.imageSmoothingEnabled = false;
    out.clearRect(0, 0, W * 2, H * 2);
    out.drawImage(off, 0, 0, W * 2, H * 2);
  }
  // Keep the entire name in the card header, clear of the attribute and stars.
  function titleLines(s, name) {
    const width = text => s.textWidth(text, "small");
    if (width(name) <= 76) return [name];
    let lines = [name], best = Infinity;
    for (let i = 1; i < name.length - 1; i++) {
      if (name[i] !== " ") continue;
      const pair = [name.slice(0, i), name.slice(i + 1)];
      const widest = Math.max(...pair.map(width));
      if (widest < best) { best = widest; lines = pair; }
    }
    return lines;
  }
  function titleText(g, s, text, x, y, width, footer = false) {
    const font = footer && s.textWidth(text) <= width ? "normal" : "small";
    const size = s.textWidth(text, font);
    if (size <= width && [...text].every(ch => GBA_MENUS.charmap[ch] != null)) {
      s.text(text, footer ? x + Math.floor((width - size) / 2) : x, y,
        footer ? WHITE : [32,32,32], footer ? SHADE : [200,190,160], font);
      return;
    }
    // The bitmap font lacks some symbols and cannot condense extra-wide lines.
    g.save();
    g.fillStyle = footer ? "white" : "#171717";
    g.font = footer ? "bold 11px sans-serif" : "9px sans-serif";
    g.textAlign = footer ? "center" : "left";
    g.textBaseline = "alphabetic";
    g.fillText(text, footer ? x + width / 2 : x, y + 11, width);
    g.restore();
  }
  // START: the card itself, as the game shows it: its picture in its frame, and its text beside it.
  function paintDetail(g, s, n, token) {
    const c = token?.row || card(n), C = st.opts.cards;
    g.fillStyle = "#383838"; g.fillRect(0, 0, W, H);
    g.fillStyle = KIND_COLOUR[c[2]]; g.fillRect(4, 4, 104, 136);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(4, 138, 104, 2); g.fillRect(106, 4, 2, 136);
    const title = titleLines(s, c[0]);
    g.fillStyle = "#f0e8c8";
    if (title.length === 2) g.fillRect(8, 5, 96, 18);
    else g.fillRect(8, 8, 96, 14);
    g.fillStyle = "#202020"; g.fillRect(15, 33, 82, 82);
    if (!token || token.artNo) art(g, token?.artNo || n, 16, 34, 80, 80);
    else {
      for (const [radius, color] of [[32, "#e7cc80"], [28, "#644930"], [25, "#b88a4a"]]) {
        g.fillStyle = color;
        g.beginPath(); g.arc(56, 74, radius, 0, 2 * Math.PI); g.fill();
      }
      fitText(s, "TOKEN", 37, 68, 38, [255, 248, 210], [80, 48, 32], "small");
    }
    g.fillStyle = "#f0e8c8"; g.fillRect(8, 118, 96, 18);
    const attr = c[2] === "spell" ? 7 : c[2] === "trap" ? 8 : c[4];
    if (attr) draw(g, c[2] === "spell" || c[2] === "trap" ? "attr-" + attr : attrIcon(attr), 88, 7);
    // Right-align to the artwork unless the row needs the full 96px inner frame.
    const starLeft = c[5] > 10 ? 56 - 4 * c[5] : 96 - 8 * c[5];
    for (let i = 0; i < c[5]; i++) draw(g, "star", starLeft + 8 * i, 24);
    g.fillStyle = "#e8e8e8"; g.fillRect(112, 0, 128, 14);
    g.fillStyle = "#f8f040"; g.fillRect(112, 0, 128, 14);
    g.fillStyle = "#909090"; g.fillRect(0, 144, W, 16);
    const kind = c[2] === "spell" || c[2] === "trap" ? (C.icons[c[8]] ? C.icons[c[8]] + " " : "") + (c[2] === "spell" ? "Spell" : "Trap")
      : (C.types[c[3]] || "Monster") + (token ? "/Token" : c[2] === "normal" ? "" : "/" + c[2][0].toUpperCase() + c[2].slice(1));
    s.text(st.sources ? "Sources" : kind, 115, 0, [40, 40, 40], [200, 190, 60]);
    // (Its name small enough to fit its band, its stats, and its text wrapped beside it.)
    title.forEach((line, i) => titleText(g, s, line, 10, title.length === 1 ? 9 : 1 + 9 * i, 76));
    if (c[6] >= 0) s.text("ATK/" + c[6] + "  DEF/" + c[7], 12, 121, [32, 32, 32], [200, 190, 160], "small");
    const lines = [];
    if (st.sources) {
      const {packs, duelists} = st.sources;
      lines.push("Booster packs");
      for (const key of packs) lines.push(YUGIOH_SETS[key].name);
      if (!packs.length) lines.push("None");
      lines.push("Duel drops", ...(duelists.length ? duelists : ["None"]));
    } else for (const para of c[1].replace(/@\d/g, "").split("\n")) {
      let line = "";
      for (const w of para.split(" ")) {
        const next = line ? line + " " + w : w;
        if (line && s.textWidth(next, "small") > 124) { lines.push(line); line = w; } else line = next;
      }
      lines.push(line);
    }
    lines.slice(st.detailTop, st.detailTop + 11).forEach((l, i) => {
      const heading = st.sources && (l === "Booster packs" || l === "Duel drops");
      s.text(l, 114, 16 + 11 * i, heading ? YELLOW : WHITE, SHADE, "small");
    });
    titleText(g, s, c[0].toUpperCase(), 2, 145, 236, true);
    st.detailLines = lines.length;
  }
  function loop() { if (!st) return; raf = requestAnimationFrame(loop); }

  // ---------- Input ----------
  const se = (n) => { if (window.GameAudio && window.GameAudio.se) window.GameAudio.se(n || "se_select"); };
  async function say(text) {
    st.message = text; paint();
    await window.GbaMenus.keys((k) => (k === "a" || k === "b" ? k : undefined));
    st.message = null; paint();
  }
  function move(dy, dx) {
    const m = st.cur[st.col], list = column(st.col);
    if (st.col === 0 && st.grid) {
      if (dx) {
        const col = m.i % GRID;
        if (dx > 0 && (col === GRID - 1 || m.i === list.length - 1)) { if (st.opts.mode) return false; st.col = 1; return true; }
        if (dx < 0 && col === 0) return false;
        m.i += dx; clamp(); return true;
      }
      if (dy < 0 && m.i < GRID) { st.bar = true; return true; }
      if (m.i + dy * GRID >= 0 && m.i + dy * GRID < list.length) { m.i += dy * GRID; clamp(); return true; }
      return false;
    }
    if (dx) { if (!st.opts.mode && (dx > 0) === (st.col === 0)) { st.col = dx > 0 ? 1 : 0; clamp(); return true; } return false; }
    if (dy < 0 && m.i === 0) { st.bar = true; return true; }
    if (m.i + dy >= 0 && m.i + dy < list.length) { m.i += dy; clamp(); return true; }
    return false;
  }
  function showCard(n, sources = false) {
    st.detail = n;
    st.detailTop = 0;
    st.sources = sources ? KameGame.sources(n) : null;
  }
  async function command(i) {
    const n = current();
    if (i === 0 || i === 6) {
      if (n == null) return;
      if (st.col === 1 && i === 0) { remove(n); se(); clamp(); return; }
      const err = add(n, i === 6 ? "side" : "main");
      if (err) { se("se_failure"); await say(err); } else se();
      return;
    }
    if (i === 1) { st.bar = true; return; }
    if (i === 2) return sortMenu();
    if (i === 3) { st.grid = !st.grid; clamp(); return; }
    if (i === 4) { st.side = !st.side; st.cur[1] = { i: 0, top: 0 }; clamp(); return; }
    if (i === 5) return "exit";
    if (i === 7) return inventory();
    if (i === 8) return deckList();
    if (i === 9) return searchCards();
    if (i === 10) showCard(n, true);
  }
  async function searchCards() {
    paint();
    const form = document.createElement("form");
    form.className = "trunk-search";
    form.innerHTML = `<label>Search names and descriptions<input type="search" maxlength="100" autocomplete="off" spellcheck="false"></label>
      <button type="submit">Search</button><button type="reset">Clear</button><button type="button">Cancel</button>`;
    const input = form.querySelector("input");
    input.value = st.query || "";
    canvas.parentNode.append(form);
    const value = await new Promise(resolve => {
      form.onsubmit = e => { e.preventDefault(); resolve(input.value.trim()); };
      form.onreset = e => { e.preventDefault(); resolve(""); };
      form.querySelector('[type="button"]').onclick = () => resolve(null);
      form.onkeydown = e => {
        e.stopPropagation();
        if (e.isComposing) return;
        if (e.key === "Enter" && e.target === input) { e.preventDefault(); resolve(input.value.trim()); }
        if (e.key === "Escape" || (!e.isTrusted && e.key === "x")) { e.preventDefault(); resolve(null); }
      };
      input.focus(); input.select();
    });
    form.remove();
    if (value == null) return;
    st.query = value;
    st.matches = null;
    if (value) {
      const normalize = text => String(text || "").replace(/@\d/g, "").replace(/\s+/g, " ").toLowerCase();
      const term = normalize(value);
      st.matches = new Set();
      st.opts.cards.cards.forEach((c,n) => {
        if (c && (normalize(c[0]).includes(term) || normalize(c[1]).includes(term))) st.matches.add(n);
      });
    }
    st.col = 0;
    st.cur = [{i:0,top:0},{i:0,top:0}];
    clamp();
  }
  async function sortMenu() {
    st.sortMenu = { i: st.sort }; paint();
    const k = await window.GbaMenus.keys((key) => {
      if (key === "left" || key === "right") { st.sortMenu.i = (st.sortMenu.i + (key === "left" ? SORTS.length - 1 : 1)) % SORTS.length; se(); paint(); return undefined; }
      return key === "a" || key === "b" ? key : undefined;
    });
    se();
    if (k === "a") {
      const chosen = st.sortMenu.i;
      st.reverse = willReverse(chosen);
      st.sort = chosen;
      if (st.review) {
        st.review.picker.picksSort = st.picksSort = chosen;
        st.review.picker.picksReverse = st.picksReverse = st.reverse;
      }
      st.cur = [{i:0,top:0},{i:0,top:0}];
    }
    st.sortMenu = null; clamp(); paint();
  }
  // DECKS (this game's own): your deck slots (opts.decks: [{ name, main, side }]), DECK_ROWS at a time; A on one
  // builds it from here on, and it's the one you duel with (opts.selectDeck(i)).
  const DECK_ROWS = 10;
  async function deckList() {
    const decks = st.opts.decks, d = st.deckList = { i: Math.max(0, decks.indexOf(st.deck)), top: 0 };
    const scroll = () => { d.top = Math.max(0, Math.min(d.top, d.i, decks.length - DECK_ROWS)); if (d.i >= d.top + DECK_ROWS) d.top = d.i - DECK_ROWS + 1; };
    scroll(); paint();
    const k = await window.GbaMenus.keys((key) => {
      if (key === "up" || key === "down") { d.i = (d.i + (key === "up" ? decks.length - 1 : 1)) % decks.length; scroll(); se(); paint(); return undefined; }
      if (key === "left" || key === "right") { d.i = Math.max(0, Math.min(decks.length - 1, d.i + (key === "left" ? -DECK_ROWS : DECK_ROWS))); scroll(); se(); paint(); return undefined; }
      return key === "a" || key === "b" ? key : undefined;
    });
    se();
    st.deckList = null;
    if (k === "a") { st.deck = decks[d.i]; st.side = false; st.cur[1] = { i: 0, top: 0 }; if (st.opts.selectDeck) st.opts.selectDeck(d.i); }
    clamp(); paint();
  }
  // Inventory includes unopened packs, DP, and Pack Tokens.
  const INV_ROWS = 11, YELLOW_CSS = "#f8d830";
  // (how many: left and right one more or less, up and down ten; null for B)
  async function howMany(most, text) {
    let n = 1;
    const ask = () => { st.message = text(n) + "   \u25c0 " + n + " \u25b6\nA: Yes   B: Cancel"; paint(); };
    ask();
    let lastStep = 0;
    const yes = (await window.GbaMenus.keys((key, e) => {
      if (key === "left" || key === "right" || key === "up" || key === "down") {
        // (held: a step at most every 70ms, as the Card Shop's count)
        const now = performance.now();
        if (e && e.repeat && now - lastStep < 70) return undefined;
        lastStep = now;
        const step = key === "up" || key === "down" ? 10 : 1;
        n = Math.max(1, Math.min(most, n + (key === "left" || key === "down" ? -step : step))); se(); ask(); return undefined;
      }
      return key === "a" || key === "b" ? key : undefined;
    })) === "a";
    st.message = null; paint();
    return yes ? n : null;
  }
  async function inventory() {
    let i = 0, top = 0;
    for (;;) {
      const rows = st.opts.inventory();
      i = Math.max(0, Math.min(i, rows.length - 1));
      const scroll = () => { top = Math.max(0, Math.min(top, i, rows.length - INV_ROWS)); if (i >= top + INV_ROWS) top = i - INV_ROWS + 1; };
      scroll(); st.inv = { rows, i, top }; paint();
      const k = await window.GbaMenus.keys((key) => {
        if (key === "up" || key === "down") { i = (i + (key === "up" ? rows.length - 1 : 1)) % rows.length; scroll(); st.inv.i = i; st.inv.top = top; se(); paint(); return undefined; }
        return key === "a" || key === "b" ? key : undefined;
      });
      if (k === "b") { se(); st.inv = null; return; }
      const row = rows[i];
      if (row.pack && row.count) {
        se();
        const n = await howMany(Math.min(99,row.count), () => row.label + "\nOpen how many?");
        if (n) { await st.opts.openPack(row.pack, n); clamp(); }
        continue;
      }
      se("se_failure");
    }
  }
  async function open(opts) {
    const deck = opts.decks ? opts.decks[opts.slot || 0] : opts.deck;
    deck.main = deck.main || []; deck.side = deck.side || [];
    st = { opts, deck, col: 0, cur: [{ i: 0, top: 0 }, { i: 0, top: 0 }], filter: 0, sort: 0, bar: false, grid: false, side: false,
      menu: null, sortMenu: null, deckList: null, message: null, detail: null, detailTop: 0 };
    const view = opts.draft?.pickView;
    if (view) {
      st.sort = SORTS[view.sort] ? view.sort : 0;
      st.reverse = !!view.reverse; st.picksReverse = !!view.picksReverse;
      if (SORTS[view.picksSort]) st.picksSort = view.picksSort;
      st.grid = !!view.grid;
      // Never hide the entire next pack behind a filter from the last pick.
      if (FILTERS[view.filter] && counts(0)[view.filter]) st.filter = view.filter;
    }
    clamp();
    canvas.classList.remove("hidden");
    paint();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    for (;;) {
      const key = await window.GbaMenus.keys((k) => {
        if (st.detail != null) {
          if (k === "up" || k === "down") { st.detailTop = Math.max(0, Math.min((st.detailLines || 0) - 11, st.detailTop + (k === "up" ? -1 : 1))); paint(); return undefined; }
          return k === "a" || k === "b" || k === "start" ? "close-detail" : undefined;
        }
        if (st.bar) {
          if (k === "left" || k === "right") { st.filter = (st.filter + (k === "left" ? FILTERS.length - 1 : 1)) % FILTERS.length; st.cur[0].i = st.cur[1].i = 0; clamp(); se(); paint(); return undefined; }
          if (k === "down" || k === "a" || k === "b") { st.bar = false; se(); paint(); return undefined; }
          return undefined;
        }
        if (st.listMenu != null) {
          const items = listOptions();
          if (k === "up" || k === "down") st.listMenu = (st.listMenu + (k === "up" ? -1 : 1) + items.length) % items.length;
          else if (k === "a" || k === "b") {
            const item = items[st.listMenu];
            st.listMenu = null;
            if (k === "a") {
              if (item === "Search") return "search";
              if (item === "Sort") return "sort";
              if (item === "Back to pack") return "grid";
              if (item === "Pause draft") return "pause";
              if (item === "Filter") st.bar = true;
              else if (item === "Change view") { st.grid = !st.grid; clamp(); }
              else if (current() != null) showCard(current(), item === "Sources");
            }
          } else return undefined;
          se(); paint(); return undefined;
        }
        if (st.menu) {
          if (st.menu.i >= 6) {
            const r = row2(), j = r.indexOf(st.menu.i) + (k === "left" ? -1 : 1);
            if ((k === "left" || k === "right") && j >= 0 && j < r.length) { st.menu.i = r[j]; se(); paint(); return undefined; }
            if (k === "up") { st.menu.i -= 6; se(); paint(); return undefined; }
            if (k === "left" || k === "right") return undefined;
          }
          if (k === "left" || k === "right") { st.menu.i = (st.menu.i + (k === "left" ? 5 : 1)) % 6; se(); paint(); return undefined; }
          if (k === "down" && row2().includes(st.menu.i + 6)) { st.menu.i += 6; se(); paint(); return undefined; }
          if (k === "a") return "command";
          if (k === "b") { st.menu = null; paint(); return undefined; }
          return undefined;
        }
        if (st.review && (k === "left" || k === "b")) {
          st = st.review.picker; se(); paint(); return undefined;
        }
        if (st.review && k === "a") {
          if (current() != null) { showCard(current()); se(); paint(); }
          return undefined;
        }
        if (opts.draft && !st.review && k === "right" &&
            (!st.grid || st.cur[0].i % GRID === GRID-1 || st.cur[0].i+1 >= column(0).length)) {
          viewPicks(); se(); paint(); return undefined;
        }
        if (k === "up" || k === "down" || k === "left" || k === "right") {
          if (move(k === "up" ? -1 : k === "down" ? 1 : 0, k === "left" ? -1 : k === "right" ? 1 : 0)) { se(); paint(); }
          return undefined;
        }
        if (opts.draft && k === "b") { st.listMenu = 0; se(); paint(); return undefined; }
        if (opts.draft && k === "l") { st.bar = true; se(); paint(); return undefined; }
        if (st.opts.mode === "list" && k === "a") { st.listMenu = 0; se(); paint(); return undefined; }
        if (st.opts.mode && (k === "a" || k === "b")) return k === "a" ? (current() != null ? "pick" : undefined) : "leave";
        if (st.opts.mode && (k === "select" || k === "r")) return "sort";
        if (st.opts.mode && k === "l") return undefined;
        if (k === "b") { st.bar = true; se(); paint(); return undefined; }
        if (k === "a") { st.menu = { i: 0 }; se(); paint(); return undefined; }
        if (k === "start" && current() != null) { showCard(current()); se(); paint(); return undefined; }
        return undefined;
      }, { shoulders: true });
      if (key === "close-detail") { st.detail = st.sources = null; paint(); continue; }
      if (key === "search") { await searchCards(); paint(); continue; }
      if (key === "sort") { se(); await sortMenu(); continue; }
      if (opts.draft && (key==="pick" || key==="pause" || key==="grid")) {
        opts.draft.pickView = {sort:st.sort, filter:st.filter, grid:st.grid};
        if (st.reverse) opts.draft.pickView.reverse = true;
        if (st.picksReverse) opts.draft.pickView.picksReverse = true;
        if (st.picksSort != null) opts.draft.pickView.picksSort = st.picksSort;
        const result = key==="pick" ? current() : key;
        se(); close(); return result;
      }
      if (key === "leave") { se(); const d = st.deck; close(); return d; }
      if (key === "pick") {
        const a = opts.action(current());
        if (a.error) { se("se_failure"); await say(a.error); continue; }
        se();
        // (several copies at once: how many, then a.run(n))
        if (a.most > 1) {
          const n = await howMany(a.most, a.many);
          if (n) { const msg = a.run(n); clamp(); se(); if (msg) await say(msg); }
          paint();
          continue;
        }
        st.message = a.ask + "\nA: Yes   B: No"; paint();
        const yes = (await window.GbaMenus.keys((k) => (k === "a" || k === "b" ? k : undefined))) === "a";
        st.message = null;
        if (yes) { const msg = a.run(); clamp(); se(); if (msg) await say(msg); }
        paint();
        continue;
      }
      if (key === "command") {
        const i = st.menu.i; st.menu = null;
        const r = await command(i);
        if (r === "exit") { const d = st.deck; close(); return d; }
        paint();
        continue;
      }
      if (key === "r" || key === "l") {
        const n = current();
        if (n == null) continue;
        if (key === "l") { if (remove(n)) se(); }
        else { const err = add(n, st.side ? "side" : "main"); if (err) { se("se_failure"); await say(err); } else se(); }
        clamp(); paint();
      }
    }
  }
  function close() {
    st = null;
    cancelAnimationFrame(raf);
    canvas.classList.add("hidden");
  }
  // (The card itself, for another screen (DuelScreen's START): drawn as here, from line `topLine` of its text; how many lines it has.)
  function detail(g, s, n, cards, topLine, token) {
    const saved = st;
    st = { opts: { cards }, detailTop: topLine || 0 };
    try { paintDetail(g, s, n, token); return st.detailLines; } finally { st = saved; }
  }
  window.TrunkScreen = { open, close, detail, fitText, attrIcon };
})();

// ---------- The duel screen: Yu-Gi-Oh! GX Duel Academy's ----------
//
// A duel of Duel Monsters (game/table-players.js's DuelMonsters: The Eternal Duelist Soul's rules, its cards'
// effects and its computer duelist), on GX Duel Academy's field, its graphics from that cartridge
// (assets/yugioh/duel/, tools/build-gx-trunk.py): the floor and the zones in perspective with the academy's mat
// between them, your life points at the bottom left and your opponent's at the top, the phases down the left
// with the turn's count, the piles' counts at the right, your hand along the bottom (the card under the cursor
// raised) and the backs of your opponent's along the top, and the card under the cursor along the bottom line
// (its name, attribute, type, level and ATK/DEF). The cards on the field are drawn as the game draws them: a
// card's shape in its zone, in its kind's colours (face up), or its back (face down), lying sideways in Defense
// Position.
//
// The controls are the game's: the hand cursor moves over your hand and both sides of the field; A on a card
// opens its menu (Summon, Set, Activate, Flip Summon, the change of position, its effect, Detail Screen), on a
// Graveyard its cards; START opens the phases' menu (in Main Phase 1: Battle Phase, Main Phase 2 or End Turn,
// straight to the End Phase; in the Battle Phase, Main Phase 2 or End Turn), and a tap on a phase down the left
// (BP, M2, EP) goes there; over a card, B or START shows the card itself. In the Battle Phase, A on a monster that can attack, then on its target.
// The questions the cards' effects ask come up as menus, or as the cursor over the zones to pick.
//
//   const result = await DuelScreen.open({
//     cards,   // window.YUGIOH_CARDS
//     deck,    // your deck: [cardNumber, ...] (its main deck and Fusion Deck)
//     foe,     // { name, deck: [cardNumber, ...] }: the computer duelist (DuelMonsters.ai)
//     you,     // your name
//     floor,   // "gym" (the default: the Gym's boards) or "red" (the tutorial's)
//   });        // -> { winner: 0 (you), 1 or -1 (a draw), reason }
(function () {
  "use strict";
  const W = 240, H = 160;
  const canvas = document.createElement("canvas");
  canvas.className = "party-menu hidden";
  canvas.width = W * 2; canvas.height = H * 2;
  const overlayEl = document.getElementById("overlay");
  overlayEl.parentNode.insertBefore(canvas, overlayEl);
  const out = canvas.getContext("2d");
  out.imageSmoothingEnabled = false;
  // (The phases down the left are buttons too: on your turn, a tap on BP, M2 or EP goes there, as START's menu
  // would: Main Phase 1 to the Battle Phase, Main Phase 2 or the turn's end; the Battle Phase to Main Phase 2 or the
  // end. The tap is a START press, with the phase it chose.)
  canvas.addEventListener("click", (e) => {
    if (!st || !st.cursorOn) return;
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    if (x >= 16 || y < 48 || y >= 96) return;
    const want = { bp: "Battle Phase", m2: "Main Phase 2", ep: "End Turn" }[["dp", "sp", "m1", "bp", "m2", "ep"][Math.floor((y - 48) / 8)]];
    if (!want) return;
    st.phaseClick = want;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Start", bubbles: true }));
  });
  const images = {};
  function image(url) {
    if (!images[url]) { const img = new Image(); img.src = url; img.onload = () => st && paint(); images[url] = img; }
    return images[url];
  }
  const ready = (img) => img && img.complete && img.naturalWidth;
  const P = (n) => image("assets/yugioh/duel/" + n + ".png");
  const TR = (n) => image("assets/yugioh/trunk/" + n + ".png");
  const WHITE = [255, 255, 255], SHADE = [40, 40, 48], NAME_BLUE = [24, 56, 240], NAME_SHADE = [184, 192, 248];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const se = (n) => { if (window.GameAudio && window.GameAudio.se) window.GameAudio.se(n || "se_select"); };

  // Keep the field at 240x160. Paint the extra 32 lines separately so the
  // screen band doesn't stretch the opponent's LP digits and hand upwards.
  const phases = { draw: "Draw Phase", standby: "Standby Phase", main1: "Main Phase 1",
    battle: "Battle Phase", main2: "Main Phase 2", end: "End Phase" };
  canvas.bandPaint = g => {
    if (!st) return false;
    const d = st.duel, list = st.list;
    let title = d.players[d.turnPlayer].name;
    let right = phases[d.phase] || "Turn " + (d.turn + 1);
    let hint = d.turnPlayer ? "Opponent's turn" : d.opts.controllers[0].ai ? "Partner's turn" : "A  Action     B  Detail     START  Phases";
    if (st.detail != null) {
      title = selectedCard(st.detail)[0];
      right = "";
      hint = "Up/Down  Scroll     B  Back";
    } else if (list) {
      title = list.title;
      right = list.cards.length ? (list.i + 1) + " / " + list.cards.length : "";
      hint = !list.cards.length ? "B  Back" : list.chosen ?
        (list.hidden ? "A  Choose" : "A  Choose     START  Detail") : "A or START  Detail     B  Back";
      if (list.cancel) hint = list.canFinish ? "A  Toggle    B  Cancel    START  Done" : "A  Choose    B  Cancel    START  Detail";
    } else if (st.pick?.canFinish) {
      hint = "A  Toggle    B  Cancel    START  Done";
    } else if (st.menu || st.pick) {
      hint = st.pick?.cancel ? "A  Choose    B  Cancel    START  Detail" :
        st.pick ? "A  Choose     START  Detail" : st.menu?.cancel ? "A  Choose    B  Cancel" : "A  Choose";
    } else if (st.cursorOn && here()?.k === "grave") {
      hint = "A  Browse Graveyard     B  Top card";
    }
    if (st.opts.circuitRelics) {
      const count = st.opts.circuitRelics.length;
      right = (st.waiting ? "SELECT " : "") + "Relics " + count + (right ? "   " + right : "");
    }
    const s = window.GbaMenus.Surface(32);
    s.fill(0, 0, W, 32, [16, 24, 56]);
    s.fill(0, 0, W, 15, [32, 56, 104]);
    s.fill(0, 30, W, 2, [224, 176, 64]);
    const x = W - 6 - s.textWidth(right, "small");
    window.TrunkScreen.fitText(s, title, 6, 0, x - 10, WHITE, SHADE);
    s.text(right, x, 1, [248, 216, 96], SHADE, "small");
    window.TrunkScreen.fitText(s, hint, 6, 15, W - 12, [200, 224, 248], SHADE, "small");
    g.drawImage(s.canvas(), 0, 0);
  };

  // ---------- The field ----------
  // Its zones, where GX Duel Academy's grid has them (each a quad: its top left, top right, bottom right and
  // bottom left corners). Your monsters' row and your Spells' and Traps' along the bottom of the mat, your
  // opponent's along its top (theirs from their side: their first zone at your right); the piles at the corners
  // (your deck at the bottom right, your Fusion Deck at the bottom left, theirs opposite), the Graveyards and the
  // Field Spells' zones beside the monsters' rows.
  const {row,quad,at,centre,shape} = window.DuelMat;
  const FIELD = [
    { mon: row(65, 84, [54, 78, 105, 134, 161, 185], [48, 75, 104, 135, 164, 191]), st: row(88, 111, [46, 73, 103, 136, 166, 193], [40, 69, 102, 137, 170, 199]),
      field: quad(30, 47, 65, 23, 41, 84), grave: quad(192, 209, 65, 198, 216, 84), banished: quad(214, 229, 65, 221, 238, 84),
      deck: quad(200, 219, 90, 207, 227, 111), fusion: quad(20, 39, 90, 12, 32, 111), pile: { deck: ["pile-right", 200, 88], fusion: ["pile-left", 8, 88] } },
    { mon: row(42, 57, [59, 82, 107, 132, 157, 180], [55, 79, 106, 133, 160, 184]).reverse(), st: row(27, 38, [63, 85, 109, 130, 154, 176], [60, 83, 108, 131, 156, 179]).reverse(),
      field: quad(185, 200, 42, 190, 206, 57), grave: quad(39, 54, 42, 33, 49, 57), banished: quad(20, 33, 42, 12, 27, 57),
      deck: quad(46, 60, 27, 42, 56, 38), fusion: quad(179, 193, 27, 183, 197, 38), pile: { deck: ["pile-opp-left", 40, 24], fusion: ["pile-opp-right", 176, 24] } }
  ];
  // The kinds' colours, the hand's cards' (their palettes' last four: dark to light), and the backs'.
  const COLOURS = { normal: ["#847b18", "#a5a539", "#cece5a", "#f7f77b"], effect: ["#ad5a00", "#de8c10", "#ffa521", "#ffce7b"], fusion: ["#6b009c", "#9431bd", "#bd63de", "#e79cff"],
    ritual: ["#426bd6", "#2984e7", "#109cef", "#00bdff"], spell: ["#007b29", "#00a54a", "#00d66b", "#00ff94"], trap: ["#940073", "#bd318c", "#ef63ad", "#ff9cef"] };
  const BACK = ["#5a2100", "#944a08", "#ce7310", "#ffa500"];
  // A card on the field: upright in Attack Position (and a Spell or Trap), sideways in Defense; its edge below it.
  function fieldCard(g, q, no, faceUp, defense) {
    const [u0, u1, v0, v1] = defense ? [0.08, 0.92, 0.2, 0.8] : [0.24, 0.76, 0.06, 0.94];
    const c = faceUp ? COLOURS[kindOf(no)] : BACK, du = u1 - u0, dv = v1 - v0;
    shape(g, q, u0, u1, v0, v1, "#848484", 1);
    shape(g, q, u0, u1, v0, v1, c[0]);
    shape(g, q, u0 + du * 0.06, u1 - du * 0.06, v0 + dv * 0.06, v1 - dv * 0.06, c[2]);
    if (faceUp) {
      // (its picture's window, dark, edged light)
      const [a0, a1, b0, b1] = defense ? [0.3, 0.7, 0.18, 0.82] : [0.2, 0.8, 0.18, 0.62];
      const iu0 = u0 + du * a0, iu1 = u0 + du * a1, iv0 = v0 + dv * b0, iv1 = v0 + dv * b1;
      shape(g, q, iu0, iu1, iv0, iv1, "#c6c6c6");
      shape(g, q, iu0 + (iu1 - iu0) * 0.12, iu1 - (iu1 - iu0) * 0.12, iv0 + (iv1 - iv0) * 0.12, iv1 - (iv1 - iv0) * 0.12, "#000000");
    } else {
      shape(g, q, u0 + du * 0.25, u1 - du * 0.25, v0 + dv * 0.25, v1 - dv * 0.25, c[0]);
      shape(g, q, u0 + du * 0.38, u1 - du * 0.38, v0 + dv * 0.38, v1 - dv * 0.38, "#000000");
    }
  }
  function outline(g, q, colour) {
    g.beginPath();
    q.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x + 0.5, y + 0.5));
    g.closePath(); g.strokeStyle = colour; g.lineWidth = 1; g.stroke();
  }

  let st = null, timer = 0;
  const DMon = () => window.DuelMonsters;
  // Ordinary tokens share number zero. Resolve the selected zone, never a
  // global card entry, so two tokens can have different names and stats.
  function selectedCard(no) {
    if (no !== 0) return cardOf(no);
    const z = st.infoZone, token = z?.card.token;
    if (!token) return null;
    const v = st.duel.stats(z);
    return [token.name, "This Token disappears when it leaves the field.",
      "normal", v.type, v.attribute, v.level, st.duel.atkOf(z), st.duel.defOf(z)];
  }
  const cardOf = (no) => st.opts.cards.cards[no];
  const kindOf = (no) => (cardOf(no) || [])[2] || "normal";
  const isMonster = (no) => ["normal", "effect", "fusion", "ritual"].includes(kindOf(no));

  // ---------- The cursor's places ----------
  // Its rows, bottom to top: your hand, your Spells and Traps (with your piles), your monsters (with your Field
  // Spell's zone and your Graveyard), your opponent's monsters and their Spells and Traps.
  function places() {
    const d = st.duel, rows = [];
    const hand = d.players[0].hand;
    rows.push(hand.map((c, i) => ({ hand: i, card: c, x: handX(i, hand.length) + 12, y: 132 })));
    for (const [p, list] of [[0, [["fusion"], ["st", 0], ["st", 1], ["st", 2], ["st", 3], ["st", 4], ["deck"]]],
      [0, [["field"], ["mon", 0], ["mon", 1], ["mon", 2], ["mon", 3], ["mon", 4], ["grave"], ["banished"]]],
      [1, [["banished"], ["grave"], ["mon", 4], ["mon", 3], ["mon", 2], ["mon", 1], ["mon", 0], ["field"]]],
      [1, [["deck"], ["st", 4], ["st", 3], ["st", 2], ["st", 1], ["st", 0], ["fusion"]]]]) {
      rows.push(list.map(([k, i]) => {
        const F = FIELD[p], q = k === "mon" ? F.mon[i] : k === "st" ? F.st[i] : F[k], [x, y] = centre(q);
        const zone = k === "mon" ? d.players[p].zones[i] : k === "st" ? d.players[p].zones[5 + i] : k === "field" ? d.players[p].zones[10] : null;
        return { p, k, i: k === "mon" ? i : k === "st" ? 5 + i : k === "field" ? 10 : null, q, zone, x, y };
      }));
    }
    return rows;
  }
  const handX = (i, n) => { const step = n > 1 ? Math.min(20, Math.floor(124 / (n - 1))) : 20; return Math.round(120 - ((n - 1) * step + 24) / 2) + i * step; };
  function here() { const rows = places(), r = rows[st.cur.r] || []; return r[Math.min(st.cur.i, r.length - 1)] || null; }
  function moveCursor(k) {
    const rows = places();
    if (k === "left" || k === "right") {
      const r = rows[st.cur.r]; if (!r.length) return false;
      const i = Math.max(0, Math.min(r.length - 1, Math.min(st.cur.i, r.length - 1) + (k === "left" ? -1 : 1)));
      if (i === st.cur.i) return false;
      st.cur.i = i; return true;
    }
    const h = here(), x = h ? h.x : 120;
    let r = st.cur.r;
    do { r += k === "up" ? 1 : -1; } while (r >= 0 && r < rows.length && !rows[r].length);
    if (r < 0 || r >= rows.length) return false;
    let best = 0;
    rows[r].forEach((e, i) => { if (Math.abs(e.x - x) < Math.abs(rows[r][best].x - x)) best = i; });
    st.cur = { r, i: best };
    return true;
  }
  // (The card a place shows, if you may see it.)
  function seen(e) {
    if (!e) return null;
    const d = st.duel, pl = d.players[e.p == null ? 0 : e.p];
    if (e.hand != null) return e.card;
    if (e.zone) return e.zone.faceUp || e.p === 0 ? e.zone.card : null;
    if (e.k === "deck" && e.p===0 && d.skills?.has(0,"aroma")) return pl.deck[0] || null;
    if (e.k === "grave") return pl.grave[pl.grave.length - 1] || null;
    if (e.k === "banished") return pl.banished.slice().reverse().find(c=>!c.faceDown) || null;
    return null;
  }

  // ---------- Drawing ----------
  function draw(g, name, x, y) { const im = P(name); if (ready(im)) g.drawImage(im, x, y); }
  function drawT(g, name, x, y) { const im = TR(name); if (ready(im)) g.drawImage(im, x, y); }
  function art(g, n, x, y, w, h) {
    window.YUGIOH_CARDS.drawArt(g, image, n, x, y, w, h);
  }
  function box(g, s, lines, y) {
    const w = Math.max(...lines.map((l) => s.textWidth(l))) + 16, h = lines.length * 14 + 6, x = Math.round((W - w) / 2);
    g.fillStyle = "#c8a020"; g.fillRect(x, y, w, h); g.fillStyle = "#2830a8"; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    lines.forEach((l, i) => s.text(l, x + 8, y + 3 + 14 * i, WHITE, SHADE));
  }
  const BAR_TEXT = { pink: [255, 156, 239], blue: [0, 189, 255], green: [0, 255, 148], grey: [255, 255, 255] };
  function barColour(label) {
    if (/^(Summon|Special|Flip Summon|Attack|Battle Phase|Yes)/.test(label)) return "pink";
    if (/^(Set|Attack Position|Defense Position|Main Phase 2|End Turn|End Battle)/.test(label)) return "blue";
    if (/^(Activate|Use|Detail|Look)/.test(label)) return "green";
    return "grey";
  }
  // (A menu of the game's bars, its top left at x, y: the chosen one lit in its colour.)
  function bars(g, s, m) {
    const n = m.labels.length, x = Math.max(0, Math.min(W - 96, m.x)), y = Math.max(0, Math.min(144 - 16 * Math.min(n, 7), m.y));
    const top = Math.max(0, Math.min(m.i - 3, n - 7));
    m.labels.slice(top, top + 7).forEach((label, k) => {
      const i = top + k, col = barColour(label), lit = i === m.i;
      draw(g, lit && col !== "grey" ? "bar-" + col : "bar", x, y + 16 * k);
      if (lit && col === "grey") { g.fillStyle = "rgba(248,216,48,0.45)"; g.fillRect(x + 4, y + 16 * k + 3, 88, 10); }
      let t = label;
      while (t && s.textWidth(t, "small") > 84) t = t.slice(0, -1);
      s.text(t, x + 7, y + 16 * k + 2, lit ? WHITE : BAR_TEXT[col], lit ? SHADE : [40, 40, 40], "small");
    });
    if (n > 7) { g.fillStyle = "#f8d830"; if (top > 0) g.fillRect(x + 44, y - 3, 8, 2); if (top + 7 < n) g.fillRect(x + 44, y + 113, 8, 2); }
  }
  function info(g, s, no) {
    draw(g, "info", 0, 145);
    const c = selectedCard(no);
    if (!c) return;
    const faceUp = st.infoZone?.faceUp && st.infoZone.card.no === no;
    const stars = faceUp ? st.infoZone.counters?.life : null;
    const monster = c[2] !== "spell" && c[2] !== "trap";
    const level = monster ? String(Math.max(0, faceUp ? st.duel.stats(st.infoZone).level : c[5])) : "";
    // Keep the ATK/DEF columns fixed and reserve one 8px tile per level digit.
    const shift = 8 * Math.max(0, level.length - 1);
    window.TrunkScreen.fitText(s, c[0], 2, 145, (stars == null ? 148 : 105) - shift, NAME_BLUE, NAME_SHADE);
    if (stars != null) s.text("Life " + stars, 110 - shift, 147, NAME_BLUE, NAME_SHADE, "small");
    if (!monster) {
      drawT(g, "attr-" + (c[2] === "spell" ? 7 : 8), 152, 144);
      if (c[8]) drawT(g, c[2] + "-" + c[8], 168, 144);
      return;
    }
    if (c[4]) drawT(g, window.TrunkScreen.attrIcon(c[4]), 152 - shift, 144);
    if (c[3] && c[3] <= 21) drawT(g, "type-" + c[3], 168 - shift, 144);
    draw(g, "star", 184 - shift / 2, 144);
    for (let i = 0; i < level.length; i++) draw(g, "stat-" + level[i], 184 - shift + 8 * i, 152);
    draw(g, "atk", 192, 144); draw(g, "def", 192, 152);
    const z = st.infoZone;
    const atk = z && z.card.no === no && z.faceUp ? st.duel.atkOf(z) : c[6], def = z && z.card.no === no && z.faceUp ? st.duel.defOf(z) : c[7];
    for (const [v, y] of [[atk, 144], [def, 152]]) { const t = String(Math.max(0, v)); for (let i = 0; i < t.length; i++) draw(g, "stat-" + t[i], 240 - 8 * (t.length - i), y); }
  }
  function lpDigits(g, v, y) { const t = String(Math.max(0, Math.round(v))).padStart(5, "0").slice(-5); for (let i = 0; i < 5; i++) draw(g, "lp-" + t[i], 8 + 8 * i, y); }
  function counter(g, v, y) { draw(g, "count-top", 208, y); const t = String(v).padStart(3, "0"); for (let i = 0; i < 3; i++) draw(g, "count-" + t[i], 221 + 5 * i, y + 4); }

  function paint() {
    if (!st) return;
    const s = window.GbaMenus.Surface(), top = window.GbaMenus.Surface();
    const off = paint.c || (paint.c = Object.assign(document.createElement("canvas"), { width: W, height: H }));
    const g = off.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    if (st.detail != null) {
      st.detailLines = window.TrunkScreen.detail(g, s, st.detail, st.opts.cards, st.detailTop,
        st.detail === 0 ? { row: selectedCard(0), artNo: st.infoZone.card.token.artNo } : null);
      return finish(g, s, top);
    }
    const d = st.duel;
    draw(g, "floor-" + (st.opts.floor || "gym"), 0, 0); draw(g, "grid", 0, 0);
    // The piles, the Graveyards' and the removed cards' tops, and the cards in the zones.
    for (const p of [0, 1]) {
      const F = FIELD[p], pl = d.players[p];
      if (pl.deck.length) draw(g, F.pile.deck[0], F.pile.deck[1], F.pile.deck[2]);
      if (pl.fusion.length) draw(g, F.pile.fusion[0], F.pile.fusion[1], F.pile.fusion[2]);
      for (const k of ["grave", "banished"]) { const c = pl[k][pl[k].length - 1]; if (c) fieldCard(g, F[k], c.no, !c.faceDown, false); }
      for (let i = 0; i < 11; i++) {
        if (i < 5 && pl.terrain?.[i]) outline(g, F.mon[i], "#e9ae53");
        const z = pl.zones[i];
        if (!z) continue;
        const q = i < 5 ? F.mon[i] : i < 10 ? F.st[i - 5] : F.field;
        if (st.flash && st.flash.zone === z && st.blink) continue;
        fieldCard(g, q, z.card.no, z.faceUp, i < 5 && z.defense);
      }
    }
    // (the zones to pick from, blinking; the attack's line)
    if (st.pick) st.pick.list.forEach((e, k) => {
      if (k === st.pick.at) { outline(g, e.q.map(([x, y], j) => [x + (j === 0 || j === 3 ? -1 : 1), y + (j < 2 ? -1 : 1)]), "#f86030"); outline(g, e.q, "#f86030"); }
      else if (st.blink || e.chosen) outline(g, e.q, e.chosen ? "#f86030" : "#f8f848");
    });
    if (st.arrow) {
      g.strokeStyle = "#f83018"; g.lineWidth = 2; g.beginPath(); g.moveTo(st.arrow[0][0], st.arrow[0][1]); g.lineTo(st.arrow[1][0], st.arrow[1][1]); g.stroke();
    }
    // (the bottom line's right end, open in GX's frame where its icons and stats go: its stripes under them, so a
    // Spell's or Trap's, with fewer, shows no floor through)
    const hud = P("hud");
    if (ready(hud)) for (let x = 152; x < W; x += 32) g.drawImage(hud, 112, 144, 32, 16, x, 144, 32, 16);
    draw(g, "hud", 0, 0);
    lpDigits(g, st.lp[1], 0); lpDigits(g, st.lp[0], 128);
    // The phases, this one lit, and the turn's count.
    draw(g, "time-top", 0, 16); draw(g, "time-bottom", 0, 104); draw(g, "phases", 0, 32);
    const ph = { draw: "dp", standby: "sp", main1: "m1", battle: "bp", main2: "m2", end: "ep" }[d.phase];
    if (ph) draw(g, "phase-" + ph + "-lit", 0, 48 + 8 * ["dp", "sp", "m1", "bp", "m2", "ep"].indexOf(ph));
    const turn = String(d.turn + 1);
    for (let i = 0; i < turn.length && i < 3; i++) draw(g, "turn-" + turn[turn.length - 1 - i], 13 - 5 * i, 36);
    counter(g, d.players[1].deck.length, 8); counter(g, d.players[0].deck.length, 112);
    // The hands: theirs, backs along the top; yours along the bottom, the card under the cursor raised.
    const theirs = d.players[1].hand.length, step = theirs > 1 ? Math.min(16, Math.floor(112 / (theirs - 1))) : 16;
    // (shown face up while Respect Play, Ceremonial Bell or your Mind on Air says so)
    const shown = d.skills?.has(0,"eye") || [0, 1].some((q) => d.allZones(q).some((z) => { const e = d.live(z); return e && (e.revealsHands === "both" || (e.revealsHands === "theirs" && q === 0)); }));
    for (let i = 0; i < theirs; i++) draw(g, shown ? "hand-" + kindOf(d.players[1].hand[i].no) : "back", Math.round(120 - ((theirs - 1) * step + 16) / 2) + i * step, 0);
    const h = here(), mine = d.players[0].hand;
    mine.forEach((c, i) => { const up = h && h.hand === i && st.cursorOn; draw(g, "hand-" + kindOf(c.no), handX(i, mine.length), up ? 113 : 122); });
    st.infoZone = st.pick ? st.pick.list[st.pick.at].zone || null : h && h.zone || null;
    info(g, s, st.show != null ? st.show : st.pick ? null : (seen(h) || {}).no);
    if (st.cursorOn && !st.pick && !st.menu && h?.k==="deck" && h.p===0 && !seen(h))
      s.text("A  Concede", 2, 145, NAME_BLUE, NAME_SHADE);
    if (st.showText && st.show == null) s.text(st.showText, 2, 145, NAME_BLUE, NAME_SHADE);
    // The cursor: down at the hand, or at a zone (or at the one being picked).
    if (st.pick) { const e = st.pick.list[st.pick.at]; draw(g, "cursor", Math.round(e.x) - 6, Math.round(e.y) - 6); }
    else if (h && st.cursorOn) {
      if (h.hand != null) draw(g, "cursor-down", h.x + 1, 97);
      else draw(g, "cursor", Math.round(h.x) - 6, Math.round(h.y) - 6);
    }
    g.drawImage(s.canvas(), 0, 0);
    // The card being played, big, at the middle.
    if (st.big) {
      const c = cardOf(st.big), col = COLOURS[c[2]] || COLOURS.normal;
      g.fillStyle = "#202020"; g.fillRect(77, 26, 86, 108);
      g.fillStyle = col[1]; g.fillRect(78, 27, 84, 106);
      g.fillStyle = col[3]; g.fillRect(80, 29, 80, 10);
      g.fillStyle = "#202020"; g.fillRect(81, 42, 78, 78);
      art(g, st.big, 82, 43, 76, 76);
      window.TrunkScreen.fitText(top, c[0], 82, 28, 76, [32, 32, 32], col[2], "small");
      if (c[6] >= 0) top.text("ATK/" + c[6] + " DEF/" + c[7], 84, 121, [32, 32, 32], col[2], "small");
    }
    if (st.banner) box(g, top, [st.banner], 66);
    if (st.prompt) { const pl = String(st.prompt).split("\n"); box(g, top, pl, 144 - (pl.length * 14 + 6)); }
    if (st.message) box(g, top, st.message.split("\n"), 40);
    if (st.menu) bars(g, top, st.menu);
    if (st.list) paintList(g, top);
    finish(g, null, top);
  }
  // A list of cards (a Graveyard, a deck to search, a hand to pick from): their names, the one picked lit.
  function paintList(g, s) {
    const L = st.list, n = L.cards.length, rows = 7, topI = Math.max(0, Math.min(L.i - 3, n - rows));
    g.fillStyle = "#c8a020"; g.fillRect(40, 20, 160, 120); g.fillStyle = "#182060"; g.fillRect(41, 21, 158, 118);
    let title = L.title;
    while (title && s.textWidth(title, "small") > 148) title = title.slice(0, -1);
    s.text(title, 46, 22, [248, 216, 48], SHADE, "small");
    L.cards.slice(topI, topI + rows).forEach((c, k) => {
      const i = topI + k, y = 38 + 14 * k;
      if (i === L.i) { g.fillStyle = "#3858d0"; g.fillRect(44, y - 1, 152, 13); }
      g.fillStyle = (COLOURS[kindOf(c.no)] || COLOURS.normal)[2]; g.fillRect(47, y + 2, 6, 8);
      let t = L.hidden ? "?" : cardOf(c.no)[0];
      while (t && s.textWidth(t, "small") > 130) t = t.slice(0, -1);
      s.text(t, 57, y, L.chosen && L.chosen.has(i) ? [248, 152, 72] : WHITE, SHADE, "small");
    });
    if (!n) s.text("(none)", 57, 38, WHITE, SHADE, "small");
  }
  function finish(g, s, top) {
    if (s) g.drawImage(s.canvas(), 0, 0);
    g.drawImage(top.canvas(), 0, 0);
    out.imageSmoothingEnabled = false;
    out.clearRect(0, 0, W * 2, H * 2);
    out.drawImage(g.canvas, 0, 0, W * 2, H * 2);
  }

  // ---------- Showing what happens ----------
  async function lpTo(p, v) {
    const from = st.lp[p], steps = 16;
    for (let k = 1; k <= steps; k++) { st.lp[p] = from + (v - from) * k / steps; paint(); await sleep(25); }
    st.lp[p] = v; paint();
  }
  async function flash(z, times) {
    st.flash = { zone: z };
    for (let k = 0; k < (times || 3) * 2; k++) { st.blink = !st.blink; paint(); await sleep(70); }
    st.flash = null; st.blink = false; paint();
  }
  async function bigCard(no, ms) { st.big = no; paint(); await sleep(ms || 650); st.big = null; paint(); }
  const advance = () => keys(k => k === "a" || k === "b" ? true : undefined);
  async function banner(text) {
    st.banner = text + " ▼"; paint();
    await advance();
    st.banner = null; paint();
  }
  const PHASES = { draw: "Draw Phase", standby: "Standby Phase", main1: "Main Phase 1", battle: "Battle Phase", main2: "Main Phase 2", end: "End Phase" };
  function zoneQuad(z) {
    const l = st.duel.locate(z);
    if (!l) return null;
    const F = FIELD[l.p];
    return l.i < 5 ? F.mon[l.i] : l.i < 10 ? F.st[l.i - 5] : F.field;
  }
  async function onEvent(d, ev) {
    if (!st) return;
    const theirs = ev.p === 1;
    switch (ev.type) {
      case "skill":
        paint();
        await banner(ev.name);
        if (ev.card) await bigCard(ev.card.no,850);
        break;
      case "die": await banner("Roll: "+ev.value); break;
      case "coin": await banner(ev.heads?"Heads":"Tails"); break;
      case "turn": paint(); await banner(d.opts.controllers[ev.p] === human ? "Your turn" : d.players[ev.p].name + "'s turn"); break;
      case "phase": if (ev.phase === "battle" || ev.phase === "main2" || ev.phase === "end" && theirs) await banner(PHASES[ev.phase]); else paint(); break;
      case "draw": paint(); await sleep(120); break;
      case "summon": paint(); if (ev.zone && ev.zone.faceUp) await bigCard(ev.card.no, 600); else await sleep(250); break;
      case "set-spell": paint(); await sleep(250); break;
      case "flip": paint(); await bigCard(ev.zone.card.no, 500); break;
      case "activate":
        paint();
        if (theirs) { st.message = d.players[ev.p].name + " activates\n" + cardOf(ev.card.no)[0] + "!"; paint(); }
        await bigCard(ev.card.no, theirs ? 900 : 600);
        if (theirs) await advance();
        st.message = null; paint(); break;
      case "attack": {
        const a = zoneQuad(ev.attacker), t = ev.target ? zoneQuad(ev.target) : null;
        if (a) { st.arrow = [centre(a), t ? centre(t) : ev.p === 0 ? [120, 12] : [120, 140]]; paint(); await sleep(450); st.arrow = null; paint(); }
        break;
      }
      case "lp": await lpTo(ev.p, ev.lp); break;
      case "destroy": if (ev.zone) await flash(ev.zone, 3); break;
      case "position": case "control": paint(); await sleep(200); break;
      case "over": paint(); break;
      default: break;
    }
  }

  // ---------- Your choices (the duel's controller for you) ----------
  // Release the parent input handler before opening a detail screen. Otherwise
  // it consumes the scroll and close keys meant for the card.
  async function viewRelics() {
    canvas.classList.add("hidden");
    try {
      await DuelCircuit.inventory(document.getElementById("overlay-full"), st.opts.circuitRelics);
    } finally {
      canvas.classList.remove("hidden");
      paint();
    }
  }
  async function keys(fn) {
    for (;;) {
      st.waiting = true;
      const result = await window.GbaMenus.keys((k,e) =>
        k === "select" && st.opts.circuitRelics ? viewRelics : fn(k,e));
      st.waiting = false;
      if (result === viewRelics) {
        await viewRelics();
        continue;
      }
      if (result?.inspect == null) return result;
      await showDetail(result.inspect);
    }
  }
  // A menu of bars; resolves with the label's index, or -1 for B (when it may be cancelled).
  async function menu(labels, x, y, opts) {
    opts = opts || {};
    st.menu = { labels, x, y, i: opts.i || 0, cancel: !!opts.cancel }; se(); paint();
    const r = await keys((k) => {
      const m = st.menu;
      if (k === "up" || k === "down") { m.i = (m.i + (k === "up" ? labels.length - 1 : 1)) % labels.length; se(); paint(); return undefined; }
      if (k === "a") return m.i;
      if (k === "b" && opts.cancel !== false) return -1;
      if (k === "start" && opts.detail) { const no = opts.detail(m.i); if (no) return { inspect: no }; }
      return undefined;
    });
    st.menu = null; paint();
    return r;
  }
  async function showDetail(no) {
    st.detail = no; st.detailTop = 0; se(); paint();
    await keys((k) => {
      if (k === "up" || k === "down") { st.detailTop = Math.max(0, Math.min((st.detailLines || 0) - 11, st.detailTop + (k === "up" ? -1 : 1))); paint(); return undefined; }
      return k === "a" || k === "b" || k === "start" ? true : undefined;
    });
    st.detail = null; paint();
  }
  // A question and its answers as bars, under the question's box.
  async function ask(prompt, labels, cancel, detail) {
    st.message = prompt; paint();
    const lines = String(prompt).split("\n").length;
    const r = await menu(labels, 72, 46 + 14 * lines, { cancel, detail });
    st.message = null; paint();
    return r;
  }
  // A list of cards to look through (and pick from: `count` of them, or none).
  async function cardList(title, cards, opts) {
    opts = opts || {};
    st.list = { title, cards, i: 0, cancel:opts.cancel, hidden: !!opts.hidden, chosen: opts.count ? new Set() : null }; st.cursorOn = false; se(); paint();
    const r = await keys((k) => {
      const L = st.list, n = L.cards.length;
      if ((k === "up" || k === "down") && n) { L.i = (L.i + (k === "up" ? n - 1 : 1)) % n; st.show = L.hidden ? null : L.cards[L.i].no; se(); paint(); return undefined; }
      if (k==="start" && L.canFinish) return [...L.chosen];
      if (n && !L.hidden && (k === "start" || (k === "a" && !opts.count)))
        return { inspect: L.cards[L.i].no };
      if (k === "a" && opts.count && n) {
        if (L.chosen.has(L.i)) L.chosen.delete(L.i); else L.chosen.add(L.i);
        L.canFinish = opts.cancel && L.chosen.size >= Math.max(1,opts.min);
        se(); paint();
        if (L.chosen.size >= Math.min(opts.count, n)) return [...L.chosen];
        return undefined;
      }
      if(k==="b"&&!opts.cancel&&opts.min>0&&L.chosen?.size>=opts.min)return [...L.chosen];
      if (k === "b" || (k === "a" && !opts.count)) return opts.count ? (opts.cancel ? null : undefined) : null;
      return undefined;
    });
    st.list = null; st.show = null; st.cursorOn = true; paint();
    return r;
  }
  // Pick zones: the cursor goes from one to the next of them, A picks (or unpicks).
  // (the one the cursor's on: outlined and pointed at, its name on the bottom line; the others blink; the question in a
  // box over your hand, clear of the field. req.direct: a direct attack too, picked at your opponent's hand.)
  const DIRECT_Q = [[72, 1], [168, 1], [168, 17], [72, 17]];
  async function pickZones(req) {
    const rows = places(), list = req.options.map((o, k) => {
      const e = rows.flat().find((e) => e.zone && e.zone === o.zone) || { q: zoneQuad(o.zone), x: 120, y: 80 };
      return { k, q: e.q, x: e.x, y: e.y, zone: o.zone, chosen: false };
    });
    // (In the order they're on the screen, row by row, left to right: the foe's zones are drawn the other way round
    // from their numbers, so left and right go the way the cursor looks to go.)
    list.sort((a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x);
    if (req.direct != null) list.push({ k: req.direct, q: DIRECT_Q, x: 120, y: 9, direct: true, chosen: false });
    const previous = st.cur;
    st.pick = { list, at: 0, cancel: req.cancel }; let i = 0;
    const need = req.max > 1 ? req.max : 1;
    st.prompt = req.prompt;
    const blink = setInterval(() => { st.blink = !st.blink; paint(); }, 220);
    const place = () => {
      st.pick.at = i;
      const z = list[i].zone;
      st.show = z && (z.faceUp || st.duel.controllerOf(z) === 0) ? z.card.no : null;
      st.showText = list[i].direct ? "Attack directly" : z && st.show == null ? "(face down)" : null;
      const rs = places(); for (let r = 0; r < rs.length; r++) { const j = rs[r].findIndex((e) => e.zone && e.zone === z); if (j >= 0) { st.cur = { r, i: j }; return; } }
    };
    place(); paint();
    const r = await keys((k) => {
      if (k === "left" || k === "up") { i = (i + list.length - 1) % list.length; place(); se(); paint(); return undefined; }
      if (k === "right" || k === "down") { i = (i + 1) % list.length; place(); se(); paint(); return undefined; }
      if (k==="start" && st.pick.canFinish) return list.filter(e=>e.chosen).map(e=>e.k);
      if (k === "start") { const z = list[i].zone; if (z && (z.faceUp || st.duel.controllerOf(z) === 0)) return { inspect: z.card.no }; }
      if (k === "a") {
        if (list[i].direct) { se(); return list[i].k; }
        list[i].chosen = !list[i].chosen; se();
        const chosen = list.filter((e) => e.chosen).map((e) => e.k);
        st.pick.canFinish = req.cancel && chosen.length >= Math.max(1,req.min);
        paint();
        if (chosen.length >= Math.min(need, list.length)) return need > 1 ? chosen : chosen[0];
        return undefined;
      }
      if(k==="b"&&!req.cancel&&need>1&&req.min>=0){
        const chosen=list.filter(e=>e.chosen).map(e=>e.k);
        if(chosen.length>=req.min)return chosen;
      }
      if (k === "b" && req.cancel) return -1;
      return undefined;
    });
    clearInterval(blink);
    if (r === -1) st.cur = previous;
    st.pick = null; st.blink = false; st.prompt = null; st.show = null; st.showText = null; paint();
    return r;
  }
  // The Main Phase and the Battle Phase: the cursor over the hand and the field, each card's menu, START's phases.
  function actionsFor(req, e) {
    const out = [];
    req.options.forEach((o, k) => {
      if (o.act === "battle" || o.act === "end" || o.act === "main2" || o.end || o.endTurn) return;
      if (e.hand != null ? o.card === e.card && !o.zone : (o.zone && o.zone === e.zone) || (e.zone && o.card === e.zone.card && o.from === "field")) out.push(k);
    });
    return out;
  }
  function actionLabel(o) {
    switch (o.act) {
      case "summon": return o.goods ? "Use Equip" : o.lion || o.triple || o.lowPower || o.free || o.burial || o.slime ? o.label : o.discount ? "Skill Summon" : "Summon"; case "set-monster": case "set-spell": return o.toy || o.lowPower ? o.label : "Set";
      case "activate": return "Activate"; case "ignition": case "hand-effect": return o.eff?.granted ? "Sword effect" : "Use effect";
      case "special-hand": return "Special Summon"; case "flip-summon": return "Flip Summon";
      case "position": return o.zone.defense ? "Attack Position" : "Defense Position";
      default: return o.zone && o.label && /attacks$/.test(o.label) ? "Attack" : o.label;
    }
  }
  const surrender=Symbol("surrender");
  const puzzleRetry=Symbol("retry"),puzzleExit=Symbol("exit");
  async function fieldTurn(req) {
    st.cursorOn = true;
    // (the cursor starts at your hand in the Main Phase, at your monsters in the Battle Phase)
    if (req.type === "battle") { const rows = places(); const j = rows[2].findIndex((e) => req.options.some((o) => o.zone && o.zone === e.zone)); if (j >= 0) st.cur = { r: 2, i: j }; }
    else if (!places()[st.cur.r].length) st.cur = { r: places()[0].length ? 0 : 2, i: 1 };
    paint();
    for (;;) {
      const k = await keys((key) => {
        if (["up", "down", "left", "right"].includes(key)) { if (moveCursor(key)) { se(); paint(); } return undefined; }
        return key === "a" || key === "start" || key === "b" || key === "select" ? key : undefined;
      });
      const e = here();
      if (k === "b") { const no = seen(e); if (no) await showDetail(no.no); continue; }
      if (k === "start" || k === "select") {
        const opts = req.options.map((o, k2) => ({ o, k: k2 })).filter(({ o }) => o.act === "battle" || o.act === "end" || o.act === "main2" || o.end || o.endTurn);
        const labels = opts.map(({ o }) => o.act === "battle" ? "Battle Phase" : o.end || o.act === "main2" ? "Main Phase 2" : "End Turn");
        const want = st.phaseClick; st.phaseClick = null;
        if (want) { const i = labels.indexOf(want); if (i >= 0) { se(); return opts[i].k; } continue; }
        for (const [index,o] of req.options.entries()) if (o.act==="skill") {
          opts.push({o,k:index});
          labels.push(o.label);
        }
        const eye=st.duel.skills?.has(0,"eye");
        if (eye) labels.push("Their hand");
        const relicIndex = labels.length;
        if (st.opts.circuitRelics) labels.push("Relics (" + st.opts.circuitRelics.length + ")");
        const puzzleIndex=labels.length;
        if(st.opts.puzzle)labels.push("Retry","Exit");
        if(!labels.length)continue;
        const r = await menu(labels, 16, 48);
        if(st.opts.puzzle&&r===puzzleIndex)throw puzzleRetry;
        if(st.opts.puzzle&&r===puzzleIndex+1)throw puzzleExit;
        if (r === relicIndex && st.opts.circuitRelics) {
          await viewRelics();
          continue;
        }
        if (eye && r===opts.length) {
          await cardList("Their hand",st.duel.players[1].hand);
          continue;
        }
        if (r>=0 && opts[r]?.o.act==="skill" && await ask("Use "+opts[r].o.label+"?",["Yes","No"],true)!==0) continue;
        if (r >= 0) return opts[r].k;
        continue;
      }
      if (!e) continue;
      if (e.k === "deck" && e.p === 0) {
        if (await menu(["Keep playing","Concede"],112,56)===1) throw surrender;
        continue;
      }
      if(e.k==="fusion" && e.p===0 && st.duel.players[0].fusion.length){
        await cardList("Your Fusion Deck",st.duel.players[0].fusion);
        continue;
      }
      if (e.k === "grave" || e.k === "banished") {
        const pl = st.duel.players[e.p];
        if(e.p===0&&e.k==="grave"){
          const choices=req.options.flatMap((o,i)=>o.act==="grave-effect"?[i]:[]);
          if(choices.length){
            const selected=await menu(["View Graveyard",...choices.map(i=>req.options[i].label)],40,48);
            if(selected<0)continue;
            if(selected>0)return choices[selected-1];
          }
        }
        await cardList((e.p ? st.opts.foe.name + "'s " : "Your ") + (e.k === "grave" ? "Graveyard" : "removed cards"), pl[e.k].filter(c=>!c.faceDown).reverse());
        continue;
      }
      const acts = actionsFor(req, e), card = seen(e);
      const labels = acts.map((k2) => actionLabel(req.options[k2]));
      if (card) labels.push("Detail Screen");
      if (!labels.length) continue;
      const r = await menu(labels, Math.round(e.x) - 30, (e.hand != null ? 120 : Math.round(e.y) - 8) - 16 * labels.length);
      if (r < 0) continue;
      if (r === acts.length) { await showDetail(card.no); continue; }
      const choice = acts[r];
      if (req.type === "battle" && !req.options[choice].act) {
        st.attacker = req.options[choice].zone;
        return choice;
      }
      st.cursorOn = false; paint();
      return choice;
    }
  }
  async function attackTarget(req) {
    const direct = req.options.findIndex((o) => o.direct);
    const targets = req.options.map((o, k) => ({ o, k })).filter(({ o }) => !o.direct);
    const r = await pickZones({ prompt: direct >= 0 ? "Attack which? (or directly, at the top)" : "Attack which monster?", options: targets.map(({ o }) => o), max: 1, cancel: true,
      direct: direct >= 0 ? targets.length : null });
    return r < 0 || r == null ? -1 : r === targets.length ? direct : targets[r].k;
  }
  const human = {
    async choose(d, req) {
      if (!st) return req.max > 1 ? [] : 0;
      switch (req.type) {
        case "mulligan": {
          for(;;){
            const choice=await ask("Heart of the Cards",["Keep hand","Redraw","View hand"],false);
            if(choice!==2)return choice;
            await cardList("Opening hand",d.players[0].hand);
          }
        }
        case "main": case "battle": { const r = await fieldTurn(req); st.cursorOn = false; paint(); return r; }
        case "attack-target": return attackTarget(req);
        case "zones": return pickZones(req);
        case "cards": {
          const n = req.max > 1 ? req.max : 1;
          if (req.hidden) return req.max > 1 ? req.options.map((_, i) => i).slice(0, n) : Math.floor(Math.random() * req.options.length);
          const r = await cardList(req.prompt, req.options.map((o) => o.card), { count: n, min:req.min, cancel: req.cancel });
          if (r == null) return -1;
          return req.max > 1 ? r : r[0];
        }
        case "yesno": return ask(req.prompt, ["Yes", "No"], !!req.cancel);
        case "respond": {
          const ev = req.event, pass = req.options.length - 1;
          // During our Battle Phase the engine filters legal responses, including
          // attack declarations, our own chains and effects triggered by damage.
          const ownBattle = d.phase === "battle" && d.turnPlayer === 0;
          const usual = req.link ? req.link.p === 1 ||
            req.options.some(o=>o.card && DMon().effectOf(o.card.no)?.activate?.allowOwnChain) : ev && (
            (ev.p === 1 && /^(summoned|flip-summoned|special-summoned|attack|before-damage|battle-loss|hand-gain)$/.test(ev.type)) ||
            (ev.p === 0 && (/^(added-from-deck|would-destroy|monster-burn|stats-changing)$/.test(ev.type))));
          const timedResponse=req.options.some(o=>{
            if(!o.card)return false;
            const a=o.eff||DMon().effectOf(o.card.no)?.activate;
            return req.link?a?.allowOwnChain:[].concat(a?.when).includes(ev?.type);
          });
          if (!ownBattle && !usual && !timedResponse) return pass;
          const labels = req.options.map((o) => (o.pass ? "Don't" : o.label));
          const r = await ask(req.prompt + "\nActivate?  START: Details", labels, true, i => req.options[i].card?.no);
          return r < 0 ? req.options.length - 1 : r;
        }
        default: return ask(req.prompt, req.options.map((o) => o.label), !!req.cancel);
      }
    }
  };

  async function open(opts) {
    const DM = DMon();
    st = { opts, cur: { r: 0, i: 0 }, lp: opts.startLP?.slice() || [8000, 8000], cursorOn: false, blink: false, menu: null, message: null, detail: null, detailTop: 0, list: null, pick: null };
    const seats={controllers:[human,DM.ai()],names:[opts.you || "You", opts.foe.name],onEvent};
    const duel = opts.puzzle ? DuelPuzzles.create(opts.puzzle,seats) :
      DM.create({ ...seats,decks: [opts.deck, opts.foe.deck], startLP:opts.startLP, circuitRelics:opts.circuitRelics,
      tag: opts.tag?.map(seat => ({...seat, controller: DM.ai()})) });
    st.duel = duel;
    canvas.classList.remove("hidden");
    paint();
    clearInterval(timer); timer = setInterval(() => st && paint(), 500);
    let result;
    try { result = await duel.run(); }
    catch (e) {
      if(e===puzzleRetry||e===puzzleExit){
        close();
        return {puzzleAction:e===puzzleRetry?"retry":"exit"};
      }
      if(e!==surrender)throw e;
      result={winner:1,reason:"conceded"};
    }
    finally { clearInterval(timer); }
    if(opts.puzzle&&result.reason==="conceded"){close();return result;}
    st.message = opts.puzzle ? (result.winner===0?"Puzzle cleared!":result.winner===-1?"Draw. Puzzle unsolved.":result.reason==="turn-limit"?"Turn over. Puzzle unsolved.":"Puzzle unsolved.") : result.winner === 0 ? "You won the duel!" : result.winner === 1 ? "You lost the duel..." : "The duel is a draw.";
    paint();
    await keys((k) => (k === "a" || k === "b" ? true : undefined));
    close();
    return opts.startLP ? {...result,lp:duel.players.map(p=>p.lp),hurt:!!duel.circuit?.hurt} : result;
  }
  function close() {
    st = null;
    clearInterval(timer);
    canvas.classList.add("hidden");
  }
  window.DuelScreen = { open, close };
})();
