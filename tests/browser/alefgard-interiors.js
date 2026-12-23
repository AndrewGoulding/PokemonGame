"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.starter="Bulbasaur";
    p.realms.visited=true;
    p.realms.area="alefgard";
    p.realms.recruits=["dq1hero"];
    p.realms.ultimaxPokemon=[p.party[0].personality];
  },{map:"Alefgard",x:44,y:77,facing:"up"},{out:"/tmp/alefgard-cave"});
  const enter=async()=>{
    await s.press("z");await s.wait(950);await s.press("ArrowDown");await s.press("z");await s.wait(1100);
    assert.equal((await s.player()).location.map,"AfCraggyCaveB1F");
  };
  try{
    await s.boot();
    await enter();
    await s.shot("entry");
    for(let i=0;i<10&&!await s.page.locator(".um-stage.alefgard").count();i++)await s.press("z");
    await s.wait(500);
    await s.shot("boss");
    assert.equal(await s.page.locator(".um-foe").count(),3);
    for(let i=0;i<110&&!await s.eval(()=>Game.player.realms.alefgardCleared?.includes("bandits"));i++)await s.press("z");
    assert((await s.player()).realms.alefgardCleared.includes("bandits"));
    for(let i=0;i<25;i++){
      await s.press("z");await s.wait(200);
      if(await s.eval(()=>document.querySelector("#textbox").classList.contains("empty")))break;
    }
    await s.wait(500);
    await s.walk("down",1);await s.wait(1000);
    assert.equal((await s.player()).location.map,"Alefgard");
    await enter();
    assert.equal(await s.eval(()=>!!AlefgardStory.arrival(Game.player)),false);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){
    await s.shot("error");console.error(await s.text(),s.errors);throw e;
  }finally{await s.close();}
})();
