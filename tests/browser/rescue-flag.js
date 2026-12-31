"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
const {controls}=require("./rescue-route");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Charmander",partner:"Squirtle",cleared:[0,1,17,42,53],
      story:["awake","friends","base","Smeargle","Smeargle rescued","Sky Blue Plains"],artistName:"AB",
      levels:{Charmander:70,Squirtle:70}});
  },{map:"RescueBase",x:17,y:14,facing:"up"},{onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);},out:process.env.FLAG_OUT||"/tmp/rescue-flag",storage:{"pokemon-sound":"off"}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue;
    return {map:Overworld.position().map,idle:Overworld.idle(),menu:GbaMenus.showing,zone:t.run?.zone,depth:t.run?.depth,
      pending:!!t.flagPending,kind:t.flagKind||0,artist:t.artistName,cleared:t.cleared};
  });
  const {advance,idle,dungeon}=controls(s,state,async()=>{});
  async function talk(){
    const index=await s.eval(async()=>{
      const t=Game.player.realms.rescue,a=RescueFriends.home("Smeargle"),m=WORLD_MAPS[a.map];
      Rescue.visit(t,a);
      const npc=m.signs.find(n=>n.name==="Smeargle");
      npc.next=Infinity;
      for(const [dx,dy,facing] of [[0,1,"up"],[0,-1,"down"],[1,0,"left"],[-1,0,"right"]]){
        const x=npc.x+dx,y=npc.y+dy;
        if(m.collision[y*m.width+x])continue;
        await Overworld.teleport({map:a.map,x,y,facing});
        return t.team.includes(npc.name)||RescueFriends.fits(t,npc.name)?1:0;
      }
      throw Error("No open tile by Smeargle");
    });
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    assert.match(await s.eval(()=>document.querySelector(".rescue-opening").getAttribute("aria-label")),/^AB:/);
    if(index)await s.press("ArrowDown");
    await s.shot("resident");await s.press("z");
  }
  try{
    await s.boot();await s.wait(900);await s.shot("original");
    for(const yes of [false,true]){
      await talk();
      await advance(p=>p.menu==="multichoice",50);
      await s.wait(250);await s.shot("design");
      if(yes)await s.press("ArrowDown");
      await s.press("z");await advance(idle,90);
      assert.equal((await state()).pending,yes);
    }
    await talk();await s.wait(1000);await s.shot("pending");await advance(idle,90);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({waitUntil:"domcontentloaded",timeout:120000});await s.boot();
    const before=await state();
    assert(before.pending&&before.artist==="AB"&&!before.kind);
    // Use keyboard input for the last floor and the actual day transition.
    await s.eval(async()=>{
      const t=Game.player.realms.rescue;
      Rescue.begin(t,0,1);t.run.depth=2;
      await Overworld.teleport(Rescue.advance(t));
    });
    await dungeon(0,"outing",2);
    const after=await state();
    assert(!after.pending&&after.kind===1);
    await s.eval(()=>Overworld.teleport({map:"RescueBase",x:17,y:14,facing:"up"}));
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({waitUntil:"domcontentloaded",timeout:120000});await s.boot();await s.wait(800);
    assert.equal((await state()).kind,1);
    await s.shot("painted");
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404 (Not Found)")),[]);
    console.log("Nickname, flag refusal, request, pending dialogue, day change and reload passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
