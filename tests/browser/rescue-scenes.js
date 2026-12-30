"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,17,40],
      story:["awake","Medicham","Lombre","Dive","Wish Stone","Gengar missing","Escort","9-Tail Crest"]});
  },{map:"MysteryDungeon",x:35,y:16,facing:"up"},{out:"/tmp/rescue-scenes"});
  const recruit=()=>s.eval(()=>RescueFriends.members(Game.player.realms.rescue).includes("Gardevoir"));
  async function talk(){
    await s.press("z");
    for(let i=0;i<60;i++){
      if(await s.eval(()=>GbaMenus.showing==="yesno"))return;
      await s.press("z");
    }
    throw Error("Gardevoir did not ask to join");
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});await s.boot();
    assert(!await recruit());
    await talk();
    await s.shot("invitation");
    await s.press("x");
    for(let i=0;i<30&&!await s.eval(()=>Overworld.idle());i++)await s.press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
    assert(!await recruit());
    await talk();
    await s.press("z");
    for(let i=0;i<100;i++){
      if(await s.eval(()=>GbaMenus.showing==="yesno"&&(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent).includes("nickname")))break;
      await s.press("z",75);
    }
    await s.wait(350);await s.shot("nickname-offer");
    await s.press("z");await s.page.waitForSelector(".naming-canvas");await s.wait(950);
    await s.press("ArrowDown");await s.press("ArrowDown");
    await s.press("z");await s.press("ArrowRight");await s.press("z");
    await s.press("m");await s.shot("nickname");await s.press("z");
    await s.page.waitForFunction(()=>RescueFriends.members(Game.player.realms.rescue).includes("Gardevoir"));
    assert(await recruit());
    await s.page.waitForFunction(()=>Overworld.idle());
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:120000});await s.boot();
    assert.equal(await s.eval(()=>RescueStory.displayName(Game.player.realms.rescue,"Gardevoir")),"AB");
    assert(await recruit());
    assert.equal(await s.eval(()=>RescueFriends.level(Game.player.realms.rescue,"Gardevoir")),5);
    assert(!await s.eval(()=>RescueStory.events(Game.player.realms.rescue).some(e=>e.key==="Gardevoir")));
    console.log("Gardevoir invitation, decline, recruit and reload passed.");
  }finally{
    await s.shot("last");await s.close();
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }
})();
