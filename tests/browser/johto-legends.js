"use strict";
const assert=require("node:assert/strict"), T=require("./lib");
(async()=>{
  const s=await T.start(p=>{
    p.party=[Party.create("Mew",80)];
    Player.addItem(p,"master-ball",5);
    p.repelSteps=999;
  },{map:"EcruteakCity",x:20,y:20},{out:"/tmp/legend-test",storage:{"pokemon-options":JSON.stringify({textSpeed:2,battleScene:1})}});
  const go=async(map,x,y)=>{
    await s.eval(pos=>Overworld.teleport(pos),{map,x,y,facing:"up"});
    await s.wait(450);
  };
  async function finish(){
    for(let i=0;i<400;i++){
      if(await s.eval(()=>Overworld.idle()))return;
      await s.press("z",45);
    }
    throw Error("Scene did not finish");
  }
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      GbaMenus.battleAction=async()=>({action:"bag",cursor:1});
      BagScreen.open=async()=>({id:"master-ball",pocket:"Poké Balls"});
      Screen.yesNo=async()=>false;
      const j=Game.player.flags.johto;
      Object.assign(j.v,{VAR_UNK_40A1:1,VAR_UNK_4070:1,VAR_UNK_40FA:1});
      Object.assign(j.f,{FLAG_UNK_093:true,FLAG_HIDE_BURNED_TOWER_B1F_RAIKOU:true,FLAG_HIDE_BURNED_TOWER_B1F_ENTEI:true,FLAG_HIDE_BURNED_TOWER_B1F_SUICUNE:true});
    });
    for(const [map,id,name,level] of [
      ["BellTower_Roof","obj_D17R0110_hou_obj01","Ho-Oh",45],
      ["WhirlIslands_B3F_LugiaCave","obj_D40R0107_lug_obj01","Lugia",70],
      ["BurnedTower_B1F","obj_D18R0102_tsure_poke_static_suicune_2","Suicune",40],
      ["BurnedTower_B1F","johto_entei","Entei",40],
      ["Route42","johto_raikou","Raikou",40]
    ]){
      if(name==="Lugia")await s.eval(()=>{Game.player.flags.johtoLeagueClear=true;});
      if(level!==40){
        await go(map,name==="Lugia"?29:10,name==="Lugia"?35:14);
        await s.walk("up",1);
        await finish();
      }else{
        const pos=await s.eval(([m,id])=>WORLD_MAPS[m].people.find(p=>p.localId===id),[map,id]);
        await go(map,pos.x,pos.y+1);
      }
      const target=await s.eval(id=>Overworld.personPosition(id),id);
      assert(target,name+" missing");
      if(level!==40) {
        for(let i=0;i<5 && (await s.eval(()=>Overworld.position().y))>target.y+1;i++)await s.walk("up",1);
        assert.equal(await s.eval(()=>Overworld.position().y),target.y+1);
      }
      await s.shot(name);
      await s.press("z");
      await finish();
      assert(await s.eval(([n,l])=>Game.player.party.some(p=>p.species===n&&p.level===l&&p.ball==="master-ball"),[name,level]),name);
      assert(!await s.eval(id=>Overworld.personPosition(id),id));
      console.log("Caught",name,level);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.error(await s.eval(()=>[Overworld.position(),document.querySelector("#textbox").innerText,Game.player.party.map(m=>m.species)]),s.errors.slice(-5));await s.shot("failure");throw e;}
  finally{await s.close();}
})();
