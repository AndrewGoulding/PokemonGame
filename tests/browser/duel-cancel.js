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
      return Overworld.teleport({map:"SC_KC",x:11,y:5,facing:"up"});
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
          // An ordinary token has no catalog number. Inspecting it must not
          // consume the attack selection or disclose the adjacent set card.
          d.phase="battle";
          const hidden=d.players[1].zones[0]=D.newZone(D.newCard(D.numberOf("Kuriboh"),1),{faceUp:false});
          const token=d.players[1].zones[1]=D.newZone({no:0,owner:1,uid:-1,token:{
            name:"Cell Division Token",atk:800,def:600,level:3,type:1,attribute:1,artNo:D.numberOf("Basic Insect")
          }},{faceUp:true});
          const {fitText,detail}=TrunkScreen;
          TrunkScreen.fitText=(surface,name,...args)=>{
            window.hovered=name;
            return fitText(surface,name,...args);
          };
          TrunkScreen.detail=(...args)=>{
            window.inspection=args[5]?.row || "unexpected";
            return detail(...args);
          };
          window.attackChoice=await d.ask(0,{type:"attack-target",options:[{zone:hidden},{zone:token}]});
          Object.assign(TrunkScreen,{fitText,detail});
          d.players[1].zones[1]=null;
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
          const pl=d.players[0],card=name=>D.newCard(D.numberOf(name),0);
          const wok=card("Mystik Wok"),destiny=card("Final Destiny");
          pl.hand.push(wok,destiny,...Array.from({length:5},()=>card("Kuriboh")));
          const initial=JSON.stringify(d.players),log=d.log.length;
          window.costs=[];
          d.ask=(p,req)=>{window.costs.push(req.type);return ask(p,req);};
          for(const c of [wok,destiny])await d.doAction(0,{act:"activate",card:c,from:"hand"});
          window.unspent=initial===JSON.stringify(d.players)&&log===d.log.length;
          return {winner:0};
        };
        return d;
      };
      window.match=DuelScreen.open({cards:YUGIOH_CARDS,deck:[],foe:{name:"Test",deck:[]}});
    });
    await s.page.waitForFunction(()=>window.hovered==="Cell Division Token",null,{timeout:8000});
    await s.press("m");
    const row=await s.eval(()=>window.inspection);
    assert.equal(row[0],"Cell Division Token");
    assert.deepEqual(row.slice(5),[3,800,600]);
    assert.equal(await s.eval(()=>window.attackChoice),undefined);
    await s.press("x");
    await s.press("ArrowRight");
    await s.eval(()=>{window.inspection=null;});
    await s.press("m");
    assert.equal(await s.eval(()=>window.inspection),null);
    await s.press("ArrowLeft");
    await s.press("z");
    await s.page.waitForFunction(()=>window.targeting,null,{timeout:5000});
    assert.equal(await s.eval(()=>window.attackChoice),1);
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
    await s.page.waitForFunction(()=>window.costs?.length===1);
    await s.press("x");
    await s.page.waitForFunction(()=>window.costs.length===2);
    await s.press("z");
    await s.page.waitForFunction(()=>window.costs.length===3);
    await s.press("x");
    await s.page.waitForFunction(()=>window.unspent!=null);
    assert.deepEqual(await s.eval(()=>window.costs),["zones","cards","cards"]);
    assert(await s.eval(()=>window.unspent));
    await s.press("z");
    await s.eval(()=>window.match);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.close();}
})();
