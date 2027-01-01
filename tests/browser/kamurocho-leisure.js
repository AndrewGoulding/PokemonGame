"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>Object.assign(p.realms,{area:"kamurocho",yen:50000}),{map:"KamurochoVenue1",x:5,y:7,facing:"up"});
  async function leave(){
    await s.press("x");
    await s.page.waitForSelector('canvas[data-quit="no"]',{timeout:2000});
    await s.press("ArrowRight");await s.press("x");
    assert.equal(await s.eval(()=>!!document.querySelector("canvas[data-quit]")),false);
    await s.press("x");await s.press("ArrowRight");await s.press("z",500);
  }
  try{
    await s.boot();
    await s.press("z",150);
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:5000});
    for(let i=0;i<8&&!await s.eval(()=>!!document.querySelector("canvas[data-activity]"));i++)await s.press("z",350);
    await s.page.waitForSelector('canvas[data-activity="circuit"]',{timeout:3000});
    await s.shot("circuit-tune");
    await s.press("z",150);
    await s.page.keyboard.down("ArrowUp");await s.wait(700);await s.page.keyboard.up("ArrowUp");
    await s.shot("circuit-race");
    await leave();
    assert.equal((await s.player()).realms.yen,49700);
    for(const [venue,x,y,id] of [[27,7,4,"shogi"],[7,3,8,"pool"],[9,2,4,"road"],[24,7,4,"river"]]){
      await s.eval(pos=>Overworld.teleport(pos),{map:"KamurochoVenue"+venue,x,y,facing:"up"});
      await s.wait(650);await s.press("z",150);
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:5000});
      const selector=id==="river"?".fish-board":'canvas[data-activity="'+id+'"]';
      for(let i=0;i<8&&!await s.eval(q=>!!document.querySelector(q),selector);i++)await s.press("z",300);
      await s.page.waitForSelector(selector,{timeout:3000});
      if(id==="shogi")for(const k of ["z","ArrowUp","z"])await s.press(k,80);
      await s.shot("night-"+id);await leave();
      await s.page.waitForSelector(selector,{state:"detached",timeout:3000});
    }
    assert.equal((await s.player()).realms.yen,48700);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Circuit, shogi, pool, arcade and fishing interactions passed.");
  }catch(e){await s.shot("leisure-error");console.log(s.errors.slice(0,4),await s.eval(()=>GbaMenus.showing));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
