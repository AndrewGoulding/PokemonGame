"use strict";
// Prepared Tiny Woods floor. Use the same controls and item pages as a player.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",team:[],
      story:["friends","Team formation"],cleared:[0,1,17],levels:{Pikachu:50},money:1000,
      held:{Pikachu:202},bag:[],berries:0,escapeOrbs:0,reviverSeeds:0});
    RescueItems.receive(t,201);
    p.location=Rescue.begin(t,0,351);
    t.run.taken=Rescue.floor.spawns.slice();
  },null,{storage:{"pokemon-sound":"off"},out:"/tmp/gear/screens"});
  const press=async(...keys)=>{for(const key of keys)await s.press(key);};
  const mode=name=>s.page.waitForSelector('.rescue-opening[data-mode="'+name+'"]',{timeout:7000});
  const idle=async()=>{
    await s.wait(500);
    await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing==="dialogue");
    if(await s.eval(()=>GbaMenus.showing==="dialogue"))await press("z");
    await s.page.waitForFunction(()=>Overworld.idle());
  };
  try{
    await s.boot();await s.wait(1000);
    await s.eval(()=>{
      const p=Game.player,t=p.realms.rescue,k=p.location.y*56+p.location.x,f=Rescue.floor;
      delete f.traps[k];delete f.loot[k];RescueFloor.drop(t.run,f,k,221);
    });
    for(const [page,steps,vision] of [["ground",2,4],["held",2,6],["bag",0,7]]){
      await press("Backspace");await mode("items");
      if(steps)await press("ArrowRight");
      await press("z");await mode("item-actions");
      for(let i=0;i<steps;i++)await press("ArrowDown");
      await s.shot(page);
      await press("z");await idle();
      const state=await s.eval(()=>{
        const p=Game.player,t=p.realms.rescue;
        return {vision:t.run.vision,turn:t.run.turns,held:t.held.Pikachu,bag:t.bag,
          ground:Rescue.floor.loot[p.location.y*56+p.location.x]};
      });
      console.log(page,state);
      assert.equal(state.vision,vision);
      assert(!state.ground);
      assert.equal(state.held,page==="ground"?202:undefined);
      assert.equal(state.bag.length,page==="bag"?0:1);
    }
    const origin=await s.eval(()=>{
      const {location,realms:{rescue:t}}=Game.player;
      t.held.Pikachu=22;t.run.fx.warpTurns=6;t.run.rng=1;
      return location.y*56+location.x;
    });
    await press(".");
    await s.page.waitForFunction(k=>Game.player.location.y*56+Game.player.location.x!==k,origin,{timeout:8000});
    await idle();await s.shot("warp");
    assert(await s.eval(()=>!Game.player.realms.rescue.run.fx.warpTurns));
    console.log("Warp Scarf activated on wait.");
    // Step onto a priced Apple, carry it unpaid, then pay at the keeper.
    const cost=await s.eval(async()=>{
      const t=Game.player.realms.rescue,f=Rescue.floor;
      delete t.held.Pikachu;
      Object.assign(f,{shop:{keeper:572,carpet:[571,572],goods:{571:82}},goal:700,
        loot:{},traps:{},spawns:[],objects:{},levels:{}});
      f.tiles.fill(1);f.rooms.fill(1);
      WORLD_MAPS.TinyWoods.collision.fill(0);
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
      return RescueCombat.items[82].price;
    });
    await s.wait(550);await press("ArrowRight");await mode("choice");await s.shot("shop");
    await press("ArrowDown","z");await idle();
    const bill=()=>s.eval(()=>{
      const t=Game.player.realms.rescue;
      return [t.money,RescueFloor.price(Rescue.floor,t.run),RescueBag.amount(t,82)];
    });
    assert.deepEqual(await bill(),[1000,cost,0]);
    await press("ArrowRight");await mode("choice");await s.shot("bill");
    await press("z");await idle();
    assert.deepEqual(await bill(),[1000-cost,0,1]);
    console.log("Kecleon bill paid",await bill());
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){await s.shot("error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
