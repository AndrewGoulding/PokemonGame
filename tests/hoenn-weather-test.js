"use strict";
const assert = require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/hoenn-script");
(async () => {
  let p = Player.create("RAIN"), map, weather, exit;
  const tiles = [], messages = [], battles = [];
  const env = { player:()=>p, map:()=>map, isGirl:()=>false, say:t=>messages.push(...t),
    setWeather:w=>weather=w, weatherExit:w=>exit=w, setMetatile:(...args)=>tiles.push(args),
    place(){},moveTo(){},setBeaten(){},beaten:()=>false,personAt:()=>({x:1,y:1}),act(){},sleep(){},cry(){},close(){},hide(){},show(){},se(){},fade(){},facePlayer(){},
    wildBattle:(species,level)=>{battles.push([species,level]);return "caught";} };
  let h = HoennScript.create(env);
  map="LittlerootTown_ProfessorBirchsLab";
  const labState="VAR_DEX_UPGRADE_JOHTO_STARTER_STATE";
  for (const stage of [0,1,2,3,4,5,6]) {
    h.setVar(labState,stage);
    const balls=WORLD_MAPS[map].people.filter(person=>person.flag?.includes("POKEBALL_"));
    assert.equal(balls.length,3);
    for(const ball of balls) h.setFlag(ball.flag,false);
    await h.transition(map);
    assert.equal(h.getVar(labState),stage<3?stage:6);
    assert(balls.every(ball=>h.flag(ball.flag)));
    assert(!h.frameScript(map,false)?.includes("ChooseJohtoStarter"));
  }
  const key = "VAR_ABNORMAL_WEATHER_LOCATION";
  for(let i=1;i<=16;i++){
    h.setVar(key,i);
    map="Route119_WeatherInstitute_2F";
    h.setFlag("FLAG_TEMP_2",true);
    await h.run("Route119_WeatherInstitute_2F_EventScript_TryStartAbnormalWeather");
    const route=[114,115,116,118,105,125,127,129][(i-1)>>1];
    assert(messages.some(t=>t.includes("Route "+route)),messages.join(" "));
    messages.length=tiles.length=0;
    map="Route"+route;
    await h.transition(map);
    assert.equal(weather,i<=8?"WEATHER_DROUGHT":"WEATHER_DOWNPOUR");
    const holes=tiles.filter(t=>/CaveEntrance_Bottom|RoughDeepWater/.test(t[3]));
    assert.equal(holes.length,i<=8?1:4,map);
    map=i<=8?"TerraCave_Entrance":"Underwater_MarineCave";
    exit=null;await h.transition(map);
    assert.equal(exit.map,(i<=8?"":"Underwater_")+"Route"+route);
    assert.equal(World.warpAt(exit.map,exit.x,exit.y-1).map,map);
    assert(!World.blockAt(exit.map,exit.x,exit.y).collision,map+" "+i);
  }
  map="Route129";
  for(let step=0;step<999;step++) assert(!h.weatherStep(map));
  const end=h.weatherStep(map);
  assert(end);
  await h.run(end);
  assert.equal(h.getVar(key),0);
  h.setFlag("FLAG_SYS_GAME_CLEAR",true);
  for(let i=0;i<2;i++){
    map="Route119_WeatherInstitute_2F";
    await h.transition(map);
    await h.run("Route119_WeatherInstitute_2F_EventScript_ScientistMentionWeather");
    p=Player.load(JSON.parse(Player.serialize(p))).player;
    h=HoennScript.create(env);
    const land=h.getVar(key)<=8;
    map=(land?"Terra":"Marine")+"Cave_End";
    await h.transition(map);
    const species=land?"Groudon":"Kyogre";
    const trigger=WORLD_MAPS[map].triggers[0];
    assert(h.triggerDue(trigger.script));
    await h.run(trigger.script.replace("hoenn:",""));
    assert(h.flag("FLAG_DEFEATED_"+species.toUpperCase()));
    assert.deepEqual(battles[i],[species,70]);
    map=messages.join(" ").match(/Route (\d+)/g).at(-1).replace(" ","");
    await h.transition(map);
    const cleanup=h.frameScript(map,false);
    assert(cleanup);
    await h.run(cleanup);
    assert.equal(h.getVar(key),0);
  }
  assert.notEqual(battles[0][0],battles[1][0]);
  map="Route119_WeatherInstitute_2F";
  await h.transition(map);
  await h.run(map+"_EventScript_ScientistMentionWeather");
  assert.equal(h.getVar(key),0);
  // Blacking out in a new event must leave it available.
  h.setFlag("FLAG_DEFEATED_KYOGRE",false);
  env.wildBattle=()=>"lost";
  map="MarineCave_End";
  await h.transition(map);
  await h.run(map+"_EventScript_Kyogre");
  assert(!h.flag("FLAG_DEFEATED_KYOGRE"));
  assert(!h.flag("FLAG_SYS_CTRL_OBJ_DELETE"));
  console.log("All 16 weather sites and both legendary battles passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
