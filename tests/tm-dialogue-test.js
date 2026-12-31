"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
require("../ui/johto-script");
require("../ui/hoenn-script");
(async()=>{
  const p=Player.create("RED"),lines=[];
  const env={player:()=>p,origin:()=>null,personAt:()=>null,isGirl:()=>false,say:pages=>lines.push(...pages)};
  const check=(item,pages)=>{
    const number=Bag.name(item).split(" ")[0];
    assert.deepEqual(pages.join(" ").match(/\bTM\d+\b/g),[number]);
    assert(pages.join(" ").includes(Bag.machineMove(item)));
  };
  // Run the actual messages through the same interpreters as a conversation.
  for(const zone of ["T22GYM0101","T23GYM0102","R31","R27R0101"]){
    const script=JOHTO_SCRIPTS.zones[zone];
    const gift=script.cmds.find(c=>c[0]==="GoToIfNoItemSpace"&&/^tm/.test(c[1]));
    const id=Object.keys(JOHTO_SCRIPTS.messages).find(id=>id.includes("_"+zone+"_")&&/\bTM\d+/.test(JOHTO_SCRIPTS.messages[id].join(" ")));
    JOHTO_SCRIPTS.zones.test={cmds:[["NPCMsg",id],["End"]],labels:{talk:0}};
    await JohtoScript.create(env).run("test","talk");
    check(gift[1],lines.splice(0));
  }
  const shock=Object.keys(HOENN_SCRIPTS.t).find(id=>id.endsWith("_ExplainShockWave"));
  HOENN_SCRIPTS.s.test=[["msgbox",shock],["end"]];
  await HoennScript.create(env).run("test");
  check(HoennScript.item("ITEM_TM34_SHOCK_WAVE"),lines);
  check(UNOVA_DATA.rewards.cheren,Unova.text("AspertiaCityGym_Text_Tm83CanTeachPokemon",p));
  console.log("TM dialogue matches the Johto, Hoenn and Unova rewards");
})();
