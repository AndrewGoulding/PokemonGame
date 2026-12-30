"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,17],marketDay:10,
      story:["awake","base","Medicham","Lombre","figure234","figure235","Bonsly Doll","Lucario Statue"]});
    team.records.munchDay=10;
    RescueItems.receive(team,82);
  },{map:"MysteryDungeon",x:35,y:16,facing:"up"},{storage:{"pokemon-sound":"off"},out:"/tmp/visitor",onMissing:url=>missing.push(url)});
  const until=async fn=>{
    for(let i=0;i<100;i++){
      if(await s.eval(fn))return;
      await s.press("z",75);
    }
    throw Error(await s.text());
  };
  try{
    await s.boot();
    await s.press("z");
    await until(()=>GbaMenus.showing==="yesno");
    await s.press("z");
    await until(()=>GbaMenus.showing==="multichoice");
    await s.shot("food");
    await s.press("z");
    await until(()=>Game.player.realms.rescue.story.includes("Munchlax")&&Overworld.idle());
    assert.deepEqual(await s.eval(()=>{
      const team=Game.player.realms.rescue;
      team.marketDay++;
      return [RescueBag.amount(team,43),RescueBag.amount(team,82),Save.write(Game.player).ok];
    }),[1,0,true]);
    await s.page.reload();await s.boot();
    await s.press("z");
    await until(()=>GbaMenus.showing==="multichoice");
    await s.shot("apple");
    await s.press("z");
    await until(()=>Game.player.realms.rescue.story.includes("Munchlax Apple")&&Overworld.idle());
    assert.equal(await s.eval(()=>RescueBag.amount(Game.player.realms.rescue,43)),2);
    await s.eval(async()=>Overworld.teleport({map:"RescueBase",x:17,y:21,facing:"up"}));
    await s.wait(3000);await s.shot("decorations");
    assert.deepEqual(await s.eval(()=>RescueRecords.decorations(Game.player.realms.rescue)),
      ["Bonsly Doll","Lucario Statue","Weavile Fig","Mime Jr. Fig"]);
    assert.deepEqual(missing.filter(url=>url!=="/favicon.ico"),[]);
    // The server records missing paths separately, including the browser favicon.
    assert.deepEqual(s.errors.filter(e=>!e.includes("404 (Not Found)")),[]);
    console.log("Munchlax feeding, Apple return after reload and four base decorations passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
