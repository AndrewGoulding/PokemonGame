// Play the opening with keys from a fresh Mystery Dungeon slot at the hub.
// Optional argument: an earned checkpoint through the Magnemite rescue.
// Read the live floor for navigation. Never change the floor or the team.
"use strict";
const T=require("./lib"),{plan}=require("./rescue-walkthrough"),fs=require("node:fs"),assert=require("node:assert/strict");
const out=process.env.RESCUE_OUT||"/tmp/rescue-campaign";
(async()=>{
  const save=process.argv[2]?fs.readFileSync(process.argv[2],"utf8"):undefined;
  const s=await T.start(p=>{p.realms.area="hub";},{map:"PokemonHub",x:13,y:5,facing:"up"},{out,save});
  const {register,destination,walk}=require("./rescue-route").controls(s,()=>s.eval(()=>({
    idle:Overworld.idle(),menu:GbaMenus.showing,...Overworld.position()
  })));
  const checkpoint=async name=>{
    const save=await s.eval(()=>Player.serialize(Game.player));
    const restored=await s.eval(raw=>{
      const t=Player.load(JSON.parse(raw)).player.realms.rescue;
      return JSON.stringify([t.hero,t.partner,t.teamName,t.cleared,t.story,t.money,t.run?.seed]);
    },save);
    const t=JSON.parse(save).realms.rescue;
    assert.equal(restored,JSON.stringify([t.hero,t.partner,t.teamName,t.cleared,t.story,t.money,t.run?.seed]));
    fs.writeFileSync(out+"/"+name+".json",save);
    console.log(name,await s.eval(()=>{const t=Game.player.realms.rescue;return [t.hero,t.partner,t.teamName,t.run?.seed,t.cleared,t.story,Overworld.position()]}));
  };
  const advance=async (label,done)=>{
    let prev="";
    for(let n=0;n<900;n++){
      if(await s.eval(done))return;
      const [name,text,menu]=await s.eval(()=>[!!document.querySelector(".naming-canvas"),document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent,GbaMenus.showing]);
      if(text&&text!==prev){
        console.log(n,menu,text.slice(0,80));
        prev=text;
        if(/token of our thanks|form a rescue team|join me on a rescue team|YOU ARE OUR HERO|Received .*Berry/.test(text))
          await s.shot(label+"-dialogue-"+n);
      }
      if(name){
        await s.wait(900);
        if(await s.eval(()=>!!Game.player.realms.rescue.cleared.length)){await s.press("z");await s.press("ArrowRight");await s.press("z");}
        await s.press("m");await s.press("z");await s.wait(450);
      }else await s.press("z",70);
      if(s.errors.some(e=>!e.includes("404")))throw Error(s.errors.join("\n"));
    }
    throw Error("Dialogue did not finish");
  };
  const dungeon=async zone=>{
    const chord=async keys=>{
      for(const k of keys)await s.page.keyboard.down(k);
      await s.wait(76);
      for(const k of keys.reverse())await s.page.keyboard.up(k);
    };
    if(zone===1){
      const moves=await s.eval(()=>RescueActions.options(Game.player.realms.rescue));
      console.log("Moves",moves);
      await register(moves.find(m=>["Tackle","Scratch","Pound","Peck","Water Gun","Ember","Thundershock"].includes(m))||moves[0]);
    }
    let last=0;
    for(let i=0;i<1400;i++){
      const a=await s.eval(plan,zone);
      if(i%30===0)console.log(i,a.depth,a.hp,a.turn);
      if(a.end||!a.depth)break;
      if(a.busy){await s.press("z",65);continue;}
      if(a.depth!==last){
        console.log(a);
        assert.equal(a.zone,zone);
        assert.equal(a.depth,++last);
        await s.shot("zone-"+zone+"-floor-"+last);
      }
      assert(!a.blocked,JSON.stringify(a));
      const keys=[["Down"],["Down","Right"],["Right"],["Up","Right"],["Up"],["Up","Left"],["Left"],["Down","Left"]][a.d].map(d=>"Arrow"+d);
      if(!a.attack&&a.hp<a.max*0.65&&a.belly>20){await s.press(".",85);continue;}
      if(a.attack){await chord(["c",...keys]);await s.press(a.pp?"v":"z",65);}
      else await chord([...(keys.length===2?["r"]:[]),...keys]);
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing||!Game.player.realms.rescue.run,null,{timeout:500}).catch(()=>{});
    }

    await advance("clear-"+zone,()=>Overworld.idle()&&!GbaMenus.showing&&!Game.player.realms.rescue.run);
    if(!(await s.player()).realms.rescue.cleared.includes(zone)){
      await checkpoint("defeat-"+zone);
      throw Error("Defeated on floor "+last);
    }
    assert.equal(last,[3,5][zone]);
  };
  try{
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    if(!save){
      await advance("quiz",()=>Overworld.position().map==="TinyWoods"&&Overworld.idle());
      await checkpoint("arrival");
    }
    if(!(await s.player()).realms.rescue.cleared.includes(0)){
      if(await s.eval(()=>Overworld.position().map==="MysteryDungeon")){
        await walk("Up","y",15);
        await s.press("z");
        await advance("butterfree",()=>Game.player.realms.rescue.run?.zone===0&&Overworld.idle());
        await checkpoint("woods-retry");
      }
      await dungeon(0);
      await checkpoint("team");
    }
    const here=()=>s.eval(()=>Overworld.position());

    const team=(await s.player()).realms.rescue;
    assert(team.teamName&&team.story.includes("awake"));
    if(!team.cleared.includes(1)){
      if((await here()).map==="RescueBase"){
        if(team.story.includes("First request")){
          await destination(1,"retry");
          await advance("retry",()=>Game.player.realms.rescue.run?.zone===1&&Overworld.idle());
          await checkpoint("retry");
        }else{
          for(const key of ["down","down","down","left","left"])await s.walk(key,1);
          await s.press("ArrowUp",45);
          assert.deepEqual(await here(),{map:"RescueBase",x:15,y:17,facing:"up"});
          await s.shot("mailbox");
          await s.press("z");
          await advance("letter",()=>Game.player.realms.rescue.run?.zone===1&&Overworld.idle());
          await checkpoint("cave");
        }
      }
      await dungeon(1);
      await checkpoint("magnemite");
    }
    await walk("Down","y",22);
    await walk("Right","x",25);
    await s.walk("right",1);
    await advance("square",()=>Overworld.idle()&&Game.player.realms.rescue.story.includes("squareTour"));
    await walk("Right","x",51);
    await s.walk("right",1);
    await advance("office",()=>document.querySelector(".rescue-opening")?.dataset.mode==="missions");
    await s.shot("board");
    await s.press("x");
    await advance("jobs",()=>Overworld.idle()&&Game.player.realms.rescue.story.includes("officeTour"));
    await checkpoint("office");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})();
