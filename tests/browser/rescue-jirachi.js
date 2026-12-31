"use strict";
const T=require("./lib"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {controls,watchWishScenes}=require("./rescue-route");
const out=process.env.WISH_OUT||path.join(__dirname,"out","wish");
const file=name=>path.join(out,name+".json");
// Prepare late-floor saves. Play the stairs, encounter, decisions and exit with keys.
function checkpoint(mode){
  const player=Player.load(JSON.parse(fs.readFileSync(file(mode==="empty"?"recruit":"Medicham")))).player,t=player.realms.rescue;
  assert(t.story.includes("Wish Stone"));
  RescueStory.give(t,"Mt. Moonview");
  delete t.storage[54];
  for(const k of Object.keys(t))if(/^item[0-9]/.test(k))delete t[k];
  Object.assign(t,{bag:[],held:{},tms:[],money:0,berries:0,reviverSeeds:2,item54:["stone","sleep"].includes(mode)?0:1});
  // Seed 14 gives the leader the finishing hit on this route. With seed 1
  // Jirachi can faint on its own turn and skip the recruitment question.
  Rescue.begin(t,26,mode==="recruit"||mode==="2"?14:1);
  t.run.depth=mode==="stone"?49:97;
  const leader=RescueFriends.leader(t);
  t.run.temporary.levels[leader]=90;
  delete t.run.temporary.exp[leader];
  t.run.hp=Rescue.leaderStats(t)[0];
  player.location=Rescue.advance(t);
  return Player.serialize(player);
}
async function main(){
  T.loadHeadless();
  const modes=process.argv.length>2?process.argv.slice(2):["stone","recruit","empty","sleep","0","1","2","3","4"];
  const s=await T.start(null,null,{out,storage:{"pokemon-sound":"off"},save:checkpoint(modes[0])});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,{map}=Overworld.position();
    return {map,menu:GbaMenus.showing,zone:t.run?.zone,depth:t.run?.depth,wish:t.run?.wish,
      story:t.story,cleared:t.cleared,stone:t.item54,money:t.money,items:RescueBag.slots(t).length,
      recruits:t.recruits,areas:RescueFriends.areas.filter(a=>RescueFriends.owned(t,a)).length};
  });
  try{
    watchWishScenes(s);
    for(const [index,mode] of modes.entries()){
      if(index){
        await s.eval(text=>localStorage.setItem("pokemon-game-save",text),checkpoint(mode));
        await s.page.reload({timeout:90000});
      }
      await s.boot();await s.wait(800);
      const before=await state();
      const save=async name=>{
        await s.shot(mode+"-"+name);
        if(name==="Jirachi")fs.writeFileSync(file(mode),await s.eval(()=>Player.serialize(Game.player)));
      };
      const wish=mode==="recruit"?undefined:Number(mode);
      console.log("Playing",mode,before.depth);
      const {dungeon}=controls(s,state,save,true,wish);
      await dungeon(26,"Jirachi",before.depth-1,mode==="stone"?51:null);
      const t=await state();
      assert.equal(t.stone,mode==="sleep"?0:1);
      assert.equal(t.story.includes("Jirachi"),["recruit","empty"].includes(mode));
      if(mode==="stone")assert.equal(t.depth,51);
      else assert(t.cleared.includes(26));
      if(wish===0)assert(t.money>before.money+10);
      if(wish===1||wish===3)assert(t.items>before.items);
      if(wish===2)assert.equal(t.areas,before.areas+1);
      if(wish===4)assert.equal(t.recruits.length,before.recruits.length+1);
      console.log("Passed",mode,t.money,t.items,t.areas,t.recruits.length);
    }
  }finally{await s.shot("last-jirachi");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
