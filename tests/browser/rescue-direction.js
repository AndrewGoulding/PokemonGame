"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Chikorita"});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/rescue-direction"});
  try{
    await s.boot();
    for(const key of ["awake","Whiscash","Gardevoir"]){
      await s.eval(key=>{
        const team=Game.player.realms.rescue;
        window.sceneTest=RescueDirector.play(team,RescueStory.scene(team,key,true).slice(0,1),
          text=>new Promise(resolve=>{window.sceneLine=text;window.advanceScene=resolve;}));
      },key);
      await s.page.waitForFunction(()=>!!window.sceneLine);
      await s.wait(800);
      assert(await s.eval(()=>RescueDirector.active));
      await s.shot(key);
      await s.eval(async()=>{advanceScene();await sceneTest;window.sceneLine=null;});
      assert(!await s.eval(()=>RescueDirector.active));
    }
    // Exercise the event handler and the director together with scripted menu input.
    const refusal=await s.eval(async()=>{
      const p=Game.player,team=p.realms.rescue,lines=[];
      team.cleared.push(7);
      await RescueScreen.event(p,"Whiscash",{
        staged:true,say:async line=>lines.push(line.replaceAll("#W","").replace(/\s+/g," ")),choose:async()=>1
      });
      return {lines,heard:RescueStory.has(team,"Whiscash"),available:RescueStory.at(team,"Whiscash").length};
    });
    assert(!refusal.heard&&refusal.available);
    assert(refusal.lines.some(line=>line.includes("come see me anytime")));
    const delivery=await s.eval(async()=>{
      const p=Game.player,team=p.realms.rescue,lines=[],menus=[];
      team.cleared.push(42);
      RescueItems.receive(team,104);
      await RescueScreen.event(p,"builder",{
        staged:true,say:async line=>lines.push(line.replaceAll("#W","").replace(/\s+/g," ")),
        choose:async(q,x,y,options)=>{menus.push(options);return 1;}
      });
      return {menus,attacked:lines.some(line=>line.includes("suddenly attacked")),
        amount:RescueBag.amount(team,104),story:team.story};
    });
    assert.deepEqual(delivery.menus,[["Give.","Don't give."]]);
    assert(delivery.attacked);
    assert.equal(delivery.amount,1);
    assert(!delivery.story.includes("first Chestnut")&&!delivery.story.includes("base"));
    console.log("Opening, pond, Chestnut refusal and postgame scene playback passed.");
  }finally{await s.close();}
})();
