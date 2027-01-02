"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=new Set();
  const s=await T.start(p=>{
    Realms.enter(p,"hub");
    Realms.enter(p,"duel");
  },{map:"RD_07",x:5,y:5,facing:"up"},{out:"/tmp/duel-trunk",onMissing:url=>missing.add(url)});
  const keys=async(...list)=>{for(const k of list)await s.page.keyboard.press(k);};
  const selected=()=>s.eval(()=>window.preview);
  const sort=async(next=false)=>keys("z","ArrowRight","ArrowRight","z",...(next?["ArrowRight"]:[]),"z");
  const search=async()=>{
    await keys("z","ArrowRight","ArrowRight","ArrowRight","ArrowDown","z");
    await s.page.waitForSelector(".trunk-search input",{timeout:3000});
  };
  try{
    await s.boot();
    await s.eval(()=>{
      const draw=YUGIOH_CARDS.drawArt;
      YUGIOH_CARDS.drawArt=(g,img,n,...args)=>{window.preview=n;return draw.call(YUGIOH_CARDS,g,img,n,...args);};
      TrunkScreen.open({cards:YUGIOH_CARDS,trunk:{1:1,2:2},decks:[{main:[],side:[]}],inventory:()=>[]});
    });
    await s.wait(500);
    for(let i=0;i<11;i++){
      if(i)await sort(true);
      const first=await selected();
      if(i===2)assert.equal(first,1);
      await sort();
      assert.equal(await selected(),first===1?2:1,"toggle "+i);
      await sort();
      assert.equal(await selected(),first,"restore "+i);
    }
    await keys("z","ArrowRight","ArrowRight","ArrowRight","ArrowDown");
    await s.shot("commands");
    await keys("ArrowRight","z");
    await s.shot("sources");
    await keys("x");
    await search();
    await s.page.keyboard.type("InVinCiBle");
    await s.shot("search");
    await keys("Enter");
    await s.page.waitForSelector(".trunk-search",{state:"detached",timeout:2000});
    assert.equal(await selected(),1);
    await s.shot("matches");
    await search();
    await s.page.keyboard.type("blue-eyes");
    await keys("Escape");
    await search();
    assert.equal(await s.page.inputValue(".trunk-search input"),"InVinCiBle");
    await s.page.keyboard.type("xyzzy");
    await keys("Enter");
    await s.shot("empty");
    await search();
    await s.page.click(".trunk-search button[type=reset]");
    await search();
    await s.page.keyboard.type("blue-eyes");
    await s.page.click(".trunk-search button[type=submit]");
    await keys("ArrowDown");
    assert.equal(await selected(),1);
    await search();
    await s.page.keyboard.type("Mystical Elf");
    await keys("Enter");
    assert.equal(await selected(),2);
    assert.deepEqual([...missing].filter(url=>url!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("All 11 sorts, sources, description and name search, cancel and empty-result recovery passed.");
  }catch(e){await s.shot("failure");throw e;}finally{await s.close();}
})();
