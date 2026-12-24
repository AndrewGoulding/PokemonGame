// Restrained, map-specific environmental animation for authored and generated regions.
// Complements their authored PNGs without changing collisions, warps or NPCs.
// Drawn after the base map and before characters; only visible tiles are visited.
(function () {
  "use strict";
  const TILE = 16;
  const regions = new Set(["orre", "sinnoh", "unova", "kalos"]);
  function theme(m) {
    const name = m.name || "";
    const region = m.region || (/^(Platinum|Sinnoh)/.test(name) ? "sinnoh" : "");
    if (m.cityLayout) {
      if (!["city","town","route","cave"].includes(m.type)) return null;
      if (/^Paldea(AreaZero|Underdepths)/.test(name)) return "mineral";
      if (/^Kalos(SnowbelleCity|Route17|FrostExterior)$/.test(name)) return "snow";
      if (/^KalosRoute1[456]$/.test(name)) return "leaves";
      if (name === "KalosRoute13") return "sand";
      if (/^(Kalos|Alola|BW1|Galar).*(Forest|Glimwood|Slumbering|Laverre|PokemonVillage)/.test(name)) return "fireflies";
      if (/^(Kalos|Alola|BW1)/.test(name)) return "ripples";
      return null;
    }
    if (!regions.has(region)) return null;
    if (region === "orre") {
      if (/Phenac|Agate|RelicForest/.test(name)) return "spring";
      if (/Pyrite|Under|Realgam|Outskirt/.test(name)) return "embers";
      return "dust";
    }
    if (region === "sinnoh") {
      if (/Floaroma|Flower|EternaForest|Meadow|FlowerParadise/.test(name)) return "pollen";
      if (/Snowpoint|Route216|Route217|Acuity|MtCoronet|SpearPillar/.test(name)) return "frost";
      if (/Pastoria|Sunyshore|Canalave|IronIsland/.test(name)) return "glitter";
      return null;
    }
    if (region === "unova") {
      if (/Nimbasa|Castelia|BlackCity|JoinAvenue|Pokestar/.test(name)) return "neon";
      if (/Driftveil|Virbank|Humilau|Undella|Marine|Seaside/.test(name)) return "glitter";
      if (/Lostlorn|Pinwheel|WhiteForest|Floccesy|VillageBridge/.test(name)) return "pollen";
      if (/TwistMountain|GiantChasm|Lacunosa/.test(name)) return "frost";
      return null;
    }
    if (/Lumiose|PrismTower/.test(name)) return "lamps";
    if (/Laverre|Parfum|Route4|Route7|SantaluneForest|WindingWoods/.test(name)) return "pollen";
    if (/ReflectionCave|GlitteringCave|TerminusCave/.test(name)) return "crystal";
    if (/Cyllage|Shalour|AzureBay|Coumarine/.test(name)) return "glitter";
    return null;
  }
  function noise(x, y, seed) {
    let n = (Math.imul(x + 83, 374761393) + Math.imul(y + 47, 668265263) +
      Math.imul(seed + 7, 1442695041)) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
    return (n ^ (n >>> 16)) >>> 0;
  }
  const paints = {
    spring: ["#a4ebee", "#fcf4ce"],
    embers: ["#e9ab6d", "#f2cf88"],
    dust: ["#f0d4a3", "#e7be89"],
    pollen: ["#f2e4b0", "#f2cfd2"],
    frost: ["#ebf6fa", "#bbdce9"],
    glitter: ["#a3e5ed", "#f5f6dc"],
    neon: ["#efd39b", "#d5a0d8"],
    lamps: ["#f5e5b2", "#fdf6d1"],
    crystal: ["#b8e9ec", "#e1d2f4"]
  };
  const stillField = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  // The Kalos and Paldea plans use world coordinates. Animation phases stay
  // fixed to each tile while the camera moves and never consume gameplay RNG.
  function detail(g, kind, px, py, wet, seed, t) {
    if (wet) {
      const phase = (seed + t) % 36;
      if (phase >= 9) return 0;
      const r = Math.min(phase, 8 - phase);
      g.fillStyle = "rgba(228,255,255,0.76)";
      g.fillRect(px + 8 - r, py + 4 + (seed % 8), 1 + 2 * r, 1);
      if (r >= 3) g.fillRect(px + 8, py + 2 + (seed % 8), 1, 5);
      return 1;
    }
    if (kind === "ripples" || seed % (kind === "snow" ? 6 : 13)) return 0;
    const phase = (t + seed) % 32;
    if (phase > 24) return 0;
    const dx = Math.round(3 * Math.sin(phase / 4 + seed));
    const a = px + 8 + dx, b = py + (phase >> 1);
    if (kind === "sand") {
      g.fillStyle = "rgba(255,228,169,.65)";
      g.fillRect(px + Math.floor(phase / 3), py + seed % 14, 6, 1);
    } else if (kind === "mineral" || kind === "fireflies") {
      g.fillStyle = kind === "mineral" ? "rgba(124,248,255,.3)" : "rgba(253,249,102,.35)";
      g.fillRect(a - 1, py + 12 - (phase >> 1), 4, 4);
      g.fillStyle = kind === "mineral" ? "#eaffff" : "#fffda4";
      g.fillRect(a, py + 13 - (phase >> 1), 2, 2);
    } else {
      g.fillStyle = kind === "snow" ? "#fff" : "#cd6339";
      g.fillRect(a, b, 2, 2);
      if (kind === "leaves") { g.fillStyle = "#ffbf52"; g.fillRect(a + (dx > 0 ? 1 : -1), b, 2, 1); }
    }
    return 1;
  }
  function render(g, name, offsetX, offsetY, tick) {
    if (stillField?.matches) return 0;
    const m = window.WORLD_MAPS?.[name];
    if (!m || !Array.isArray(m.collision) || !Array.isArray(m.behavior) ||
      m.collision.length !== m.width * m.height) return 0;
    const kind = theme(m);
    if (!kind) return 0;
    const now = tick ?? performance.now(), t = Math.floor(now / 90);
    const palette = paints[kind], frame = Math.floor(now / 220);
    const W = g.canvas?.width || 240, H = g.canvas?.height || 192;
    const left = Math.max(0, Math.floor(-offsetX / TILE) - 1);
    const top = Math.max(0, Math.floor(-offsetY / TILE) - 1);
    const right = Math.min(m.width, Math.ceil((W - offsetX) / TILE) + 1);
    const bottom = Math.min(m.height, Math.ceil((H - offsetY) / TILE) + 1);
    if (left >= right || top >= bottom) return 0;
    const seed = name.length * 41 + name.charCodeAt(0);
    // Construct this small set once per visible frame rather than scanning
    // actors and event records for each of the ~200 visible tiles.
    const reserved = new Set([
      ...(m.people || []), ...(m.warps || []), ...(m.signs || []),
      ...(m.triggers || []), ...(m.hidden || [])
    ].filter(a => Number.isInteger(a.x) && Number.isInteger(a.y))
      .map(a => a.y * m.width + a.x));
    let count = 0;
    g.save();
    // Infrequent highlight pixels; don't paint over event tiles, entrances,
    // or actors. All changes are visual only and never alter map records.
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const i = y * m.width + x, solid = !!m.collision[i];
      const wet = m.behavior[i] === 0x10, r = noise(x, y, seed);
      if (reserved.has(i)) continue;
      if (m.cityLayout) {
        count += detail(g, kind, offsetX + x * TILE, offsetY + y * TILE, wet || m.behavior[i] === 0x11, r, t);
        continue;
      }
      let eligible = false;
      if (kind === "spring" || kind === "glitter") eligible = wet || (!solid && (r % 13 === 0));
      else if (kind === "embers" || kind === "lamps" || kind === "neon" || kind === "crystal")
        eligible = solid && r % 8 === 0;
      else if (kind === "frost") eligible = !solid && r % 12 === 0;
      else eligible = !solid && r % 11 === 0;
      if (!eligible || (r >>> 7) % 5 !== frame % 5) continue;
      const px = offsetX + x * TILE, py = offsetY + y * TILE;
      const drift = (frame + (r >>> 12)) % 6;
      g.globalAlpha = kind === "neon" || kind === "lamps" ? 0.38 : 0.31;
      g.fillStyle = palette[r % 2];
      if (kind === "glitter" || kind === "spring" || kind === "crystal") {
        g.fillRect(px + 6, py + 5, 1, 7);
        g.fillRect(px + 3, py + 8, 7, 1);
        g.fillRect(px + 5, py + 7, 3, 3);
      } else if (kind === "neon" || kind === "lamps") {
        g.fillRect(px + 3, py + 4, 4, 2);
        g.fillRect(px + 10, py + 4, 3, 2);
        g.fillRect(px + 5, py + 7, 6, 1);
      } else if (kind === "frost") {
        g.fillRect(px + 5 + drift, py + 3, 2, 2);
        g.fillRect(px + 2 + drift, py + 10, 1, 2);
      } else {
        g.fillRect(px + 3 + drift, py + 8 - (frame % 4), 2, 2);
        if (kind === "pollen") g.fillRect(px + 12 - drift, py + 11, 1, 1);
      }
      count++;
    }
    // The three 3x2 cataracts in tools/plans/paldea-routes.js.
    if (name === "PaldeaAreaZeroUpper" && left < 31 && right > 28) {
      g.fillStyle = "rgba(240,255,255,.72)";
      for (const row of [6, 11, 22]) {
        if (row >= bottom || row + 2 <= top) continue;
        for (let j = 0; j < 11; j++) {
          const x = offsetX + 28 * TILE + j * 4 + 2, y = offsetY + row * TILE;
          g.fillRect(x, y + (t * 3 + j * 11) % 26, 1, 6);
          g.fillRect(x - 1, y + 30 - (t + j * 5) % 3, 3, 2);
          count++;
        }
      }
    }
    g.restore();
    return count;
  }
  window.RegionAmbience = { render, theme };
})();
