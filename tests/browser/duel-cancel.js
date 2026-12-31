"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
  },{map:"DH_02",x:10,y:4,facing:"up"},{out:"/tmp/duel-cancel"});
  try {
    await s.boot();
    for(const [key,x,y] of [["tea",11,4],["joey",12,5],["tristan",13,5],["yugi",10,4]]){
      await s.eval(([x,y])=>Overworld.teleport({map:"DH_02",x,y,facing:"up"}),[x,y]);
      await s.press("z");
      for(let i=0;i<24 && !await s.eval(()=>Overworld.idle());i++)await s.press("z");
      assert((await s.player()).flags.duelSchoolMet?.[key],key);
      await s.press("z");
      await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:8000});
      const invite=await s.eval(()=>document.querySelector("#textbox").textContent);
      assert(invite.startsWith((await s.eval(k=>YUGIOH_DUELISTS[k].name,key))+": "),invite);
      assert.match(invite,/duel/i);
      await s.press("x");
      await s.page.waitForFunction(()=>Overworld.idle());
    }
    await s.eval(()=>{
      Game.player.flags.duelSolomonHome=true;
      return Overworld.teleport({map:"SC_22",x:9,y:6,facing:"up"});
    });
    await s.press("z");
    await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:8000});
    assert.match(await s.eval(()=>document.querySelector("#textbox").textContent),/^Kaiba:.*duel/is);
    await s.press("x");
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.eval(()=>{
      const D=DuelMonsters, create=D.create;
      D.create=opts=>{
        const d=create(opts);
        d.run=async()=>{
          const zone=d.players[0].zones[0]=D.newZone(D.newCard(D.numberOf("Blowback Dragon"),0));
          d.players[1].zones[0]=D.newZone(D.newCard(D.numberOf("Kuriboh"),1));
          d.phase="main1";
          const before=JSON.stringify(d.players);
          window.targeting=true;
          await d.doAction(0,{act:"ignition",zone});
          window.cancelled=before===JSON.stringify(d.players) && !d.log.length;
          const gilfer=D.newCard(D.numberOf("Archfiend of Gilfer"),0);
          d.players[0].hand.push(gilfer);
          const ask=d.ask.bind(d);
          d.ask=(p,req)=>{
            if(req.prompt?.includes("Gilfer")) window.gilferPrompt=req.type;
            return ask(p,req);
          };
          await d.sendToGrave(gilfer,"effect");
          window.gilferStayed=d.players[0].grave.includes(gilfer) && !zone.links.length;
          return {winner:0};
        };
        return d;
      };
      window.match=DuelScreen.open({cards:YUGIOH_CARDS,deck:[],foe:{name:"Test",deck:[]}});
    });
    await s.page.waitForFunction(()=>window.targeting);
    await s.shot("destroy-prompt");
    await s.press("x");
    await s.page.waitForFunction(()=>window.cancelled!=null,null,{timeout:5000});
    assert(await s.eval(()=>window.cancelled));
    await s.page.waitForFunction(()=>window.gilferPrompt==="yesno",null,{timeout:5000});
    await s.press("z");
    await s.page.waitForFunction(()=>window.gilferPrompt==="zones",null,{timeout:5000});
    await s.press("x");
    await s.page.waitForFunction(()=>window.gilferStayed!=null,null,{timeout:5000});
    assert(await s.eval(()=>window.gilferStayed));
    await s.press("z");
    await s.eval(()=>window.match);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.close();}
})();
