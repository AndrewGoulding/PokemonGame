"use strict";
const T=require("./lib"), assert=require("node:assert/strict");
(async()=>{
  const gate="Route31_VioletGatehouse", friend="obj_R31R0101_var_1", marill="obj_R31R0101_tsure_poke_static_marill", guard="obj_R32_gsmiddleman1";
  const s=await T.start(null,{map:gate,x:6,y:5,facing:"left"},{out:"/tmp/johto-violet"});
  const at=id=>s.eval(id=>id?Overworld.personPosition(id):Overworld.position(),id);
  const text=()=>s.eval(()=>document.querySelector("#textbox").innerText);
  async function finish(){
    const seen=new Set();
    for(let i=0;i<95;i++){
      if(await s.eval(()=>Overworld.idle()))return [...seen].join(" ");
      seen.add(await text());
      await s.press("z",65);
    }
    throw Error("Scene stalled: "+await text());
  }
  try{
    await s.boot();
    for(const y of [5,4,6]){
      await s.eval(y=>{
        Game.player.flags.johto.v.VAR_UNK_4132=0;
        return Overworld.teleport({map:"Route31_VioletGatehouse",x:6,y,facing:"left"});
      },y);
      await s.wait(450);
      assert(!await at(friend) && !await at(marill));
      await s.walk("left",1);
      await s.page.waitForFunction(()=>document.querySelector("#textbox").innerText.includes("Lyra"),null,{timeout:8000});
      const pos=await at(friend);
      assert.equal(pos.x,6);assert.equal(pos.y,y);assert.equal(pos.facing,"left");
      assert.equal((await at()).facing,"right");
      assert.equal((await at(marill)).x,7);
      await s.shot("friend-"+y);
      await finish();
      assert(!await at(friend) && !await at(marill));
      assert.equal(await s.eval(()=>Game.player.flags.johto.v.VAR_UNK_4132),1);
      assert.equal(await s.eval(()=>Player.itemCount(Game.player,"vs-recorder")),1);
      console.log("Gatehouse",y);
    }
    for(const [x,stage] of [[27,0],[29,0],[28,1],[29,2],[29,3]]){
      await s.eval(([x,stage])=>{
        const p=Game.player;
        if(stage===1)p.badges.push(Player.REGION_BADGES.johto[0]);
        if(stage===2)p.flags.johto.f.FLAG_GOT_EGG_FROM_ELMS_ASSISTANT=true;
        return Overworld.teleport({map:"Route32",x,y:9,facing:"down"});
      },[x,stage]);
      await s.wait(450);
      await s.walk("down",1);
      if(stage!==3){
        await s.page.waitForFunction(()=>document.querySelector("#textbox").innerText.includes("Wait up"),null,{timeout:8000});
        assert.equal((await at(guard)).x,x-1);
        await s.shot("guard-"+stage);
      }
      const lines=await finish();
      assert.equal((await at()).y,stage<2?9:10);
      assert.equal((await at(guard)).x,26);
      if(stage<2)assert.match(lines,stage===0?/Gym/:/Mart/);
      if(stage>=2)assert.equal(await s.eval(()=>Player.itemCount(Game.player,"miracle-seed")),1);
      console.log("Guard",x,stage);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.log(await at(),await text(),s.errors.slice(-5));await s.shot("failure");throw e;}finally{await s.close();}
})();
