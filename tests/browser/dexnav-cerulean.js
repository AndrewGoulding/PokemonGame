"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.fishingXp=Fishing.LEVELS[99];
    for(const name of ["Gyarados","Magikarp","Horsea","Krabby","Psyduck","Slowpoke"])
      Player.markSeen(p,name);
  },{map:"CeruleanCity",x:20,y:20},{out:"/tmp/dexnav-cerulean"});
  try{
    await s.boot();
    // Record the actual icon images drawn in the fishing row, including any
    // species whose sprite is inconsistent with the encounter table.
    await s.eval(()=>{
      const g=document.querySelector("#overlay").getContext("2d"),draw=g.drawImage;
      window.fishIcons=new Map();
      g.drawImage=function(img,...args){
        if(img.src?.includes("/sprites/icons/") && args[5]===124)
          fishIcons.set(args[4],img.getAttribute("src"));
        return draw.call(this,img,...args);
      };
    });
    await s.press("m");
    await s.wait(400);
    await s.press("ArrowDown");
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="dexnav",null,{timeout:6000});
    await s.press("ArrowDown");
    await s.shot("fishing");
    const names=["Magikarp","Horsea","Krabby","Psyduck","Slowpoke"];
    assert.equal((await s.player()).location.map,"CeruleanCity");
    assert.deepEqual(await s.eval(()=>DexNav.fishing(Game.player).map(e=>e.species).sort()),names.sort());
    assert.deepEqual(await s.eval(()=>Array.from(fishIcons.values()).sort()),
      [129,116,98,54,79].map(id=>"assets/sprites/icons/"+id+".png").sort());
  }finally{await s.close();}
})();
