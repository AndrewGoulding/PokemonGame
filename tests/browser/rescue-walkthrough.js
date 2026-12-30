"use strict";
const fs=require("node:fs"),T=require("./lib"),assert=require("node:assert/strict");
// Plan a route from the live board. Only keys are sent to the running game.
function plan(zone){
  const p=Overworld.position(),s=Game.player.realms.rescue,r=s.run,f=Rescue.floor;
  if(!r||p.map!==Rescue.woods){
    if((s.cleared.includes(zone)||zone===26&&s.story.includes("Wish Stone"))&&(!Overworld.idle()||GbaMenus.showing))return {busy:true,map:p.map,naming:!!document.querySelector(".naming-canvas")};
    return {end:true,map:p.map,cleared:s.cleared,nextLock:zone>=3?RescueStory.lock(s,({5:7,9:11,11:13,13:42})[zone]??zone+1):undefined};
  }
  const k=p.y*56+p.x,dirs=RescueResidents.directions;
  const leader=RescueFriends.leader(s),set=r.setMoves?.[leader];
  const base={max:Rescue.leaderStats(s)[0],pp:set&&RescueMoves.pp(s,leader,set),level:RescueFriends.level(s,leader),zone:r.zone,depth:(r.floorOffset||0)+r.depth,local:r.depth,turn:r.windActions||0,k,hp:r.hp,belly:r.belly,ally:r.board?.allies?.[0]?.k};
  if(zone===21)base.mirage=Object.values(f.objects).find(n=>n.startsWith("Deoxys "));
  if(zone===27)base.mew=Object.keys(f.objects).find(i=>f.objects[i]==="Mew");
  if(f.autoClear)base.bosses=f.guardSpawns.filter(id=>!r.taken.includes(id)).length;
  if(f.target){base.target=f.target;base.revivers=s.reviverSeeds;}
  base.poisoned=RescueCombat.statuses(r.fx).some(n=>n==="Poisoned"||n==="Badly poisoned");
  if(!Overworld.idle()||GbaMenus.showing)return {...base,busy:true,menu:GbaMenus.showing};
  const open=i=>i>=0&&i<56*32&&!WORLD_MAPS.TinyWoods.collision[i];
  const possible=(i,dx,dy)=>open(i+dx+56*dy)&&(!dx||!dy||open(i+dx)&&open(i+56*dy));
  // A swimmer can move diagonally around water where a basic attack misses.
  const enemy=dirs.findIndex(([x,y])=>f.levels[k+x+56*y]&&
    RescueAI.geometry(f,[],p,{x:p.x+x,y:p.y+y},RescueAI.moves.get("attack")));
  // Cross single-room Monster Houses before the crowd can close in.
  // Keep an open route to the stairs and fight when surrounded.
  if(zone===20&&f.house?.tiles.includes(f.start)||[26,58,62].includes(zone)&&r.depth<20&&enemy>=0){
    const distance=j=>Math.abs(j%56-f.goal%56)+Math.abs(Math.floor(j/56)-Math.floor(f.goal/56));
    const escape=dirs.map(([x,y],d)=>({x,y,d,j:k+x+56*y}))
      .filter(({x,y,j})=>possible(k,x,y)&&!f.levels[j]&&distance(j)<distance(k))
      .sort((a,b)=>distance(a.j)-distance(b.j))[0];
    if(escape)return {...base,d:escape.d,escaping:true};
  }
  if(zone===88&&enemy>=0){
    // Gastly can attack from inside a wall. Back away to draw it onto a
    // floor tile before using Ember, which cannot hit through walls.
    const [dx,dy]=dirs[enemy];
    if(!open(k+dx+56*dy)&&possible(k,-dx,-dy)&&!f.levels[k-dx-56*dy])
      return {...base,d:(enemy+4)%8,escaping:true};
  }
  if(enemy>=0)return {...base,attack:true,d:enemy};
  if(!f.autoClear&&k===f.goal)return {...base,d:dirs.findIndex(([x,y])=>possible(k,x,y))};
  const pickup=zone===42&&r.depth===9?Object.keys(f.loot).find(k=>f.loot[k]===104&&[1,2].includes(f.tiles[k])):undefined;
  const goals=r.board?.foes.filter(v=>f.guardSpawns?.includes(v.id)).map(v=>v.k)||[];
  const quarry=base.mirage||(([21,23,34,35,37,60].includes(zone)||zone===26&&base.bosses)&&base.target);
  if(quarry){
    // A swimming leader may cross a corner where a diagonal attack would miss.
    goals.length=0;
    const tile=+Object.keys(f.objects).find(i=>f.objects[i]===quarry);
    const target={x:tile%56,y:Math.floor(tile/56)};
    for(const [x,y] of dirs){
      const from={x:target.x+x,y:target.y+y};
      if(RescueAI.geometry(f,[],from,target,RescueAI.moves.get("attack")))goals.push(tile+x+56*y);
    }
  }
  // Walk onto a prize before approaching the exit, even if the shortest route misses them.
  if(zone===26&&r.wishDrops&&!r.spent?.length)goals.push(...Object.keys(r.wishDrops).map(Number));
  if(base.mew)goals.push(+base.mew);
  if(f.treasure&&(zone===36||zone===26||zone===23&&(!f.treasure.locked||s.item123)))goals.push(f.treasure.locked?f.treasure.door+56:f.treasure.k);
  if(f.client!=null)goals.push(f.client);
  if(pickup!=null)goals.push(+pickup);
  if(!goals.length)goals.push(...(f.autoClear?f.guardSpawns:[f.goal]));
  // The maze ends with the last opponent. Ghosts can start inside
  // walls, so approach from an open tile where the leader can attack.
  if(zone>=75&&f.autoClear){
    for(const tile of goals.slice())for(const [dx,dy] of dirs){
      const j=tile+dx+56*dy;
      if(open(j)&&!f.levels[j])goals.push(j);
    }
  }
  const seen=new Set([k]),queue=[[k,null]];
  for(const [i,first] of queue)for(let d=0;d<8;d++){
    const [x,y]=dirs[d],j=i+x+56*y;
    if(seen.has(j)||!possible(i,x,y))continue;
    // An occupied first step across a water corner cannot start combat.
    if((quarry||i===k)&&f.levels[j])continue;
    if(goals.includes(j))return {...base,d:first??d};
    seen.add(j);queue.push([j,first??d]);
  }
  return {...base,blocked:true,goals};
}
async function run(zone){
  const total=[3,5,9,13,9,13,null,12,14,15,null,14,null,20][zone];
  const seed=Number(process.argv[3]||1);
  assert(total&&Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff);
  const out="/tmp/rescue-route-"+zone+"-"+seed;
  const s=await T.start(p=>{
    p.realms.area="hub";
    const team=p.realms.rescue;
    // Independent entrance saves. Use normal movesets at each starting level.
    const level=[5,7,12,18,18,24,null,24,24,28,null,29,null,30][zone];
    Object.assign(team,{hero:"Charmander",partner:"Squirtle",levels:{Charmander:level,Squirtle:level}});
    if(zone>=3){
      team.cleared=Array.from({length:zone},(_,i)=>i).filter(i=>![6,10,12].includes(i));
      team.story=["Dugtrio","friends","Team Meanies","Caterpie"];
      if(zone>=7){team.reviverSeeds=4;team.team=["Magnemite"];}
      if(zone>=8)team.story.push("Whiscash","Fugitives");
      if(zone===9)Object.assign(team,{hero:"Squirtle",partner:"Charmander"});
      // Retain Ember when learning later moves.
      if(zone>=11)team.moves.Charmander=["Scratch","Ember","Smokescreen","Metal Claw"];
      team.jobs={1:2,2:5};
      if(zone===3||zone===5)team.reviverSeeds=2;
      assert(!RescueStory.lock(team,zone));
    }
    RescueFriends.initialize(team);
    p.location=Rescue.begin(team,zone,seed);
    assert(RescueActions.set(team,zone===9?"Water Gun":zone?"Ember":"Scratch"));
  },null,{out});
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(1800);
    const kb=s.page.keyboard;
    const chord=async keys=>{
      for(const k of keys)await kb.down(k);
      await s.wait(76);
      for(const k of keys.reverse())await kb.up(k);
    };
    let prev="",same=0,steps=0,attacks=0,last=0,busy=0;
    for(let i=0;i<2100;i++){
      const a=await s.eval(plan,zone);
      if(s.errors.some(e=>!e.includes("404")))throw Error(s.errors.join());
      if(a.end){
        console.log("finish",zone,steps,attacks,a);
        assert(a.cleared.includes(zone));
        if(zone===0){
          const name=await s.eval(()=>Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue.teamName);
          assert.equal(name,"AB");
        }
        assert(steps>0);
        assert.equal(last,total);
        if(zone>=7){
          const party=await s.eval(()=>RescueFriends.party(Game.player.realms.rescue));
          assert.equal(party.length,[8,9].includes(zone)?2:3);
          if(zone===11)assert.equal(party[2],"Absol");
          if(zone===13)assert.equal(party[2],"Magnemite");
        }
        if(zone>=3){assert.equal(!!a.nextLock,[7,13].includes(zone));assert.equal(a.map,zone>=8&&zone!==13?"RescueCamp":"RescueBase");}
        if(zone>=7)fs.writeFileSync(out+"/finish.json",await s.eval(()=>Player.serialize(Game.player)));
        return;
      }
      if(a.busy){
        assert(++busy<2400,JSON.stringify(a));
        if(a.naming){
          await s.wait(850);
          await s.press("z");await s.press("ArrowRight");await s.press("z");
          await s.press("m");await s.shot("team-name");await s.press("z");
          await s.page.waitForSelector(".naming-canvas",{state:"detached",timeout:5000});
          continue;
        }
        if(a.menu==="yesno"&&await s.eval(()=>document.getElementById("textbox").textContent.includes("Give it a nickname")))await s.press("ArrowDown");
        if(busy===40)await s.shot("busy");
        if([2,3,5,9,11].includes(zone)&&a.depth===total&&a.bosses&&a.turn===0)assert.notEqual(a.menu,"multichoice","Unexpected summit battle menu");
        await s.press("z",65);
        continue;
      }
      if(busy){busy=0;await s.wait(240);continue;}
      const key=[a.zone,a.depth,a.k,a.turn].join();
      same=prev===key?same+1:0;prev=key;
      if(a.depth!==last||a.attack||same>3||a.turn%15===0)console.log(JSON.stringify(a));
      if(last!==a.depth){
        assert.equal(a.depth,last+1,"Skipped a floor");
        last=a.depth;
        const split=({5:10,9:12,11:9,13:15})[zone]??Infinity,peak=last>split;
        assert.equal(a.zone,peak?zone+1:zone);
        assert.equal(a.local,peak?last-split:last);
        if(last===total&&zone>=3){
          assert.equal(a.target,({3:"Gengar",4:"Jumpluff",5:"Zapdos",7:"Xatu",9:"Moltres",11:"Articuno",13:"Ninetales"})[zone]);
          if([3,5,9,11].includes(zone))assert.equal(a.bosses,zone===3?3:1);
        }
        if(zone===13)assert.deepEqual(await s.eval(()=>RescueFriends.party(Game.player.realms.rescue)),["Charmander","Squirtle","Absol"]);
        await s.shot("floor-"+last);
      }
      assert(!a.blocked&&same<10,JSON.stringify(a));
      const keys=[["Down"],["Down","Right"],["Right"],["Up","Right"],["Up"],["Up","Left"],["Left"],["Down","Left"]][a.d].map(d=>"Arrow"+d);
      if(!a.attack&&!a.poisoned&&!a.bosses&&a.hp<a.max*0.65&&a.belly>20){
        await s.press(".",85);
      }else if(a.attack){
        await chord(["c",...keys]);
        // Reserve move PP for the boss rooms.
        await s.press(a.pp>(a.depth<total?({2:2,3:4,5:6,9:8,11:9})[zone]||0:0)?"v":"z",65);
        if(++attacks===1)await s.shot("combat");
        if(a.bosses)await s.shot("boss-"+a.hp);
      }else{
        await chord([...(keys.length===2?["r"]:[]),...keys]);
        steps++;
      }
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing||!Game.player.realms.rescue.run,null,{timeout:500}).catch(()=>{});
    }
    throw Error("Route timeout");
  }finally{await s.shot("last");await s.close();}
}
module.exports={plan};
if(require.main===module)run(Number(process.argv[2]||0)).catch(e=>{console.error(e);process.exitCode=1;});
