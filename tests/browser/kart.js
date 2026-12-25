"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{p.realms.area="hub";},{map:"RealmHub",x:11,y:15,facing:"down"},
    {out:"/tmp/plaza",onMissing:url=>missing.push(url)});
  const state=()=>s.eval(()=>[Game.player.location,GbaMenus.showing,document.getElementById("textbox").innerText,document.querySelector("iframe[title='Super Circuit']")?.src]);
  async function until(fn,press=false) {
    for(let n=0;n<35;n++){
      const a=await state();
      if(fn(a))return;
      if(press)await s.press("z");
      await s.wait(180);
    }
    throw Error(JSON.stringify(await state()));
  }
  try{
    await s.boot();await s.wait(500);await s.shot("gate");
    await until(a=>a[0].map==="MushroomKingdom",true);await s.wait(1600);await s.shot("plaza");
    await s.walk("left",3);await s.walk("up",1);

    const open=async mode=>{
      await until(a=>a[3]?.endsWith("?"+mode),true);
      const frame=s.page.frameLocator("iframe[title='Super Circuit']");
      await frame.locator("canvas[data-ready]").waitFor({timeout:12000});
      assert(await s.eval(()=>document.activeElement.tagName==="IFRAME"));
      return frame;
    };
    await open("Cup");
    await s.shot("engine-class");
    for(const [key,delay] of [["z",3100],["ArrowLeft",500],["z",1500],["z",4600],["z",700],["z",6500]]){
      await s.press(key);
      await s.wait(delay);
    }
    await s.press("z",10300);
    await s.shot("race");
    await s.press("Enter");await s.wait(350);await s.shot("pause");
    await s.press("Escape");await until(a=>!a[3]);
    assert.equal(await s.eval(()=>atob(localStorage.getItem("kart:AMKE:1")).length),65536);
    await s.wait(600);
    for(let i=0;i<9&&(await state())[0].x<9;i++)await s.walk("right",1);
    await s.walk("up",1);
    const trial=await open("Trial");
    await s.shot("trial");
    await trial.getByText("Exit to plaza").click();
    await until(a=>!a[3]);
    await s.wait(600);
    for(let i=0;i<6&&(await state())[0].x>8;i++)await s.walk("left",1);
    await s.walk("down",3);
    await until(a=>a[0].map==="RealmHub",true);
    assert.deepEqual(missing.filter(u=>u!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
    console.log("Kart gate, cartridge boot, save, Trial re-entry and return passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
