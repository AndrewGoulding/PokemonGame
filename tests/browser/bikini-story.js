"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.starter="Bulbasaur";
    p.realms.visited=true;
    p.realms.area="hub";
  },{map:"RealmHub",x:19,y:9,facing:"right"},{out:"/tmp/bb-story"});
  try{
    s.page.on("response",resp=>{ if(resp.status()===404) console.log(resp.url()); });
    await s.boot();
    const at=()=>s.eval(()=>Overworld.position());
    const advance=async (match)=>{
      for(let i=0;i<50;i++){
        const line=await s.eval(()=>document.querySelector("#textbox").innerText);
        if(line.replace(/\s+/g," ").includes(match))return;
        await s.press("z");
        await s.wait(240);
      }
      throw Error("Didn't reach "+match);
    };
    await advance("Sheriff");
    assert.equal((await at()).map,"RealmHub");
    await s.shot("toys");
    await advance("BOTH");
    await s.shot("wish");
    await advance("pineapple");
    assert.equal((await at()).map,"BikiniBottom");
    await s.press("z");
    await s.wait(400);
    const go=async (dir,axis,n)=>{
      for(let i=0;i<12 && (await at())[axis]!==n;i++)await s.walk(dir,1);
      assert.equal((await at())[axis],n);
    };
    await go("right","x",17);
    await go("up","y",8);
    await s.walk("up",1);
    await s.wait(1600);
    assert.equal((await at()).map,"BBPineapple");
    await advance("vacuum");
    await s.shot("pineapple");
    await advance("window.");
    await s.press("z");
    await s.wait(500);
    assert.equal((await s.player()).realms.bikiniStory,"search");
    await go("left","x",3);
    await go("up","y",6);
    await s.press("z");
    await advance("first Golden");
    await advance("came from");
    await s.press("z");
    await s.wait(500);
    assert.equal((await s.player()).realms.bikiniStory,"spatula");
    await go("right","x",7);
    await go("down","y",8);
    await s.press("z");
    await s.wait(1200);
    assert.equal((await at()).map,"BikiniBottom");
    await s.walk("up",1);
    await s.wait(1500);
    assert.equal((await at()).map,"BBPineapple");
    assert.equal(await s.eval(()=>document.querySelector("#textbox").innerText),"");
    assert.equal((await s.player()).realms.bikiniStory,"spatula");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Bikini Bottom prologue and pineapple search passed.");
  }catch(e){
    console.log(await s.text(),await s.eval(()=>Overworld.position()),s.errors);
    await s.shot("failure");
    throw e;
  }finally{await s.close();}
})();
