// Exercise map progression with scripted results. The stage engine itself is
// covered by kingdom-test.js and the full hub route by browser/kingdom.js.
"use strict";
const assert=require("node:assert/strict");
const path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_PATH || "playwright");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  try {
    const page=await browser.newPage({viewport:{width:480,height:384}});
    await page.setContent('<body style="margin:0"><canvas width="480" height="384"></canvas>');
    for(const file of ["data/kingdom.js","game/kingdom.js","ui/kingdom.js"])
      await page.addScriptTag({path:path.join(__dirname,"../..",file)});
    await page.evaluate(()=>{
      window.player={flags:{}};
      window.outcome="Game over";
      window.starts=[];
      const start=Kingdom.start;
      window.Kingdom={start(stage,world){
        starts.push(world+"-"+stage);
        return {...start(stage,world),step:()=>outcome};
      }};
      const canvas=document.querySelector("canvas");
      window.labels=new Set();
      const ctx=canvas.getContext("2d"), draw=ctx.fillText.bind(ctx);
      ctx.fillText=(label,...args)=>{labels.add(label);draw(label,...args);};
      KingdomScreen.open(canvas,player,false,()=>{});
    });
    const wait=label=>page.waitForFunction(s=>labels.has(s),label,{timeout:3000});
    const press=async key=>{
      await page.evaluate(()=>labels.clear());
      await page.keyboard.press(key);
      await page.waitForTimeout(180);
    };
    const move=async keys=>{
      for(const key of keys) await press("Arrow"+({R:"Right",L:"Left",U:"Up",D:"Down"})[key]);
    };
    await wait("START");
    await press("Enter");await press("ArrowDown");await press("z");
    await wait("LOCKED");
    await press("x");
    await move("RRUU");
    await press("z");await wait("1-1   Game over");
    await press("z");await wait("1-1");
    assert.equal(await page.evaluate(()=>player.flags.kingdomClears||0),0);
    await move("RRRR");await wait("CLEAR 1-1 FIRST");
    await move("LLL");
    await page.evaluate(()=>{window.outcome="Stage clear!";});
    for(const [i,route] of ["","RRRR","RR","RRDDLL"].entries()) {
      await move(route);
      await press("z");await wait("A   RETURN TO MAP");
      await press("z");await wait("1-"+(i+1)+"   COMPLETED");
      assert.equal(await page.evaluate(()=>player.flags.kingdomClears),(1<<(i+1))-1);
      if(i===0 && process.env.KINGDOM_SHOT) await page.screenshot({path:process.env.KINGDOM_SHOT});
    }
    await press("Enter");await press("ArrowDown");await press("z");
    await wait("WORLD 2");
    await move("RRUUUU");await press("z");await wait("A   RETURN TO MAP");
    await press("x");await wait("2-1   COMPLETED");
    assert.deepEqual(await page.evaluate(()=>starts),["1-1","1-1","1-2","1-3","1-4","2-1"]);
    console.log("Locked levels, game over, clear marks, map return and world unlock passed.");
  } finally {await browser.close();}
})();
