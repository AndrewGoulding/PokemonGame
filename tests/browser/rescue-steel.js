// Continue a keyboard campaign from the Post Office tutorial or a base save.
// The board must offer two Tiny Woods rescues. Never replace generated jobs.
"use strict";
const T=require("./lib"),assert=require("node:assert/strict"),fs=require("node:fs");
const out=process.env.RESCUE_OUT||"/tmp/rescue-campaign";
(async()=>{
  const s=await T.start(null,null,{save:fs.readFileSync(process.argv[2]||out+"/office.json","utf8"),out,storage:{"pokemon-sound":"off"}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,r=t.run;
    return {...Overworld.position(),idle:Overworld.idle(),menu:GbaMenus.showing,zone:r?.zone,depth:r?.depth,
      done:r?.completed,story:t.story,cleared:t.cleared,jobs:t.jobs[1],seed:r?.seed};
  });
  const save=async name=>{
    fs.writeFileSync(out+"/"+name+".json",await s.eval(()=>Player.serialize(Game.player)));
    console.log(name,await state());
  };
  const {walk,advance,idle,destination,dungeon,register}=require("./rescue-route").controls(s,state,save);
  const keys=async(...list)=>{for(const k of list)await s.press(k);};
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    const start=await state();
    assert(start.story.includes("officeTour")&&!start.cleared.includes(2));
    if(start.map==="PelipperPostOffice"){
      await walk("Right","x",18);
      await walk("Up","y",19);
      await keys("z","z");
      const board=await s.eval(()=>Game.player.realms.rescue.missions.board);
      assert.deepEqual(board.slice(0,2).map(j=>[j.zone,j.depth,j.type]),[[0,2,0],[0,3,0]],"Expected Tiny Woods rescues on floors 2 and 3");
      await keys("z","z","ArrowDown","z","z","x","ArrowDown","z","z","z","ArrowDown","z","z");
      assert.equal(await s.eval(()=>Game.player.realms.rescue.missions.list.filter(j=>j.active).length),2);
      await keys("z","ArrowUp","z");
      await advance(p=>p.zone===0&&idle(p),60);
      await save("jobs-start");
      await dungeon(0,"jobs");
    }
    if(start.zone===2){
      assert(start.story.includes("Dugtrio"));
    }else{
      const base=await state();
      assert.equal(base.map,"RescueBase");
      assert.equal(base.jobs,2);
      if(!base.story.includes("Dugtrio")){
        await walk("Down","y",20);
        await walk("Left","x",15);
        await s.press("ArrowUp",60);
        await advance(p=>idle(p)&&p.story.includes("Dugtrio"),300);
        await save("dugtrio");
      }
      if((await state()).x===15)await walk("Right","x",17);
      await destination(2,"steel");
      await advance(p=>p.zone===2&&idle(p),200);
      await save("steel-start");
      const moves=await s.eval(()=>RescueActions.options(Game.player.realms.rescue));
      const move=["Water Gun","Ember","Thundershock","Tackle","Scratch","Pound"].find(m=>moves.includes(m));
      if(move)await register(move);
    }
    try{await dungeon(2,"steel",start.zone===2?start.depth-1:0);}
    catch(error){
      const failed=await state();
      if(failed.zone==null&&!failed.cleared.includes(2)){
        await advance(p=>idle(p)&&p.map==="RescueBase",200);
        await save("defeat-2");
      }
      throw error;
    }
    assert((await state()).cleared.includes(2));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})();
