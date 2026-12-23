// Exercise the project’s scene players and save sampled frames for visual review.
const assert = require("node:assert/strict");
const T = require("./lib"), fs = require("node:fs"), path = require("node:path");
const out = process.env.REVIEW_DIR || "/tmp/scene-review";
fs.mkdirSync(out, {recursive:true});
(async () => {
  const missing = new Set();
  const s = await T.start(p => { p.appearance = {hair:"blue",eyes:"green",skin:"deep"}; }, null,
    {onMissing: src => missing.add(src)});
  try {
    await s.boot();
    await s.eval(() => {
      const root = document.querySelector("#scene"), overlay = document.querySelector("#overlay");
      document.querySelector("#world").classList.add("hidden");
      Screen.read = async () => {};
      Screen.say = () => {};
      const render = CharacterStyle.render;
      const styled = new Set();
      CharacterStyle.render = (img, player) => {
        const result = render(img, player);
        if (result !== img) styled.add(img.spritePath);
        return result;
      };
      window.review = async (name) => {
        styled.clear();
        const player = Game.player;
        const mon = species => ({species,name:species,url:Screen.spriteUrl(species),level:40});
        const send = mon("Meowth"), receive = mon("Pikachu");
        const scenes = {
          hatch: () => EggHatchScene.open(root,{mon:receive.url}),
          evolution: () => EvolutionScene.open(root,{from:send.url,into:mon("Persian").url}),
          trade: () => TradeScene.open(root,{send,receive,partner:"Sam",say:Screen.say})
        };
        const active = !!scenes[name], full = ["intro","title","oak"].includes(name);
        root.classList.toggle("hidden",!active);
        overlay.classList.add("hidden");
        const raf = window.requestAnimationFrame, cancel = window.cancelAnimationFrame;
        const queued = new Map();
        let id = 0, clock = performance.now(), done = false, error;
        window.requestAnimationFrame = cb => { queued.set(--id,cb); return id; };
        window.cancelAnimationFrame = key => key < 0 ? queued.delete(key) : cancel(key);
        let scene;
        const play = async () => {
          if (active) {
            scene = await scenes[name]();
            if (scene.fadeIn) await scene.fadeIn();
            return scene.run();
          }
          if (name === "hall") return HallOfFame.show(overlay,{team:[send,receive]},{player});
          if (name === "credits") return HallOfFame.credits(overlay,{player,rival:"Sam"});
          if (name === "hoenn") return HallOfFame.hoennCredits(overlay,{caught:["Meowth"]});
          if (name === "intro") return Intro.movie();
          if (name === "title") return Intro.titleScreen();
          if (name === "oak") {
            Screen.yesNo = async () => true;
            Screen.prompt = async () => {};
            const keys = GbaMenus.keys;
            GbaMenus.keys = async handle => {
              if (!document.querySelector("[data-creator]")) return keys(handle);
              for (const key of ["right","down","right","down","right","down","right","down","right","a"]) handle(key);
              return handle("a");
            };
            NamingScreen.create = () => ({start(){},step(){return true;},draw(){},done:Promise.resolve("MIA")});
            try {
              const result=await Intro.oakSpeech();
              if(result.race!=="hylian"||result.body!=="female")throw Error("Creator choices lost");
              return result;
            } finally { GbaMenus.keys=keys; }
          }
          return RayquazaScene.play(overlay,1,{});
        };
        const frames = [];
        try {
          play().then(()=>done=true,e=>{error=e;done=true;});
          const interval = ["credits","hoenn"].includes(name) ? 150 : name==="hatch" || name==="oak" ? 15 : 45;
          for(let i=0;!done && i<32000;i++){
            if (i%50===0 || !queued.size) await new Promise(r=>setTimeout(r,1));
            clock+=1000/60;
            const tasks = [...queued.values()];
            queued.clear();
            for(const cb of tasks) cb(clock);
            await Promise.resolve(); await Promise.resolve();
            const canvas = active ? root.querySelector("canvas") : full?document.querySelector("#intro"):overlay;
            if (!canvas || i%interval) continue;
            const shot = document.createElement("canvas");
            shot.width=144;shot.height=115;
            const g = shot.getContext("2d");
            if (full) g.drawImage(canvas,0,0,144,115);
            else if (canvas.classList.contains("cinematic")) {
              const screen = document.querySelector(".screen").getBoundingClientRect();
              const box = canvas.getBoundingClientRect();
              if (Math.abs(box.top-screen.top - (screen.bottom-box.bottom)) > 1) throw Error(name+" off-center");
              g.fillStyle = "#000";
              g.fillRect(0,0,144,115);
              g.drawImage(canvas,0,10,144,96);
            } else {
              if (canvas.bandPaint) {
                g.save();g.scale(.6,.6);canvas.bandPaint(g);g.restore();
              } else {
                const band = document.querySelector(".screen-band.on");
                if (band) g.drawImage(band,0,0,144,19);
              }
              g.drawImage(canvas,0,19,144,96);
            }
            frames.push(shot);
          }
          if(error) throw error;
          if(!done || !frames.length) throw Error(name+" did not finish");
          if (overlay.classList.contains("cinematic") || overlay.bandPaint) throw Error("Overlay not restored");
          if (name === "hall" && !styled.has("assets/sprites/trainers/front/player_character.png")) throw Error("Missing custom portrait");
          if (name === "credits" && !styled.has("assets/world/sprites/player_custom_run.png")) throw Error("Missing custom runner");
          const sheet = document.createElement("canvas");
          sheet.width=144*8;sheet.height=115*Math.ceil(frames.length/8);
          frames.forEach((c,i)=>sheet.getContext("2d").drawImage(c,i%8*144,Math.floor(i/8)*115));
          return sheet.toDataURL();
        } finally {
          if (full) Intro.stop();
          scene?.close();
          window.requestAnimationFrame=raf;window.cancelAnimationFrame=cancel;
          for(const cb of queued.values()) raf(cb);
        }
      };
    });
    for (const scene of process.argv.length>2 ? process.argv.slice(2) : ["hatch","evolution","trade","hall","weather","credits","hoenn","intro","title","oak"]) {
      const data = await s.eval(name=>window.review(name),scene);
      fs.writeFileSync(path.join(out,scene+".png"),Buffer.from(data.split(",")[1],"base64"));
      console.log(scene);
    }
    assert.deepEqual([...missing].filter(src => src !== "/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(msg=>!msg.includes("404")),[]);
  } finally {await s.close();}
})();
