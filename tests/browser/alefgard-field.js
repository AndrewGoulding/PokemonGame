"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.starter="Bulbasaur";
    p.realms.visited=true;
    p.realms.area="alefgard";
    p.realms.recruits=["dq1hero"];
    p.realms.ultimaxPokemon=[p.party[0].personality];
  },{map:"Alefgard",x:41,y:53,facing:"right"},{out:"/tmp/alefgard-field"});
  try{
    await s.boot();
    assert.equal((await s.player()).realms.area,"alefgard");
    await s.eval(async()=>{
      await Promise.all(Object.values(Alefgard.monsters).map(([, ,sprite])=>{
        const image=new Image();
        image.src="assets/alefgard/monsters/"+sprite+".png";
        return image.decode();
      }));
      const {step,opponents}=Alefgard;
      Alefgard.step=p=>step(p,()=>0);
      Alefgard.opponents=(team,loc)=>opponents(team,loc,false,()=>0.4);
    });
    for(let i=0;i<12&&(await s.player()).location.x<51;i++)await s.walk("right",1);
    await s.page.waitForSelector(".um-stage.alefgard",{timeout:6000});
    await s.wait(450);await s.shot("field");
    assert.match(await s.page.locator(".um-foe").first().textContent(),/Batterfly/);
    assert(await s.eval(()=>document.querySelector(".um-foe img[src$='/batterfly.png']")?.naturalWidth>0));
    assert.equal((await s.player()).location.x,51);
    for(let n=0;n<40;n++){
      if(await s.eval(()=>Game.player.realms.ultimaxExp?.player>0))break;
      await s.press("z");
    }
    const p=await s.player();
    assert(p.realms.ultimaxExp.player>0);
    assert.equal(p.realms.ultimaxExp.dq1hero,p.realms.ultimaxExp.player);
    assert.equal(p.location.map,"Alefgard");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){
    await s.shot("error");console.error(await s.text(),s.errors);throw e;
  }finally{await s.close();}
})();
