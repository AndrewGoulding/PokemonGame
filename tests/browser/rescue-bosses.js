"use strict";
// Independent boss-room saves, with a durable party to exercise several turns.
const assert=require("node:assert/strict"),T=require("./lib");
function save(zone){
  return T.makeSave(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:40,Pikachu:40},moves:{Squirtle:["Ice Beam","Water Gun"]}});
    RescueFriends.initialize(team);
    Rescue.begin(team,zone,1);
    team.run.depth=Rescue.zones[zone].floors.length;
    delete team.run.explored;
    p.location=Rescue.install(team.run,team);
    p.location.facing="up";
    assert(RescueActions.set(team,zone===10?"Water Gun":"Ice Beam"));
  });
}
(async()=>{
  const zones=[2,6,10,12,16,18];
  const s=await T.start(null,null,{save:save(zones[0]),out:"/tmp/rescue-bosses"});
  try{
    for(const zone of zones){
      if(zone!==zones[0]){
        await s.eval(value=>localStorage.setItem("pokemon-game-save",value),save(zone));
        await s.page.reload();
      }
      await s.boot();await s.wait(1200);
      const read=()=>s.eval(()=>{
        const t=Game.player.realms.rescue,r=t.run,f=Rescue.floor;
        return {zone:r?.zone,name:f?.target,foe:r?.board?.foes[0],cleared:t.cleared,
          idle:Overworld.idle(),menu:GbaMenus.showing,hp:r?.hp};
      });
      let a=await read();
      assert.equal(a.zone,zone);
      const name=a.name;
      await s.shot(name);
      let attacks=0;
      for(let i=0;i<130&&a.zone!=null;i++){
        if(a.idle&&!a.menu){
          await s.press("v",70);
          if(++attacks===1)await s.shot(name+"-strike");
        }else{
          assert.notEqual(a.menu,"multichoice","Unexpected battle menu");
          await s.press("z",80);
        }
        a=await read();
      }
      console.log(name,attacks,a.cleared);
      assert(attacks>0&&a.cleared.includes(Rescue.entrance(zone)),JSON.stringify(a));
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
