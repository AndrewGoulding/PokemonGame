"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1],story:["awake","squareTour"]});
  },{map:"MysteryDungeon",x:51,y:20,facing:"right"},
  {storage:{"pokemon-sound":"off"},out:"/tmp/office-tour",onMissing:path=>missing.push(path)});
  const until=async fn=>{
    const deadline=Date.now()+120000;
    while(Date.now()<deadline){
      if(await s.eval(fn))return;
      await s.press("z",120);
    }
    throw Error(await s.text());
  };
  try{
    await s.boot();await s.walk("right",1);
    await until(()=>document.getElementById("textbox").textContent.includes("Post Office"));
    await s.eval(()=>Screen.printed());await s.shot("office");
    await until(()=>document.querySelector(".rescue-opening")?.dataset.mode==="missions");await s.shot("board");
    await s.press("x");
    await until(()=>document.getElementById("textbox").textContent.includes("Take Job"));
    await s.eval(()=>Screen.printed());await s.shot("jobs");
    await until(()=>Game.player.realms.rescue.story.includes("officeTour")&&Overworld.idle());
    await s.walk("left",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="MysteryDungeon"&&Overworld.idle());
    await s.walk("right",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="PelipperPostOffice"&&Overworld.idle());
    assert.deepEqual(missing.filter(p=>p!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Partner tour, live job board, Take Job advice and repeat visit passed.");
  }finally{await s.shot("last");await s.close();}
})();
