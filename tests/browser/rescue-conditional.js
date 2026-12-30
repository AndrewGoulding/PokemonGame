"use strict";
// Prepared Thunderwave Cave encounters. All moves are played through the
// set-move key. Observe the game's own transcript, HP, status and PP.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    p.realms.rescue=Rescue.load({hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:55},
      moves:{Squirtle:["Tackle","Reflect","Bide","False Swipe"]},team:[],
      story:["friends","Team formation"],cleared:[0,1,17]});
    p.location=Rescue.begin(p.realms.rescue,1,351);
  },null,{out:"/tmp/conditional",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();await s.wait(1600);
    for(const trial of ["mirror","snatch","sleep","bide"]){
      const before=await s.eval(async trial=>{
        const t=Game.player.realms.rescue,f=Rescue.floor,r=t.run;
        const move=trial==="snatch"?"Reflect":trial==="bide"?"Bide":trial==="sleep"?"False Swipe":"Tackle";
        const fx=trial==="bide"?{}:{bound:10};
        if(trial==="mirror")fx.reflectMoves=4;
        if(trial==="snatch")fx.snatch=4;
        if(trial==="sleep")Object.assign(fx,{status:"Sleep",sleep:8});
        const slots=(trial==="bide"?["Tackle"]:["Tackle","Sleep Talk"]).map(m=>RescueLearnsets.moves.findIndex(([n])=>n===m));
        f.tiles.fill(1);f.rooms.fill(0);
        Object.assign(f,{goal:700,start:570,initial:{},spawns:[571],objects:{571:"Rattata"},
          levels:{571:15},traps:{},loot:{},enemyMoves:{Rattata:{15:slots}}});
        delete f.shop;delete f.house;
        Object.assign(r,{hp:Rescue.leaderStats(t)[0],fx:{sure:1},rng:1,aim:2,taken:[],messages:[],
          allyHP:{Pikachu:0},board:{allies:[],foes:[{id:571,k:571,fx,pp:{"Sleep Talk":3}}]}});
        if(!RescueActions.set(t,move))throw Error(move);
        WORLD_MAPS.TinyWoods.collision.fill(0);
        await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
        return {hp:r.hp,turn:r.turns};
      },trial);
      await s.wait(450);await s.press("v",70);
      await s.wait(230);await s.shot(trial+"-action");
      await s.page.waitForFunction(turn=>Game.player.realms.rescue.run.turns>turn,before.turn,{timeout:20000});
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing==="dialogue");
      if(await s.eval(()=>GbaMenus.showing==="dialogue"))await s.press("z");
      const state=await s.eval(()=>{
        const r=Game.player.realms.rescue.run;
        return {turn:r.turns,hp:r.hp,fx:r.fx,foe:r.board.foes[0],log:r.messages};
      });
      console.log(trial,state);
      await s.shot(trial);
      assert.equal(state.turn,before.turn+1);
      if(trial==="mirror"){
        assert(state.hp<before.hp);
        assert(state.log.some(l=>l.includes("returned Tackle")));
      }else if(trial==="snatch"){
        assert(!state.fx.reflect&&state.foe.fx.reflect&&state.foe.fx.snatch);
      }else if(trial==="sleep"){
        assert.equal(state.foe.pp["Sleep Talk"],2);
        assert(state.log.some(l=>l.includes("Sleep Talk")));
      }else{
        assert([3,4].includes(state.fx.bide));
        for(let i=0;i<state.fx.bide;i++){
          await s.wait(550);await s.press("v",100);
          await s.page.waitForFunction(turn=>Game.player.realms.rescue.run.turns>turn,state.turn+i,{timeout:6000});
          if(i===state.fx.bide-1){await s.wait(250);await s.shot("release");}
          await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing==="dialogue");
        }
        const result=await s.eval(()=>{
          const r=Game.player.realms.rescue.run;
          return {fx:r.fx,log:r.messages,foes:r.board.foes};
        });
        console.log("release",result);
        assert(!result.fx.bide&&!result.fx.bideDamage);
        assert(result.log.some(l=>l==="Squirtle used Bide on Rattata!"));
        assert(!result.foes.length||result.foes[0].hp<state.foe.hp);
      }
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.log(s.errors.slice(0,3));throw e;}finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
