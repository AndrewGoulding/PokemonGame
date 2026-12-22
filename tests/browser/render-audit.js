// Exercise the actual renderer, sampling at its maximum 250 ms catch-up interval.
const assert = require("node:assert/strict");
const T = require("./lib");
(async () => {
  const missing = new Set();
  const s = await T.start(p => { p.party = [Party.create("Mew", 50)]; }, { map: "PalletTown", x: 10, y: 10 }, {onMissing: path => missing.add(path)});
  try {
    s.page.on("console", msg => {
      if (msg.text().startsWith("Frame review")) console.log(msg.text());
    });
    await s.boot();
    for (const width of [360, 720, 1280]) {
      await s.page.setViewportSize({width, height: 900});
      await s.wait(150);
      const layout = await s.eval(() => {
        const rect = sel => document.querySelector(sel).getBoundingClientRect();
        const full = rect(".screen"), gba = rect(".gba");
        if (!gba.width || Math.abs(gba.bottom - full.bottom) > 2 || Math.abs(gba.height - gba.width * 2/3) > 2 ||
            Math.abs(full.height - gba.height - gba.width * 32/240) > 3) throw Error("Screen misalignment " + JSON.stringify([full,gba]));
        const check = (el, box, name) => {
          const hidden = el.classList.contains("hidden");
          el.classList.remove("hidden");
          const r = el.getBoundingClientRect();
          if (hidden) el.classList.add("hidden");
          if (Math.abs(r.width-box.width)>1 || Math.abs(r.height-box.height)>1 ||
              Math.abs(r.top-box.top)>1 || Math.abs(r.left-box.left)>1 ||
              Math.abs(r.width * el.height / el.width - r.height)>1)
            throw Error(name + " misaligned " + JSON.stringify([r,box,el.width,el.height]));
        };
        for (const sel of ["#intro","#world","#overlay-full"]) check(document.querySelector(sel),full,sel);
        const menus = document.querySelectorAll(".gba > canvas.party-menu, #overlay");
        for (const el of menus) check(el,gba,el.className);
        // These panels allocate their canvases on first use.
        for (const cls of ["party-menu pokegear","party-menu safari-objects","slot-machine","voltorb-flip","naming-canvas"]) {
          const panel = document.createElement("canvas");
          panel.className = cls;
          panel.width = 480; panel.height = 320;
          document.querySelector(".gba").append(panel);
          check(panel,gba,cls);
          panel.remove();
        }
        const scene = document.createElement("div");
        scene.className = "scene evo";
        document.querySelector(".gba").append(scene);
        const canvas = document.createElement("canvas");
        canvas.width=480; canvas.height=320;
        scene.append(canvas);
        for (const cls of ["world evo-scene","world evo-scene athlon-canvas"]) {
          canvas.className=cls;
          check(canvas,gba,cls);
        }
        scene.remove();
        return menus.length;
      });
      console.log(width, layout, "menu canvases");
    }
    const colors = await s.eval(async () => {
      const rows = {};
      for (const suffix of ["", "_run", "_bike", "_wheelie", "_surf", "_fish", "_ride", "_item", "back", "front"]) {
        const img = new Image();
        img.src = ["back","front"].includes(suffix) ? "assets/sprites/trainers/" + (suffix === "back" ? "back/" : "front/") + "player_character.png" :
          "assets/world/sprites/player_custom" + suffix + ".png";
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width; c.height = img.height;
        const g = c.getContext("2d"); g.drawImage(img,0,0);
        const original = g.getImageData(0,0,c.width,c.height).data;
        rows[suffix || "walk"] = Object.entries({ hair:"blue", skin:"deep", eyes:"green" }).map(([key,value]) => {
          const styled = CharacterStyle.render(img, {look:"custom", appearance:{[key]:value}});
          const data = styled.getContext("2d").getImageData(0,0,c.width,c.height).data;
          let changed = 0;
          for (let i=0;i<data.length;i+=4) {
            if (data[i+3] !== original[i+3]) throw Error("Transparency changed");
            if (data[i] !== original[i]) changed++;
          }
          return changed;
        });
      }
      return rows;
    });
    console.log(colors);
    for (const [sheet,[hair,skin,eyes]] of Object.entries(colors))
      assert(hair && skin && (sheet === "back" || eyes), sheet + " palette");
    // Read back the pixel art at native resolution when exporting the sheets.
    if (process.env.REVIEW_DIR) await s.page.setViewportSize({width:280,height:650});
    const results = await s.eval(async capture => {
      const field = document.querySelector("#field"), sprites = ["player","foe"].map(id => document.querySelector("#sprite-"+id));
      field.classList.remove("hidden");
      const mons = ["Mew","Meowth"].map(name => ({name,hp:30,maxHP:50}));
      for (const [i,img] of sprites.entries()) {
        img.classList.remove("hidden"); img.src = Screen.spriteUrl(mons[i].name,"",!i,false); await img.decode();
      }
      // Let the entry opacity transition settle before sampling visibility.
      await new Promise(resolve => setTimeout(resolve,500));
      const original = window.requestAnimationFrame;
      const context = CanvasRenderingContext2D.prototype, draw = context.drawImage;
      let painted, invalid;
      context.drawImage = function(img,...args) {
        const index = sprites.indexOf(img);
        if (index !== -1) {
          const m = this.getTransform();
          if (![m.a,m.b,m.c,m.d,m.e,m.f,...args].every(Number.isFinite)) invalid = true;
          if (args.at(-2) > 0 && args.at(-1) > 0 && this.globalAlpha > 0) painted.add(index);
        }
        return draw.call(this,img,...args);
      };
      const D = BATTLE_ANIM_DATA, cases = Object.keys(MOVES).map(move => ({move}));
      for (const anim of ["general","status","special"]) for (const id of Object.keys(D.anims[anim])) {
        if (!["POKEBLOCK_THROW","ROCK_THROW","GHOST_GET_OUT","BALL_THROW_WITH_TRAINER"].includes(id))
          cases.push({anim,id,arg:id==="STATS_CHANGE"?D.stats.STAT_ANIM_PLUS2+D.stats.STAT_SPEED:id==="TURN_TRAP"?BattleAnim.moveId("Wrap"):0});
      }
      // Build strips of early, middle and late frames without retaining entire animations.
      const sheet = document.createElement("canvas");
      const columns = 32, w = 64, h = 40;
      const pages = [];
      if (capture) {
        sheet.width = columns*w;
        sheet.height = Math.ceil(cases.length/columns)*h;
        for (let i=0;i<3;i++) pages.push(sheet.cloneNode().getContext("2d"));
      }
      const failures = [];
      for (const [n,test] of cases.entries()) {
        if (capture && n%64===0) {
          console.log("Frame review", n, "/", cases.length);
          await new Promise(resolve => setTimeout(resolve,0));
        }
        painted = new Set();
        invalid = false;
        let time = performance.now(), frames = 0;
        const samples = [];
        window.requestAnimationFrame = fn => queueMicrotask(() => {
          if (capture) {
            const thumb = document.createElement("canvas");
            thumb.width = w; thumb.height = h;
            const ctx = thumb.getContext("2d");
            ctx.fillStyle = "#bcd5c4";
            ctx.fillRect(0,0,w,h);
            ctx.drawImage(canvas,0,0,w-1,h-1);
            samples.push(thumb);
          }
          frames++;
          fn(time+=250);
        });
        const o = {...test, field,sprites,mons,attacker:0,target:1,seed:7,ball:"poke-ball",ballCase:4};
        const played = BattleAnim.play(o);
        const canvas = field.querySelector(".battle-anim-screen"), r = canvas?.getBoundingClientRect(), f = field.getBoundingClientRect();
        if (!await played || invalid || !frames || (test.move && painted.size !== 2) ||
            !r || !r.width || Math.abs(r.width-f.width)>1 || Math.abs(r.bottom-f.bottom)>1 ||
            Math.abs(r.top - document.querySelector(".screen").getBoundingClientRect().top)>1 ||
            o.boxes.some((b,i)=>!b || Math.abs(b.size - (i ? 72 : 96))>0.1) ||
            canvas.isConnected || sprites.some(im=>getComputedStyle(im).visibility==="hidden") || o.boxes.some(b=>!b || b.size<=0 || b.cx<0 || b.cx>240))
          failures.push(test.move || test.id);
        window.requestAnimationFrame = original;
        pages.forEach((ctx,i) => ctx.drawImage(samples[Math.floor((samples.length-1)*[0.2,0.5,0.8][i])],n%columns*w,Math.floor(n/columns)*h));
      }
      context.drawImage = draw;
      if (capture) window.reviewPages = pages.map(ctx => ctx.canvas.toDataURL());
      return {count:cases.length, failures, labels:capture ? cases.map(t=>t.move || t.id) : null};
    }, !!process.env.REVIEW_DIR);
    if (results.labels) {
      const fs = require("node:fs"), path = require("node:path");
      const dir = process.env.REVIEW_DIR;
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,"labels.txt"),results.labels.join("\n"));
      for (const [i,url] of (await s.eval(()=>window.reviewPages)).entries())
        fs.writeFileSync(path.join(dir,"battle-"+i+".png"),Buffer.from(url.split(",")[1],"base64"));
      delete results.labels;
    }
    console.log(results, [...missing], s.errors.slice(0,5));

    assert.deepEqual(results.failures, []);
    assert.deepEqual([...missing].filter(path => path !== "/favicon.ico"), []);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  } finally { await s.close(); }
})();
