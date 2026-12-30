"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");
(async () => {
  const s = await T.start(p=>{p.realms.area="hub";p.flags.kingdomClears=0xffff;},{map:"RealmHub",x:11,y:15,facing:"down"},{out:"/tmp/kingdom"});
  const wait = name => s.page.waitForFunction(n=>document.getElementById("overlay-full").dataset.kingdom===n,name,{timeout:10000});
  const paths=[
    ["RRUU","RRRR","RR","RRDDLL"],
    ["RRUUUU","UURRUURR","DDDDRRUUUURRDD","DD"],
    ["RRUU","UUUU","UURRRR","DDDDRRRRUU"],
    ["DDDD","RRRRRRRR","RR","UUUU"]
  ];
  async function move(path) {
    for(const key of path) {
      await s.press("Arrow"+({R:"Right",L:"Left",U:"Up",D:"Down"})[key]);
      await s.wait(140);
    }
  }
  try {
    await s.boot();
    await s.eval(()=>Screen.setCharDelay(1));
    await s.press("z");await s.page.waitForFunction(()=>GbaMenus.showing==="yesno");await s.wait(250);await s.press("z");
    await wait("map");
    await s.shot("map");
    for(const [i,key] of paths[0].entries()) {
      await move(key);
      await s.press("z");
      await wait("1-"+(i+1));
      await s.wait(i===1?10500:3700);
      await s.shot("level"+i);
      await s.press("Enter");await s.press("x");
      await wait("map");
    }
    for (const world of [2,3,4,1]) {
      await s.press("Enter");await wait("worlds");
      await s.press("ArrowDown");await s.press("z");await wait("map");
      if(world===1) break;
      await s.shot("world"+world);
      for (let stage=1;stage<=4;stage++) {
        await move(paths[world-1][stage-1]);
        await s.press("z");await wait(world+"-"+stage);
        await s.press("Enter");await s.press("x");await wait("map");
      }
    }
    await move("RRDDDDRRRRRRRR");
    await s.wait(1000);
    await s.press("z");
    await s.page.waitForFunction(()=>Overworld.position().map==="MushroomKingdom" && Overworld.idle(),null,{timeout:10000});
    await s.walk("down",1);
    await s.press("z");await s.page.waitForFunction(()=>GbaMenus.showing==="yesno");await s.wait(250);await s.press("z");
    await wait("map");
    await s.press("x");
    await s.page.waitForFunction(()=>Overworld.position().map==="RealmHub" && Overworld.idle(),null,{timeout:10000});
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Gate, all 16 stages, Kart and return to hub passed.");
  } catch(e) {
    await s.shot("failure");
    console.error(s.errors,await s.text(),await s.eval(()=>Overworld.position()));
    throw e;
  } finally {await s.close();}
})();
