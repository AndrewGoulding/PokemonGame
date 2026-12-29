"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.pokedex=false;
    p.party=[Party.create("Caterpie",6)];
    p.bag={"exp-candy-s":3};
  },{map:"Route1",x:10,y:6},{out:"/tmp/candy-evolution",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    for(const key of ["Escape","ArrowDown","z","ArrowRight"])await s.press(key);
    await s.wait(450);
    await s.eval(()=>{
      document.querySelector("canvas.party-menu:not(.hidden)").dataset.testBag="yes";
    });
    const state=()=>s.eval(()=>({text:document.getElementById("textbox").textContent,
      bag:!!document.querySelector('[data-test-bag]:not(.hidden)'),
      species:Game.player.party[0].species,qty:Game.player.bag["exp-candy-s"]}));
    for(let i=0;i<400;i++){
      const p=await state();
      if(p.species==="Metapod"&&p.qty===1&&p.text.includes("grew to Lv.")){
        await s.shot("second-candy");
        assert(p.bag,"Expected the Bag behind the post-evolution level-up text");
        assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
        console.log(p);return;
      }
      if(i%35===0)console.log(i,p);
      await s.press("z",80);
    }
    throw Error(JSON.stringify(await state()));
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
