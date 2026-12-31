"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const {controls,watchForestScenes}=require("./rescue-route");
const out=process.env.POSTGAME_OUT||path.join(__dirname,"out","postgame");
const file=name=>path.join(out,name+".json");
const routes=[53,31,32,33,38,41,43,44,45,46,56,57,59,88,92,93,94,95];
async function main(){
  const missing=[];
  const source=fs.readFileSync(process.argv[2]||path.join(__dirname,"out","gengar","Gardevoir.json"),"utf8");
  const s=await T.start(null,null,{save:source,out,storage:{"pokemon-sound":"off"},
    onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,r=t.run;
    return {...Overworld.position(),idle:Overworld.idle(),menu:GbaMenus.showing,zone:r?.zone,depth:r?.depth,
      story:t.story,cleared:t.cleared,level:RescueFriends.level(t),money:t.money,party:RescueFriends.party(t),
      bag:RescueBag.slots(t).length};
  });
  async function save(name){
    await s.shot(name);
    fs.writeFileSync(file(name),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {dungeon,walk,advance,idle}=controls(s,state,save);
  try{
    if(process.env.FOREST_SCENES)watchForestScenes(s);
    else await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1000);
    const selected=process.argv.length>3?process.argv.slice(3).map(Number):routes;
    if(selected.includes(53)&&!(await state()).story.includes("Smeargle")){
      await walk("Down","y",22);
      await walk("Right","x",26,"MysteryDungeon");
      await walk("Right","x",52,"PelipperPostOffice");
      await walk("Right","x",18);await walk("Up","y",19);
      const index=await s.eval(()=>RescueStory.at(Game.player.realms.rescue,"bulletin").findIndex(e=>e.key==="Smeargle"));
      assert(index>=0);
      await s.press("z");await s.page.waitForSelector('.rescue-opening[data-mode="choice"]');
      await s.press("z");await s.page.waitForSelector('.rescue-opening[data-mode="missions"]');
      for(let i=0;i<index;i++)await s.press("ArrowDown");
      await advance(p=>idle(p)&&p.story.includes("Smeargle"),400);
      await save("plea");
    }
    const afterNotice=selected.includes(53)?await s.eval(()=>Player.serialize(Game.player)):source;
    for(const zone of selected){
      // Independent late-game fixtures. Walk from the penultimate floor's
      // actual spawn to the stairs and finish with keyboard input.
      const info=await s.eval(async({source,zone})=>{
        const player=Player.load(JSON.parse(source)).player,t=player.realms.rescue;
        for(const key of ["Furnace Desert","Boulder Cave","Dragon Cave","Secretive Forest","Serene Sea",
          "Aged Chamber AN","Aged Chamber O?","mail43","mail44","mail45","mail46"])RescueStory.give(t,key);
        if(zone===56)RescueItems.receive(t,RescueItems.hmId("Waterfall"));
        const lock=RescueStory.lock(t,zone);
        if(lock)return {lock};
        const total=Rescue.floorCount(zone);
        if(zone===88)t.leader=t.hero; // Bring Ember for Gastly.
        // The automated party can lose on Fantasy Strait B30F at seed 1.
        Rescue.begin(t,zone,zone===46?2:1);
        if(zone===88&&!RescueActions.set(t,"Ember"))throw Error("Missing Ember");
        t.run.depth=total-2;
        player.location=Rescue.advance(t);
        Object.assign(Game.player,player);
        await Overworld.teleport(player.location);
        return {total,name:Rescue.zones[zone].name};
      },{source:zone===53?afterNotice:source,zone});
      assert(!info.lock,info.lock);
      console.log("Playing",info.name);
      await dungeon(zone,info.name,info.total-2);
      const t=await state();
      assert(t.cleared.includes(zone));
      if(zone>=92&&zone<=95)assert(t.story.includes("Maze prize "+zone));
      if(zone===53){
        assert(t.story.includes("Smeargle rescued"));
        assert.equal(await s.eval(()=>Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue.artistName),"AB");
      }
      assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
      console.log("Passed",zone);
    }
    assert.deepEqual(missing,[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
