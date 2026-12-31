"use strict";
// Independent boss-room saves, with a durable party to exercise several turns.
const assert=require("node:assert/strict"),T=require("./lib");
function save(room){
  const [zone,depth]=room.split(":").map(Number);
  const level=zone>18?75:40;
  return T.makeSave(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:level,Pikachu:level},moves:{Squirtle:["Ice Beam","Water Gun"]}});
    if(zone===2)Object.assign(team,{cleared:[0,1],story:["awake","Dugtrio","Magnemite waiting"]});
    RescueFriends.initialize(team);
    Rescue.begin(team,zone,1);
    if(team.run.temporary){
      Object.assign(team.run.temporary,{levels:{...team.levels},moves:{...team.moves}});
      team.run.hp=Rescue.leaderStats(team)[0];
    }
    team.run.depth=depth||Rescue.zones[zone].floors.length;
    delete team.run.explored;
    p.location=Rescue.install(team.run,team);
    p.location.facing="up";
    assert(RescueActions.set(team,[10,34,60].includes(zone)?"Water Gun":"Ice Beam"));
  });
}
(async()=>{
  const rooms=process.argv.length>2?process.argv.slice(2):["2","6","10","12","16","18"];
  const s=await T.start(null,null,{save:save(rooms[0]),out:"/tmp/rescue-bosses-"+rooms[0]});
  try{
    for(const room of rooms){
      const [zone,depth]=room.split(":").map(Number);
      if(room!==rooms[0]){
        await s.eval(value=>localStorage.setItem("pokemon-game-save",value),save(room));
        await s.page.reload();
      }
      await s.boot();await s.wait(1200);
      const read=()=>s.eval(()=>{
        const t=Game.player.realms.rescue,r=t.run,f=Rescue.floor;
        const move=r?.setMoves?.[t.hero];
        return {pp:move&&RescueMoves.pp(t,t.hero,move),depth:r?.depth,zone:r?.zone,name:f?.target,foe:r?.board?.foes[0],cleared:t.cleared,
          idle:Overworld.idle(),menu:GbaMenus.showing,hp:r?.hp};
      });
      let a=await read();
      assert.equal(a.zone,zone);
      const name=a.name;
      await s.shot(name);
      let attacks=0;
      for(let i=0;i<180&&a.zone!=null&&(!depth||a.depth===depth);i++){
        if(a.idle&&!a.menu){
          await s.press(a.pp?"v":"z",70);
          if(++attacks===1)await s.shot(name+"-strike");
        }else{
          assert.notEqual(a.menu,"multichoice","Unexpected battle menu");
          await s.press("z",80);
        }
        a=await read();
      }
      if(zone===2&&!depth){
        assert.equal(await s.eval(()=>Game.player.realms.rescue.money),500);
        // Follow the longest recruitment conversation, then return to base.
        const seen=new Set();
        let choices=0;
        for(let i=0;i<1200;i++){
          const {menu,text,idle}=await s.eval(()=>({menu:GbaMenus.showing,idle:Overworld.idle(),
            text:document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent}));
          if(idle&&!menu)break;
          for(const word of ["Farewell!","500 Poké","special ability","show us","join our rescue team"]){
            if(!seen.has(word)&&text.includes(word)){
              seen.add(word);console.log(word);await s.shot("steel-"+seen.size);
            }
          }
          if(menu==="multichoice"){
            await s.wait(280);await s.press("ArrowDown",180);await s.press("z",250);choices++;
          }else await s.press("z",90);
        }
        assert.equal(choices,4);
        for(const word of ["Farewell!","500 Poké","special ability","show us","join our rescue team"])assert(seen.has(word),word);
        assert(await s.eval(()=>Overworld.idle()&&Overworld.position().map==="RescueBase"));
      }
      console.log(name,attacks,a.cleared);
      assert(attacks>0&&(depth?a.depth===depth+1:a.cleared.includes(Rescue.entrance(zone))),JSON.stringify(a));
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
