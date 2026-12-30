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
        check?.(options,opts);
        return options.indexOf(label);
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
  const rng=r.rng;
  r.messages=Array.from({length:20},(_,i)=>"Turn "+i);
  assert.equal(await menu("Message log"),3);
  assert(await menu("Mission objectives"));
  assert(await menu("Recruitment search"));
  assert(await menu("Hints"));
  assert.equal(r.rng,rng);
  const saved=Rescue.load(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved.run.messages,r.messages);
  assert.equal(saved.windows,1);
  assert.equal(saved.mapStyle,0);
  assert.equal(saved.grids,true);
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
