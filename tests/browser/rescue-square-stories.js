"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake"]});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{storage:{"pokemon-sound":"off"},out:"/tmp/square-stories",onMissing:path=>missing.push(path)});
  try{
    await s.boot();
    for(const [key,set,phrase,shot] of [
      ["squareTour","1/6","Kecleon Shop","counters"],
      ["friends","1/10","Flamethrower","team-act"],
      ["13","1/23","fled into Mt. Blaze","chase"]
    ]){
      await s.eval(([key,set,phrase])=>{
        const team=Game.player.realms.rescue;
        const pages=RescueStory.scene(team,key,true).filter(p=>p.beat?.[0]===set);
        window.squareLines=[];
        window.squarePlayback=RescueDirector.play(team,pages,async text=>{
          squareLines.push(text);
          if(text.includes(phrase)&&!window.resumeSquare){
            Screen.say(text);
            await new Promise(resolve=>{window.resumeSquare=resolve;});
            Screen.say("");
          }
        });
      },[key,set,phrase]);
      await s.page.waitForFunction(()=>!!window.resumeSquare,null,{timeout:90000});
      await s.eval(()=>Screen.printed());await s.wait(300);await s.shot(shot);
      const lines=await s.eval(async()=>{
        resumeSquare();
        await squarePlayback;delete window.resumeSquare;
        return squareLines;
      });
      assert(lines.some(line=>line.includes(phrase)));
      if(key==="13")assert(lines.some(line=>line.includes("Innocent!")));
      if(key==="friends")assert.match(lines.at(-1),/Kekeh/);
    }
    assert.deepEqual(missing.filter(p=>p!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Played the shop tour, Team ACT and the return to Pokémon Square.");
  }finally{await s.close();}
})();
