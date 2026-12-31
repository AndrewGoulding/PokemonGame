"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/johto-script");

(async () => {
  let p = Player.create("Gold"), outcome = "caught";
  const battles = [], trainers = [];
  const env = new Proxy({
    player: () => p, isGirl: () => false, confirm: () => true,
    hasItem: (id,n) => Player.itemCount(p,id)>=n,
    personAt: () => ({x:17,y:14,facing:"up"}),
    origin: () => ({x:0,y:0}), there: (_,x,y) => ({x,y}), here: (_,x,y) => ({x,y}),
    trainerBattle: id => { trainers.push(id); return "won"; },
    wildBattle: (name,level) => { battles.push([name,level]); return outcome; }
  }, { get: (obj,key) => obj[key] || (()=>{}) });
  const j = JohtoScript.create(env);
  const tower = "BurnedTower_B1F", roof = "BellTower_Roof", cave = "WhirlIslands_B3F_LugiaCave";
  const enter = map => { p.location.map=map; j.transition(map); };
  const run = async person => {
    const {zone,label}=j.scriptOf(person);
    await j.run(zone,label,{person});
  };
  const trigger = async (map,part) => {
    enter(map);
    const t = WORLD_MAPS[map].triggers.find(t=>t.script.includes(part));
    assert(j.triggerDue(t.script),map);
    await run(t);
    assert(!j.triggerDue(t.script),map);
  };
  const legends = [
    [tower,"johto_entei","Entei",40],
    ["Route42","johto_raikou","Raikou",40],
    [tower,"obj_D18R0102_tsure_poke_static_suicune_2","Suicune",40],
    [roof,"obj_D17R0110_hou_obj01","Ho-Oh",45],
    [cave,"obj_D40R0107_lug_obj01","Lugia",70]
  ];
  function check([map,id],visible) {
    enter(map);
    const actor = WORLD_MAPS[map].people.find(a=>a.localId===id);
    assert.equal(!j.flag(actor.hgssFlag),visible,id);
    const m = WORLD_MAPS[map];
    assert(m.warps.some(w=>World.walkable({map,x:w.x,y:w.y},()=>false,160)
      .has(actor.x+","+(actor.y+1))),id+" must be reachable");
    return actor;
  }
  for (const entry of legends) check(entry,false);
  await trigger(tower,"40A1");
  assert.equal(p.flags.johtoRoamers,undefined);
  check(legends[0],true);
  check(legends[1],true);
  check(legends[2],false);
  env.trainerBattle = () => "lost";
  await trigger("CianwoodCity","4076");
  env.trainerBattle = id => { trainers.push(id); return "won"; };
  await trigger("CianwoodCity","4076");
  check(legends[2],false);
  await trigger("Route42","4092");
  check(legends[2],true);
  const rewards = [];
  env.giveItem = (id,n) => { rewards.push(id); return Player.storeItem(p,id,n); };
  await j.run("D23R0106","scr_seq_D23R0106_001",{});
  assert.deepEqual(rewards,["rainbow-wing","silver-wing"]);
  p=Player.load(JSON.parse(Player.serialize(p))).player;
  for (const id of rewards) {
    assert(Bag.isKeyItem(id));
    assert.equal(Player.itemCount(p,id),1,id);
  }
  assert(j.flag("FLAG_UNK_093") && j.flag("FLAG_UNK_094"));
  assert(!j.triggerDue("hgss:D40R0107:SilverWing"));
  j.setVar("VAR_UNK_410C",4);
  enter("EcruteakCity_DanceTheater");
  const dance = j.frameScript(p.location.map);
  await j.run(dance.zone,dance.label,{});
  assert.equal(trainers.filter(id=>id.includes("KIMONO_GIRL")).length,5);
  await trigger(roof,"40FA");
  check(legends[3],true);
  assert(!p.flags.johtoLeagueClear);
  await trigger(cave,"SilverWing");
  for (const entry of legends) {
    for (outcome of ["ran","won","lost","caught"]) {
      await run(check(entry,true));
      assert.deepEqual(battles.at(-1),entry.slice(2));
      assert(!j.flag("FLAG_ENGAGING_STATIC_POKEMON"));
    }
    check(entry,false);
  }
  assert.equal(battles.length,20);
  for (const entry of legends) check(entry,false);
  for (const remaining of [{Raikou:true},{Entei:true},{},{Raikou:true,Entei:true}]) {
    p=Player.create("Gold");
    j.setFlag("FLAG_HIDE_BURNED_TOWER_B1F_RAIKOU",true);
    p.flags.johtoRoamers=remaining;
    check(legends[0],!!remaining.Entei);
    check(legends[1],!!remaining.Raikou);
    assert.equal(p.flags.johtoRoamers,undefined);
  }
  p=Player.create("Gold");
  j.setFlag("FLAG_UNK_093",true);
  enter(roof);
  assert(j.flag("FLAG_UNK_094"));
  for (const id of ["rainbow-wing","silver-wing"]) assert.equal(Player.itemCount(p,id),1);
  console.log("Johto story unlocks, retries, five catches and legacy roaming saves passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
