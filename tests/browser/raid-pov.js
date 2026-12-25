"use strict";
const T = require("./lib"), assert = require("node:assert/strict");

(async () => {
  const s = await T.start(p => {
    p.party = [Party.create("Mew", 40, {moves:["Tackle"]})];
  }, {map:"PalletTown", x:10, y:10}, {out:"/tmp/raid-pov",
    storage: {"pokemon-options":JSON.stringify({textSpeed:2, battleScene:0, sound:2})}});
  try {
    await s.boot();
    await s.eval(async () => {
      const trainers=["Red","Leaf","Lorelei","Brock","Misty","Lt. Surge","Erika","Koga",
        "Sabrina","Blaine","Bruno","Agatha","Lance","Blue","Giovanni","Lass","Youngster","Hiker"];
      const field=document.createElement("div");
      RaidTrainers.layout(field);
      const left=parseFloat(field.style.getPropertyValue("--raid-trainer-left"));
      const width=parseFloat(field.style.getPropertyValue("--raid-trainer-width"));
      if(Math.abs(left+width/2-50)>0.01||width*2.4<=76)throw Error("Raid trainer placement");
      const height=width*240/112;
      const urls=new Set();
      for(const trainer of trainers){
        const img=new Image();
        const pose=RaidTrainers.pose(trainer);
        img.src=pose.sheet;
        await img.decode();
        if(img.naturalWidth!==64||img.naturalHeight!==320||urls.has(img.src))
          throw Error("Invalid throw strip for "+trainer);
        urls.add(img.src);
        if (["Lass","Youngster","Hiker"].includes(trainer)) continue;
        const late=["Blaine","Lt. Surge","Koga","Lance","Sabrina"].includes(trainer);
        if(!pose.sheet.includes("/back/raid/") || pose.release!==(late?3:2))
          throw Error("Unexpected raid pose for "+trainer);
        const canvas=document.createElement("canvas");
        canvas.width=64;
        canvas.height=320;
        const ctx=canvas.getContext("2d");
        ctx.drawImage(img,0,0);
        const [x,y]=pose.origin;
        const hand=ctx.getImageData(Math.round((x-left)*64/width)-3,pose.release*64+Math.round((y-100+height)*64/height)-3,7,7);
        if(!hand.data.some((v,i)=>i%4===3 && v)) throw Error("Missing throwing hand for "+trainer);
        for(let f=0;f<5;f++){
          const frame=ctx.getImageData(0,f*64,64,64).data;
          if(frame[3] || !frame.slice(-256).some((v,i)=>i%4===3 && v))
            throw Error("Invalid background or baseline for "+trainer+" frame "+f);
        }
      }
    });
    await s.eval(() => {
      const run = BattleScreen.run, play = BattleAnim.play;
      window.trace = {sent:[], attacks:[], forms:[], throws:[], releases:[]};
      const sprite = document.getElementById("sprite-player");
      new MutationObserver(() => {
        if (sprite.classList.contains("in-ball") && sprite.alt && trace.sent.at(-1) !== sprite.alt)
          trace.sent.push(sprite.alt);
      }).observe(sprite, {attributes:true, attributeFilter:["class", "alt"]});
      new MutationObserver(() => {
        const t = document.getElementById("partner-back");
        if (!t || t.classList.contains("hidden") || t.classList.contains("leaving")) return;
        const ball = document.getElementById("throw-ball");
        const name = BattleScreen._test.view.p1.trainer;
        if (ball && !ball.classList.contains("hidden") && trace.releases.at(-1)?.[0]!==name)
          trace.releases.push([name,t.style.backgroundPositionY]);
        if (name && t.style.backgroundImage && trace.throws.at(-1)!==name) trace.throws.push(name);
      }).observe(document.getElementById("field"),{subtree:true,attributes:true,attributeFilter:["class"]});
      BattleAnim.play = function(o) {
        if (o.move) {
          const v = BattleScreen._test.view.p1;
          trace.attacks.push([o.move, sprite.alt, v.teamIndex]);
          trace.forms.push([v.species, v.tera, v.trainer]);
        }
        return play.call(this, o);
      };
      BattleScreen.run = cfg => {
        cfg.seed = 42;
        cfg.levelCap = 100;
        cfg.p1.team[0].moves = ["Tackle"];
        cfg.p2.team[0].moves = ["Water Gun"];
        cfg.p2.team[0].raidHp = 50;
        for (const a of cfg.raidAllies) a.set.moves = ["Tackle"];
        cfg.opponent = b => {
          b.raidTarget = () => b.turn === 1 ? b.raidAllies[1] : b.sides.p1.active;
          return {type:"move",move:0};
        };
        return run(cfg);
      };
      Game.raidBattle("Shuckle", 40, 5, ["Steelix","Starmie","Vileplume"]);
    });
    let shot = false, trainerShot = false;
    for (const start = Date.now(); ; ) {
      const state = await s.eval(() => ({menu:!!GbaMenus.showing, n:trace.attacks.length, throws:trace.throws.length,
        mon:BattleScreen._test.view?.p1?.species, text:document.getElementById("textbox").innerText}));
      assert(Date.now()-start < 160000, JSON.stringify([state,await s.eval(()=>trace),s.errors.slice(-2)]));
      if (state.menu && state.n >= 10) break;
      if (!trainerShot && state.throws===1) {await s.shot("trainer");trainerShot=true;}
      if (!shot && state.mon === "Starmie-Mega" && state.n >= 3) {await s.shot("defender");shot=true;}
      await s.press("z",80);
    }
    const {sent, attacks, forms, events, current, hp, expected} = await s.eval(() => {
      const {battle,view} = BattleScreen._test;
      return {...trace, events:battle.events.filter(e=>e[0]==="move"), current:view.p1.species,
        hp:view.p1.hp,expected:battle.sides.p1.active.hp};
    });
    assert.deepEqual(await s.eval(()=>trace.throws),["Brock","Misty","Erika"]);
    assert.deepEqual(await s.eval(()=>trace.releases),[["Brock","50%"],["Misty","50%"],["Erika","50%"]]);
    assert.deepEqual(sent,["Mew","Steelix","Starmie","Vileplume"]);
    const slots = {"p1a":["Mew",0],p1r0:["Steelix",100],p1r1:["Starmie",101],p1r2:["Vileplume",102]};
    assert.deepEqual(attacks,events.map(([,who,move,target])=>[move,...slots[(who.startsWith("p2")?target:who).split(":")[0]]]));
    assert(attacks.some(([move,name])=>move==="Water Gun" && name==="Starmie"));
    assert(attacks.some(([move,name])=>move==="Water Gun" && name==="Mew"));
    for (const [i, [, name, slot]] of attacks.entries()) {
      const [species, tera, trainer] = forms[i];
      assert.equal(species, ["Steelix","Starmie"].includes(name) ? name+"-Mega" : name);
      assert.equal(!!tera, slot !== 0);
      if (slot === 101) assert.equal(trainer, "Misty");
    }
    assert.equal(current,"Mew");
    assert.equal(hp,expected);
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
    console.log("Sequential throws, attacking and defending views, and command restoration passed.",attacks);
  } finally {await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
