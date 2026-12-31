"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.rescue=Rescue.load({hero:"Mudkip",partner:"Charmander",story:["awake"],cleared:[0]});
  },{map:"RescueBase",x:15,y:17,facing:"up"},{out:"/tmp/first-mail",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();await s.wait(800);
    await s.eval(()=>Overworld.teleport({map:"RescueBase",x:15,y:17,facing:"up"}));await s.wait(450);
    await s.page.keyboard.down("Backspace");await s.press("ArrowRight");await s.page.keyboard.up("Backspace");
    assert.deepEqual(await s.eval(()=>Overworld.position()),{map:"RescueBase",x:15,y:17,facing:"right"});
    await s.page.keyboard.down("Backspace");await s.press("ArrowUp");await s.page.keyboard.up("Backspace");
    await s.shot("yard");
    await s.eval(()=>{
      const original=CanvasRenderingContext2D.prototype.drawImage;
      window.route=[];
      const draw=RescueScreen.draw;
      window.yardFlashes=0;
      RescueScreen.draw=function(g,map,...args){
        if(window.route.length&&map===Rescue.base)window.yardFlashes++;
        return draw(g,map,...args);
      };
      CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
        if(source instanceof HTMLImageElement&&source.naturalWidth===480&&source.naturalHeight===320&&args.length===8&&args[2]===240)
          window.route.push(args[1]);
        return original.call(this,source,...args);
      };
    });
    for(let i=0;i<100&&!await s.eval(()=>window.route.length);i++)await s.press("z");
    assert(await s.eval(()=>window.route.length));
    await s.wait(1080);await s.shot("travel");await s.wait(680);await s.shot("arrived");
    for(let i=0;i<100&&!await s.eval(()=>Game.player.realms.rescue.run?.zone===1&&Overworld.idle());i++)await s.press("z");
    assert.equal(await s.eval(()=>Game.player.realms.rescue.run?.zone),1);
    assert.equal(await s.eval(()=>Overworld.position().map),"TinyWoods");
    assert(await s.eval(()=>new Set(window.route).size>1));
    assert.equal(await s.eval(()=>window.yardFlashes),0);
    await s.shot("floor");
    const dir=await s.eval(async()=>{
      const team=Game.player.realms.rescue;
      while(team.run.depth<5)Rescue.advance(team);
      const k=Rescue.floor.goal;
      const [delta,dir]=[[1,"left"],[-1,"right"],[56,"up"],[-56,"down"]].find(([d])=>!WORLD_MAPS.TinyWoods.collision[k+d]);
      await Overworld.teleport({map:"TinyWoods",x:(k+delta)%56,y:Math.floor((k+delta)/56),facing:dir});
      return dir;
    });
    await s.wait(500);await s.walk(dir,1);
    for(let i=0;i<40&&!await s.eval(()=>RescueDirector.set==="181/1");i++)await s.press("z");
    assert.equal(await s.eval(()=>RescueDirector.set),"181/1");
    assert.equal(await s.eval(()=>Overworld.position().map),"TinyWoods");
    await s.wait(2000);await s.shot("rescue");
    for(let i=0;i<160&&!await s.eval(()=>Overworld.position().map==="RescueBase"&&Overworld.idle());i++)await s.press("z");
    assert.equal(await s.eval(()=>Overworld.position().map),"RescueBase");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("First request, map journey and Thunderwave entrance passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
