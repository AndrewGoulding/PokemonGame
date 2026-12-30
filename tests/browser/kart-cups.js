"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.realms.area="hub";},
    {map:"MushroomKingdom",x:7,y:7,facing:"up"},{out:"/tmp/kart-cups"});
  try{
    await s.boot();
    const menu=()=>s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    await s.press("z");await menu();
    await s.shot("mushroom");
    for(let i=1;i<=4;i++){
      await s.press("ArrowDown");
      await s.shot("cup"+i);
    }
    await s.press("ArrowRight");await s.shot("extra-special");
    await s.press("x");
    await s.page.waitForFunction(()=>!GbaMenus.showing);
    // Open the Records selector without clearing any races. Each row must
    // resolve to its own saved wins and four course names, including Crown.
    const cups=await s.eval(()=>Kart.cups.map(c=>[c.name,...c.indices.map(i=>Kart.routes[i][0])]));
    assert.equal(cups.length,11);
    for(const [index,[name,...titles]] of cups.entries()){
      await s.eval(i=>{
        const flags={["kartWins"+(i===10?"":i+1)]:12};
        window.report=KartScreen.event("Records",{flags},{
          choose:(title,left,top,items,opts)=>GbaMenus.multichoice(
            document.getElementById("overlay-full"),{items,...opts}),
          say:lines=>lines
        });
      },index);
      await menu();
      if(index===10)await s.press("ArrowLeft");
      else{
        if(index>=5)await s.press("ArrowRight");
        for(let i=0;i<index%5;i++)await s.press("ArrowDown");
      }
      await s.shot("choice"+index);
      await s.press("z");
      const lines=await s.eval(()=>report);
      assert.deepEqual(lines.map(line=>line.split("\n")[0]),
        [name+" Cup wins: 12",...titles]);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("All ten cartridge cups and Crown selectable with independent records.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
