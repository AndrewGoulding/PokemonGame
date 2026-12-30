"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");

(async () => {
  const s = await T.start(p => {
    p.flags.gameClear = true;
    p.badges = Player.REGION_BADGES.kanto.slice();
  }, {map:"NewBarkTown", x:5, y:7, facing:"right"},
  {out:"/tmp/new-bark-scenes", storage:{"pokemon-options":JSON.stringify({textSpeed:2, followerModes:2})}});
  async function finish() {
    for(let i=0;i<60;i++) {
      if(await s.eval(()=>Overworld.idle())) return;
      await s.press("z",70);
    }
    throw Error(await s.text());
  }
  const waitText = text => s.page.waitForFunction(t=>document.body.innerText.includes(t),text,{timeout:10000});
  try {
    await s.boot();
    await s.eval(()=>Screen.setCharDelay(1));
    await s.walk("right",1);
    assert(await s.eval(()=>Overworld.follower.shown()));
    await s.press("z");
    await waitText("...");
    assert(!await s.eval(()=>Overworld.follower.shown()));
    await finish();
    assert.deepEqual(await s.eval(()=>Overworld.position()),{map:"NewBarkTown",x:5,y:7,facing:"right"});
    assert.deepEqual(await s.eval(()=>Overworld.personPosition("obj_T20_gsrivel")),{x:7,y:7,facing:"up"});
    await s.walk("right",1);
    assert(await s.eval(()=>Overworld.follower.shown()));
    await s.eval(()=>{
      const j=Game.player.flags.johto;
      j.f.FLAG_GOT_STARTER=j.f.FLAG_GOT_POKEGEAR=true;
      j.v.VAR_SCENE_ELMS_LAB=1;
      window.talks=[];
      const read=Screen.read;
      Screen.read=t=>{
        talks.push({t,p:Overworld.position(),a:Overworld.personPosition("obj_T20R0101_assistantm"),e:Overworld.personPosition("obj_T20_doctor")});
        return read(t);
      };
    });
    for(const x of [5,6,7]) {
      await s.eval(x=>{
        Game.player.flags.johto.v.VAR_SCENE_ELMS_LAB=1;
        return Overworld.teleport({map:"NewBarkTown_ElmsLab",x,y:8,facing:"down"});
      },x);
      await s.walk("down",1);await finish();
      const talk=await s.eval(()=>talks.find(t=>t.a));
      assert(talk && talk.a.x===x+1 && talk.a.y===9 && talk.a.facing==="left" && talk.p.facing==="right",JSON.stringify(talk));
      assert.equal(await s.eval(()=>Game.player.flags.johto.v.VAR_SCENE_ELMS_LAB),2);
      await s.eval(()=>{talks.length=0;});
    }
    for(const y of [11,12,13,14]) {
      await s.eval(y=>{
        Game.player.flags.johto.v.VAR_SCENE_NEW_BARK_WEST_EXIT=0;
        return Overworld.teleport({map:"NewBarkTown",x:3,y,facing:"left"});
      },y);
      await s.walk("left",1);await finish();
      const talk=await s.eval(()=>talks.find(t=>t.t.includes("my number")));
      assert(talk && Math.abs(talk.e.x-talk.p.x)+Math.abs(talk.e.y-talk.p.y)===1,JSON.stringify(talk));
      assert.equal(await s.eval(()=>Game.player.flags.johto.v.VAR_SCENE_NEW_BARK_WEST_EXIT),1);
      await s.eval(()=>{talks.length=0;});
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Silver, the lab aide and Elm's phone registration passed.");
  } catch(e) {await s.shot("failure");console.error(s.errors, await s.eval(()=>[Overworld.position(),window.talks]));throw e;}
  finally {await s.close();}
})();
