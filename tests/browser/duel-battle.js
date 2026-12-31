"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{Realms.enter(p,"hub");Realms.enter(p,"duel");},{map:"DH_02",x:10,y:4,facing:"up"},{out:"/tmp/duel-battle"});
  try {
    await s.boot();
    await s.eval(()=>{
      const D=DuelMonsters, create=D.create;
      D.create=opts=>{
        const d=create(opts);
        d.run=async()=>{
          const zone=d.players[0].zones[0]=D.newZone(D.newCard(D.numberOf("Blue-Eyes White Dragon"),0));
          d.players[0].hand.push(D.newCard(D.numberOf("Rush Recklessly"),0));
          d.phase="battle";d.turn=3;
          const ask=d.ask.bind(d);
          d.ask=(p,req)=>{
            window.state=[req.type,req.event?.type,d.atkOf(zone),d.players[1].lp];
            return ask(p,req);
          };
          await d.battlePhase(0);
          return {winner:0};
        };
        return d;
      };
      window.match=DuelScreen.open({circuitRelics:["Repair chip","Trade pass","Golden Coffin","Heart of the Cards","Magic Barrier","Pack Scanner"],cards:YUGIOH_CARDS,deck:[],foe:{name:"Test",deck:[]}});
    });
    const wait=async(type,ev,atk)=>s.page.waitForFunction(([t,e,a])=>window.state[0]===t && window.state[1]==e && window.state[2]===a,[type,ev,atk],{timeout:9000});
    await wait("battle",null,3000);
    const select=()=>s.eval(()=>{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Select",bubbles:true}));});
    const inventory=()=>s.page.waitForFunction(()=>!document.querySelector("#overlay-full").classList.contains("hidden"),null,{timeout:3000});
    await s.wait(550);await s.shot("circuit-field");
    await s.press("m");await s.press("ArrowUp");await s.press("z");await inventory();
    await s.shot("battle-relics");await s.press("ArrowRight");await s.shot("battle-relics-next");await s.press("x");
    await wait("battle",null,3000);
    for(const key of ["z","z"])await s.press(key);
    await wait("respond","attack",3000);
    await s.press("x");
    await wait("respond","before-damage",3000);
    await select();await inventory();await select();
    await wait("respond","before-damage",3000);
    await s.press("m");await s.wait(800);await s.shot("response-details");await s.press("x");
    await s.press("z");
    await wait("zones",null,3000);
    await s.press("z");
    await wait("battle",null,3700);
    assert.equal(await s.eval(()=>window.state[3]),4300);
    console.log("Attack, pass and Quick-Play from hand before damage passed.");
  }catch(e){console.log(await s.eval(()=>window.state));await s.shot("battle-failure");throw e;}finally{await s.close();}
})();
