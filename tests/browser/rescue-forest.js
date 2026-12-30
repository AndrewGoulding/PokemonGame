"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const {controls,watchForestScenes}=require("./rescue-route");
const out=process.env.FOREST_OUT||path.join(__dirname,"out","forest",process.argv[3]||"62");
async function main(){
  const source=JSON.parse(fs.readFileSync(process.argv[2]||path.join(__dirname,"out","gengar","Gardevoir.json")));
  const zone=Number(process.argv[3]||62),team=source.realms.rescue;
  assert([58,62].includes(zone));
  Object.assign(team,{money:500,team:[team.partner===team.leader?team.hero:team.partner],bag:[],reviverSeeds:10});
  source.location={map:"RescueBase",x:17,y:22,facing:"down"};
  const s=await T.start(null,null,{save:JSON.stringify(source),out,storage:{"pokemon-sound":"off"}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,r=t.run,{map,x,y}=Overworld.position();
    return {map,x,y,idle:Overworld.idle(),menu:GbaMenus.showing,zone:r?.zone,depth:r?.depth,
      story:t.story,cleared:t.cleared,level:RescueFriends.level(t),money:t.money,party:RescueFriends.party(t),
      bag:RescueBag.slots(t).length,joined:t.records.joined,celebi:RescueFriends.members(t).includes("Celebi")};
  });
  async function save(name){
    await s.shot(name);
    fs.writeFileSync(path.join(out,name+".json"),await s.eval(()=>Player.serialize(Game.player)));
  }
  const {advance,idle,dungeon,destination}=controls(s,state,save);
  async function late(label,answers){
    // Use the same team after each decision. Prepare a late-level checkpoint
    // and use keys for the last stairs, dialogue, choices and return.
    await s.eval(async zone=>{
      const p=Game.player,t=p.realms.rescue;
      Rescue.begin(t,zone,1);
      const r=t.run,n=RescueFriends.leader(t);
      r.depth=97;r.temporary.levels[n]=90;delete r.temporary.exp[n];
      r.hp=Rescue.leaderStats(t)[0];
      p.location=Rescue.advance(t);
      await Overworld.teleport(p.location);
    },zone);
    await dungeon(zone,label,97,null,answers);
    const t=await state();
    assert(t.cleared.includes(zone));assert.equal(t.level,100);
    console.log(label,t.level,t.joined,t.celebi);
    return t;
  }
  try{
    if(process.env.FOREST_SCENES)watchForestScenes(s);
    else await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1000);
    const before=await state();
    assert.equal(before.party.length,2);
    if(!process.argv[4]){
      await destination(zone,"departure");
      const p=await advance(p=>p.zone===zone&&idle(p),300);
      assert.equal(p.level,1);assert.equal(p.money,0);
      assert.equal(p.party.length,zone===62?1:2);
      assert.equal(p.bag,zone===62?0:before.bag);
      await dungeon(zone,"opening",0,2);
    }
    if(zone===58)await late("Joyous Tower",[]);
    else{
      const first=await late("declined",[1,1]);
      assert(!first.celebi);
      const second=await late("reconsidered",[1,0,0]);
      assert(second.celebi);assert.equal(second.joined,first.joined+1);
      const third=await late("return",[]);
      assert.equal(third.joined,second.joined);
      assert.deepEqual(await s.eval(()=>{
        const t=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
        return [RescueFriends.level(t,"Celebi"),RescueFriends.home("Celebi").name,RescueFriends.members(t).filter(n=>n==="Celebi").length];
      }),[45,"Healing Forest",1]);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
