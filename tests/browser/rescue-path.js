"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0],story:["awake"]});
  },{map:"RescueBase",x:17,y:25,facing:"down"},{out:"/tmp/rescue-path",init:()=>{
    // A loose map PNG would taint the menu canvas on a local launch.
    const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");
    Object.defineProperty(HTMLImageElement.prototype,"src",{...src,set(v){
      src.set.call(this,v==="assets/world/rescue/friends/map.png"?"http://127.0.0.1:1/map.png":v);
    }});
  }});
  try{
    await s.boot();await s.walk("down",1);
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:6000});
    await s.shot("map");await s.press("ArrowDown");await s.press("x");
    await s.page.waitForFunction(()=>Overworld.idle());
    assert.equal(await s.eval(()=>Overworld.position().map),"RescueBase");
    assert(!(await s.player()).realms.rescue.run);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Walking to dungeon path opened map, scrolled and cancelled safely.");
  }finally{await s.close();}
})();
