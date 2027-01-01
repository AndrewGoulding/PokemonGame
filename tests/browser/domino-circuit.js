"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelKaibaCorp:true,duelSolomonHome:true});
    p.realms.dp=6234;
  },{map:"SC_40",x:9,y:6,facing:"right"},{out:"/tmp/circuit"});
  const press=k=>s.press(k||"z",100);
  const wait=fn=>s.page.waitForFunction(fn,null,{timeout:6500});
  const menu=()=>wait(()=>GbaMenus.showing==="multichoice");
  const map=()=>wait(()=>Game.player.flags.duelRun&&!document.querySelector("#overlay-full").classList.contains("hidden")&&!GbaMenus.showing);
  async function dismiss(fn){
    for(let i=0;i<30;i++){
      if(await s.eval(fn))return;
      await press();
    }
    throw Error("Text did not finish");
  }
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      window.matches=[];
      const open=TrunkScreen.open;
      TrunkScreen.open=opts=>{
        if(opts.draft){
          const counts={monsters:0,spells:0,traps:0};
          for(const id of opts.deck.main){
            const kind=YUGIOH_CARDS.cards[id][2];
            if(kind!=="fusion")counts[kind==="spell"?"spells":kind==="trap"?"traps":"monsters"]++;
          }
          if(Object.keys(counts).some(k=>counts[k]!==opts.draftCounts?.[k]))throw Error("Incorrect draft totals");
        }
        return open(opts);
      };
      DuelScreen.open=async opts=>{
        matches.push([opts.startLP,opts.deck.length,opts.foe.name]);
        return matches.length===1?{winner:0,lp:[6345,0]}:{winner:1,lp:[0,500]};
      };
      CardShop.results=async()=>{};
    });
    await s.shot("terminal");
    await press();await menu();await s.shot("starters");
    await press();await dismiss(()=>GbaMenus.showing==="yesno");await press();
    await wait(()=>Game.player.flags.duelRun?.draft?.pack.length===9);
    await s.wait(450);await s.shot("draft");
    const first=await s.eval(()=>Game.player.flags.duelRun.draft.pack[8]);
    await press("ArrowLeft");await press("ArrowUp");
    await press("m");await press("ArrowDown");await press("x");
    await press();await wait(()=>Game.player.flags.duelRun.starter.length===1);
    assert.equal(await s.eval(()=>Game.player.flags.duelRun.starter[0]),first);
    const paused=await s.eval(()=>Game.player.flags.duelRun.draft.pack);
    await press("ArrowRight");await press("x");await menu();
    await press("ArrowDown");await press();await s.wait(300);await s.shot("draft-list");
    await press("x");await press();await map();await s.wait(400);
    await press("x");await menu();await s.wait(350);await press("ArrowDown");await press("ArrowDown");
    await press();await dismiss(()=>GbaMenus.showing==="yesno");await press();await wait(()=>Overworld.idle());
    await s.wait(450);await press();await s.wait(450);
    assert.deepEqual(await s.eval(()=>Game.player.flags.duelRun.draft.pack),paused);
    assert.equal(await s.eval(()=>Game.player.flags.duelRun.draft.cursor),1);
    for(let i=0;i<70&&await s.eval(()=>!!Game.player.flags.duelRun.draft);i++){
      if(i===36){
        await s.shot("draft-totals");
        await press("x");await menu();await s.shot("draft-breakdown");await press("x");await map();
      }
      await press();
    }
    await map();
    const size=await s.eval(()=>Game.player.flags.duelRun.starter.length);
    assert.equal(await s.eval(()=>DuelClub.mainCount(Game.player.flags.duelRun.starter)),40);
    await s.shot("start");
    await press("x");await menu();await press("ArrowDown");await press("ArrowDown");await press();
    await map();await s.shot("empty-inventory");await press("x");await map();
    await s.eval(()=>{
      Game.player.flags.duelRun.relics=["Cursed Amulet","Golden Coffin","Repair chip","Magic Barrier","Heart of the Cards","Dragon Seal"];
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Select"}));
    });
    await s.wait(250);await s.shot("inventory");
    await press("ArrowRight");await s.shot("inventory-page2");
    await s.eval(()=>{
      const r=Game.player.flags.duelRun;
      r.market=DuelRun.stock(r);r.dp=2000;
    });
    await press("x");await map();await s.wait(400);await s.shot("market");
    await press("m");await s.shot("card-text");await press("x");
    await press("ArrowRight");await s.wait(350);await s.shot("packs");
    await press("ArrowRight");await s.shot("relics");
    await press("ArrowLeft");await press("ArrowLeft");
    const item=await s.eval(()=>Game.player.flags.duelRun.market.card[0]);
    await press();await wait(()=>GbaMenus.showing==="yesno");await press();await map();
    assert.equal(await s.eval(()=>Game.player.flags.duelRun.market.card.length),8);
    assert.equal(await s.eval(()=>Game.player.flags.duelRun.earned[0]),item);
    const spent=await s.eval(()=>2000-Game.player.flags.duelRun.dp);
    await s.eval(()=>{Game.player.flags.duelRun.dp=0;});
    await press("x");await map();
    await s.eval(()=>{
      Game.player.flags.duelRun.relics=["Collector's Binder","Pack Scanner"];
      const finish=DuelRun.finishDuel;
      DuelRun.finishDuel=(player,run,result)=>{
        const rewards=finish(player,run,result,()=>0);
        window.offers=rewards.drops.filter(d=>d.choice).map(d=>d.options.slice());
        return rewards;
      };
    });
    await press();await menu();await press();
    await dismiss(()=>Game.player.flags.duelRun?.path.length===1&&!document.querySelector("#overlay-full").classList.contains("hidden"));
    await s.wait(400);await s.shot("binder");
    await press("ArrowRight");await press("ArrowDown");await s.shot("binder-next");
    assert.equal(await s.eval(()=>Game.player.flags.duelRun.earned.length),1);
    await press();await press();await press();
    await s.wait(400);await s.shot("scanner");
    assert(await s.eval(()=>Game.player.flags.duelRun.earned.slice(1).every((no,i)=>no===offers[i][i===0?1:0])));
    await press("ArrowRight");await press();
    await dismiss(()=>!document.querySelector("#overlay-full").classList.contains("hidden")&&Game.player.flags.duelRun.earned.length===13);
    assert(await s.eval(()=>Game.player.flags.duelRun.earned.slice(4).every(no=>KameGame.packOf(no)===offers[3][1])));
    await s.shot("route");
    assert.equal(await s.eval(()=>Game.player.realms.dp),1234);
    const earned=await s.eval(()=>Game.player.flags.duelRun.earned.length);
    assert.equal(earned,13);
    await press("x");await menu();
    for(let i=0;i<3;i++)await press("ArrowDown");
    await press();await wait(()=>Overworld.idle());await s.wait(400);
    await press();await map();
    const lane=await s.eval(()=>DuelRun.routes(Game.player.flags.duelRun).findIndex(n=>n.kind==="duel"));
    for(let i=0;i<lane;i++)await press("ArrowDown");
    await press();await menu();await press();
    await dismiss(()=>Overworld.idle());
    const result=await s.eval(()=>[matches,Game.player.realms.dp,!!Game.player.flags.duelRun]);
    assert.deepEqual(result[0].map(row=>row.slice(0,2)),[[[8000,2000],size],[[6345,2000],size]]);
    assert.deepEqual(result.slice(1),[1634+spent,false]);
    assert.equal(await s.eval(()=>Game.player.realms.exp),65);
    await s.wait(450);await press();await menu();
    for(let i=0;i<2;i++)await press("ArrowDown");
    await press();await dismiss(()=>!document.querySelector("#overlay-full").classList.contains("hidden"));
    await press("x");await menu();
    assert.equal(await s.eval(()=>Game.player.flags.circuitRecord.clears),0);
    await press("x");await wait(()=>Overworld.idle());
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Duel terminal, route, LP carry, pause, resume, loss and banking passed");
  }catch(e){await s.shot("failure");console.error(e,s.errors.slice(-4),await s.text());process.exitCode=1;}
  finally{await s.close();}
})();
