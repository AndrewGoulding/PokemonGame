"use strict";
// One controlled corridor fight. Send keyboard inputs and observe the rendered
// combat log and the board after the turn, without calling combat functions.
const T=require("./lib"),assert=require("node:assert/strict");
async function run(seed){
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    Object.assign(team,{hero:"Squirtle",partner:"Pikachu",levels:{Squirtle:50,Pikachu:15},
      moves:{Squirtle:["False Swipe"],Pikachu:["Quick Attack"]},iq:{Pikachu:999},skills:{Pikachu:[23,8]}});
    RescueFriends.initialize(team);
    p.location=Rescue.begin(team,0,1);
    assert(RescueActions.set(team,"False Swipe"));
  },null,{out:"/tmp/rescue-ai-combat-"+seed});
  try{
    await s.boot();await s.wait(1800);
    const start=await s.page.evaluate(async seed=>{
      const f=Rescue.floor,r=Game.player.realms.rescue.run;
      f.tiles.fill(1);f.rooms.fill(0);
      Object.assign(f,{goal:700,start:570,initial:{},spawns:[571],objects:{571:"Rattata"},
        levels:{571:15},traps:{},loot:{},enemyMoves:{Rattata:{15:[154]}}});
      delete f.shop;delete f.house;
      r.rng=seed;
      r.board={allies:[{name:"Pikachu",k:569}],foes:[{id:571,k:571,hp:2,pp:{Tackle:0}}]};
      WORLD_MAPS.TinyWoods.collision.fill(0);
      await Overworld.teleport({map:"TinyWoods",x:10,y:10,facing:"right"});
      window.observed=[];
      // A KO on the second hit must not remove the target from the first.
      window.targetFrames=0;
      const drawSprite=RescueSprites.draw;
      RescueSprites.draw=(g,name,...args)=>{
        if(name==="Rattata"&&observed.length===1)targetFrames++;
        return drawSprite(g,name,...args);
      };
      // The HUD now draws ROM glyphs. Observe the text passed to the
      // message wrapper and the damage painter instead of canvas fillText.
      const wrap=RescueOpening.wrap,paint=RescueOpening.painter;
      RescueOpening.wrap=(text,...rest)=>{
        if(text.includes(" used ")&&observed.at(-1)?.[0]!==text)observed.push([text]);
        if(text==="The move missed Rattata!")observed.at(-1)[1]=text;
        return wrap(text,...rest);
      };
      RescueOpening.painter=g=>{
        const painter=paint(g),draw=painter.text;
        painter.text=(text,...args)=>{
          if((text==="Miss"||/^-[0-9]+$/.test(text))&&observed.length)observed.at(-1)[1]=text;
          return draw(text,...args);
        };
        return painter;
      };
      return RescueMoves.pp(Game.player.realms.rescue,"Pikachu","Quick Attack");
    },seed);
    await s.wait(450);
    await s.press("v",75);
    await s.page.waitForFunction(()=>observed.length>=2&&observed.at(-1)[1],null,{timeout:20000});
    await s.shot("followup");
    const state=await s.eval(()=>{
      const team=Game.player.realms.rescue;
      return {targetFrames,log:observed,taken:team.run.taken,pp:RescueMoves.pp(team,"Pikachu","Quick Attack"),
        foes:team.run.board.foes};
    });
    console.log(state);
    assert(state.targetFrames>0);
    assert.deepEqual(state.log[0],["Squirtle used False Swipe!","-1"]);
    assert.equal(state.log[1][0],"Pikachu used Quick Attack!");
    if(seed===1){
      assert.equal(state.log[1][1],"-1");
      assert.equal(state.log.length,2);
    }else{
      // The leader's ability draw now precedes the partner's move.
      // Seed 9 misses and the 1 HP Rattata uses Run Away.
      assert.equal(state.log[1][1],"The move missed Rattata!");
      assert.equal(state.foes[0].hp,1);
      assert(state.foes[0].runAway);
      assert.notEqual(state.foes[0].k,571);
    }
    assert.equal(state.taken.includes(571),seed===1);
    assert.equal(state.pp,start-1);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("end");await s.close();}
}
run(1).then(()=>run(9)).catch(e=>{console.error(e);process.exitCode=1;});
