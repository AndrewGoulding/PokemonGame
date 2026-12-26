"use strict";
const T = require("./lib"), assert = require("node:assert/strict");

(async () => {
  const s = await T.start(p => {
    Object.assign(p,{look:"custom",race:"human",body:"male"});
    p.party = [Party.create("Mew", 40, {moves:["Tackle"]})];
  }, {map:"PalletTown", x:10, y:10}, {out:"/tmp/raid-pov",
    storage: {"pokemon-options":JSON.stringify({textSpeed:2, battleScene:0, sound:2})}});
  try {
    await s.boot();
    await s.eval(async () => {
      const trainers=["Red","Leaf","Lorelei","Brock","Misty","Lt. Surge","Erika","Koga",
        "Sabrina","Blaine","Bruno","Agatha","Lance","Blue","Giovanni","Lass","Youngster","Hiker"];
      for(const race of Object.keys(REALM_RACES)) for(const body of ["male","female"]){
        const p={race,body};
        const regular=RacePortraits.battleLayout(p,false);
        const raid=RacePortraits.battleLayout(p,false,true);
        if(raid.left+raid.size/2!==120 || raid.size!==regular.size || raid.top!==regular.top ||
           raid.crop!==regular.crop || raid.origin[1]!==regular.origin[1] ||
           Math.abs((raid.origin[0]-regular.origin[0])*2.4-50)>.001) throw Error("Player framing "+race+body);
      }
      const urls=new Set();
      for(const trainer of trainers){
        const img=new Image();
        const pose=RaidTrainers.pose(trainer);
        img.src=pose.sheet;
        await img.decode();
        if(img.naturalWidth!==64||img.naturalHeight!==320||urls.has(img.src))
          throw Error("Invalid throw strip for "+trainer);
        urls.add(img.src);
        const {left,top,size,crop,origin:[x,y]}=pose.frame;
        if(left+size/2!==120 || top+crop*size/64!==112 || y>=100)throw Error("Placement "+trainer);
        const local=["Lass","Youngster","Hiker"].includes(trainer);
        const late=["Blaine","Lt. Surge","Koga","Lance","Sabrina"].includes(trainer);
        if(!local && (size!==128 || !pose.sheet.includes("/back/raid/") || pose.release!==(late?3:2)))
          throw Error("Unexpected raid pose for "+trainer);
        const canvas=document.createElement("canvas");
        canvas.width=64;
        canvas.height=320;
        const ctx=canvas.getContext("2d");
        ctx.drawImage(img,0,0);
        const standing=ctx.getImageData(0,0,64,64).data;
        const first=Math.floor(standing.findIndex((v,i)=>i%4===3&&v)/256);
        if(Math.abs((crop-first)*size/64-58)>3)throw Error("Visible height "+trainer);
        if(local)continue;
        const hand=ctx.getImageData(Math.round((x*2.4-left)*64/size)-3,pose.release*64+Math.round((y*1.12-top)*64/size)-3,7,7);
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
    const shots=new Set();
    let shot = false;
    for (const start = Date.now(); ; ) {
      const state = await s.eval(() => ({menu:!!GbaMenus.showing, n:trace.attacks.length, throws:trace.throws.length,
        mon:BattleScreen._test.view?.p1?.species, text:document.getElementById("textbox").innerText}));
      assert(Date.now()-start < 160000, JSON.stringify([state,await s.eval(()=>trace),s.errors.slice(-2)]));
      if (state.menu && state.n >= 10) break;
      if (!shots.has(state.throws)) {
        const box=await s.eval(()=>{
          const t=document.querySelector(".field.raid .trainer-back:not(.hidden):not(.leaving)");
          if(!t)return null;
          const r=t.getBoundingClientRect(),f=t.parentElement.getBoundingClientRect();
          return [(r.left+r.width/2-f.left)*240/f.width,r.width*240/f.width];
        });
        if(box && Math.abs(box[0]-120)<.1){
          assert(Math.abs(box[1]-128)<.1);
          await s.shot("trainer-"+state.throws);
          shots.add(state.throws);
        }
      }
      if (!shot && state.mon === "Starmie-Mega" && state.n >= 3) {await s.shot("defender");shot=true;}
      await s.press("z",80);
    }
    const {sent, attacks, forms, events, current, hp, expected} = await s.eval(() => {
      const {battle,view} = BattleScreen._test;
      return {...trace, events:battle.events.filter(e=>e[0]==="move"), current:view.p1.species,
        hp:view.p1.hp,expected:battle.sides.p1.active.hp};
    });
    assert.equal(shots.size,4);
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
