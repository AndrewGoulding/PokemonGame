"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const decline=process.argv.includes("--decline-last");
  const s=await T.start(p=>{
    p.flags.pokedex=false;
    const mon=Party.create("Pikachu",3);
    mon.moves=mon.moves.slice(0,3);
    p.party=[mon];p.bag={"exp-candy-m":2};
  },{map:"Route1",x:10,y:6},{out:decline?"/tmp/candy-decline":"/tmp/candy-moves",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    for(const key of ["Escape","ArrowDown","z","ArrowRight"])await s.press(key);
    await s.wait(450);
    await s.eval(()=>{
      const bag=document.querySelector("canvas.party-menu:not(.hidden)");
      bag.dataset.testBag="yes";
      new MutationObserver(()=>{
        if(bag.dataset.tracking&&bag.classList.contains("hidden"))bag.dataset.closed="yes";
      }).observe(bag,{attributes:true,attributeFilter:["class"]});
    });
    let picker=false,tracking=false,declined=false;
    const learned=new Set();
    for(let i=0;i<260;i++){
      const p=await s.eval(()=>{
        const bag=document.querySelector("[data-test-bag]"),picker=document.querySelector(".move-picker:not(.hidden)");
        const text=document.getElementById("textbox").textContent;
        if(text.includes("gained"))bag.dataset.tracking="yes";
        return {text,bag:!bag.classList.contains("hidden"),closed:bag.dataset.closed,
          picker:!!picker,above:picker&&+getComputedStyle(picker).zIndex>+getComputedStyle(bag).zIndex,
          qty:Game.player.bag["exp-candy-m"]};
      });
      if(p.text.includes("gained"))tracking=true;
      if(tracking)assert(p.bag&&!p.closed,JSON.stringify(p));
      if(p.picker){
        assert(p.above);
        if(!picker)await s.shot("picker");
        picker=true;
        if(decline&&learned.size===2){await s.press("x");continue;}
      }
      if(p.text.includes("did not learn")&&!declined){
        await s.eval(()=>Screen.printed());await s.shot("declined");declined=true;
      }
      if(p.text.includes("learned")){
        await s.eval(()=>Screen.printed());
        const text=await s.eval(()=>document.getElementById("textbox").textContent);
        if(!learned.has(text))await s.shot("learned-"+learned.size);
        learned.add(text);
      }
      if(p.text.includes("grew to Lv. 14")){
        assert(tracking&&picker&&learned.size>=2,JSON.stringify([...learned]));
        assert.equal(declined,decline);
        assert.equal(learned.size,decline?2:3);
        assert.equal(p.qty,1);
        assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
        console.log("Continuous Bag through level 14",...learned);return;
      }
      await s.press("z",110);
    }
    throw Error("Missing final level message");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
