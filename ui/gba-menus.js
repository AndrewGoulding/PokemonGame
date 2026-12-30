// FireRed's main menu and Option screen, drawn the way the game draws them
// (src/main_menu.c, src/option_menu.c), at 240x160 onto the intro's canvas:
// FireRed's font, window frames and palettes (data/gba-menus.js).
//
//   const pick = await GbaMenus.mainMenu(canvas, { save, frame })
//     // save: null, or { name, timeMs, dex (null before the Pokédex), badges, female }
//     // -> "continue", "new", "option", or "back" (B: back to the title screen)
//   const action = await GbaMenus.optionMenu(canvas, rows, onChange)
//     // rows: [{ name, values: [...], value }, ..., { name, action }]
//     // onChange(rowIndex, value) as values change; -> null, or the action row picked
//   const n = await GbaMenus.quantity(overlay, { max, unitPrice, inBag, frame })
//     // FireRed's "How many?" window: -> the number chosen, or 0 (B)
//   const yes = await GbaMenus.yesNo(overlay, { frame, cursor, left, top })   // (left, top: tiles; 21, 9)
//     // FireRed's YES / NO box: -> true (YES) or false (NO, or B)
//   const a = await GbaMenus.battleAction(overlay, { name, cursor, frame })
//     // FIGHT / BAG / POKéMON / RUN (B moves to RUN) -> { action: "fight" | "bag" | "pokemon" | "run", cursor }
//     // (opts.labels and opts.prompt: other choices and words, e.g. the Safari Zone's;
//     // opts.canBack: B gives { action: "back" }, a double battle's second Pokémon)
//   const m = await GbaMenus.battleMoves(overlay, { moves, cursor, frame })
//     // moves: [{ name, type, pp, maxpp }] -> { index, cursor } or null (B)
//     // (opts.onCursor(cursor) as the cursor moves; opts.keep leaves the menu
//     // showing after A, for a double battle's target cursor)
//   const i = await GbaMenus.multichoice(overlay, { left, top, items, cursor, frame })
//     // a script's multichoice window (tiles left, top as FireRed's script
//     // gives them) -> the index, or -1 (B)
//   await GbaMenus.blackScreen(overlay, text)   // blacking out: fade to black, the text, A
//   GbaMenus.fieldWindow("money" | "coins" | "floor", spec or null)
//     // the money box, coins box or elevator's floor window, up until taken down
//   const r = await GbaMenus.startMenu(overlay, { items, cursor, frame })
//     // items: [{ key, label, help }]; drawn over the map (the rest of the
//     // canvas clear) -> { key (or "exit"), cursor }
//
//   await GbaMenus.simulate([[64, "right"], [64, "a"]])
//     // scripted presses, frames apart, for the menus here (your keys wait)
//
// The D-pad moves, A picks and B goes back (Z / X on a keyboard).
(function () {
  "use strict";

  const W = 240, H = 160;
  const G = () => window.GBA_MENUS;

  // ---------- Drawing into a 240x160 picture ----------

  // FireRed's symbols written as {NAME}: the "Lv" ({LV_2}: F9 05), "PP"
  // (F9 06) and the narrow PKMN (two characters, 53 54).
  const EXTRA = { LV: [0x105], PP: [0x106], PKMN: [0x53, 0x54], NO: [0x108], PLUS: [0x104] };

  function Surface(height = H) {
    const px = new Uint8ClampedArray(W * height * 4);
    const put = (x, y, c) => {
      if (x < 0 || y < 0 || x >= W || y >= height) return;
      const i = (y * W + x) * 4;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
    };
    const fill = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };

    // Text in FireRed's font ("normal" or "small"): {A_BUTTON}-style names are
    // the button icons, drawn in `iconPal`; {LV} and {PKMN} are the font's
    // "Lv" and "PKMN" symbols.
    // Returns the width drawn.
    function text(str, x, y, fg, shadow, fontName, iconPal, spacing) {
      spacing = spacing || 0;   // (letterSpacing: extra pixels after each letter)
      const font = G().fonts[fontName || "normal"];
      const start = x;
      for (const part of String(str).split(/(\{[A-Z_]+\})/)) {
        if (!part) continue;
        const icon = /^\{([A-Z_]+)\}$/.exec(part);
        if (icon && EXTRA[icon[1]]) { for (const code of EXTRA[icon[1]]) x += glyph(code, x); continue; }
        if (icon) {
          const ic = G().icons[icon[1]];
          if (!ic) continue;
          for (let j = 0; j < ic.height; j++) for (let i = 0; i < ic.width; i++) {
            const v = parseInt(ic.px[j * ic.width + i], 16);
            if (v) put(x + i, y + j, iconPal[v]);
          }
          x += ic.width;
          continue;
        }
        for (const ch of part) {
          const code = G().charmap[ch];
          if (code == null) { x += 6 + spacing; continue; }
          x += glyph(code, x) + spacing;
        }
      }
      return x - start;
      function glyph(code, gx) {
        const base = code * font.cellW * font.cellH;
        for (let j = 0; j < font.cellH; j++) for (let i = 0; i < font.cellW; i++) {
          const v = font.glyphs[base + j * font.cellW + i];
          if (v === "1") put(gx + i, y + j, fg);
          else if (v === "2") put(gx + i, y + j, shadow);
        }
        return font.widths[code];
      }
    }
    const textWidth = (str, fontName) => {
      const font = G().fonts[fontName || "normal"];
      let w = 0;
      for (const part of String(str).split(/(\{[A-Z_]+\})/)) {
        const icon = /^\{([A-Z_]+)\}$/.exec(part);
        if (icon) { w += EXTRA[icon[1]] ? EXTRA[icon[1]].reduce((a, c) => a + font.widths[c], 0) : 8; continue; }
        for (const ch of part) { const code = G().charmap[ch]; w += code == null ? 6 : font.widths[code]; }
      }
      return w;
    };

    // A window frame round the window at tiles (left, top), `w` x `h` tiles:
    // the frame's 3x3 tiles (corners, edges), as MainMenu_DrawWindow lays them.
    function frame(name, palette, left, top, w, h) {
      const f = G().frames[name];
      const tile = (t, tx, ty) => {
        const sx = (t % 3) * 8, sy = Math.floor(t / 3) * 8;
        for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
          const v = parseInt(f.px[(sy + j) * 24 + sx + i], 16);
          if (v) put(tx * 8 + i, ty * 8 + j, palette[v]);
        }
      };
      tile(0, left - 1, top - 1); tile(2, left + w, top - 1);
      tile(6, left - 1, top + h); tile(8, left + w, top + h);
      for (let i = 0; i < w; i++) { tile(1, left + i, top - 1); tile(7, left + i, top + h); }
      for (let j = 0; j < h; j++) { tile(3, left - 1, top + j); tile(5, left + w, top + j); }
    }

    // FireRed's colour effects outside window 0 (x0..x1, y0..y1): darken
    // (BLDY of 16 toward black) or lighten (toward white), as the GBA does in
    // 5-bit colour. `only` limits it to some pixels (a layer).
    function effect(win, kind, amount, only) {
      for (let y = 0; y < height; y++) for (let x = 0; x < W; x++) {
        if (x >= win[0] && x < win[1] && y >= win[2] && y < win[3]) continue;
        if (only && !only(x, y)) continue;
        const i = (y * W + x) * 4;
        for (let k = 0; k < 3; k++) {
          const c = px[i + k] >> 3;
          px[i + k] = (kind === "darken" ? c - ((c * amount) >> 4) : c + (((31 - c) * amount) >> 4)) << 3;
        }
      }
    }

    // Onto the canvas, with a fade to `fadeColor` (0..16 of the way).
    function show(canvas, fadeColor, fade) {
      const g = canvas.getContext("2d");
      const img = new ImageData(new Uint8ClampedArray(px), W, height);
      if (fade) {
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] += ((fadeColor[k] - d[i + k]) * fade) >> 4;
      }
      const off = Surface.canvas || (Surface.canvas = document.createElement("canvas"));
      off.width = W; off.height = height;
      off.getContext("2d").putImageData(img, 0, 0);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);   // (the intro leaves its own scale set)
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.imageSmoothingEnabled = false;
      // (A taller canvas, the 240x192 screen's (#intro): the picture in its middle, and above and below it the
      // colour at its top and bottom edges (the backdrop, or the Option screen's header bar); not its edge rows
      // repeated, which would stack the windows' frames.)
      const k = canvas.width / W, h = Math.round(height * k);
      if (canvas.height > h + 1) {
        const top = Math.round((canvas.height - h) / 2), d = img.data;
        const at = (y) => "rgb(" + d[y * W * 4] + "," + d[y * W * 4 + 1] + "," + d[y * W * 4 + 2] + ")";
        g.fillStyle = at(0); g.fillRect(0, 0, canvas.width, top);
        g.fillStyle = at(height - 1); g.fillRect(0, top + h, canvas.width, canvas.height - top - h);
        g.drawImage(off, 0, top, canvas.width, h);
      } else g.drawImage(off, 0, 0, canvas.width, canvas.height);
      g.restore();
    }
    // As a 240x160 canvas of its own (to draw onto another canvas).
    function canvas() {
      const c = document.createElement("canvas");
      c.width = W; c.height = height;
      c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(px), W, height), 0, 0);
      return c;
    }
    return { px, put, fill, text, textWidth, frame, effect, show, canvas };
  }

  // ---------- Input and fades ----------

  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  async function fade(draw, color, from, to) {
    const step = from < to ? 1 : -1;
    for (let f = from; f !== to + step; f += step) { draw(color, f); await nextFrame(); await nextFrame(); }
  }
  // Calls onKey("up" | "down" | "left" | "right" | "a" | "b") until it returns
  // something other than undefined; resolves with that.
  function keys(onKey, opts) {
    const KEY = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
      z: "a", Z: "a", " ": "a", Enter: "a", x: "b", X: "b", Escape: "b", Start: "start", m: "start", M: "start", Select: "select" };
    if (opts?.numeric) for (const key of [..."0123456789", "Backspace"]) KEY[key] = key;
    if (opts?.shoulders) Object.assign(KEY, { a:"l", A:"l", s:"r", S:"r" });
    if (opts?.linkShop) Object.assign(KEY, { r:"r", R:"r", Shift:"select" });
    if (window.GbaMenus.showing === "dexnav") KEY.r = KEY.R = "register";
    return new Promise((resolve) => {
      const handler = (e) => {
        const k = KEY[e.key] || (opts?.search && /^[a-z0-9]$/i.test(e.key) ? "letter" : null);
        if (!k) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (autopilot && !e.autopilot) return;   // (only the scripted presses)
        if (e.repeat && (k === "a" || k === "b")) return;
        const r = onKey(k, e);
        if (r !== undefined) { document.removeEventListener("keydown", handler, true); resolve(r); }
      };
      document.addEventListener("keydown", handler, true);
    });
  }
  const se = () => { if (window.GameAudio && window.GameAudio.se) window.GameAudio.se("se_select"); };

  // Scripted presses (FireRed's simulated input, as the old man's catching
  // demo): `presses` = [[frame, key], ...], each counted from the one before
  // at 60 frames a second; your own keys do nothing until it's done.
  let autopilot = false;
  const KEY_NAME = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", a: "z", b: "x" };
  async function simulate(presses) {
    autopilot = true;
    try {
      for (const [frames, key] of presses) {
        await new Promise((r) => setTimeout(r, frames * 1000 / 60));
        const e = new KeyboardEvent("keydown", { key: KEY_NAME[key], bubbles: true, cancelable: true });
        e.autopilot = true;
        document.dispatchEvent(e);
      }
    } finally { autopilot = false; }
  }

  // ---------- The main menu (src/main_menu.c) ----------

  async function mainMenu(canvas, opts) {
    const pal = G().palettes, box = pal.mainMenuTextbox;
    const userFrame = "type" + ((opts.frame || 0) + 1);
    const framePal = G().frames[userFrame].palette;
    const save = opts.save;
    // Windows: { action, tiles [left, top, width, height] } (sWindowTemplate);
    // OPTION is where FireRed puts MYSTERY GIFT.
    // (With a game saved, NEW GAME + beside NEW GAME, this game's own: left and right between them.)
    const windows = save
      ? [{ action: "continue", label: "CONTINUE", tiles: [3, 1, 24, 10] }, { action: "new", label: "NEW GAME", tiles: [3, 13, 11, 2] },
        { action: "newplus", label: "NEW GAME +", tiles: [16, 13, 11, 2] }, { action: "option", label: "OPTION", tiles: [3, 17, 24, 2] }]
      : [{ action: "new", label: "NEW GAME", tiles: [3, 1, 24, 2] }, { action: "option", label: "OPTION", tiles: [3, 5, 24, 2] }];
    // The stats are in the player's colour (blue for a boy, pink for a girl).
    const genderColor = save && save.female ? [255, 24, 173] : [33, 132, 255];
    const color1 = [box[11], box[12]], color2 = [genderColor, box[12]];
    let cursor = 0;

    const draw = (fadeColor, fadeLevel) => {
      const s = Surface();
      s.fill(0, 0, W, H, pal.mainMenuBg[0]);
      for (const w of windows) {
        const [l, t, ww, hh] = w.tiles;
        s.frame(userFrame, framePal, l, t, ww, hh);
        s.fill(l * 8, t * 8, ww * 8, hh * 8, box[10]);
        s.text(w.label, l * 8 + 2, t * 8 + 2, ...color1);
        if (w.action === "continue") {
          const mins = Math.floor(save.timeMs / 60000);
          const rows = [["PLAYER", save.name], ["TIME", Math.floor(mins / 60) + ":" + String(mins % 60).padStart(2, "0")]];
          if (save.dex != null) rows.push(["POKéDEX", String(save.dex)]);
          rows.push(["BADGES", String(save.badges)]);
          // (Each at its own line, as in FireRed: before the Pokédex, its line is just empty.)
          const at = { PLAYER: 18, TIME: 34, "POKéDEX": 50, BADGES: 66 };
          for (const [k, v] of rows) { s.text(k, l * 8 + 2, t * 8 + at[k], ...color2); s.text(v, l * 8 + 62, t * 8 + at[k], ...color2); }
        }
      }
      // MoveWindowByMenuTypeAndCursorPos: window 0 round the chosen window,
      // everything else darkened (BLDY 7).
      const [l, t, ww, hh] = windows[cursor].tiles;
      s.effect([(l - 1) * 8 + 2, (l + ww + 1) * 8 - 2, (t - 1) * 8 + 2, (t + hh + 1) * 8 - 2], "darken", 7);
      s.show(canvas, fadeColor, fadeLevel);
    };

    await fade(draw, [255, 255, 255], 16, 0);   // in from white
    const pick = await keys((k) => {
      // (Up and down by rows: from NEW GAME + up to CONTINUE, down to OPTION; left and right along a row.)
      const row = (i) => windows[i].tiles[1], rows = [...new Set(windows.map((w) => w.tiles[1]))];
      const go = (dr) => { const r = rows.indexOf(row(cursor)) + dr; if (r < 0 || r >= rows.length) return; cursor = windows.findIndex((w) => w.tiles[1] === rows[r]); draw(); };
      if (k === "up") go(-1);
      else if (k === "down") go(1);
      else if ((k === "left" || k === "right") && windows[cursor + (k === "left" ? -1 : 1)] && row(cursor + (k === "left" ? -1 : 1)) === row(cursor)) { cursor += k === "left" ? -1 : 1; draw(); }
      else if (k === "a") { se(); return windows[cursor].action; }
      else if (k === "b") { se(); return "back"; }
      return undefined;
    });
    await fade(draw, [0, 0, 0], 0, 16);          // out to black
    return pick;
  }

  // ---------- The Option screen (src/option_menu.c) ----------

  async function optionMenu(canvas, rows, onChange) {
    const pal = G().palettes, op = pal.optionMenu, help = pal.std2;
    let cursor = 0;
    const frameName = () => {
      const f = rows.find((r) => r.frame);
      return "type" + ((f ? f.value : 0) + 1);
    };
    const LINE = 13;   // a row: the font's tallest letter (14) less one
    const SHOWN = 7;
    let top = 0;

    const draw = (fadeColor, fadeLevel) => {
      const s = Surface();
      s.fill(0, 0, W, H, [0, 0, 0]);
      // The help bar along the top (window 2: FONT_SMALL, right-aligned at 228).
      s.fill(0, 0, W, 16, help[15]);
      const hint = "{DPAD_UPDOWN}PICK {DPAD_LEFTRIGHT}SWITCH {A_BUTTON}{B_BUTTON}CANCEL";
      s.text(hint, 0xE4 - s.textWidth(hint, "small"), 0, help[1], help[2], "small", help);
      // "OPTION", in the standard frame (tiles 2-27 x 3-4).
      s.frame("std", pal.std3, 2, 3, 26, 2);
      s.fill(16, 24, 208, 16, op[1]);
      s.text("OPTION", 16 + 8, 24 + 1, op[2], op[3]);
      // The options, in your frame (tiles 2-27 x 7-18).
      const fr = frameName();
      s.frame(fr, G().frames[fr].palette, 2, 7, 26, 12);
      s.fill(16, 56, 208, 96, op[1]);
      // (Seven rows fit; with more, the list scrolls to keep the chosen one in view.)
      top = Math.max(0, Math.min(top, cursor, rows.length - SHOWN), cursor - SHOWN + 1);
      rows.slice(top, top + SHOWN).forEach((r, i) => {
        const y = 56 + i * LINE + 2;
        s.text(r.name, 16 + 8, y, op[2], op[3]);
        if (r.values) s.text(r.values[r.value], 16 + 0x82, y, op[5], op[4]);
      });
      // Window 0 on the chosen row; the options window is lightened (BLDY 2) everywhere else.
      const y = (cursor - top) * LINE + 0x3A;
      s.effect([0x10, 0xE0, y, y + 14], "lighten", 2, (x, yy) => x >= 16 && x < 224 && yy >= 56 && yy < 152);
      s.show(canvas, fadeColor, fadeLevel);
    };

    await fade(draw, [0, 0, 0], 16, 0);
    const result = await keys((k) => {
      const r = rows[cursor];
      if (k === "up") { cursor = (cursor + rows.length - 1) % rows.length; draw(); }
      else if (k === "down") { cursor = (cursor + 1) % rows.length; draw(); }
      else if ((k === "left" || k === "right") && r.values) {
        const n = r.values.length;
        r.value = (r.value + (k === "right" ? 1 : n - 1)) % n;
        if (onChange) onChange(cursor, r.value);
        draw();
      } else if (k === "a" || k === "b") return k === "a" && r.action ? r.action : null;
      return undefined;
    });
    await fade(draw, [0, 0, 0], 0, 16);
    return result;
  }

  // ---------- The Start menu (src/start_menu.c) ----------
  //
  // A window at tiles 22-28 from row 1, two rows a choice, in your frame, with
  // the ▶ cursor; along the bottom, the help bar (src/help_message.c) says
  // what the chosen one is for. B or Start closes it, as EXIT does.
  async function startMenu(canvas, opts) {
    const items = opts.items, std = G().palettes.std2, help = G().helpBar;
    const frame = "type" + ((opts.frame || 0) + 1);
    let cursor = Math.min(opts.cursor || 0, items.length - 1);
    const draw = () => {
      // Use the whole field, including the 32 pixels above the battle viewport.
      const s = Surface(192), helpY = 152;
      const count = Math.min(items.length, 10), pitch = count === 10 ? 14 : 15;
      const h = Math.ceil(count * pitch / 8);
      const first = Math.max(0, Math.min(cursor - 8, items.length - count));
      const width = Math.max(7, ...items.map(it => Math.ceil((s.textWidth(it.label) + 10) / 8)));
      const left = 29 - width, x = left * 8;
      s.frame(frame, G().frames[frame].palette, left, 1, width, h);
      s.fill(x, 8, width * 8, h * 8, std[1]);
      items.slice(first, first + count).forEach((it, i) => s.text(it.label, x + 8, 8 + i * pitch, std[2], std[3]));
      s.text("▶", x, 8 + (cursor - first) * pitch, std[2], std[3]);
      // The help strip stays anchored to the bottom of the full screen.
      for (let row = 0; row < 5; row++) {
        const t = row === 0 ? 0 : row === 4 ? 14 : 5, tx = (t % (help.width / 8)) * 8, ty = Math.floor(t / (help.width / 8)) * 8;
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          const c = help.palette[parseInt(help.px[(ty + y) * help.width + tx + x], 16)];
          for (let col = 0; col < 30; col++) s.put(col * 8 + x, helpY + row * 8 + y, c);
        }
      }
      String(items[cursor].help || "").split("\n").forEach((line, i) => s.text(line, 2, helpY + 5 + i * 14, std[10], std[2]));
      // In the Safari Zone, your steps and Safari Balls in a window at the
      // top left (DrawSafariZoneStatsWindow: tiles 1, 1, 10 x 4).
      if (opts.stats) {
        s.frame(frame, G().frames[frame].palette, 1, 1, 10, 4);
        s.fill(8, 8, 80, 32, std[1]);
        opts.stats.forEach((line, i) => s.text(line, 8 + 4, 8 + 3 + i * 14, std[2], std[3]));
      }
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    const key = await keys((k) => {
      if (k === "up") { cursor = (cursor + items.length - 1) % items.length; draw(); }
      else if (k === "down") { cursor = (cursor + 1) % items.length; draw(); }
      else if (k === "a") { se(); return items[cursor].key; }
      else if (k === "b" || k === "start") return "exit";
      return undefined;
    });
    canvas.classList.add("hidden");
    return { key, cursor };
  }

  // ---------- A list window (multichoice, Menu_InitCursor) ----------
  //
  // Your frame round a white window at tiles (left, top), `width` tiles wide,
  // two rows a choice: the text at x 8, the ▶ at x 0, 16 apart. Up / down
  // move (round the ends if `wrap`), calling onMove(cursor); A picks, B gives -1.
  // -> { index, cursor }
  async function listMenu(canvas, opts) {
    const std = G().palettes.std2, frame = "type" + ((opts.frame || 0) + 1);
    const items = opts.items, n = items.length;
    let cursor = Math.min(opts.cursor || 0, n - 1);
    const draw = () => {
      const s = Surface(), x = opts.left * 8, y = opts.top * 8;
      s.frame(frame, G().frames[frame].palette, opts.left, opts.top, opts.width, n * 2);
      s.fill(x, y, opts.width * 8, n * 16, std[1]);
      items.forEach((it, i) => s.text(it, x + 8, y + 2 + 16 * i, std[2], std[3]));
      s.text("▶", x, y + 2 + 16 * cursor, std[2], std[3]);
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    if (opts.onMove) opts.onMove(cursor);
    const index = await keys((k) => {
      const to = k === "up" ? cursor - 1 : k === "down" ? cursor + 1 : null;
      if (to != null) {
        const c = opts.wrap ? (to + n) % n : to;
        if (c >= 0 && c < n && c !== cursor) { cursor = c; se(); draw(); if (opts.onMove) opts.onMove(cursor); }
      } else if (k === "a") { se(); return cursor; }
      else if (k === "b") { se(); return -1; }
      return undefined;
    });
    canvas.classList.add("hidden");
    return { index, cursor };
  }

  // ---------- A script's multichoice (src/script_menu.c) ----------
  //
  // DrawVerticalMultichoiceMenu: a window in your frame at tiles (left + 1,
  // top + 1) (CreateWindowFromRect), as wide as its longest choice
  // ((width + 9) / 8 + 1 tiles, kept left of tile 28) and as tall as
  // GetMCWindowHeight says; the choices at x 8, 14 pixels apart from y 2, the
  // ▶ at x 0. With more than three it wraps round (Menu_ProcessInput). A
  // choice can switch to the small font and jump to a column part way
  // ("{FONT_SMALL}", "{CLEAR_TO 72}"), as FireRed's prices do.
  // opts.shown: a scrolling list of that many rows instead (the ListMenu
  // special, Silph Co.'s floors: 14 pixels a row, arrows when there's more).
  // opts.onMove(cursor): called as the cursor moves (Oak's speech's look, drawn as you choose).
  // -> the index chosen, or -1 (B, unless opts.ignoreB)
  const MC_HEIGHT = [1, 2, 4, 6, 7, 9, 11, 13, 14];
  function richParts(str) {
    const parts = [];
    let font = "normal", at = null;
    for (const piece of String(str).split(/(\{FONT_SMALL\}|\{FONT_NORMAL\}|\{CLEAR_TO \w+\})/)) {
      if (!piece) continue;
      if (piece === "{FONT_SMALL}") font = "small";
      else if (piece === "{FONT_NORMAL}") font = "normal";
      else if (/^\{CLEAR_TO/.test(piece)) at = Number(piece.slice(10, -1));
      else { parts.push({ text: piece, font, at }); at = null; }
    }
    return parts;
  }
  function richWidth(s, str) {
    let x = 0;
    for (const p of richParts(str)) { if (p.at != null) x = Math.max(x, p.at); x += s.textWidth(p.text, p.font); }
    return x;
  }
  function richText(s, str, x0, y, fg, shadow) {
    let x = 0;
    for (const p of richParts(str)) {
      if (p.at != null) x = Math.max(x, p.at);
      // (The small font sits a pixel lower in a line, as FireRed's does.)
      x += s.text(p.text, x0 + x, y + (p.font === "small" ? 1 : 0), fg, shadow, p.font);
    }
  }
  async function multichoice(canvas, opts) {
    const std = G().palettes.std2, frame = "type" + ((opts.frame || 0) + 1);
    const items = opts.items, n = items.length, shown = opts.shown ? Math.min(opts.shown, n) : n;
    let cursor = Math.max(0, Math.min(opts.cursor || 0, n - 1)), top = 0;
    const measure = Surface();
    const width = Math.floor((Math.max(...items.map((it) => richWidth(measure, it))) + 9) / 8) + 1;
    const left = Math.min(opts.left || 0, 28 - width) + 1, wtop = (opts.top || 0) + 1;
    const height = opts.shown ? Math.ceil((shown * 14 + 2) / 8) : MC_HEIGHT[Math.min(n, 8)];   // (Silph Co.'s: 12 tiles)
    const wrap = !opts.shown && n > 3;
    const draw = () => {
      const s = Surface(opts.fullHeight ? 192 : H), x = left * 8, y = wtop * 8;
      if (opts.render) { opts.render(s, cursor); s.show(canvas); return; }
      if (opts.under) opts.under(s, cursor);
      s.frame(frame, G().frames[frame].palette, left, wtop, width, height);
      s.fill(x, y, width * 8, height * 8, std[1]);
      top = Math.max(0, Math.min(top, cursor), cursor - shown + 1);
      items.slice(top, top + shown).forEach((it, i) => richText(s, it, x + 8, y + 2 + 14 * i, std[2], std[3]));
      s.text("▶", x, y + 2 + 14 * (cursor - top), std[2], std[3]);
      if (opts.shown && n > shown) {
        // The list's scroll arrows above and below the window, while there's more that way.
        const arrow = (ax, ay, up) => { for (let r = 0; r < 4; r++) s.fill(ax + r, ay + (up ? 3 - r : r), 7 - 2 * r, 1, std[2]); };
        const mid = x + width * 4 - 4;
        if (top > 0) arrow(mid, y - 6, true);
        if (top + shown < n) arrow(mid, y + height * 8 + 2, false);
      }
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    let prefix = "", lastTyped = 0;
    const index = await keys((k, event) => {
      if (opts.search) {
        const now = performance.now();
        if (now - lastTyped > 1200) prefix = "";
        // In the middle of a name like Charizard, Z is part of the
        // search if it extends a match. Otherwise it still confirms.
        if (k === "letter" || k === "start" || (prefix && /^[xz]$/i.test(event.key))) {
          const next = prefix + event.key.toLowerCase();
          const match = items.findIndex(item => item.toLowerCase().startsWith(next));
          if (match >= 0) {
            prefix = next; lastTyped = now; cursor = match; draw(); return;
          }
        }
        prefix = "";
      }
      if (opts.search && (k === "left" || k === "right")) {
        cursor = Math.max(0, Math.min(n - 1, cursor + (k === "left" ? -shown : shown)));
        se(); draw(); return;
      }
      if (opts.horizontal && (k === "left" || k === "right")) k = k === "left" ? "up" : "down";
      if (opts.navigate && ["up", "down", "left", "right"].includes(k)) {
        cursor = opts.navigate(cursor, k);
        se(); draw(); return;
      }
      const to = k === "up" ? cursor - 1 : k === "down" ? cursor + 1 : null;
      if (to != null) {
        const c = wrap ? (to + n) % n : to;
        if (c >= 0 && c < n && c !== cursor) { cursor = c; if (opts.shown) se(); draw(); if (opts.onMove) opts.onMove(cursor); }
      } else if (k === "a") { se(); return cursor; }
      else if (k === "b" && !opts.ignoreB) { se(); return -1; }
      return undefined;
    }, { search: opts.search });
    canvas.classList.add("hidden");
    return index;
  }

  // ---------- Field windows that stay up (money, coins, the elevator's floor) ----------
  //
  // In the standard frame (LoadStdWindowGfx: graphics/text_window/std, its
  // palette), on a canvas of their own under the menus, until taken down:
  //   GbaMenus.fieldWindow("money", { x, y, amount })   // showmoneybox x, y
  //   GbaMenus.fieldWindow("coins", { x, y, amount })   // showcoinsbox x, y
  //   GbaMenus.fieldWindow("floor", { label })          // DrawElevatorCurrentFloorWindow
  //   GbaMenus.fieldWindow("money", null)                // hidemoneybox
  // DrawMoneyBox / ShowCoinsWindow: 8 x 3 tiles at (x + 1, y + 1), "MONEY" or
  // "COINS" (as this game writes them, "Money" and "Coins") at the top left,
  // the amount in the small font right-aligned to
  // 64 at y 12. The floor window: 7 x 4 tiles at (22, 1), "Now on:" at
  // (0, 2), the floor right-aligned to 56 at y 16.
  const fieldWins = {};
  function fieldCanvas() {
    let c = document.getElementById("field-windows");
    if (!c) {
      const overlay = document.getElementById("overlay");
      c = document.createElement("canvas");
      c.id = "field-windows"; c.className = "overlay hidden"; c.width = overlay.width; c.height = overlay.height;
      overlay.parentNode.insertBefore(c, overlay);
    }
    return c;
  }
  function drawFieldWindows(s) {
    const pal = G().palettes.std3;
    const win = (l, t, w, h) => { s.frame("std", pal, l, t, w, h); s.fill(l * 8, t * 8, w * 8, h * 8, pal[1]); };
    for (const [name, w] of Object.entries(fieldWins)) {
      if (name === "floor") {
        win(22, 1, 7, 4);
        s.text("Now on:", 176, 8 + 2, pal[2], pal[3]);
        s.text(w.label, 176 + 56 - s.textWidth(w.label), 8 + 16, pal[2], pal[3]);
        continue;
      }
      const l = w.x + 1, t = w.y + 1, x = l * 8, y = t * 8;
      win(l, t, 8, 3);
      // (Or another box like them, with its own words: the Pokéathlon's Athlete Points.)
      s.text(w.label || (name === "money" ? "Money" : "Coins"), x, y, pal[2], pal[3]);
      const amount = w.text || (name === "money" ? "¥" + w.amount : String(w.amount) + " Coins");
      s.text(amount, x + 64 - s.textWidth(amount, "small"), y + 12, pal[2], pal[3], "small");
    }
  }
  function fieldWindow(name, spec) {
    if (spec) fieldWins[name] = spec; else delete fieldWins[name];
    const c = fieldCanvas();
    if (!Object.keys(fieldWins).length) { c.classList.add("hidden"); return; }
    const s = Surface();
    drawFieldWindows(s);
    s.show(c);
    c.classList.remove("hidden");
  }

  // ---------- Blacking out (src/field_screen_effect.c) ----------
  //
  // The screen fades to black; then Task_RushInjuredPokemonToCenter's text on
  // the black screen (sWindowTemplate_WhiteoutText: tiles 0, 5, 30 x 11; the
  // text at 2, 8, white with a dark gray shadow, a pixel between letters),
  // written out a letter a frame (A doesn't hurry it), until A. The canvas is
  // left black (and showing) for whatever comes next.
  async function blackScreen(canvas, text) {
    const g = canvas.getContext("2d");
    canvas.classList.remove("hidden");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (let f = 1; f <= 16; f++) {
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = "rgba(0, 0, 0, " + f / 16 + ")";
      g.fillRect(0, 0, canvas.width, canvas.height);
      await nextFrame(); await nextFrame();
    }
    // (FireRed's line breaks, unless a line runs off the screen: a longer
    // name, or this game's lower-case letters, are wider than FireRed's.)
    const m = Surface(), wide = (t) => m.textWidth(t) + t.length;   // (a pixel between letters)
    let lines = String(text).split("\n");
    if (lines.some((l) => 2 + wide(l) > W)) {
      const words = lines.join(" ").split(" ");
      lines = [""];
      for (const word of words) {
        const cur = lines[lines.length - 1], next = cur ? cur + " " + word : word;
        if (cur && 2 + wide(next) > W) lines.push(word); else lines[lines.length - 1] = next;
      }
    }
    const total = lines.reduce((n, l) => n + l.length, 0);
    const draw = (shown) => {
      const s = Surface();
      s.fill(0, 0, W, H, [0, 0, 0]);
      let left = shown;
      lines.forEach((line, i) => {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length;
        if (part) s.text(part, 2, 40 + 8 + 16 * i, [255, 255, 255], [98, 98, 98], "normal", null, 1);
      });
      s.show(canvas);
    };
    for (let n = 0; n <= total; n++) { draw(n); await nextFrame(); }
    await keys((k) => (k === "a" || k === "b" ? true : undefined));
    se();
    draw(0);
  }

  // ---------- How many (src/shop.c, AdjustQuantityAccordingToDPadInput) ----------
  //
  // Over the screen, above the text box: how many you have (IN BAG) on the
  // left, and ×NN with its price on the right. Up / down add or take one
  // (going round past either end), right / left ten (stopping at the ends).
  async function quantity(canvas, opts) {
    const max = Math.max(1, opts.max), std = G().palettes.std2;
    const frame = "type" + ((opts.frame || 0) + 1), fpal = G().frames[frame].palette;
    const money = (n) => "¥" + n.toLocaleString("en-US");
    let n = 1;
    const draw = () => {
      const s = Surface();
      if (opts.inBag != null) {
        s.frame(frame, fpal, 1, 11, 9, 2);
        s.fill(8, 88, 72, 16, std[1]);
        s.text("IN BAG:", 8 + 2, 88 + 1, std[2], std[3]);
        const num = String(opts.inBag);
        s.text(num, 8 + 70 - s.textWidth(num), 88 + 1, std[2], std[3]);
      }
      s.frame(frame, fpal, 17, 11, 12, 2);
      s.fill(136, 88, 96, 16, std[1]);
      s.text("×" + String(n).padStart(2, "0"), 136 + 2, 88 + 1, std[2], std[3]);
      if (opts.unitPrice != null) {
        const price = money(n * opts.unitPrice);
        s.text(price, 136 + 94 - s.textWidth(price), 88 + 1, std[2], std[3]);
      }
      // Arrows above and below, while there's more than one to choose from.
      if (max > 1) {
        // (rows 7, 5, 3, 1 wide: pointing up, the wide row is at the bottom)
        const arrow = (x, y, up) => { for (let r = 0; r < 4; r++) s.fill(x + r, y + (up ? 3 - r : r), 7 - 2 * r, 1, std[2]); };
        arrow(136 + 12, 80 - 5, true); arrow(136 + 12, 104 + 2, false);
      }
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    const r = await keys((k) => {
      const before = n;
      if (k === "up") n = n === max ? 1 : n + 1;
      else if (k === "down") n = n === 1 ? max : n - 1;
      else if (k === "right") n = Math.min(max, n + 10);
      else if (k === "left") n = Math.max(1, n - 10);
      else if (k === "a") { se(); return n; }
      else if (k === "b") { se(); return 0; }
      if (n !== before) draw();
      return undefined;
    });
    canvas.classList.add("hidden");
    return r;
  }

  // The hub handles up to seven digits. Allow temporarily invalid amounts
  // while editing so a change in one column never changes another column.
  async function exchangeAmount(canvas, { max, unit, frame = 0, initial = 1, password = false }) {
    const std = G().palettes.std2, border = "type" + (frame + 1);
    const width = String(max).length, blue = [40, 88, 168], red = [184, 48, 48];
    let amount = initial, column = password ? 0 : width - 1, typing = false, entered = 0;
    const valid = () => password || (amount > 0 && amount <= max);
    function draw() {
      const s = Surface();
      s.frame(border, G().frames[border].palette, 4, 4, 22, 8);
      s.fill(32, 32, 176, 64, std[1]);
      s.text(unit, 37, 33, std[2], std[3]);
      const limit = password ? "" : "Max " + max.toLocaleString("en-US");
      s.text(limit, 203 - s.textWidth(limit), 33, std[2], std[3]);
      const digits = String(amount).padStart(width, "0");
      for (let i = 0; i < width; i++) {
        const x = 120 + (i - (width - 1) / 2) * 18;
        const selected = i === column, color = valid() ? blue : red;
        if (selected) {
          s.fill(x - 7, 56, 15, 17, color);
          for (let r = 0; r < 4; r++) {
            s.fill(x - r, 50 + r, 2 * r + 1, 1, color);
            s.fill(x - r, 78 - r, 2 * r + 1, 1, color);
          }
        }
        if (password && (typing || !selected)) {
          s.fill(x - 2, 62, 5, typing && i >= entered ? 1 : 5, selected ? std[1] : std[2]);
          continue;
        }
        s.text(digits[i], x - Math.floor(s.textWidth(digits[i]) / 2), 57,
          selected ? std[1] : std[2], selected ? color : std[3]);
      }
      const hint = password ? "A: OK   B: Cancel" : !amount ? "Enter at least 1" : amount > max ? "Over the limit" : "A: OK  B: Cancel  START: Max";
      s.text(hint, 120 - Math.floor(s.textWidth(hint) / 2), 80, valid() ? std[2] : red, std[3]);
      s.show(canvas);
    }
    canvas.classList.remove("hidden");
    draw();
    try {
      return await keys(k => {
        if (k === "b") { se(); return password ? null : 0; }
        if (k === "a") {
          if (!valid()) { window.GameAudio?.se?.("se_failure"); return; }
          se(); return amount;
        }
        if (/^[0-9]$/.test(k)) {
          const next = (typing ? amount * 10 : 0) + Number(k);
          if (next >= 10 ** width || (password && typing && entered >= width)) { window.GameAudio?.se?.("se_failure"); return; }
          entered = typing ? entered + 1 : 1;
          amount = next;
          column = width - 1;
          typing = true;
        } else if (k === "Backspace") {
          entered = Math.max(0, entered - 1);
          amount = Math.floor(amount / 10);
          column = width - 1;
          typing = true;
        } else {
          typing = false;
          if (k === "start" && !password) amount = max;
          if (k === "left" || k === "right") column = (column + (k === "left" ? -1 : 1) + width) % width;
          if (k === "up" || k === "down") {
            const place = 10 ** (width - 1 - column), digit = Math.floor(amount / place) % 10;
            amount += ((digit + (k === "up" ? 1 : 9)) % 10 - digit) * place;
          }
        }
        draw();
      }, { numeric: true });
    } finally { canvas.classList.add("hidden"); }
  }

  // ---------- YES / NO (src/menu.c, CreateYesNoMenu) ----------
  //
  // The standard window at tiles (21, 9), 6 x 4, in your frame: YES and NO
  // 14 pixels apart, the ▶ beside them. A picks, B is NO.
  async function yesNo(canvas, opts) {
    const std = G().palettes.std2, frame = "type" + ((opts.frame || 0) + 1);
    let cursor = opts.cursor ? 1 : 0;
    const tx = opts.left != null ? opts.left : 21, ty = opts.top != null ? opts.top : 9;   // (tiles)
    const draw = () => {
      const s = Surface(), x = tx * 8, y = ty * 8;
      s.frame(frame, G().frames[frame].palette, tx, ty, 6, 4);
      s.fill(x, y, 48, 32, std[1]);
      s.text("YES", x + 8, y + 2, std[2], std[3]);
      s.text("NO", x + 8, y + 2 + 14, std[2], std[3]);
      s.text("▶", x, y + 2 + cursor * 14, std[2], std[3]);
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    const r = await keys((k) => {
      if ((k === "up" && cursor) || (k === "down" && !cursor)) { cursor ^= 1; draw(); }
      else if (k === "a") { se(); return cursor === 0; }
      else if (k === "b") { se(); return false; }
      return undefined;
    });
    canvas.classList.add("hidden");
    return r;
  }

  // ---------- The battle menus (src/battle_controller_player.c) ----------
  //
  // The bottom panel (48 lines) as FireRed draws it: its tiles and tilemap
  // (graphics/battle_interface/textbox), the boxes on the right in your window
  // frame (LoadBattleMenuWindowGfx: tiles 0x12 and 0x22, palette 1), and the
  // ▶ cursor (tiles 1-2). Text windows and colours from src/battle_bg.c and
  // battle_message.c: palette 5 is dark text (9, 9, 9) on white with a
  // (26, 26, 25) shadow; the PP line takes its colour from how much is left.
  const P5 = { fg: [72, 72, 72], bg: [248, 248, 248], shadow: [208, 208, 200] };
  function battlePanel(s, which, frameName) {
    const B = G().battle, fr = G().frames[frameName];
    const tileAt = (src, w, t, hf, vf, x0, y0, pal) => {
      const sx = (t % (w / 8)) * 8, sy = Math.floor(t / (w / 8)) * 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const v = parseInt(src[(sy + (vf ? 7 - y : y)) * w + sx + (hf ? 7 - x : x)], 16);
        if (v) s.put(x0 + x, y0 + y, pal[v]);
      }
    };
    s.fill(0, 112, 240, 48, B.palette[0]);
    B.panels[which].forEach((e, i) => {
      const t = e & 0x3ff, hf = e & 0x400, vf = e & 0x800, pal = e >> 12;
      const x0 = (i % 30) * 8, y0 = 112 + Math.floor(i / 30) * 8;
      const frameTile = pal === 1 && ((t >= 0x12 && t <= 0x1a) || (t >= 0x22 && t <= 0x2a));
      if (frameTile) tileAt(fr.px, 24, t - (t >= 0x22 ? 0x22 : 0x12), hf, vf, x0, y0, fr.palette);
      else tileAt(B.tiles, B.tilesWidth, t, hf, vf, x0, y0, B.palette);
    });
  }
  // The ▶ (two tiles) at tile (tx, ty) of the screen: FireRed's dark arrow
  // with its light shadow (colours 9 and 7 of the battle text box's palette).
  // (base: MoveSelectionCreateCursorAt's: 0 the ▶, 27 the one moving while
  // you pick a move to switch with, 29 the one left on the first move.)
  function battleCursor(s, frameName, tx, ty, base) {
    const B = G().battle, pal = B.palette;
    [(base || 0) + 1, (base || 0) + 2].forEach((t, k) => {
      const sx = (t % (B.tilesWidth / 8)) * 8, sy = Math.floor(t / (B.tilesWidth / 8)) * 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const v = parseInt(B.tiles[(sy + y) * B.tilesWidth + sx + x], 16);
        s.put(tx * 8 + x, (ty + k) * 8 + y, v === 1 ? P5.bg : pal[v]);
      }
    });
  }

  // The battle's Yes / No (Cmd_yesnoboxlearnmove): HandleBattleWindow(23, 8,
  // 29, 13) in the battle text box's tiles, "Yes / No" at (25, 9), the ▶ at
  // tile 24. Up / down move, A picks, B is No.
  // (Tiles 0x22-0x2A are your window frame's, loaded there as for the panels.)
  async function battleYesNo(canvas, opts) {
    opts = opts || {};
    const fr = G().frames["type" + ((opts.frame || 0) + 1)];
    let cursor = opts.cursor ? 1 : 0;
    const tile = (s, t, tx, ty) => {
      t -= 0x22;
      const sx = (t % 3) * 8, sy = Math.floor(t / 3) * 8;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const v = parseInt(fr.px[(sy + y) * 24 + sx + x], 16);
        if (v) s.put(tx * 8 + x, ty * 8 + y, fr.palette[v]);
      }
    };
    const draw = () => {
      const s = Surface();
      for (let ty = 8; ty <= 13; ty++) for (let tx = 23; tx <= 29; tx++) {
        const row = ty === 8 ? 0 : ty === 13 ? 2 : 1, col = tx === 23 ? 0 : tx === 29 ? 2 : 1;
        tile(s, 0x22 + row * 3 + col, tx, ty);
      }
      s.fill(25 * 8, 9 * 8, 32, 32, P5.bg);
      s.text("Yes", 25 * 8, 9 * 8 + 2, P5.fg, P5.shadow);
      s.text("No", 25 * 8, 9 * 8 + 18, P5.fg, P5.shadow);
      battleCursor(s, null, 24, 9 + 2 * cursor);
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    const yes = await keys((k) => {
      if (k === "up" && cursor) { cursor = 0; se(); draw(); }
      else if (k === "down" && !cursor) { cursor = 1; se(); draw(); }
      else if (k === "a") { se(); return cursor === 0; }
      else if (k === "b") { se(); return false; }
      return undefined;
    });
    canvas.classList.add("hidden");
    return yes;
  }

  async function battleAction(canvas, opts) {
    const frame = "type" + ((opts.frame || 0) + 1), msg = G().battle.palette;
    let cursor = opts.cursor || 0;
    if(opts.enabled&&!opts.enabled[cursor])cursor=Math.max(0,opts.enabled.findIndex(Boolean));
    // (The Safari Zone's: BALL BAIT / ROCK RUN, "What will …\nthrow?".)
    const LABELS = opts.labels || ["FIGHT", "BAG", "POKéMON", "RUN"];
    const prompt = opts.prompt || ["What will", opts.name + " do?"];
    const draw = () => {
      const s = Surface();
      battlePanel(s, "action", frame);
      // B_WIN_ACTION_PROMPT (tiles 1, 15): "What will\n… do?", white on the message box.
      s.text(prompt[0], 8 + 2, 120 + 2, msg[1], msg[6]);
      s.text(prompt[1], 8 + 2, 120 + 2 + 16, msg[1], msg[6]);
      // B_WIN_ACTION_MENU (tiles 17, 15): FIGHT BAG / POKéMON RUN, 56 apart.
      LABELS.forEach((l, i) => s.text(l, 136 + (i & 1) * 56, 120 + 2 + (i & 2) * 8, P5.fg, P5.shadow));
      battleCursor(s, frame, 16 + 7 * (cursor & 1), 15 + (cursor & 2));
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    const r = await keys((k) => {
      if (["left","right","up","down"].includes(k)) {
        const previous=cursor;cursor ^= (k==="left"||k==="right")?1:2;
        if(opts.enabled&&!opts.enabled[cursor])cursor=opts.enabled.findIndex((on,i)=>on&&i!==previous);
        if(cursor<0)cursor=previous;draw();
      }
      else if (k === "a" && (!opts.enabled||opts.enabled[cursor])) { se(); return ["fight", "bag", "pokemon", "run"][cursor]; }
      else if (k === "b" && opts.canBack) { se(); return "back"; }   // (B_ACTION_CANCEL_PARTNER)
      else if (k === "b" && cursor !== 3) { cursor = 3; draw(); }   // B goes to RUN
      return undefined;
    });
    canvas.classList.add("hidden");
    return { action: r, cursor };
  }

  async function battleMoves(canvas, opts) {
    const frame = "type" + ((opts.frame || 0) + 1), pp = G().battle.pp;
    let moves = opts.moves;
    let cursor = Math.min(opts.cursor || 0, Math.max(0, moves.length - 1));
    // GetCurrentPpToMaxPpState: 3 full / over half, 0 half or less, 1 a quarter or less, 2 none.
    const ppState = (cur, max) => {
      if (max === cur) return 3;
      if (max <= 2) return cur > 1 ? 3 : 2 - cur;
      if (max <= 7) return cur > 2 ? 3 : 2 - cur;
      if (cur === 0) return 2;
      if (cur <= Math.floor(max / 4)) return 1;
      return cur > Math.floor(max / 2) ? 3 : 0;
    };
    // SELECT: "Switch which?" (HandleMoveSwitching): a second cursor picks the
    // move to trade places with; A or SELECT swaps them, B stops.
    let swapping = null;   // the cursor of the move being moved
    const at = (c) => [9 * (c & 1) + 1, 15 + (c & 2)];
    const draw = () => {
      if (opts.onCursor) opts.onCursor(cursor);
      const s = Surface();
      battlePanel(s, "move", frame);
      // B_WIN_MOVE_NAME_1-4 (tiles 2 / 11, rows 15 / 17), small font.
      for (let i = 0; i < 4; i++) {
        const x = (i & 1 ? 11 : 2) * 8, y = (i & 2 ? 17 : 15) * 8 + 1;
        const z = opts.mega && opts.mega.on && opts.mega.names;
        let label = moves[i] ? (z ? z(moves[i]) || "-" : moves[i].name) : "-";
        // Each name has eight tiles before the next cursor or the PP frame.
        // Tighten the gaps first so names like Baby-Doll Eyes stay complete.
        const width = (name) => s.textWidth(name, "small");
        if (width(label) > 64) label = label.replace(/^G-Max /, "G-");
        const fits = (name) => width(name) - (name.length - 1) <= 64;
        if (!fits(label)) {
          while (label && !fits(label + ".")) label = label.slice(0, -1);
          label = label.trimEnd() + ".";
        }
        const excess = width(label) - 64;
        if (excess <= 0) {
          s.text(label, x, y, P5.fg, P5.shadow, "small");
        } else {
          // Spread the reduction across the gaps, at most one pixel per gap.
          let offset = 0;
          for (let j = 0; j < label.length; j++) {
            const shift = Math.round(j * excess / (label.length - 1));
            offset += s.text(label[j], x + offset - shift, y, P5.fg, P5.shadow, "small");
          }
        }
      }
      if (swapping != null) {
        if (swapping !== cursor) battleCursor(s, frame, ...at(swapping), 29);
        battleCursor(s, frame, ...at(cursor), swapping === cursor ? 0 : 27);
        s.text("Switch", 21 * 8, 15 * 8 + 2, P5.fg, P5.shadow);
        s.text("which?", 21 * 8, 15 * 8 + 18, P5.fg, P5.shadow);
        s.show(canvas);
        return;
      }
      battleCursor(s, frame, ...at(cursor));
      // (This game's own) Mega Evolution, with the Mega Ring: START switches
      // it on for the move you pick. The battle shows it as
      // pokeemerald-expansion's trigger beside your healthbox (opts.mega.toggled).
      const m = moves[cursor];
      if (m) {
        const st = ppState(m.pp, m.maxpp), col = [pp[st * 2], pp[st * 2 + 1]];
        s.text("PP ", 21 * 8, 15 * 8 + 2, col[0], col[1], "small");
        const num = m.type === "Shadow" ? "--/--" : m.pp + "/" + m.maxpp;   // (Shadow moves have no PP)
        s.text(num, 24 * 8 + 40 - s.textWidth(num, "small") - 2, 15 * 8 + 2, col[0], col[1], "small");
        s.text("TYPE/" + m.type.toUpperCase(), 21 * 8, 17 * 8 + 2, P5.fg, P5.shadow, "small");
      }
      s.show(canvas);
    };
    canvas.classList.remove("hidden");
    draw();
    // (Two triggers, opts.mega.alt (Mega Evolution and Terastallizing): START
    // switches the one picked (opts.mega.focus) on or off; hold START and
    // press left / right to pick the other, and letting go switches it.)
    const g = opts.mega && !opts.mega.fixed ? opts.mega : null, two = !!(g && g.alt);
    const changed = () => { if (g.toggled) g.toggled(g.on); draw(); };
    const flip = () => { se(); const t = two && g.focus ? g.alt : g; t.on = !t.on; changed(); };
    let startHeld = false;
    const startUp = (e) => {
      if (!["Start", "m", "M"].includes(e.key) || !startHeld) return;
      startHeld = false;
      flip();
    };
    if (two) document.addEventListener("keyup", startUp, true);
    const r = await keys((k) => {
      const go = (c) => { if (c < moves.length && c !== cursor) { cursor = c; if (swapping != null) se(); draw(); } };
      if (startHeld && ["left", "right", "up", "down"].includes(k)) { se(); g.focus = g.focus ? 0 : 1; changed(); }
      else if (k === "left" || k === "right") go(cursor ^ 1);
      else if (k === "up" || k === "down") go(cursor ^ 2);
      else if (swapping != null) {
        if (k === "a" || k === "select") {
          se();
          if (cursor !== swapping) moves = opts.swap(swapping, cursor);
          swapping = null; draw();
        } else if (k === "b") { se(); cursor = swapping; swapping = null; draw(); }
      }
      else if (k === "select" && opts.swap && moves.length > 1) {
        swapping = cursor; cursor = cursor !== 0 ? 0 : 1; draw();
      }
      else if (k === "start" && g) { if (two) startHeld = true; else flip(); }
      else if (k === "a") { se(); return { index: cursor, cursor }; }
      else if (k === "b") { se(); return null; }
      return undefined;
    });
    document.removeEventListener("keyup", startUp, true);
    if (!(opts.keep && r)) canvas.classList.add("hidden");
    return r;
  }

  window.GbaMenus = {
    simulate,
    battleAction: (canvas, ...a) => during("battle", battleAction(canvas, ...a)),
    battleMoves: (canvas, ...a) => during("moves", battleMoves(canvas, ...a)),
    battleYesNo: (canvas, ...a) => during("battleyesno", battleYesNo(canvas, ...a)),
    exchangeAmount: (canvas, opts) => during("exchange", exchangeAmount(canvas, opts)),
    quantity: (canvas, ...a) => during("quantity", quantity(canvas, ...a)),
    listMenu: (canvas, ...a) => during("list", listMenu(canvas, ...a)),
    multichoice: (canvas, ...a) => during("multichoice", multichoice(canvas, ...a)),
    blackScreen: (canvas, ...a) => during("blackscreen", blackScreen(canvas, ...a)),
    fieldWindow,
    yesNo: (canvas, ...a) => during("yesno", yesNo(canvas, ...a)),
    startMenu: (canvas, ...a) => during("start", startMenu(canvas, ...a)),
    mainMenu: (canvas, ...a) => { canvas.classList.remove("hidden"); return during("main", mainMenu(canvas, ...a)); },
    optionMenu: (canvas, ...a) => { canvas.classList.remove("hidden"); return during("option", optionMenu(canvas, ...a)); },
    showing: null,   // "main" or "option" while one is up
    // For other FireRed screens drawn the same way (ui/party-menu.js).
    Surface, keys, se: () => se()
  };
  // (The canvas is the intro's: show it. The next show() of another screen hides it again.)
  function during(name, promise) {
    window.GbaMenus.showing = name;
    return promise.finally(() => { if (window.GbaMenus.showing === name) window.GbaMenus.showing = null; });
  }
})();
