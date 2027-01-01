window.RescueAI=(()=>{
  "use strict";
  const D=RescueAIData,C=RescueCombat,M=RescueMoves,F=RescueFriends;
  const movement=new Map(),moves=new Map();
  RescueLearnsets.species.forEach(([name],id)=>{
    if(!movement.has(name))movement.set(name,D.movement[id]);
  });
  for(const [i,name] of ["A","D","S"].entries())movement.set("Deoxys "+name,D.movement[417+i]);
  const profiles=new Map(D.profiles.map(([a,b,r,g])=>[[a,b,r].join(),g]));
  RescueLearnsets.moves.forEach(([name],i)=>{
    const m=RescueCombatData.moves[i];
    moves.set(name,{...m,geometry:profiles.get([m.target,m.aiTarget,m.range].join())});
  });
  const tactics=D.tactics.filter(t=>t.mode!=="unused_slot");
  const dirs=RescueResidents.directions;
  const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  const pos=(f,k)=>({x:k%f.width,y:Math.floor(k/f.width)});
  const index=(f,u)=>u.y*f.width+u.x;
  const terrain=(f,x,y)=>x<0||y<0||x>=f.width||y>=f.height?null:
    ["wall","floor","floor","water","magma","chasm"][f.tiles[y*f.width+x]];
  const typeOf=u=>u.name?movement.get(F.speciesName(u.name))??0:0;
  const mobile=u=>u.fx?.mobile||u.gear===9||u.skills?.includes(13);
  function passes(u,t){
    if(!t||t==="magma"&&u.skills?.includes(20))return false;
    if(mobile(u)||u.skills?.includes(12)&&t!=="wall")return true;
    return D.terrain[typeOf(u)].includes(t);
  }
  const occupied=(list,p)=>list.find(v=>v.hp>0&&distance(v,p)===0);
  function sameRoom(f,u,v){
    const room=f.rooms[index(f,u)];
    return room>0&&room===f.rooms[index(f,v)];
  }
  function sees(f,u,v){
    return sameRoom(f,u,v)||distance(u,v)<=(f.dark?1:2);
  }
  // Actors are supplied in leader, party slot, then enemy creation order.
  // B24E 080F6860. Each bit marks an actor's eligible fractional
  // turn. There are six normal turns per 24-phase cycle.
  const phases=[0x808080,0x888888,0xaaaaaa,0xeeeeee,0xffffff];
  // CalcSpeedStage is read immediately before each actor, including
  // changes made earlier in the same fractional turn.
  function* liveOrder(actors,turn,phase=4){
    for(let slot=phase;slot>=1;slot--){
      const bit=1<<((turn%6)*4+4-slot);
      for(const actor of actors){
        const stage=Math.max(0,Math.min(4,1+Number(!!actor.guard)+Number(!!actor.snowBoost)+(actor.fx.speed||0)));
        if(phases[stage]&bit)yield {actor,slot};
      }
    }
  }
  const schedule=(...args)=>Array.from(liveOrder(...args));
  function geometry(f,actors,u,v,m,pierce=false){
    const dx=v.x-u.x,dy=v.y-u.y,d=distance(u,v),sx=Math.sign(dx),sy=Math.sign(dy);
    const group=(m.target>>4)&15;
    if(group===7&&m.target!==0x74)return true;
    if(group===6)return true;
    if(group===3)return sameRoom(f,u,v)||(!f.rooms[index(f,u)]&&sees(f,u,v));
    if(!d||d>(group===5?10:group===4?2:1))return false;
    if(dx&&dy&&Math.abs(dx)!==Math.abs(dy))return false;
    if(dx&&dy&&d===1&&!mobile(u)){
      const edges=[terrain(f,u.x+sx,u.y),terrain(f,u.x,u.y+sy)];
      if(edges.includes("wall"))return false;
      if(m.geometry!=="foe_in_front_cuts_corners"&&edges.some(t=>t!=="floor"))return false;
    }
    for(let i=1;i<d;i++){
      const p={x:u.x+i*sx,y:u.y+i*sy};
      const blocker=occupied(actors,p);
      if(terrain(f,p.x,p.y)==="wall"&&!mobile(u)||!pierce&&blocker&&!(group===4&&blocker.side===u.side))return false;
    }
    return true;
  }
  function targets(f,list,u,v,m){
    if([0x73,0x273].includes(m.target))return [u];
    const group=(m.target>>4)&15;
    if(![2,3,6].includes(group))return v&&geometry(f,list,u,v,m)?[v]:[];
    const mode=m.target&15;
    return list.filter(t=>t.hp>0&&geometry(f,list,u,t,m)&&
      (mode===1?t.side===u.side:mode===6?t!==u&&t.side===u.side:
       mode===2||mode===5?t!==u:t.side!==u.side));
  }
  function clearCorner(f,u,from,p){
    return p.x===from.x||p.y===from.y||passes(u,terrain(f,from.x,p.y))&&passes(u,terrain(f,p.x,from.y));
  }
  const beside=(f,u,from,anchor)=>distance(from,anchor)<=1&&clearCorner(f,u,from,anchor);
  function steps(f,list,u,from=u){
    return dirs.map(([dx,dy])=>({x:from.x+dx,y:from.y+dy})).filter(p=>{
      if(mobile(u)&&(p.x<=0||p.y<=0||p.x>=f.width-1||p.y>=f.height-1))return false;
      if(list[0].contact===index(f,p)||!passes(u,terrain(f,p.x,p.y))||occupied(list,p)||list[0].destination===index(f,p))return false;
      const k=index(f,p);
      if(k===f.client||k===f.treasure?.k)return false;
      if(f.shop&&!list[0].thief&&k===f.shop.keeper)return false;
      if(u.side&&(f.loot?.[k]!=null||f.shop?.goods[k]))return false;
      if(u.skills?.includes(15)&&f.house&&f.rooms[k]===f.house.room&&!list[0].ambush)return false;
      if(u.skills?.includes(14)&&f.traps?.[k]!==18&&(list[0].revealed?.includes(k)||(list[0].gear===26||list[0].fx?.eyedrops)&&f.traps?.[k]))return false;
      if(u.side===1&&(!f.autoClear&&k===f.goal||["Berry","Money"].includes(f.objects?.[index(f,p)])))return false;
      return clearCorner(f,u,from,p);
    });
  }
  const cost=(a,b)=>distance(a,b)*10+Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  // Search only nearby turns when the walking trail runs out. Prefer the
  // usual direct step among equally short routes. Never reserve future tiles.
  function regroup(f,list,u,anchor,options){
    const limit=12;
    if(!options.length||distance(u,anchor)>limit+1)return;
    const seen=new Set([index(f,u)]);
    const queue=[];
    function enqueue(p,first,depth){
      const k=index(f,p);
      if(seen.has(k)||distance(p,anchor)>limit-depth+1)return;
      seen.add(k);
      queue.push({p,first,depth});
    }
    for(const p of options.slice().sort((a,b)=>cost(a,anchor)-cost(b,anchor)))enqueue(p,p,1);
    for(const {p,first,depth} of queue){
      if(beside(f,u,p,anchor))return first;
      if(depth<limit)for(const next of steps(f,list,u,p))enqueue(next,first,depth+1);
    }
  }
  function wander(f,u,options,random){
    const room=f.rooms[index(f,u)];
    if(room){
      const doors=f.doors[room]||[];
      if(!doors.includes(u.door))u.door=doors[Math.floor(random()*doors.length)];
      if(u.door!=null){
        const goal=pos(f,u.door);
        return options.sort((a,b)=>cost(a,goal)-cost(b,goal))[0];
      }
    }
    const forward=options.filter(p=>index(f,p)!==u.previous);
    const pool=forward.length?forward:options;
    return pool[Math.floor(random()*pool.length)];
  }
  // Status Checker runs after slot choice and before the direction lottery.
  function canConsider(f,live,u,t,name,m){
    if(C.afflicted(t.fx,"Frozen")&&!m.frozenAI||C.statusMove(name,t.fx))return false;
    switch(name){
      case "False Swipe":case "Super Fang":return t.hp>1;
      case "Spite":return !t.fx.last||t.pp?.[t.fx.last]!==0;
      case "Poison Gas":case "Poisonpowder":return !C.afflicted(t.fx,"Badly poisoned");
      case "Wrap":return !t.fx.wrapped;
      case "Nightmare":return !t.fx.nightmare;
      case "Smokescreen":return !t.fx.whiff;
      case "Perish Song":return !t.fx.perish;
      case "Leech Seed":return !t.fx.seeded;
      case "Taunt":return !t.fx.taunt;
      case "Ingrain":return !u.fx.rooted&&u.hp*2<=u.max;
      case "Swallow":return u.fx.stockpile&&u.hp<u.max;
      case "Spit Up":return u.fx.stockpile;
      case "Stockpile":return !(u.fx.stockpile>=3);
      case "Rest":return u.hp*4<=u.max||C.impaired(u.fx);
      case "Encore":return t.fx.last&&!t.fx.encore;
      case "Torment":return t.fx.last&&!t.fx.disabled;
      case "Snore":case "Sleep Talk":return false;
      case "Sketch":case "Mimic":return t.fx.last;
      case "Pain Split":case "Endeavor":return t.hp>u.hp;
      case "Trick":return u.gear&&t.gear;
      case "Knock Off":return t.gear;
      case "Role Play":return u.abilities.some((a,i)=>a!==t.abilities[i])||u.abilities.length!==t.abilities.length;
      case "Psych Up":return ["atk","def","spAtk","spDef","evasion","accuracy"].some(k=>(u.fx[k]||0)<(t.fx[k]||0));
      case "Odor Sleuth":case "Foresight":return t.types.includes("Ghost")&&!t.fx.identified||t.fx.evasion>0;
      case "Helping Hand":return live.some(v=>v!==u&&v.side===u.side&&RescueGuard.sees(f,u,v));
      case "Haze":return ["atk","def","spAtk","spDef","accuracy","evasion"].some(k=>t.fx[k]<0);
      case "Wish":return false;
      case "Dive":return [0,49,32,33,54].includes(f.params?.tileset)||terrain(f,u.x,u.y)==="water";
      case "Dig":return ![0,49,32,33,54].includes(f.params?.tileset)&&terrain(f,u.x,u.y)==="floor";
      case "Yawn":return !t.fx.yawn&&!C.afflicted(t.fx,"Sleep");
      default:return true;
    }
  }
  // B24E 080F4E22, indexed by enabled slots (including depleted ones).
  const regularWeights=[100,20,30,40,50];
  // B24E 0806AE14 assigns 1, 3, 5... in descending base EXP order.
  // The selector maximizes that byte, even though the skill text suggests
  // the reverse. Ties retain spawn order. Unlisted species default to 1.
  const ranks=new WeakMap();
  function expWeight(f,t){
    const table=RescueSpawns.tables[f.params?.pokemon_spawn_idx];
    if(!table)return 1;
    if(!ranks.has(table)){
      const weights=new Map();
      const rows=table.map(([id,level])=>{
        const name=RescueData.species[id]?.[0]??RescueLearnsets.species[id][0];
        return {name,exp:id===421?1:RescueProgress.reward(name,level,"single_move")};
      });
      for(const {name} of rows.sort((a,b)=>b.exp-a.exp)){
        if(!weights.has(name))weights.set(name,1+2*weights.size);
      }
      ranks.set(table,weights);
    }
    return ranks.get(table).get(F.speciesName(t.name))??1;
  }
  // B24E 08071884 checks Eyedrops and active Goggle Specs.
  const detectable=(u,t)=>!t.fx.invisible||u.fx.eyedrops||u.gear===26;
  function priority(f,u,t,type,field){
    if(!t.side)return 1;
    if(u.skills?.includes(9))return expWeight(f,t);
    if(u.skills?.includes(10))return ((500-t.hp)&255)||1;
    if(!u.skills?.includes(11))return 1;
    // WeightWeakTypePicker truncates after each defending type.
    if(t.abilities.includes(({Fire:"Flash Fire",Electric:"Volt Absorb",Water:"Water Absorb"})[type]))return 1;
    if(type==="Ground"&&t.abilities.includes("Levitate"))return 2;
    let w=1;
    for(const def of t.types){
      if(def==="Ghost"&&t.fx.identified&&["Normal","Fighting"].includes(type))continue;
      const multiplier=C.effectiveness(type,[def]);
      w=Math.floor(w*(multiplier>1?2:multiplier<1?0.5:1));
    }
    if(!w||(["Fire","Ice"].includes(type)&&t.abilities.includes("Thick Fat")))return 3;
    if(u.hp*4<=u.max&&u.abilities.includes(({Water:"Torrent",Fire:"Blaze",Grass:"Overgrow",Bug:"Swarm"})[type]))w*=2;
    if(u.types.includes(type))w*=2;
    if(RescueEffects.sky(u,field)==="sun"){
      if(type==="Water")return 3;
      if(type==="Fire")w*=2;
    }
    if(field.mudSport&&type==="Electric"||field.waterSport&&type==="Fire")return 3;
    return 3+Math.min(3,w);
  }
  // ChooseAIMove (0807BB94) normally rolls a slot before checking reach.
  // Weak-Type Picker instead evaluates all directions for every enabled move.
  function chooseEnemy(f,list,u,random,field={},relation=t=>Number(t.side!==u.side)){
    const roll=n=>random.int?random.int(n):Math.floor(random()*n);
    const skill=id=>u.skills?.includes(id),check=u.side||skill(8),weak=skill(11)&&!u.fx.charge;
    if(C.afflicted(u.fx,"Confused")&&roll(100)<70)return;
    const facing=u.facing??0,dir=t=>RescueGuard.direction(u,t);
    const live=list.filter(t=>t.hp>0&&(t===u||detectable(u,t)));
    const adjacent=live.filter(t=>t!==u&&distance(u,t)===1).sort((a,b)=>dir(a)-dir(b));
    const slots=Object.entries(u.pp).map(([key,pp])=>[key.split("#")[0],pp,key])
      .filter(([name])=>!u.disabled?.includes(name)).slice(0,4);
    const action=(target,move)=>({kind:"attack",target,move});
    if(u.fx.charging){
      const front=adjacent.find(t=>dir(t)===facing);
      if(front)return action(front,u.fx.charging);
      delete u.fx.charging;
      return {kind:"wait"};
    }
    function best(candidates,type,weighted){
      const weights=candidates.map(t=>weighted?priority(f,u,t,type,field):1);
      const weight=Math.max(0,...weights);
      const ties=candidates.filter((_,i)=>weights[i]===weight);
      if(weight)return {target:ties[Math.floor(roll(ties.length*weight)/weight)],weight};
    }
    function consider(name){
      const m=moves.get(name),flags=m.aiTarget,mode=flags&15,range=flags&240,condition=flags&0xf00;
      const seen=new Set(),valid=[];
      const near=range===0||range===16||range===32;
      const candidates=range===112?[u]:near?adjacent:range===64?
        live.filter(t=>t!==u&&distance(u,t)<=2).sort((a,b)=>dir(a)-dir(b)||distance(u,a)-distance(u,b)):live;
      for(const t of candidates){
        const d=[48,96,112].includes(range)||u===t?facing:dir(t);
        if(seen.has(d))continue;
        if(!u.side&&t.side&&u.tactic===3&&distance(u,t)>1)continue;
        if(mode===0&&relation(t)!==1||mode===1&&relation(t)!==0||
          mode===5&&u===t||mode===6&&(u===t||relation(t)!==0)||mode>6)continue;
        if(range===48&&!RescueGuard.sees(f,u,t))continue;
        if([0,64,80,128].includes(range)){
          if((range===80||range===128)&&!RescueGuard.sees(f,u,t))continue;
          if(!geometry(f,list,u,t,{...m,target:range===128?0:range},range===64))continue;
        }
        if(check&&!canConsider(f,live,u,t,name,m))continue;
        const low=t.hp*4<=t.max;
        if(condition===256&&roll(100)>=m.aiChance)continue;
        if(check&&(condition===512&&!low||
          condition===768&&!C.impaired(t.fx)||condition===1024&&!C.afflicted(t.fx,"Sleep")||
          condition===1280&&!low&&!C.impaired(t.fx)||
          condition===1536&&(!t.types.includes("Ghost")||t.fx.identified)))continue;
        seen.add(d);valid.push(t);
      }
      if(skill(3)&&![1,6].includes(m.target&15)&&valid.length&&
        targets(f,list,u,valid[0],m).some(t=>t!==u&&t.side===u.side))return;
      return best(valid,m.type,mode===0);
    }
    if(Object.keys(u.pp).length&&!Object.values(u.pp).some(pp=>pp>0)){
      const pick=consider("Struggle");
      if(pick)return action(pick.target,"Struggle");
      return;
    }
    const options=[];
    for(const [name,pp,key] of slots){
      if(!pp||!moves.has(name)||!C.allowed(u.fx,name))continue;
      if(skill(6)&&u.links?.some(g=>g.includes(name)&&g.some(n=>u.pp[n]<=1)))continue;
      const m=moves.get(name);
      const weight=weak?(consider(name)?.weight||0):!u.fx.charge?m.weight:name==="Charge"?0:m.type==="Electric"?m.weight:1;
      if(weight)options.push([name,weight,key]);
    }
    if(!skill(23)&&!u.fx.charge)options.push([null,weak?2:regularWeights[slots.length]]);
    const max=Math.max(0,...options.map(o=>o[1]));
    const pool=weak?options.filter(o=>o[1]===max):options;
    if(!pool.length)return;
    let ticket=roll(pool.reduce((sum,[,w])=>sum+w,0));
    // Regular attacks scan clockwise from facing before breaking weighted ties.
    const normal=adjacent.filter(t=>relation(t)===1&&!["Frozen","Petrified"].some(name=>C.afflicted(t.fx,name))&&
      geometry(f,list,u,t,moves.get("attack"))).sort((a,b)=>((dir(a)-facing)&7)-((dir(b)-facing)&7));
    const target=skill(9)||skill(10)?best(normal,"None",true)?.target:normal[0];
    // Cumulative comparison includes ticket zero.
    for(const [name,w,slot] of pool)if((ticket-=w)<=0){
      if(name){
        const pick=consider(name);
        if(pick)return {...action(pick.target,name),slot};
      }
      break;
    }
    if(target&&!skill(23)&&C.allowed(u.fx,null))return action(target,null);
  }
  // B24E held-item decisions. Only the leader may access the toolbox.
  function itemWeight(id,target,self,near){
    const fx=target.fx,status=name=>C.afflicted(fx,name);
    if(C.projectiles.includes(id))return 70;
    if(id>=78&&id<=81)return target[["atk","spAtk","def","spDef"][id-78]]<=249?100:0;
    switch(id){
      case 13:return 40;
      case 27:case 64:return fx.hungry?0:50;
      case 40:case 41:return 50;
      case 53:return C.impaired(fx)?80:0;
      case 55:case 56:return target.hp*4<=target.max?self&&near?100:50:0;
      case 57:return fx.eyedrops?0:near?80:5;
      case 59:return fx.blind?0:near?80:5;
      case 60:return target.level>1?80:0;
      case 61:return fx.decoy?0:near?80:5;
      case 62:return near?10:100;
      case 63:return status("Burned")?50:0;
      case 65:return fx.speed>=3?0:near?80:5;
      case 66:return status("Poisoned")||status("Badly poisoned")?near?100:50:0;
      case 67:return status("Paralyzed")?near?80:30:0;
      case 68:return status("Confused")?0:near?80:15;
      case 69:return status("Sleep")||fx.sleepless?0:near?80:5;
      case 71:return near?40:5;
      case 72:return near?80:30;
      case 74:return target.level<99?80:0;
      case 75:return fx.sleepless?0:5;
      case 76:return status("Petrified")?0:near?80:5;
      case 77:return Math.min(99,Object.entries(target.pp||{}).reduce((sum,[m,pp])=>
        sum+(pp===0?36:pp<M.info.get(m.split("#")[0])?.pp?6:0),0));
      case 82:case 83:case 85:case 103:return (target.leader?target.belly<10:fx.hungry)?100:0;
      case 84:return 30;
      default:return 0;
    }
  }
  // The first visible decoy in active order sets the tracker for this turn.
  // 0 = ally, 1 = enemy, 2 = ignore. The applier can be on either side.
  function treatment(u,list,visible){
    const decoy=list.find(t=>t.fx.decoy&&visible.includes(t));
    const tracker=decoy?1+(decoy.fx.decoySide??decoy.side):0;
    return t=>t===u?0:RescueProjectileData.treatment[tracker*8+u.side*4+t.side*2+Number(!!t.fx.decoy)];
  }
  function heldAction(f,list,u,visible,random,relation){
    const id=u.gear,flags=RescueIQData.targets[id];
    if(!flags||!u.skills.includes(22)||u.guest||u.fx.charging||u.fx.paused||u.fx.yawn||
      u.fx.cower||C.afflicted(u.fx,"Terrified")||C.afflicted(u.fx,"Confused"))return;
    const roll=n=>random.int?random.int(n):Math.floor(random()*n);
    const use=v=>{
      const near=list.some(w=>w.side!==v.side&&w.hp&&distance(w,v)===1);
      const weight=itemWeight(id,v,u===v,near);
      return (weight>0||v!==u)&&roll(100)<weight;
    };
    if(flags&1&&use(u))return {kind:"held",target:u};
    if(u.fx.hungry)return;
    // The throw list uses active monster order, not the move AI's distance sort.
    const candidates=list.filter(v=>visible.includes(v)&&relation(v)===0&&(flags&2));
    if(flags&4)candidates.push(...list.filter(v=>visible.includes(v)&&relation(v)===1&&
      (u.side||!C.afflicted(v.fx,"Petrified"))));
    if(id===7||id===8){
      const accepted=candidates.filter(v=>distance(u,v)<=10&&use(v));
      if(accepted.length)return {kind:"held",target:accepted[roll(accepted.length)]};
      return;
    }
    const used=new Set();
    for(const v of candidates){
      const dx=v.x-u.x,dy=v.y-u.y,d=distance(u,v);
      if(!d||d>10&&!u.fx.toss||dx&&dy&&Math.abs(dx)!==Math.abs(dy))continue;
      const dir=RescueGuard.direction(u,v);
      if(used.has(dir))continue;
      let blocker;
      for(let i=1;i<d;i++){
        const x=u.x+i*Math.sign(dx),y=u.y+i*Math.sign(dy);
        if(terrain(f,x,y)==="wall"){blocker=null;break;}
        blocker=occupied(list,{x,y});
        if(blocker)break;
      }
      if(u.skills.includes(3)&&(blocker!==undefined||d>11))continue;
      used.add(dir);
      if(use(v))return {kind:"held",target:blocker||v};
    }
  }
  function useHeld(ctx,u,target,random){
    const id=u.gear,{s,report,f}=ctx;
    if(u.side){
      if(u.fx.quantity>1)u.fx.quantity--;
      else{delete u.fx.held;delete u.fx.quantity;u.gear=0;}
    }else if(RescueBag.heldQty(s,u.name)>1)s.heldQty[u.name]--;
    else{RescueBag.remove(s,u.name);u.gear=0;}
    if(target===u){
      const before=u.hp;
      RescueEffects.impact(ctx,u,id,u);
      if(!u.side)sync(s,u,before,report);
      report.notes.push(u.name+" used "+RescueItems.label(id)+"!");
      return;
    }
    u.facing=RescueGuard.direction(u,target);
    flight(ctx,u,id,u.facing,random,target);
  }
  // B24E compares strictly for movement, inclusively for the visual flag.
  function runAway(u,visual=false){
    if(u.leader||!u.abilities?.includes("Run Away"))return false;
    const half=Math.floor(u.max/2);
    return visual?u.hp<=half:u.hp<half;
  }
  function decide(f,list,u,random=RescueRng.stream(u),field={}){
    const wait={kind:"wait"},mode=u.tactic??0,leader=list[0],low=u.hp*4<=u.max;
    const fear=C.afflicted(u.fx,"Terrified");
    const confused=C.afflicted(u.fx,"Confused");
    if(C.blocked(u,random,true)||u.fx.bound)return wait;
    const others=list.filter(v=>v!==u&&v.hp>0).sort((a,b)=>distance(u,a)-distance(u,b));
    const visible=others.filter(v=>detectable(u,v)&&(u.side?RescueGuard.sees(f,u,v):sees(f,u,v)));
    const relation=treatment(u,list,visible);
    const retreat=runAway(u)||mode===6&&u.hp<=Math.floor(u.max/2);
    const item=!retreat&&heldAction(f,list,u,visible,random,relation);
    if(item)return item;
    if(u.fx.hungry)return wait;
    const foes=visible.filter(v=>relation(v)===1);
    // Stable sorting preserves nearest-first order for tied priorities.
    if(u.skills.includes(9)){
      const value=v=>expWeight(f,v);
      foes.sort((a,b)=>value(b)-value(a));
    }
    if(u.skills.includes(10))foes.sort((a,b)=>a.hp-b.hp);
    if(u.skills.includes(11)){
      const advantage=v=>u.types.some(t=>C.effectiveness(t,v.types)>1);
      foes.sort((a,b)=>advantage(b)-advantage(a));
    }
    const enemy=foes[0];
    const options=u.fx.rooted?[]:steps(f,list,u);
    const step=p=>p?{kind:"step",to:p}:wait;
    const toward=v=>step(options.filter(p=>cost(p,v)<cost(u,v)).sort((a,b)=>cost(a,v)-cost(b,v))[0]);
    const flee=v=>step(options.filter(p=>cost(p,v)>cost(u,v)).sort((a,b)=>cost(b,v)-cost(a,v))[0]);
    const rejoin=v=>{
      const next=regroup(f,list,u,v,options);
      return next?step(next):toward(v);
    };
    if(retreat&&enemy)return flee(enemy);
    if(u.guest)return beside(f,u,u,leader)?wait:rejoin(leader);
    if(mode===10)return others.length?flee(others[0]):wait;
    if(fear||confused){
      if(confused&&u.side){
        const choice=chooseEnemy(f,list,u,random,field,relation);
        return choice||wait;
      }
      if(!confused&&enemy)return flee(enemy);
      if(confused){
        const choices=[...options,...visible.filter(t=>distance(t,u)===1&&(!u.skills.includes(7)||u.side!==t.side))];
        const pick=choices[Math.floor(random()*choices.length)];
        return pick?.hp?{kind:"attack",target:pick,move:null}:step(pick);
      }
    }
    if(mode===8&&enemy&&distance(u,enemy)<2){
      const retreat=flee(enemy);
      if(retreat.kind==="step")return retreat;
    }
    const follow=!u.side&&mode!==1&&mode!==2;
    const friend=mode===5?others.find(t=>!t.side&&F.speciesName(t.name)===F.speciesName(u.name)):
      mode===4?others.find(t=>!t.side):leader;
    const hold=mode===9||mode===7&&low;
    if(follow&&!hold&&friend&&!beside(f,u,u,friend)&&(u.skills.includes(21)||mode===4||mode===5))return rejoin(friend);
    if(mode!==8&&(u.side||enemy||u.fx.charging||Object.keys(u.pp).some(n=>(moves.get(n)?.aiTarget&240)===112))){
      const choice=chooseEnemy(f,list,u,random,field,relation);
      if(choice){
        if(choice.target&&choice.target!==u)u.facing=RescueGuard.direction(u,choice.target);
        return choice;
      }
    }
    if(u.guard||u.side&&f.initial)return step(RescueGuard.move(f,list,u,enemy,random));
    if(hold)return wait;
    if(enemy&&(u.side||mode===2||mode===1))return toward(enemy);
    if(follow){
      const anchor=friend||leader;
      // A walking team traces the leader's route through doorways and bends.
      const trail=mode===0&&u.followTile;
      if(trail&&options.some(p=>p.x===trail.x&&p.y===trail.y))return step(trail);
      // If an attack delayed the follower, retrace the preceding teammate's
      // recent steps around the corner before trying a direct approach.
      if(beside(f,u,u,anchor))return wait;
      if(mode===0){
        const previous=list[list.indexOf(u)-1];
        for(const k of previous?.trail||[]){
          if(index(f,u)===k)break;
          const next=options.find(p=>index(f,p)===k);
          if(next)return step(next);
        }
      }
      return rejoin(anchor);
    }
    return step(wander(f,u,options,random));
  }
  // Floor snapshots store original spawn indices separately from current tiles.
  // This keeps a moved enemy from respawning when the seed is replayed.
  function layout(f,width,height,rectangles){
    f.width=width;f.height=height;
    f.rooms=Array(width*height).fill(0);f.doors={};
    rectangles.forEach((room,i)=>{
      const doors=new Set();
      for(const k of room){
        f.rooms[k]=i+1;
        for(const d of [-1,1,width,-width])if(f.tiles[k+d]===2)doors.add(k+d);
      }
      f.doors[i+1]=[...doors];
    });
    f.spawns??=Object.keys(f.levels).map(Number);
    return f;
  }
  function restore(s,raw){
    const r=s.run;
    if(!r)return;
    for(const n of F.party(s)){
      const id=raw.tactics?.[n];
      if(Number.isInteger(id)&&tactics[id])(r.tactics??={})[n]=id;
      const disabled=raw.disabled?.[n];
      if(Array.isArray(disabled))(r.disabled??={})[n]=M.known(s,n).filter(m=>disabled.includes(m));
      const hp=raw.allyHP?.[n];
      if(Number.isInteger(hp)&&hp>=0)(r.allyHP??={})[n]=Math.min(hp,RescueProgress.stats(n,F.level(s,n),s).hp);
      if(raw.allyFx?.[n])(r.allyFx??={})[n]=C.restore(raw.allyFx[n]);
    }
    if(Number.isInteger(raw.phase)&&raw.phase>=1&&raw.phase<=3)r.phase=raw.phase;
    if(raw.board&&Array.isArray(raw.board.foes)&&Array.isArray(raw.board.allies)){
      const valid=v=>v&&Number.isInteger(v.k)&&v.k>=0&&v.k<56*32;
      const allies=raw.board.allies.filter(v=>valid(v)&&F.party(s).slice(1).includes(v.name)).slice(0,3);
      const foes=raw.board.foes.filter(v=>valid(v)&&Number.isInteger(v.id)).slice(0,20); // Preserve older saves with up to 20 enemies.
      r.board={allies,foes};
      if(Array.isArray(raw.board.trail))r.board.trail=raw.board.trail.filter(k=>valid({k})).slice(0,4);
      for(const a of allies)if(Array.isArray(a.trail))a.trail=a.trail.filter(k=>valid({k})).slice(0,4);
    }
  }
  function floorEnemy(f,id,name,level,fx){
    const u=C.unit(name,level,undefined,fx);
    if(f.bossHP&&id===f.guardSpawns[0])u.hp=u.max=f.bossHP;
    return u;
  }
  function install(r,f){
    if(!r.board)return;
    const extra=r.board.foes.filter(v=>v.id<0);
    const origins=f.spawns.filter(k=>f.levels[k]).map(k=>{
      const form=r.board.foes.find(v=>v.id===k)?.fx?.transfer;
      return [k,Object.hasOwn(RescueGrowth,form)?form:f.objects[k],f.levels[k]];
    });
    const used=new Set(),restored=[];
    for(const [id,name,lv] of origins){
      const saved=r.board.foes.find(v=>v.id===id)??f.initial?.[id];
      const k=saved?.k??id;
      if(used.has(k)||!f.autoClear&&k===f.goal||(f.objects[k]&&!f.levels[k])||!passes({name},terrain(f,k%f.width,Math.floor(k/f.width)))){
        delete r.board;
        return;
      }
      used.add(k);
      const fx=C.restore(saved?.fx),level=fx.itemLevel??lv;
      const foe=floorEnemy(f,id,name,level,fx),pp=M.enemyPP(f,name,level,saved?.pp);
      const hp=Number.isInteger(saved?.hp)?Math.max(1,Math.min(foe.max,saved.hp)):foe.max;
      const state={id,k,hp,pp,fx};
      for(const key of ["previous","door","facing"])if(Number.isInteger(saved?.[key]))state[key]=saved[key];
      if(typeof saved?.pursuit==="string")state.pursuit=saved.pursuit;
      if(["move","linked"].includes(saved?.credit))state.credit=saved.credit;
      restored.push(state);
    }
    r.board.foes=restored;
    for(const [k] of origins){delete f.objects[k];delete f.levels[k];}
    origins.forEach(([,name,lv],i)=>{
      const k=restored[i].k;
      f.objects[k]=name;f.levels[k]=restored[i].fx.itemLevel??lv;
    });
    for(const v of extra){
      if(!Object.hasOwn(RescueGrowth,v.name)||f.objects[v.k]||used.has(v.k)||f.spawns.includes(v.id)||
        !Number.isInteger(v.level)||v.level<1||v.level>100||v.k===f.goal&&v.name!==RescueFloor.keeperName||
        !passes(v,terrain(f,v.k%f.width,Math.floor(v.k/f.width))))continue;
      f.spawns.push(v.id);f.objects[v.k]=v.name;f.levels[v.k]=v.level;
      const fx=C.restore(v.fx);
      if(r.thief&&v.name===RescueFloor.keeperName&&fx.speed===1&&!fx.speedTurns)delete fx.speed;
      restored.push({...v,fx});
    }
  }
  function scene(s,f,location,primary,pp,offset){
    const r=s.run,here=location?.map===Rescue.woods?location:pos(f,f.start);
    const lead=F.leader(s),hero=C.unit(lead,F.level(s,lead),r.hp,r.fx,C.gear(s),s);
    Object.assign(hero,{belly:r.belly,x:here.x,y:here.y,leader:true,side:0,ambush:r.ambush,thief:r.thief,revealed:r.revealed});
    hero.emptyPP=m=>M.emptyPP(s,lead,m);
    const list=[hero],saved=r.board;
    hero.trail=saved?.trail;
    if(primary){
      const start=offset&&Math.max(Math.abs(offset.dx),Math.abs(offset.dy))===1?
        {x:here.x-offset.dx,y:here.y-offset.dy}:null;
      if(start&&passes(hero,terrain(f,start.x,start.y)))Object.assign(hero,start);
      const spot=distance(hero,here)?here:steps(f,list,hero)[0]||{x:hero.x+1,y:hero.y};
      hero.contact=index(f,here);
      Object.assign(primary,{x:spot.x,y:spot.y,side:1,pp,skills:[],primary:true,facing:offset?.state?.facing??0});
      primary.emptyPP=m=>{if(Object.hasOwn(pp,m))pp[m]=0;};
      list.push(primary);
    }
    for(const name of f.standalone?[]:F.party(s).slice(1)){
      const hp=r.recruitHP?.[name]??r.allyHP?.[name];
      if(hp===0)continue;
      const ally=C.unit(name,F.level(s,name),hp,(r.allyFx??={})[name]??={},RescueBag.active(s,name),s);
      const state=saved?.allies.find(v=>v.name===name);
      const old=state&&pos(f,state.k);
      const spots=steps(f,list,{...hero,name,skills:ally.skills});
      const spot=old&&!occupied(list,old)&&passes(ally,terrain(f,old.x,old.y))?old:spots.find(p=>!f.objects[index(f,p)]);
      if(!spot)continue;
      Object.assign(ally,spot,{facing:state?.facing??RescueGuard.direction(spot,hero),trail:state?.trail,side:0,tactic:r.tactics?.[name]??0,links:M.links(s,name),disabled:r.disabled?.[name],
        moveRandomly:state?.moveRandomly,previous:state?.previous,door:state?.door,pp:Object.fromEntries(M.known(s,name).map(m=>[m,M.pp(s,name,m)]))});
      if(name===r.escort)ally.guest=true;
      ally.emptyPP=m=>{M.emptyPP(s,name,m);ally.pp[m]=0;};
      list.push(ally);
    }
    if(primary)list.splice(1,1);
    if(primary&&offset?.state?.id==null)list.push(primary);
    for(const id of f.spawns){
      if(primary&&offset?.state?.id===id){list.push(primary);continue;}
      if(r.taken.includes(id))continue;
      const state=saved?.foes.find(v=>v.id===id)??f.initial?.[id],k=state?.k??id;
      const name=f.objects[k],lv=f.levels[k];
      if(!lv||!name||!RescueGrowth[name])continue;
      const foe=floorEnemy(f,id,name,lv,C.restore(state?.fx));
      if(state?.hp>0)foe.hp=Math.min(foe.max,state.hp);
      const pp=M.enemyPP(f,name,lv,state?.pp);
      Object.assign(foe,pos(f,k),{id,side:1,pp,skills:[...(f.guardSpawns?.includes(id)?[18]:[]),...(lv>=16?[22]:[])],moveRandomly:state?.moveRandomly,previous:state?.previous,door:state?.door});
      if(state?.credit)foe.credit=state.credit;
      if(Number.isInteger(state?.facing))foe.facing=state.facing&7;
      if(typeof state?.pursuit==="string")foe.pursuit=state.pursuit==="leader"?hero.name:state.pursuit;
      foe.emptyPP=m=>{if(Object.hasOwn(pp,m))pp[m]=0;};
      list.push(foe);
    }
    if(primary&&!list.includes(primary))list.push(primary);
    if(r.thief)for(const u of list)if(u.side&&u.name===RescueFloor.keeperName)u.guard=true;
    for(const u of list){
      const complement=u.abilities.includes("Plus")?"Minus":u.abilities.includes("Minus")?"Plus":null;
      if(complement)u.partnerPower=list.some(v=>v!==u&&v.side===u.side&&v.hp&&v.abilities.includes(complement));
    }
    return {s,f,list,hero,primary};
  }
  function store({s,f,list}){
    const r=s.run,allies=[],foes=[];
    for(const k of Object.keys(f.levels)){delete f.objects[k];delete f.levels[k];}
    for(const u of list){
      if(u.leader||u.primary)continue;
      if(!u.hp){
        if(u.side&&!r.taken.includes(u.id))r.taken.push(u.id);
        continue;
      }
      const spot={k:index(f,u)};
      if(runAway(u,true))spot.runAway=true;
      // Keep the AI's previous path node separate from this turn's visual step.
      if(u.movedFrom!=null)Object.defineProperty(spot,"movedFrom",{value:u.movedFrom});
      if(u.followTile&&spot.k===index(f,u.followTile))Object.defineProperty(spot,"followed",{value:true});
      if(u.trail)spot.trail=u.trail;
      if(u.side&&u.credit)spot.credit=u.credit;
      if(u.facing!=null)spot.facing=u.facing;
      if(u.side&&u.pursuit)spot.pursuit=u.pursuit;
      if(u.previous!=null)spot.previous=u.previous;
      if(u.door!=null)spot.door=u.door;
      if(!u.side){allies.push(Object.assign(spot,{name:u.name}));continue;}
      f.objects[spot.k]=u.name;f.levels[spot.k]=u.level;
      if(u.id<0)Object.assign(spot,{name:u.name,level:u.level,moveRandomly:u.moveRandomly});
      foes.push(Object.assign(spot,{id:u.id,hp:u.hp,fx:u.fx,pp:u.pp}));
    }
    r.board={allies,foes};
    if(list[0].trail)r.board.trail=list[0].trail;
  }
  // The simulation may already have removed a recruit or spent a Reviver
  // Seed. Use the name from before dismissal and the HP after resolution.
  function applyLoss(s,u,damage,report,notes=report.notes,hit){
    const r=s.run,n=u.name,display=RescueStory.displayName(s,n);
    const result=Rescue.takeDamage(s,n,damage);
    if(result){
      const key=result==="failed"?(n===r.escort?"client":"fallen"):result;
      notes.push(RescueDirection.damageMessages[key].replace(/\$m[01]/g,()=>display));
      if(result==="revived"&&!u.leader)u.fx=(r.allyFx??={})[n]={};
      if(result==="lost")report.dismissed=true;
    }
    u.hp=u.leader?r.hp:result==="lost"||result==="failed"?0:r.recruitHP?.[n]??r.allyHP?.[n]??0;
    if(hit){
      hit.fainted=!u.hp;
      hit.hp=u.hp;
    }
    return result;
  }
  // Training reduces the actual HP loss after the damage roll is capped.
  function trainedDamage(s,delta){return Math.max(1,delta-s.training);}
  function sync(s,u,before,report,notes,hit){
    if(u.side)return;
    const r=s.run,n=u.name;
    const delta=before-u.hp;
    if(delta>0){
      const damage=trainedDamage(s,delta);
      if(hit&&s.training)hit.label="−"+damage;
      const result=applyLoss(s,u,damage,report,notes,hit);
      if(!result&&u.hp>0&&u.gear===16)RescueProgress.gain(s,n,damage,report.prompts,report.levelUps);
      if(result==="lost"||result==="fallen"||result==="revived"||!report.result)
        Object.assign(report,{damage,result,target:n});
    }else if(u.leader&&!r.escortFailed&&!r.partnerFailed)r.hp=u.hp;
    else if(r.pending?.includes(n))r.recruitHP[n]=u.hp;
    else (r.allyHP??={})[n]=u.hp;
  }
  // Transient turn log. The board may have removed a KO by the time it is painted.
  function damageMessage(s,u,cause,amount){
    const name=u.side?u.name:RescueStory.displayName(s,u.name);
    return RescueDirection.damageMessages[cause].replace(/\$[md]\d/g,k=>k==="$d0"?amount:name);
  }
  function record(report,u,target,move,before,result={}){
    const point=a=>({id:a.id,name:a.name,x:a.x,y:a.y,leader:!!a.leader,ally:a.side===0});
    const amount=before-(target.hp??before);
    (report.animations??=[]).push({noteIndex:report.notes.length,from:point(u),to:point(target),move:move||"Attack",
      label:result.missed?"Miss":result.blocked?"Blocked":amount>0?"−"+amount:amount<0?"+"+(-amount):"",
      fainted:target.hp===0,before,hp:target.hp,max:target.max});
    return report.animations.at(-1);
  }
  // B24E 0806A458 keeps the current target when surrounded.
  function damageFacing(ctx,attacker,target){
    const {s,list,f}=ctx;
    if(!target.leader||!s.damageTurn||target===attacker||target.fx.blind||
       !detectable(target,attacker)||!sees(f,target,attacker))return;
    const [dx,dy]=dirs[s.run.aim??target.facing??0];
    const near=list.filter(v=>v.hp&&distance(v,target)===1);
    if(near.some(v=>v.x===target.x+dx&&v.y===target.y+dy)&&
       near.filter(v=>v.side!==target.side).length>1)return;
    const x=Math.sign(attacker.x-target.x),y=Math.sign(attacker.y-target.y);
    const d=dirs.findIndex(([a,b])=>a===x&&b===y);
    if(d>=0)s.run.aim=target.facing=d;
  }
  function execute(ctx,u,v,name,kind,random,called=RescueEffects.called(ctx,u,v,name,random)){
    if(called===undefined&&name==="Mimic")ctx.report.notes.push("Mimic failed!");
    if(called===undefined||!moves.has(called||"attack"))return;
    if(name!==called)ctx.report.notes.push(name+" → "+(called||"Attack"));
    name=called;
    resolve(ctx,u,v,name,kind,random,false);
    if(name&&u.hp&&v.hp&&!C.charging(name)&&C.repeats(u,v,ctx.s.run))
      resolve(ctx,u,v,name,kind,random,true);
  }
  // B24E 0xFA138, 0xFB244 and 0xFC078. Read the applied changes,
  // including secondary effects, before the next actor ticks their status.
  const battleStats={atk:"Attack",def:"Defense",spAtk:"Sp. Atk.",spDef:"Sp. Def.",accuracy:"Accuracy",evasion:"Evasion"};
  const ailments={Sleep:"fell asleep",Paralyzed:"became paralyzed",Burned:"sustained a burn",
    Poisoned:"was poisoned","Badly poisoned":"was badly poisoned",Frozen:"became frozen",
    Confused:"became confused",Cringing:"cringed",Infatuated:"became infatuated"};
  function effectNotes(s,actor,old,notes){
    const name=actor.side?actor.name:RescueStory.displayName(s,actor.name),fx=actor.fx;
    for(const [key,label] of Object.entries(battleStats)){
      const change=(fx[key]||0)-(old[key]||0);
      if(change)notes.push(name+"'s "+label+(change>0?" rose":" fell")+(Math.abs(change)>1?" sharply!":" slightly!"));
    }
    const speed=n=>Math.max(-1,Math.min(3,n||0));
    if(speed(fx.speed)!==speed(old.speed))
      notes.push(name+[" was slowed!"," returned to normal speed!","'s at double speed!","'s at triple speed!","'s at quadruple speed!"][1+speed(fx.speed)]);
    for(const status of C.statuses(fx)){
      if(ailments[status]&&!C.afflicted(old,status))notes.push(name+" "+ailments[status]+"!");
    }
    if(actor.hp>old.hp)notes.push(name+" recovered "+(actor.hp-old.hp)+" HP!");
  }
  function resolve(ctx,u,v,name,kind,random,repeat){
    const {s,f,list,report,primary,exp}=ctx,r=s.run,m=moves.get(name||"attack");
    if(name==="Magnitude")ctx.magnitude=random.int?random.int(7):Math.floor(random()*7);
    if(u.fx.cower&&v&&v!==u)v=occupied(list,{x:2*u.x-v.x,y:2*u.y-v.y});
    const victims=targets(f,list,u,v,m);
    if(!victims.length){report.notes.push("Out of range");return;}
    let pressure=false,overheat=false;
    // B24E applies the penalty after all neighboring targets have taken damage.
    if(name==="Overheat")ctx.deferOverheat=true;
    // The last active holder wins, even when friendly or outside move range.
    const snatcher=m.snatch&&list.find(t=>t.hp&&t.fx.snatch&&t!==u);
    const rod=m.type==="Electric"&&list.findLast(t=>t.hp&&t.abilities.includes("Lightningrod"));
    for(let target of victims){
      if(!u.hp)break;
      let intercepted=false;
      const stolen=snatcher&&!C.invulnerable(target);
      if(stolen){
        target=snatcher;
        report.notes.push(target.name+" snatched "+name+"!");
      }else if(rod){
        if(treatment(rod,list,list)(u)===1&&(target===rod||!C.invulnerable(target)&&!C.invulnerable(rod))){
          target=rod;
          intercepted=true;
          report.notes.push("A Lightningrod took the move!");
        }
      }else if(target.gear===44&&!(m.target&0xf0)&&!f.guards?.length&&r.belly>=2&&!target.fx.charging&&
          !["Sleep","Frozen","Petrified","Paralyzed"].some(name=>C.afflicted(target.fx,name))){
        const facing=target.leader?r.aim??target.facing??0:target.facing??0;
        for(let i=1;i<=8;i++){
          const [x,y]=dirs[(facing+i)&7];
          const next=occupied(list,{x:target.x+x,y:target.y+y});
          if(!next)continue;
          if(target.leader)r.belly-=2;
          report.notes.push("Pass Scarf redirected the attack!");
          target=next;break;
        }
      }
      let before=target.hp;
      const own=u.hp;
      // Self and allied support effects are applied to each recipient.
      const support=!stolen&&!intercepted&&target.side===u.side&&[0x31,0x231,0x61,0x261,0x36].includes(m.target);
      const hitContext=stolen?{...ctx,snatcher}:intercepted?{...ctx,lightningrod:rod}:ctx;
      const previous=new Map();
      for(const actor of [u,target])previous.set(actor,{...actor.fx,extra:{...actor.fx.extra},hp:actor.hp});
      const result=support?C.hit(target,u,name,r,random,undefined,ctx):C.hit(u,target,name,r,random,undefined,hitContext);
      if(result.returned){
        report.notes.push(target.name+" returned "+name+"!");
        target=u;before=own;
      }
      if(result.sleepTarget&&!ctx.responding)(ctx.sleepReplies??=new Set()).add(target);
      if(name==="Overheat"&&result.hits)overheat=true;
      if(target.hp<before)damageFacing(ctx,u,target);
      const animation=record(report,u,target,ctx.bideRelease?"Bide":name,before,result);
      if(target.hp<before&&target.abilities.includes("Illuminate")){
        if(r.thief)r.guardTurn=r.turns+1;
        else r.wildClock=RescueSquare.intervals[0]-1;
      }
      const rolledLoss=before-target.hp;
      const changes=[];
      for(const [actor,old] of previous)effectNotes(s,actor,old,changes);
      const victim=target.side?target.name:RescueStory.displayName(s,target.name);
      if(!target.side)sync(s,target,before,report,changes,animation);
      if(target!==u&&!u.side)sync(s,u,own,report,changes);
      if(result.hits&&target.abilities.includes("Pressure"))pressure=true;
      if((!u.side&&target===primary)||(u.leader&&result.affected))
        exp?.record({kind:result.affected&&kind!=="linked"?"self":kind,...result});
      // B24E 0xF9368, 0xF9604–0xF9674 and 0xF9A3C. Both teams
      // report outcomes. A regular attack has no move announcement.
      if(result.blocked)report.notes.push("It had no effect on "+victim+"!");
      else if(result.missed)report.notes.push("The move missed "+victim+"!");
      else if(result.intercepted)report.notes.push("Intercepted!");
      if(result.critical)report.notes.push("A critical hit!");
      if(result.effectiveness>0)report.notes.push("It's super effective!");
      else if(result.effectiveness<0)report.notes.push(result.effectiveness<-1?"It has little effect...":"It's not very effective...");
      if(result.hits>1)report.notes.push(result.hits+" hits!");
      if(result.damage){
        const shown=!target.side&&s.training&&rolledLoss>0
          ?trainedDamage(s,rolledLoss):result.damage;
        animation.damageText=victim+" took "+shown+" damage!";
        report.notes.push(animation.damageText);
      }
      report.notes.push(...changes);
      if(!u.side&&target.side&&result.damage&&kind!=="attack"&&target.credit!=="linked")target.credit=kind;
      if(!target.hp&&target.side){
        if(target===primary){report.finisher=u.name;report.indirect=!!u.side;}
        else if(!u.side){
          defeat(ctx,u,target,kind,result);
        }
      }
    }
    delete ctx.deferOverheat;
    if(overheat&&u.hp)C.change(u,"spAtk",-2);
    if(!repeat&&name&&pressure){
      if(u.side){
        const slot=u.activeSlot??name;
        if(u.pp[slot]>0)u.pp[slot]--;
      }
      else M.spendPP(s,u.name,name);
    }
  }
  function defeat(ctx,u,target,kind,result){
    const {s,hero,report}=ctx;
    const reward=RescueProgress.encounter(s,target.name,target.level);
    reward.record({kind:target.credit||kind,...result});
    (report.defeated??=[]).push({name:target.name,level:target.level,pp:target.pp,...(ctx.f.guardSpawns?.includes(target.id)?{boss:true}:{}),
      attacker:u.name,dx:target.x-hero.x,dy:target.y-hero.y});
    const payout=reward.finish("party",report.prompts,report.levelUps);
    report.animations.at(-1).reward=payout;
    report.xp+=payout.xp;
  }
  function auto(ctx,u,random){
    const {s,f,list}=ctx;
    if(u.side&&C.turns(u.fx,"Sleep")===127&&list.some(v=>v.hp&&!v.side&&v.gear!==24&&
        (distance(u,v)<=1||v.gear===29&&sameRoom(f,u,v))))C.cure(u.fx,"Sleep");
    const action=decide(f,list,u,random,s.run);
    if(action.kind==="held")return useHeld(ctx,u,action.target,random);
    if(action.kind==="step"){
      if(u.primary)return;
      if(!u.side)RescueGuard.remember(f,u);
      u.facing=RescueGuard.direction(u,action.to);
      u.movedFrom=u.previous=index(f,u);Object.assign(u,action.to);
      if(f.traps)RescueFloor.actorStep(ctx,u,random);
      if(u.skills.includes(13)&&f===Rescue.floor)Rescue.dig(s,index(f,u));
      return;
    }
    if(action.kind!=="attack")return;
    const {move,target}=action;
    let chain=[move];
    if(move&&!u.fx.charging){
      if(u.side){
        u.activeSlot=action.slot??move;
        if(u.pp[u.activeSlot]>0)u.pp[u.activeSlot]--;
      }
      else if(move!=="Struggle")chain=M.use(s,u.name,move,u.fx);
    }
    for(const m of chain){
      if(!target.hp||!u.hp)break;
      execute(ctx,u,target,m,chain.length>1?"linked":m?"move":"attack",random);
    }
    delete u.activeSlot;
    if(!u.side)for(const m in u.pp)u.pp[m]=M.pp(s,u.name,m);
  }
  // B24E HandleSnore / HandleSleepTalk run after the attack chain,
  // once per sleeping recipient and in active-monster order.
  function respond(ctx,attacker,random){
    if(!ctx.sleepReplies)return;
    ctx.responding=true;
    for(const sleeper of ctx.list){
      if(!ctx.sleepReplies.has(sleeper)||!attacker.hp)continue;
      const reply=RescueEffects.sleepTalk(ctx,sleeper,random);
      if(!reply)continue;
      sleeper.facing=RescueGuard.direction(sleeper,attacker);
      if(reply!=="Snore")ctx.report.notes.push(sleeper.name+" used Sleep Talk!");
      execute(ctx,sleeper,attacker,reply,"move",random);
    }
    delete ctx.sleepReplies;
    delete ctx.responding;
  }
  function releaseBide(ctx,u,random){
    if(!u.fx.bide||--u.fx.bide)return;
    delete u.fx.bide;
    const dir=u.leader?ctx.s.run.aim??u.facing:u.facing;
    const [dx,dy]=dirs[dir??0];
    const target=ctx.primary&&ctx.f.standalone?(u===ctx.hero?ctx.primary:ctx.hero):
      occupied(ctx.list,{x:u.x+dx,y:u.y+dy});
    if(target&&target.hp&&target.side!==u.side&&
       !u.fx.paused&&!C.statuses(u.fx).some(n=>["Sleep","Paralyzed","Frozen","Petrified","Cringing","Infatuated"].includes(n))){
      // Internal move 357 has a different type and footprint from Bide.
      ctx.bideRelease=true;
      resolve(ctx,u,target,RescueLearnsets.moves[357][0],"move",random,false);
      delete ctx.bideRelease;
      respond(ctx,u,random);
    }else ctx.report.notes.push("Bide failed!");
    delete u.fx.bideDamage;
  }
  // B24E 080740E0 increments the holder's counter before the percentage
  // draw. A successful roll clears the counter even if warping is blocked.
  const warpChances=[0,6,12,30,50,70,90,110,130,150,170,190,210,230,250,270,290,310,999,0];
  function warpScarf(ctx,u,random){
    if(u.gear!==22||!u.hp||ctx.f.standalone)return;
    const roll=n=>random.int?random.int(n):Math.floor(random()*n);
    const turn=u.fx.warpTurns=Math.min(19,(u.fx.warpTurns||0)+1);
    if(roll(100)>=warpChances[turn])return;
    delete u.fx.warpTurns;
    if(ctx.f.guards?.length||ctx.primary&&(u.primary||u.leader))return;
    if(RescueEffects.warp(ctx,u,roll)){
      delete u.trail;delete u.previous;delete u.movedFrom;
      ctx.report.notes.push(u.name+" warped!");
    }
  }
  function cycle(ctx,act,random){
    const {s,list,hero,primary,f}=ctx,r=s.run;
    const report=ctx.report={notes:[],xp:0,prompts:[],levelUps:[]};
    RescueEffects.refresh(r,list);
    // Keep the board and the persistent team in sync between actors.
    // Residual damage is not reduced by training or credited to a move.
    function residual(u,cause,before){
      // Do not reveal distant enemies or play an attack by the victim.
      if(u.side&&(!sees(f,hero,u)||!detectable(hero,u)||distance(u,hero)>5))return;
      const hit=record(report,u,u,null,before);
      hit.passive=true;
      hit.damageText=damageMessage(s,u,cause,before-u.hp);
      report.notes.push(hit.damageText);
      return hit;
    }
    function commit(u,before,hit){
      if(u.side){
        if(u.primary&&!u.hp)report.indirect=true;
        return;
      }
      const n=u.name;
      if(u.hp<before){
        applyLoss(s,u,before-u.hp,report,undefined,hit);
      }else if(u.leader)r.hp=u.hp;
      else if(r.pending?.includes(n))r.recruitHP[n]=u.hp;
      else (r.allyHP??={})[n]=u.hp;
    }
    function finish(){
      if(!f.standalone){
        store(ctx);
        if(report.to&&r.basket?.length&&f.shop&&!f.shop.carpet.includes(index(f,hero))){
          RescueFloor.steal({realms:{rescue:s},location:hero},f);
          report.notes.push("Kecleon: THIEF!");
        }
        RescueFloor.flush(ctx);
      }
      return report;
    }
    let acted=false;
    while(!acted&&r.hp){
      for(const {actor:u,slot} of liveOrder(list,r.turns,r.phase)){
        if(!r.hp||primary?.hp===0)break;
        if(!u.hp)continue;
        // Stop before spending any RNG or regeneration on the next input.
        if(u===hero&&acted){
          r.phase=slot;
          return finish();
        }
        if(!u.side){
          const before=u.hp;
          C.regenerate(u,r);
          commit(u,before);
        }
        if(u===hero){
          acted=true;
          if(!u.fx.bide)act();
          else report.notes.push(u.name+" is biding!");
          r.windActions=(r.windActions??r.turns)+1;
          const left=Rescue.rules(r.zone)?.turns-r.windActions;
          if(left<=0){report.timeout=true;break;}
          if([249,149,49].includes(left))report.wind=left;
        }else if(!u.swapped)auto(ctx,u,random);
        delete u.swapped;
        respond(ctx,u,random);
        if(!u.hp||!r.hp)continue;
        warpScarf(ctx,u,random);
        if(u.leader)C.hunger(s);
        // DoEndOfTurnEffects runs for the acting monster. A slow actor
        // skips these rolls and a fast actor gets one per eligible action.
        const before=u.hp,drain=u.fx.seeded&&!(u.fx.seededClock>1);
        let lastDamage;
        C.tick(u,r,random,false,false,(cause,hp)=>{lastDamage=residual(u,cause,hp);});
        if(u.leader&&!r.belly)u.hp=Math.max(0,u.hp-1);
        commit(u,before,lastDamage);
        if(u.hp&&r.hp)releaseBide(ctx,u,random);
        const recipient=u===hero?primary:u===primary?hero:null;
        if(drain&&recipient?.hp&&(!recipient.leader||r.belly)){
          const hp=recipient.hp;
          recipient.hp=Math.min(recipient.max,hp+10);
          commit(recipient,hp);
        }
        if(u.hp&&u.fx.speedBoostFrames===0&&u.abilities.includes("Speed Boost"))
          report.notes.push(u.name+" activated Speed Boost!");
      }
      if(report.timeout)break;
      delete r.phase;
      // Weather uses the floor clock, independently of movement speed.
      for(const u of list){
        if(!u.hp||!r.hp)continue;
        const hp=u.hp;
        RescueEffects.exposure(u,r);
        if(hp!==u.hp){
          const hit=hp>u.hp?residual(u,"weather",hp):undefined;
          commit(u,hp,hit);
        }
      }
      RescueEffects.advance(r);
      RescueEffects.refresh(r,list);
      r.turns++;

      if(primary&&!primary.hp)break;
    }
    return finish();
  }
  // B24E 08083904 scans a directional footprint, ignoring intervening walls.
  function arcTarget(list,u,d,chosen){
    const {tables,directions}=RescueProjectileData;
    const [table,sx,sy]=directions[d];
    const blind=u.fx.blind||u.fx.paused||C.afflicted(u.fx,"Terrified")||C.afflicted(u.fx,"Infatuated");
    if(!blind){
      if(chosen)return {x:chosen.x,y:chosen.y};
      // 08083A26 calls the same treatment lookup as move targeting.
      const relation=treatment(u,list,list.filter(t=>t.hp>0&&t!==u&&detectable(u,t)));
      for(const [dx,dy] of tables[table]){
        const pos={x:u.x+sx*dx,y:u.y+sy*dy},v=occupied(list,pos);
        if(v&&detectable(u,v)&&relation(v)===1)return pos;
      }
    }
    const range=blind?3:2;
    return {x:u.x+dirs[d][0]*range,y:u.y+dirs[d][1]*range};
  }
  function land(ctx,end,id,arc){
    const {f,s}=ctx,offsets=RescueProjectileData.drops;
    for(let i=arc?1:0;i<offsets.length;i++){
      const [dx,dy]=offsets[i],x=end.x+dx,y=end.y+dy;
      const tile=terrain(f,x,y);
      if(!tile||tile==="wall")continue;
      const k=y*f.width+x;
      // A rejected landing (including a shop carpet) leaves the next
      // cartridge offset eligible. Never overwrite an item or trap.
      if(RescueFloor.drop(s.run,f,k,id))return true;
    }
    return false;
  }
  // Collect every accuracy roll before resolving any effects. Each bounce
  // consumes a step, including a reflection back onto the original thrower.
  function flight(ctx,u,id,d,random,chosen){
    const {f,list,s,report}=ctx;
    const arc=id===7||id===8,pierce=u.fx.toss===223||u.gear===15;
    const limit=pierce||u.fx.toss===222?99:10;
    const path=[{x:u.x,y:u.y}],hits=[];
    if(u.gear===41)d=random.int?random.int(8):Math.floor(random()*8);
    let end=path[0],lost=false,drop=true;
    const step=direction=>({x:end.x+dirs[direction][0],y:end.y+dirs[direction][1]});
    const wall=p=>!terrain(f,p.x,p.y)||terrain(f,p.x,p.y)==="wall";
    for(let i=0;i<(arc?1:limit);i++){
      if(!arc&&!pierce&&u.gear===39&&wall(step(d))){
        d=RescueProjectileData.curves[d].find(turn=>!wall(step(turn)))??d;
      }
      const next=arc?arcTarget(list,u,d,chosen):step(d);
      if(!terrain(f,next.x,next.y)){lost=true;break;}
      if(!arc&&!pierce&&wall(next))break;
      path.push(next);end=next;
      const v=occupied(list,next);
      if(!v)continue;
      if(v.gear===38&&(arc||!pierce)){
        if(arc){
          hits.push({v,hit:false,at:path.length-1});
          break;
        }
        d=(d+4)&7;
        continue;
      }
      if(["Fly","Bounce","Dive","Dig"].includes(v.fx.charging))continue;
      if(hits.length<64){
        const hit=v.name!==s.run.escort&&v.name!==RescueFloor.keeperName&&C.projectileHit(u.gear,v,random);
        hits.push({v,hit,at:path.length-1});
        if(!pierce||arc){drop=!hit;break;}
      }
    }
    let last=0;
    for(const {v,hit,at} of hits){
      const index=report.animations?.length||0;
      thrownHit(ctx,v,id,pierce,random,u,hit);
      const animation=report.animations[index];
      animation.flight={id,arc,path:path.slice(last,at+1),continuation:last>0};
      last=at;
    }
    if(!hits.length)report.notes.push("No clear shot.");
    if(last<path.length-1){
      record(report,u,end,"Throw",0);
      report.animations.at(-1).flight={id,arc,path:path.slice(last),continuation:last>0};
    }
    if(drop&&!lost)land(ctx,end,id,arc);
  }
  // B24E sub_80479B8. Wild Pokémon catch ordinary items automatically.
  // Berries, seeds and drinks take effect even with Item Catcher enabled.
  function catchItem(ctx,u,id,pierce,thrower){
    const {s}=ctx,fx=u.fx,category=C.items[id].category;
    if(pierce||thrower.gear===42||category===2||u.gear||fx.charging||fx.yawn||fx.paused||
      ["Sleep","Infatuated","Frozen","Petrified","Terrified"].some(v=>C.afflicted(fx,v)))return false;
    if(u.side){
      if(category<2)return false;
      fx.held=id;fx.quantity=1;
    }else{
      if(!u.skills.includes(2)||RescueBag.held(s,u.name)||!F.members(s).includes(u.name))return false;
      if(id===46){
        if(s.bowHolder)return false;
        if(s.hasBow)s.item46=(s.item46||0)+1;
        s.hasBow=true;s.bowHolder=u.name;
      }else (s.held??={})[u.name]=id;
      if(u.leader)Rescue.updateTerrain(s);
    }
    u.gear=id;
    return true;
  }
  function thrownHit(ctx,u,id,pierce,random,hero,hit){
    const {s,report}=ctx,before=u.hp;
    if(!hit){
      record(report,hero,u,"Throw",before,{missed:true});
      report.notes.push(u.gear===38&&!pierce?u.name+" deflected the throw!":damageMessage(s,u,"miss"));
      return false;
    }
    const oldLevel=u.level,oldMax=u.max,stat=["atk","spAtk","def","spDef"][id-78];
    const oldStat=u[stat],notes=report.notes.length;
    const caught=catchItem(ctx,u,id,pierce,hero);
    let result;
    if(!caught){
      if(C.projectiles.includes(id))result=C.projectileDamage(hero,u,id,s.run,random);
      else RescueEffects.impact(ctx,u,id,hero);
    }
    const animation=record(report,hero,u,"Throw",before,result);
    if(result?.missed||result?.blocked)report.notes.push(damageMessage(s,u,"none"));
    else if(result?.damage){
      const shown=!u.side&&s.training&&before>u.hp?trainedDamage(s,before-u.hp):result.damage;
      report.notes.push(damageMessage(s,u,"damage",shown));
    }else if(u.level!==oldLevel)report.notes.push(u.name+" reached Lv. "+u.level+"!");
    else if(stat&&u[stat]>oldStat){
      const label=["Attack","Sp. Atk","Defense","Sp. Def"][id-78];
      report.notes.push(u.name+" "+label+" +"+(u[stat]-oldStat));
    }else if(u.max>oldMax)report.notes.push(u.name+" max HP +"+(u.max-oldMax));
    else if(!caught&&id===64&&!u.leader)report.notes.push(u.fx.hungry?u.name+" is hungry!":"Self-Curer prevented hunger!");
    else if(notes===report.notes.length)report.notes.push(u.name+(caught?" caught ":" was hit by ")+RescueItems.label(id)+"!");
    if(!u.side)sync(s,u,id===60?u.hp:before,report,undefined,animation);
    else if(!u.hp&&!hero.side)defeat(ctx,hero,u,"attack",{damage:before});
    return true;
  }
  function action(s,f,p,[dx,dy],command,move,random=RescueRng.stream(s.run),source){
    const ctx=scene(s,f,p),{hero,list}=ctx,r=s.run;
    hero.facing=RescueActions.aim(s,p);
    return cycle(ctx,()=>{
      if(command==="item"||C.blocked(hero,random)||command==="wait")return;
      if(command==="throw"){
        // Deduct exactly once, even on a miss or when a projectile pierces.
        if(source?.ground)RescueFloor.consumeOne(s.run,f,hero.y*56+hero.x);
        else if(source?.owner){
          if(RescueBag.heldQty(s,source.owner)>1)s.heldQty[source.owner]--;
          else{
            RescueBag.remove(s,source.owner);
            hero.gear=0;
            Rescue.updateTerrain(s);
          }
        }else RescueItems.consume(s,move,source?.slot);
        return flight(ctx,hero,move,dirs.findIndex(([x,y])=>x===dx&&y===dy),random);
      }
      if(command==="eatBlast"){
        const unit=occupied(list,{x:hero.x+dx,y:hero.y+dy});
        if(unit?.side){
          const before=unit.hp;
          C.throwItem(s,move,unit,dx,dy);
          record(ctx.report,hero,unit,"Blast Seed",before);
          ctx.report.notes.push(unit.name+" took "+(before-unit.hp)+" damage!");
          if(!unit.hp)defeat(ctx,hero,unit,"attack",{damage:before});
        }else{
          RescueItems.consume(s,move);
          ctx.report.notes.push("No clear shot.");
        }
        return;
      }
      const release=hero.fx.charging;
      const chain=release?[release]:move?M.use(s,hero.name,move):[null];
      const kind=chain.length>1?"linked":move||release?"move":"attack";
      for(const name of chain){
        if(!hero.hp)break;
        if(chain.length>1)r.linkedUses=Math.min(4,(r.linkedUses||0)+1);
        // Called moves acquire targets from their own footprint. Mimic
        // first needs an adjacent monster whose last move can be copied.
        const source=name==="Mimic"?occupied(list,{x:hero.x+dx,y:hero.y+dy}):null;
        if(name==="Mimic"&&(!source?.side||!geometry(f,list,hero,source,moves.get(name)))){
          ctx.report.notes.push("No target in range.");continue;
        }
        const called=RescueEffects.called(ctx,hero,source,name,random);
        if(called===undefined){ctx.report.notes.push(name+" failed!");continue;}
        const m=moves.get(called||"attack"),group=(m.target>>4)&15;
        let target;
        if([2,3,6].includes(group)||[0x73,0x273].includes(m.target))target=hero;
        else {
          for(let i=1;i<=(group===5?10:group===4?2:1);i++){
            const at={x:hero.x+dx*i,y:hero.y+dy*i};
            if(!terrain(f,at.x,at.y)||terrain(f,at.x,at.y)==="wall"&&!mobile(hero))break;
            const unit=occupied(list,at);
            if(!unit||group===4&&!unit.side)continue;
            if((unit.side||called==="Substitute")&&geometry(f,list,hero,unit,m))target=unit;
            break;
          }
        }
        if(target)execute(ctx,hero,target,name,kind,random,called);
        else{
          if(release)delete hero.fx.charging;
          record(ctx.report,hero,{x:hero.x+dx,y:hero.y+dy,hp:1},name,1,{missed:true});
          if(!name)ctx.report.swing=true;
          else ctx.report.notes.push("No target in range.");
        }
      }
    },random);
  }
  function walk(s,f,dest,origin,random=RescueRng.stream(s.run)){
    const ctx=scene(s,f,{...origin,map:Rescue.woods}),{hero,list}=ctx;
    hero.destination=index(f,dest);
    return cycle(ctx,()=>{
      delete hero.destination;
      const swap=occupied(list,dest);
      if(swap&&swap!==hero){
        if(!swap.side)RescueGuard.remember(f,swap);
        swap.movedFrom=index(f,swap);swap.facing=RescueGuard.direction(swap,hero);
        Object.assign(swap,{x:hero.x,y:hero.y,swapped:true});
      }
      if(distance(hero,dest)){
        // B24E 0806A664 subtracts five Belly on entering wall terrain.
        // Super Mobile excavates the tile instead of phasing through it.
        if(terrain(f,dest.x,dest.y)==="wall"&&!hero.skills.includes(13)){
          s.run.belly=Math.max(0,s.run.belly-5);
          if(!s.run.belly)s.run.hunger=0;
        }
        RescueGuard.remember(f,hero);
        let previous=origin;
        for(const ally of list.filter(a=>!a.side&&!a.leader)){
          if(distance(ally,previous)===1)ally.followTile={x:previous.x,y:previous.y};
          previous=ally;
        }
      }
      hero.x=dest.x;hero.y=dest.y;
      if(hero.skills.includes(13)&&f===Rescue.floor)Rescue.dig(s,index(f,hero));
    },random);
  }
  function battle(s,enemy,chain,pp,exp,random=RescueRng.stream(s.run),ctx){
    if(!ctx){
      const arena=layout({tiles:Array(25).fill(1),start:12,standalone:true,objects:{},levels:{}},5,5,[Array.from({length:25},(_,i)=>i)]);
      ctx=scene(s,arena,null,enemy,pp);
    }
    const {hero}=ctx,r=s.run;
    hero.hp=r.hp;hero.fx=r.fx;
    ctx.exp=exp;
    if(!enemy.entered){C.climate(enemy,r);enemy.entered=true;}
    if(hero.abilities.some(a=>a==="Air Lock"||a==="Cloud Nine"))delete r.weather;
    const report=cycle(ctx,()=>{
      if(chain===null)return;
      const kind=!chain.length?"attack":chain.length>1||s.link?"linked":"move";
      if(s.link&&chain.length){chain=[...chain,chain[0]];s.link=0;}
      for(const move of chain.length?chain:[null]){
        if(!hero.hp||!enemy.hp)break;
        if(chain.length>1)r.linkedUses=Math.min(4,(r.linkedUses||0)+1);
        execute(ctx,hero,enemy,move,kind,random);
      }
    },random);
    if(!enemy.hp){
      delete r.fx.charging;
      if(!report.finisher)report.indirect=true;
    }
    return report;
  }
  return {warpChances,expWeight,regularWeights,tactics,moves,passes,schedule,geometry,targets,chooseEnemy,decide,layout,restore,install,scene,store,action,walk,battle};
})();
