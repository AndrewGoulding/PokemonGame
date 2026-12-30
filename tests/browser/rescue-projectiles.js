"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue;
    Object.assign(t,{hero:"Pikachu",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],
      levels:{Pikachu:30,Squirtle:50},team:["Squirtle"],held:{Squirtle:38},skills:{Pikachu:[]},
      bag:[],berries:0,reviverSeeds:0,escapeOrbs:0});
    for(const id of [1,7])RescueItems.receive(t,id);
    p.location=Rescue.begin(t,0,351);
    Object.assign(t.run,{taken:Rescue.floor.spawns.slice(),aim:0,rng:2,tactics:{Squirtle:9}});
  },null,{storage:{"pokemon-sound":"off"},out:"/tmp/proj/screens",onMissing:path=>missing.push(path)});
  try{
    await s.page.emulateMedia({reducedMotion:"no-preference"});
    await s.boot();await s.wait(1100);
    const hp=await s.eval(()=>{
      const act=RescueActions.act;
      window.shots=[];
      RescueActions.act=(...args)=>{
        const report=act(...args);
        window.shots.push(report.animations?.find(v=>v.flight));
        return report;
      };
      return Game.player.realms.rescue.run.hp;
    });
    for(const turn of [1,2]){
      await s.press("Backspace");
      await s.page.waitForSelector('.rescue-opening[data-mode="items"]',{timeout:6000});
      await s.press("z");await s.shot("menu-"+turn);await s.press("z");
      await s.page.waitForFunction(i=>window.shots.length===i,turn,{timeout:8000});
      await s.wait(235);await s.shot("flight-"+turn);await s.wait(1500);
      await s.shot("result-"+turn);
      const shot=await s.eval(()=>window.shots.at(-1));
      console.log(shot);
      if(turn===1){
        assert.equal(shot.flight.id,1);
        const [start,partner,end]=shot.flight.path;
        assert.deepEqual(partner,{...start,y:start.y+1});
        assert.deepEqual(start,end);
        assert((await s.eval(()=>Game.player.realms.rescue.run.hp))<hp);
      }else{
        assert(shot.flight.arc);
        assert.equal(shot.fainted,false);
      }
    }
    // Put two foes in the room. The first spawned one is farther away.
    // A normal wait should let Squirtle select and throw its held Stick.
    await s.eval(()=>{
      const s=Game.player.realms.rescue,r=s.run,f=Rescue.floor;
      const k=r.board.allies[0].k;
      s.held.Squirtle=1;
      (s.iq??={}).Squirtle=999;
      (s.skills??={}).Squirtle=[3,22];
      r.rng=1; // First item-use roll is 36, below the 70 percent threshold.
      f.spawns=[k+3,k-1];r.taken=[];
      for(let i=-1;i<=3;i++){f.rooms[k+i]=1;f.tiles[k+i]=1;}
      for(const pos of f.spawns){
        f.objects[pos]="Rattata";f.levels[pos]=50;
        (f.initial??={})[pos]={k:pos,fx:{bound:10}};
      }
    });
    await s.press(".");
    await s.page.waitForFunction(()=>window.shots.length===3,null,{timeout:7000});
    await s.wait(200);await s.shot("partner");
    const ai=await s.eval(()=>window.shots[2]);
    console.log(ai);
    assert.equal(ai.from.name,"Squirtle");
    assert.equal(ai.to.x,ai.from.x+3);
    assert.equal(ai.flight.id,1);
    assert(ai.fainted);
    await s.wait(1400);await s.shot("experience");
    await s.press("z"); // Acknowledge the EXP award.
    await s.page.waitForFunction(()=>Overworld.idle());
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.error(s.errors);await s.shot("error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
