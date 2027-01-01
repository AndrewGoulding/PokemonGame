"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle",moves:{Pikachu:["Quick Attack"]}});
    p.location=Rescue.begin(team,1);
    RescueActions.set(team,"Quick Attack");
  },null,{out:"/tmp/rescue-actions",storage:{"pokemon-sound":"off"},onMissing:path=>{if(path!=="/favicon.ico")missing.add(path);}});
  const state=()=>s.eval(()=>{
    const team=Game.player.realms.rescue;
    return {...Overworld.position(),aim:team.run.aim,turn:team.run.windActions||0,
      pp:RescueMoves.pp(team,"Pikachu","Quick Attack")};
  });
  try{
    await s.boot();await s.wait(1800);
    await s.eval(async()=>{
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.objects={};f.levels={};f.spawns=[];f.traps={};f.loot={};delete f.shop;delete f.house;
      r.board={foes:[],allies:[]};
      for(const k of [570,571,626,627]){
        f.tiles[k]=1;
        WORLD_MAPS.TinyWoods.collision[k]=0;
      }
      f.goal=600;
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"down"});
    });
    const key=s.page.keyboard;
    await key.down("Backspace");await s.press("ArrowDown");await key.up("Backspace");
    const aimed=await state();
    assert.deepEqual([aimed.y,aimed.aim,aimed.turn],[10,0,0]);
    assert.equal(await s.eval(()=>!!GbaMenus.showing),false);
    await key.down("c");await s.press("ArrowRight");await key.up("c");
    const turned=await state();
    assert.equal(turned.aim,2);assert.equal(turned.turn,0);assert.equal(turned.x,10);
    await key.down("r");await key.down("ArrowDown");await s.press("ArrowRight",100);
    await key.up("ArrowDown");await key.up("r");await s.wait(550);
    const moved=await state();
    assert.deepEqual([moved.x,moved.y,moved.aim,moved.turn],[11,11,1,1]);
    await s.press("y");await s.page.waitForFunction(()=>Overworld.idle());
    await s.wait(250); // shared key debounce starts after the animation
    assert.equal((await state()).pp,turned.pp-1);
    await s.press(".");await s.wait(250);
    assert.equal((await state()).turn,3);
    await s.shot("actions");
    await s.press("Backspace");
    await s.press("ArrowUp");
    const locked=await state();
    assert.deepEqual([locked.x,locked.y,locked.aim,locked.turn],[11,11,4,3]);
    await s.shot("orientation");
    await s.press("x");
    await s.eval(()=>{Game.player.realms.rescue.run.fx={status:"Sleep",sleep:2};});
    for(const turn of [4,5]){
      await s.press("ArrowLeft");await s.wait(350);
      const waiting=await state();
      assert.deepEqual([waiting.x,waiting.y,waiting.turn],[11,11,turn]);
    }
    assert(!await s.eval(()=>RescueCombat.afflicted(Game.player.realms.rescue.run.fx,"Sleep")));
    await s.press("ArrowLeft");await s.wait(550);
    assert.equal((await state()).x,10);
    assert.deepEqual([...missing],[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Keyboard rotation, diagonal-only movement, set move and wait passed.");
  }finally{console.log([...missing]);await s.close();}
})();
