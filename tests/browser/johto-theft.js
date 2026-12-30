"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.gameClear=true;
    p.badges=Player.REGION_BADGES.kanto.slice();
    p.bag["mystery-egg"]=1;
    p.party=[Party.create("Mewtwo",10)];
    p.party[0].moves=[{name:"Psychic",pp:10}];
  },{map:"NewBarkTown",x:10,y:10,facing:"up"},{out:"/tmp/johto-theft",storage:{"pokemon-options":JSON.stringify({textSpeed:2,battleScene:1})}});
  const go=(map,x,y,facing)=>s.eval(at=>Overworld.teleport(at),{map,x,y,facing});
  async function finish(done) {
    for(let i=0;i<450;i++){
      if(await s.eval(done)) return;
      await s.press("z",60);
    }
    throw Error(await s.text());
  }
  try {
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      const j=Game.player.flags.johto;
      Object.assign(j.v,{VAR_SCENE_ELMS_LAB:3,VAR_SCENE_CHERRYGROVE_CITY_OW:3,VAR_SCENE_NEW_BARK_TOWN_OW:2});
      Object.assign(j.f,{FLAG_GOT_POKEGEAR:true,FLAG_GOT_POKEDEX:true,FLAG_GOT_STARTER:true});
      for(const k of ["FLAG_HIDE_CHERRYGROVE_RIVAL","FLAG_HIDE_ELMS_LAB_OFFICER","FLAG_HIDE_ELMS_LAB_ELM","FLAG_MET_PASSERBY_BOY"]) delete j.f[k];
      j.starter=152;
      window.lines=[];
      const read=Screen.read;
      Screen.read=t=>{
        const at=id=>Overworld.personPosition(id);
        lines.push({t,p:Overworld.position(),cop:at("obj_T20R0101_policeman"),silver:at("obj_T21_gsrivel"),elm:at("obj_T20R0101_doctor")});
        return read(t);
      };
    });
    await s.walk("up",1);
    await finish(()=>Overworld.idle() && lines.some(l=>l.t.includes("Cherrygrove City")));
    assert.equal(await s.eval(()=>Player.itemCount(Game.player,"mystery-egg")),1);
    assert.equal(await s.eval(()=>Game.player.flags.johto.v.VAR_SCENE_ELMS_LAB),3);
    console.log("Early return passed");
    await go("CherrygroveCity",47,10,"right");
    await s.walk("right",1);
    await finish(()=>Overworld.idle() && Game.player.flags.johto.f.FLAG_MET_PASSERBY_BOY);
    const greeting=await s.eval(()=>lines.find(l=>l.t.includes("You got a Pokémon")));
    assert.deepEqual([greeting.silver.x,greeting.silver.y,greeting.silver.facing,greeting.p.facing],[greeting.p.x+1,greeting.p.y,"left","right"]);
    console.log("Silver battle passed");
    await go("NewBarkTown",10,10,"up");
    await s.walk("up",1);
    await finish(()=>Overworld.idle() && Game.player.flags.johto.v.VAR_SCENE_ELMS_LAB===4);
    const lines=await s.eval(()=>window.lines);
    const name=lines.find(l=>l.t.includes("Silver"));
    assert(name && name.cop.facing==="down" && name.p.facing==="up");
    const end=lines.find(l=>l.t.includes("become Champion"));
    assert.deepEqual([end.p.x,end.p.y,end.p.facing,end.elm.x,end.elm.y,end.elm.facing],[6,4,"up",6,3,"down"]);
    assert(!lines.some(l=>/Pokédex|Pokémon League/.test(l.t)));
    assert(await s.eval(()=>Game.player.flags.johto.f.FLAG_GAVE_RIVAL_NAME_TO_OFFICER && !Player.itemCount(Game.player,"mystery-egg")));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Theft report and Egg handoff passed");
  } catch(e) {
    await s.shot("failure");
    console.error(s.errors,await s.eval(()=>[Overworld.position(),window.lines?.slice(-4),Game.player.flags.johto.v]));
    throw e;
  } finally {await s.close();}
})();
