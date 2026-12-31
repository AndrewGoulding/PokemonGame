"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue-opening");
require("../ui/rescue");
const s=Rescue.load({hero:"Pikachu",partner:"Squirtle",story:["friends","Team formation"],
  cleared:[0,1,2,17],windows:1,grids:true,mapStyle:0});
const p={realms:{rescue:s},location:Rescue.begin(s,2,351)};
const r=s.run;
async function menu(label,check){
  let pages=0;
  await RescueScreen.event(p,"others",{
    choose:async(question,x,y,options,opts)=>{
      if(question==="Others"){
        if(pages){
          assert.equal(options[opts.cursor],label);
          return -1;
        }
        check?.(options,opts);
        return options.indexOf(label);
      }
      if(question==="Hints"){
        assert.deepEqual(options,["Controls","Orientation","Seeds","Moves","Range","Linking moves","Pokémon types"]);
        return pages?-1:4;
      }
      assert(opts.horizontal);
      pages=options.length;
      return -1;
    },
    say:async()=>assert.fail("Expected pages")
  });
  return pages;
}
(async()=>{
  const initial=Rescue.load();
  assert.deepEqual(Rescue.dungeonOptions.map(([,k])=>initial[k]),[false,true,true,true,1,0]);
  assert.equal(Rescue.mission(s),"Just go!");
  assert.equal(Rescue.mission({run:{zone:6}}),"Rescue Shiftry.");
  assert.equal(Rescue.mission({run:{zone:26,medichamSaved:true}}),"Just go!");
  const rng=r.rng;
  const belly=r.belly;
  r.belly=0;
  let warning;
  await RescueScreen.event(p,"wait",{say:async line=>{warning=line;}});
  assert.equal(warning,"You're too hungry to wait.");
  r.belly=belly;
  r.messages=Array.from({length:20},(_,i)=>"Turn "+i);
  assert.equal(await menu("Message log"),1);
  assert(await menu("Mission objectives"));
  assert.equal(await menu("Recruitment search"),2);
  assert.equal(await menu("Hints"),7);
  assert.equal(r.rng,rng);
  const saved=Rescue.load(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved.run.messages,r.messages);
  assert.equal(saved.windows,1);
  assert.equal(saved.mapStyle,0);
  assert.equal(saved.grids,true);
  const changed=Rescue.load({...s,fast:true,grids:false,look:false,damageTurn:false,mapStyle:2});
  assert.deepEqual(Rescue.dungeonOptions.map(([,k])=>changed[k]),[true,false,false,false,2,1]);
  const ally={name:"Squirtle"},hero={name:"Pikachu"},foe={name:"Aron"};
  await RescueScreen.event(p,"ai",{},1,{prompts:[],animations:[
    {from:hero,to:foe,move:"Attack",noteIndex:0},
    {from:ally,to:foe,move:"Bubble",noteIndex:1}
  ],notes:["Miss!","Aron took 8 damage!"]});
  assert.equal(r.messages.length,20);
  assert.deepEqual(r.messages.slice(-3),["Miss!","Squirtle used Bubble!","Aron took 8 damage!"]);
  await RescueScreen.event(p,"floorEvent",{say:async()=>{}},1,{message:"Monster House!"});
  assert.equal(r.messages.at(-1),"Monster House!");
  assert.equal(r.messages[0],"Turn 4");
  const t=Rescue.load({...s,story:[...s.story,"Mt. Cleft"]});
  t.run.pending=["Aron #2"];
  const [,joined]=RescueFriends.search(t,Rescue.floor);
  assert.deepEqual(joined,["Recruited Pokémon",["Aron"]]);
  r.depth=9;
  p.location=Rescue.install(r,s);
  await menu(null,(items,opts)=>{
    const index=items.indexOf("Recruitment search");
    assert(index>=0&&opts.disabled.includes(index));
  });
  Rescue.endRun(s);
  p.location=Rescue.begin(s,0,351);
  await menu(null,items=>assert(!items.includes("Recruitment search")));
  console.log("Rescue menus, fixed rooms, message paging, options and save restoration passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
