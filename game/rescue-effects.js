// B24E weather IDs, floor state and effects shared by map and encounter turns.
window.RescueEffects=(()=>{
  "use strict";
  const C=RescueCombat,F=RescueFriends,I=RescueItems,B=RescueBag,M=RescueMoves;
  const skies=[undefined,"sun","sand","cloudy","rain","hail","fog","snow"];
  const labels=["Clear","Sunny","Sandstorm","Cloudy","Rain","Hail","Fog","Snow"];
  const label=r=>labels[skies.indexOf(r.weather)];
  const sky=(u,r)=>u.gear===45||u.abilities.some(a=>a==="Cloud Nine"||a==="Air Lock")?undefined:r.weather;
  const healing=(u,r)=>[50,80,30,40,10,10,1,1][skies.indexOf(sky(u,r))]??50;
  function enter(r,f){
    const key=r.zone*1000+r.depth;
    if(r.environment===key)return;
    r.environment=key;
    const id=f.params?.weather||0;
    r.natural=id===8?RescueRng.int(r,8):id;
    r.weatherClock=8;
    delete r.weatherOverride;delete r.weatherTurns;delete r.mudSport;delete r.waterSport;
    if(!r.weather&&skies[r.natural])r.weather=skies[r.natural];
  }
  function restore(r,raw){
    if(raw?.weather&&skies.includes(raw.weather))r.weather=raw.weather;
    if(raw?.environment===r.zone*1000+r.depth){
      r.environment=raw.environment;r.natural=raw.natural&7;
      r.weatherClock=Math.max(0,Math.min(9,raw.weatherClock|0));
    }
    for(const k of ["weatherTurns","mudSport","waterSport"])if(raw?.[k]>0)r[k]=Math.min(20,raw[k]|0);
    if(r.weatherTurns&&raw.weatherOverride&&skies.includes(raw.weatherOverride))r.weatherOverride=raw.weatherOverride;
    if(raw?.identify)r.identify=true;
    if(raw?.drained)r.drained=true;
    if(Array.isArray(raw?.filled))r.filled=raw.filled.filter(k=>Number.isInteger(k)&&k>=0&&k<1792);
    if(Array.isArray(raw?.stickyHeld))r.stickyHeld=raw.stickyHeld.filter(n=>typeof n==="string");
  }
  function cast(r,w){r.weatherOverride=r.weather=w;r.weatherTurns=20;}
  function refresh(r,list){
    const abilities=new Set(list.filter(u=>u.hp).flatMap(u=>u.abilities));
    if(abilities.has("Cloud Nine")||abilities.has("Air Lock"))delete r.weather;
    else if(r.weatherTurns&&r.weatherOverride)r.weather=r.weatherOverride;
    else if(!r.weatherTurns){
      const w=abilities.has("Drought")?"sun":abilities.has("Sand Stream")?"sand":abilities.has("Drizzle")?"rain":skies[r.natural];
      if(w)r.weather=w;
      else delete r.weather;
    }
    for(const u of list)u.snowBoost=sky(u,r)==="snow"&&u.types.includes("Ice");
  }
  function advance(r){
    if(r.weatherClock!=null)r.weatherClock=r.weatherClock?r.weatherClock-1:9;
    for(const k of ["mudSport","waterSport","weatherTurns"])if(r[k]&&!--r[k]){
      delete r[k];
      if(k==="weatherTurns"){
        delete r.weatherOverride;
        if(skies[r.natural])r.weather=skies[r.natural];
        else delete r.weather;
      }
    }
  }
  function exposure(u,r){
    if(r.weatherClock!==0)return;
    const w=sky(u,r);
    if(w==="sand"&&!u.types.some(t=>["Rock","Steel","Ground"].includes(t))||w==="hail"&&!u.types.includes("Ice"))
      u.hp=Math.max(0,u.hp-5);
  }
  const index=u=>u.y*56+u.x;
  const point=k=>({x:k%56,y:Math.floor(k/56)});
  function move(ctx,u,k){
    Object.assign(u,point(k));
    if(u.leader)ctx.report.to=point(k);
  }
  function open(ctx,k){
    return [1,2].includes(ctx.f.tiles[k])&&k!==ctx.f.goal&&!ctx.list.some(u=>u.hp&&index(u)===k);
  }
  function warp(ctx,u,roll){
    if(!ctx||ctx.f.standalone||u.fx.rooted)return false;
    const tiles=[];
    ctx.f.tiles.forEach((t,k)=>{if(t===1&&open(ctx,k))tiles.push(k);});
    if(!tiles.length)return false;
    move(ctx,u,tiles[roll(tiles.length)]);return true;
  }
  function push(ctx,a,b,amount=5){
    if(!ctx||b.fx.rooted||b.abilities.includes("Suction Cups"))return false;
    const step=Math.sign(b.x-a.x)+56*Math.sign(b.y-a.y);
    if(!step)return false;
    for(let i=0;i<10;i++){
      const next=index(b)+step;
      if(!open(ctx,next)){
        b.hp=Math.max(0,b.hp-amount);
        const other=ctx.list.find(u=>u.hp&&index(u)===next);
        if(other)other.hp=Math.max(0,other.hp-amount);
        break;
      }
      move(ctx,b,next);
    }
    return true;
  }
  function lay(ctx,u,id){
    if(!ctx?.f.traps)return false;
    const k=index(u),{f,s}=ctx;
    if(k===f.goal||f.loot[k]!=null||f.shop?.carpet.includes(k)||f.tiles[k]!==1)return false;
    (s.run.placedTraps??={})[k]=u.side?-id:id;
    f.traps[k]=id;
    (s.run.revealed??=[]).push(k);
    return true;
  }
  function species(ctx,u,roll,transfer){
    const table=RescueSpawns.tables[ctx.f.params?.pokemon_spawn_idx];
    if(!table?.length||ctx.f.guards?.length)return;
    for(let i=0;i<(transfer?30:20);i++){
      const ticket=transfer?roll(10000):0;
      const row=transfer?table.find(([,,weight])=>weight&&weight>=ticket):table[roll(table.length)];
      const name=RescueData.species[row?.[0]]?.[0];
      // A Transfer Orb must not create a recruitable Mew outside its encounter rules.
      if(transfer&&name==="Mew")continue;
      if(name&&name!==u.name&&Object.hasOwn(RescueGrowth,name)&&(!transfer||F.size(name)===F.size(u.name)))return name;
    }
  }
  function trade(ctx,a,b){
    if(!ctx||a===b||!a.gear||!b.gear||b.gear===36||b.abilities.includes("Sticky Hold"))return false;
    const s=ctx.s;
    function take(u){
      const item=[u.gear,u.side?u.fx.quantity||1:B.heldQty(s,u.name)];
      if(!u.side)B.remove(s,u.name);
      return item;
    }
    function give(u,[item,count]){
      u.gear=item;
      if(u.side){u.fx.held=item;u.fx.quantity=count;}
      else if(item===46){s.bowHolder=u.name;s.hasBow=true;}
      else{
        (s.held??={})[u.name]=item;
        if(count>1)(s.heldQty??={})[u.name]=count;
      }
    }
    const first=take(a),second=take(b);
    give(a,second);give(b,first);return true;
  }
  function sleepTalk(ctx,u,random){
    if(!u.hp||!C.afflicted(u.fx,"Sleep")||u.fx.silence||u.fx.paused||u.fx.bide||
       ["Frozen","Petrified","Paralyzed","Cringing","Infatuated"].some(n=>C.afflicted(u.fx,n)))return;
    const slots=u.side?Object.keys(u.pp):M.known(ctx.s,u.name);
    // HandleSnore runs first and cancels the pending Sleep Talk response.
    for(const name of ["Snore","Sleep Talk"]){
      if(!C.allowed(u.fx,name)||!u.leader&&u.disabled?.includes(name))continue;
      const key=slots.find(k=>k.split("#")[0]===name&&(u.side?u.pp[k]:M.pp(ctx.s,u.name,k))>0);
      if(!key)continue;
      let reply=name;
      if(name==="Sleep Talk"){
        const start=random.int?random.int(4):Math.floor(random()*4);
        for(let i=0;i<4;i++){
          const m=slots[(start+i)&3]?.split("#")[0];
          if(m&&m!=="Sketch"&&m!=="Mimic"){reply=m;break;}
        }
      }
      if(u.side)u.pp[key]--;
      else M.spendPP(ctx.s,u.name,key);
      return reply;
    }
  }
  function support(a,b,name,r,roll,ctx){
    switch(name){
      case "Trick":return trade(ctx,a,b);
      case "Transform":{
        if(!ctx||a.fx.form)return false;
        const form=species(ctx,a,roll,false);
        if(!form)return false;
        delete a.fx.invisible;a.fx.form=form;return true;
      }
      case "Sleep Talk":return false; // Reactive move, processed after the attack.
      case "Mud Sport":r.mudSport=10+roll(2);return true;
      case "Water Sport":r.waterSport=10+roll(2);return true;
      case "Nightmare":
        if(!C.inflict(b,"Sleep",a))return false;
        C.setTurns(b.fx,"Sleep",C.duration(b,"Sleep",4+roll(4)));b.fx.nightmare=1;return true;
      case "Mirror Move":C.setEffect(a.fx,"reflectMoves",3+roll(3));return true;
      case "Grudge":a.fx.grudge=1;return true;
      case "Follow Me":C.setEffect(a.fx,"decoy",20+roll(30));a.fx.decoySide=a.side||0;return true;
      case "Substitute":C.setEffect(b.fx,"decoy",20+roll(30));b.fx.decoySide=a.side||0;return true;
      case "Helping Hand":
        if(a===b)return false;
        C.change(a,"atk",1);C.change(a,"spAtk",1);return true;
      case "Imprison":
        if(b.fx.safeguard)return false;
        b.fx.paused=10+roll(2);return true;
      case "Role Play":case "Skill Swap":{
        if(a===b||!b.abilities.length||a.abilities.includes("Wonder Guard")||b.abilities.includes("Wonder Guard"))return false;
        const prior=a.abilities;
        a.abilities=a.fx.abilities=b.abilities.slice();
        C.reconcile(a);
        if(name==="Skill Swap"){
          b.abilities=b.fx.abilities=prior.slice();
          C.reconcile(b);
        }
        return true;
      }
      case "Conversion":{
        if(a.abilities.includes("Forecast"))return false;
        const pool=a.pp?Object.keys(a.pp):ctx?M.known(ctx.s,a.name):[];
        const types=pool.map(n=>RescueCombatData.moves[RescueLearnsets.moves.findIndex(([name])=>name===n)]?.type).filter(t=>t&&t!=="None");
        if(!types.length)return false;
        a.types=[a.fx.color=types[roll(types.length)]];return true;
      }
      case "Conversion 2":C.setEffect(a.fx,"conversion",11);return true;
      case "Teleport":return warp(ctx,a,roll);
      case "Whirlwind":case "Roar":return push(ctx,a,b);
      case "Spikes":return lay(ctx,a,20);
      case "Splash":{
        if(!ctx||ctx.f.standalone)return false;
        const [x,y]=RescueResidents.directions[roll(8)],k=index(a)+x+56*y;
        if(open(ctx,k))move(ctx,a,k);
        else{
          const other=ctx.list.find(u=>u.hp&&index(u)===k);
          if(other){other.hp=Math.max(0,other.hp-5);a.hp=Math.max(0,a.hp-5);}
        }
        return true;
      }
      case "Baton Pass":{
        if(!ctx||ctx.f.standalone||a===b)return false;
        const k=index(a);
        move(ctx,a,index(b));move(ctx,b,k);return true;
      }
      case "Recycle":{
        if(!ctx||a.side)return false;
        const s=ctx.s;let changed=false;
        while(s.usedTMs&&s.usedMachines?.length){
          const id=s.usedMachines.shift();
          I.consume(s,124);I.receive(s,id);changed=true;
        }
        return changed;
      }
      case "Camouflage":{
        if(!ctx||a.abilities.includes("Forecast"))return false;
        const type="None Normal Fire Water Grass Electric Ice Fighting Poison Ground Flying Psychic Bug Rock Ghost Dragon Dark Steel".split(" ")[camo[ctx.f.params?.tileset||0]];
        if(!type||type==="None")return false;
        a.types=[a.fx.color=type];return true;
      }
      case "Sketch":{
        if(!ctx||!b.fx.last||a.side||b.fx.last==="Sketch")return false;
        const moves=M.known(ctx.s,a.name).slice(),slot=moves.indexOf(name);
        if(slot<0||moves.includes(b.fx.last))return false;
        M.unlink(ctx.s,a.name,name);
        moves[slot]=b.fx.last;
        (RescueIQ.record(ctx.s,a.name).moves??={})[a.name]=moves;
        return true;
      }
      case "Assist":case "Mimic":case "Nature Power":case "Metronome":return false;
    }
  }
  // B24E move records, byte 0x12. Even some moves with base power cannot be boosted.
  const caps=[0,99,99,0,0,0,0,0,99,99,0,0,0,0,0,0,99,0,99,0,0,0,0,0,0,99,0,0,99,0,99,99,99,0,0,0,99,0,0,99,0,99,99,0,99,0,99,0,0,0,0,0,99,99,0,0,0,99,0,0,99,0,99,99,99,99,0,99,99,99,0,99,99,99,0,99,99,99,99,0,99,99,99,0,0,0,0,99,0,0,99,99,99,99,0,0,99,99,0,0,99,99,0,99,0,99,0,99,0,99,99,0,0,99,99,0,99,0,99,0,99,99,0,0,0,99,99,99,0,99,0,0,99,99,0,99,99,0,0,99,99,0,0,99,99,99,0,99,0,99,0,99,0,99,99,0,99,99,99,99,0,99,99,99,99,0,99,99,99,0,0,0,0,0,99,99,99,0,99,99,99,0,99,0,0,0,0,0,99,99,99,0,0,99,0,0,0,0,99,0,99,99,0,99,99,99,99,99,99,0,99,99,0,99,99,0,0,0,0,99,0,99,99,0,0,0,99,0,99,99,99,0,0,0,99,99,0,0,99,99,99,99,99,99,99,99,99,0,99,0,99,99,0,99,0,99,0,0,0,0,99,99,99,99,99,0,0,0,0,0,99,99,99,0,0,99,99,0,99,99,99,0,0,99,0,99,0,99,0,99,99,99,99,0,0,0,0,99,0,99,99,0,0,99,0,0,99,0,99,99,99,99,99,0,0,0,0,0,0,0,99,99,99,99,99,99,0,0,0,0,0,99,99,0,0,99,99,0,0,0,0,0,99,0,99,99,99,99,99,0,99,0,0,99,99,1,99,99,99,99,99,99,99,0,0,0,99,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,99,0,0,0,99,99,0,0,0,0,0,0,0,0,99,0,0,0,0,0,0];
  // An enemy's boosts live on its floor record. A recruit's boosts follow
  // the same permanent or level-reset record as EXP and learned moves.
  function boost(s,u,key,amount){
    const field=key==="hp"?"max":key;
    const gain=Math.min(amount,(key==="hp"?999:255)-u[field]);
    if(gain<=0)return;
    const dest=u.side?u.fx:RescueIQ.record(s,u.name);
    const stats=u.side?(dest.boosts??={}):((dest.gummiStats??={})[u.name]??={});
    stats[key]=(stats[key]||0)+gain;
    u[field]+=gain;
  }
  function changeLevel(s,u,delta,prompts,levelUps){
    const n=u.name,lv=Math.min(100,Math.max(1,u.level+delta));
    if(lv===u.level)return;
    const curve=RescueGrowth[F.speciesName(n)][1];
    const old=RescueProgress.stats(n,u.level,u.side?undefined:s);
    if(u.side)u.fx.itemLevel=lv;
    else if(delta>0)RescueProgress.gain(s,n,curve[lv-1]-RescueProgress.total(s,n),prompts,levelUps);
    else{
      const dest=RescueIQ.record(s,n);
      (dest.levels??={})[n]=lv;
      (dest.exp??={})[n]=curve[lv-1];
    }
    const next=RescueProgress.stats(n,lv,u.side?undefined:s);
    for(const stat of ["atk","spAtk","def","spDef"])u[stat]+=next[stat]-old[stat];
    u.max+=next.hp-old.hp;
    u.hp=Math.min(u.max,u.hp+Math.max(0,next.hp-old.hp));
    u.level=lv;
  }
  function eat(s,id,target,source=target){
    const r=s.run,n=target?.name??F.leader(s);
    const u=target??C.unit(n,F.level(s,n),r.hp,r.fx,C.gear(s),s);
    const leader=!target||u.leader,fx=u.fx,roll=max=>RescueRng.int(r,max);
    switch(id){
      case 56:if(u.hp===u.max)boost(s,u,"hp",2);u.hp=Math.min(u.max,u.hp+100);break;
      case 57:fx.eyedrops=127;delete fx.blind;break;
      case 59:fx.blind=10;break;
      case 60:changeLevel(s,u,-1);break;
      case 61:C.setEffect(fx,"decoy",20+roll(30));fx.decoySide=source?.side||0;break;
      case 62:boost(s,u,"hp",3);u.hp=Math.min(u.max,u.hp+3);break;
      case 64:
        if(leader)r.maxBelly=Math.max(1,r.maxBelly-5);
        else if(!u.skills?.includes(18))fx.hungry=true;
        break;
      case 65:C.change(u,"speed",1);fx.speedTurns=8+roll(2);break;
      case 68:C.inflict(u,"Confused",null,roll);break;
      case 73:{
        const gain=roll(100)<12?3:1;
        if(!leader)break;
        const m=r.setMoves?.[n],cap=caps[RescueLearnsets.moves.findIndex(([name])=>name===m)];
        if(cap&&M.info.get(m)?.power){
          const dest=RescueIQ.record(s,n),levels=(dest.ginseng??={})[n]??={};
          levels[m]=Math.min(cap,(levels[m]||0)+gain);
        }
        break;
      }
      case 76:if(C.inflict(u,"Petrified"))C.setTurns(fx,"Petrified",C.duration(u,"Petrified",20+roll(10)));break;
      case 78:case 79:case 80:case 81:boost(s,u,["atk","spAtk","def","spDef"][id-78],3);break;
      case 103:if(leader&&r.belly===r.maxBelly)r.maxBelly=Math.min(200,r.maxBelly+5);break;
      case 104:break;
      default:return false;
    }
    if(!target)r.hp=u.hp;
    if(leader)r.belly=Math.min(r.maxBelly,r.belly+(id===103?50:id===104?10:id===64?0:5));
    return true;
  }
  function impact(ctx,u,id,hero=ctx.hero){
    const {s,report,f,list}=ctx,r=s.run,fx=u.fx,roll=max=>RescueRng.int(r,max);
    const category=C.items[id].category;
    if(category===2||category===3)delete fx.hungry;
    if(id>=86&&id<=102){
      if(!u.side&&u.name!==r.escort){
        const result=RescueIQ.nourish(s,u.name,id,null,u.types);
        u.skills=RescueIQ.active(s,u.name);
        report.notes.push(u.name+" IQ +"+result.gain);
        for(const skill of result.learned)report.notes.push("Learned "+RescueLearnsets.skills[skill]+"!");
      }
      return;
    }
    if(I.additional.includes(id)&&eat(s,id,u,hero))return;
    if(u.leader&&category===2)r.belly=Math.min(r.maxBelly,r.belly+5);
    switch(id){
      case 53:C.cure(fx);break;
      case 54:report.notes.push("The Wish Stone crumbled.");break;
      case 55:u.hp=Math.min(u.max,u.hp+100);break;
      case 58:case 70:break;
      case 63:C.cure(fx,"Burned");break;
      case 66:C.cure(fx,"Poisoned");C.cure(fx,"Badly poisoned");break;
      case 67:C.cure(fx,"Paralyzed");break;
      case 69:C.inflict(u,"Sleep",hero,roll,list);break;
      case 71:if(Rescue.floorRules(r)?.warpSeeds!==false)warp(ctx,u,roll);break;
      case 72:C.cure(fx,"Frozen");u.hp=Math.max(0,u.hp-(f.guards?.length?15:20));break;
      case 74:changeLevel(s,u,1,report.prompts,report.levelUps);break;
      case 75:C.cure(fx,"Sleep");delete fx.yawn;fx.sleepless=5;break;
      case 77:
        if(!u.side){
          const dest=RescueIQ.record(s,u.name);
          if(dest.movePP)delete dest.movePP[u.name];
        }
        for(const key in u.pp)u.pp[key]=M.info.get(key.split("#")[0])?.pp??u.pp[key];
        break;
      case 82:case 83:case 84:case 85:
        if(u.leader){
          C.foodEffect(s,id,u.name);
          u.hp=r.hp;
        }else if(id===84)C.grimy(u,roll);
        break;
      default:u.hp=Math.max(0,u.hp-1);
    }
  }
  // B24E 080F561C, 080F59C8 and 080F5D10. Called moves are indexed by move ID.
  const camo=[3,4,13,13,13,13,13,13,1,13,4,9,1,1,4,6,1,13,6,6,4,9,13,1,6,4,4,1,13,4,13,13,4,4,13,1,6,13,13,13,13,4,13,13,9,1,13,6,13,3,4,4,9,3,13,13,4,1,1,13,4,13,4,4,13,4,13,13,1,1,13,1,6,3,3,13];
  const metronome=[1,3,5,11,17,20,21,22,24,30,32,33,35,37,45,47,48,52,57,59,62,63,64,66,67,71,72,73,76,77,78,83,85,91,92,93,96,106,116,120,131,133,135,137,139,140,142,147,149,150,159,162,164,170,171,172,177,188,192,194,196,197,198,200,207,209,210,213,214,220,224,228,237,238,243,246,249,263,264,266,267,269,272,275,276,277,278,281,283,284,291,294,296,309,313,314,324,326,327,328,329,331,335,341,226];
  const nature=[219,124,30,127,127,30,30,127,145,30,124,118,145,145,124,145,145,127,127,127,124,118,30,145,30,124,124,145,30,251,127,127,251,251,30,145,145,127,30,30,30,124,30,30,118,145,30,30,30,219,124,124,118,255,127,30,124,145,145,30,124,127,124,124,30,251,30,30,145,145,30,145,145,219,219];
  function called(ctx,u,target,name,random){
    const roll=random.int??(n=>Math.floor(random()*n));
    switch(name){
      case "Nature Power":return RescueLearnsets.moves[nature[Math.min(74,ctx.f.params?.tileset||0)]][0];
      case "Metronome":return RescueLearnsets.moves[metronome[roll(105)]][0];
      case "Mimic":{
        const last=target?.fx.last;
        if(!last||target===u||C.charging(last)||["Mimic","Assist","Sketch","Mirror Move","Encore"].includes(last))return;
        return last;
      }
      case "Assist":{
        const choices=ctx.list.filter(v=>v.hp).flatMap(v=>v.pp?Object.keys(v.pp).map(m=>m.split("#")[0]):M.known(ctx.s,v.name))
          .filter(m=>m!=="Sketch"&&!C.charging(m)).slice(0,80);
        return choices.length?choices[roll(choices.length)]:null;
      }
      default:return name;
    }
  }
  function terrain(f,r){
    if(r.drained)f.tiles.forEach((t,k)=>{if(t===3||t===4)f.tiles[k]=1;});
    for(const k of r.filled||[])if([3,4].includes(f.tiles[k]))f.tiles[k]=1;
  }
  function orb(p,id){
    const s=p.realms.rescue,r=s.run,f=Rescue.floor;
    if(!r||Rescue.floorRules(r)?.orbs===false||!f.traps)return false;
    const ctx=RescueAI.scene(s,f,p.location),{hero,list}=ctx;
    ctx.report={};
    const random=RescueRng.stream(r),roll=random.int??(n=>Math.floor(random()*n)),k=index(hero);
    const [dx,dy]=RescueResidents.directions[RescueActions.aim(s,p.location)],step=dx+dy*56;
    const inRoom=i=>f.rooms[k]?f.rooms[k]===f.rooms[i]:Math.max(Math.abs(i%56-hero.x),Math.abs(Math.floor(i/56)-hero.y))<=2;
    const foes=list.filter(v=>v.side&&inRoom(index(v)));
    const v=list.find(v=>v.side&&index(v)===k+step);
    switch(id){
      case 156:C.change(hero,"evasion",1);break;
      case 173:C.snatch(hero,list,4+roll(2));break;
      case 180:C.setEffect(hero.fx,"counter",7+roll(6));break;
      case 184:for(const foe of foes)warp(ctx,foe,roll);break;
      case 186:for(const foe of foes)if(C.change(foe,"speed",-1))foe.fx.speedTurns=6+roll(2);break;
      case 178:case 204:
        for(const tile of Object.keys(f.traps).map(Number))if(inRoom(tile)&&f.traps[tile]!==18){
          if(id===178){
            if(!r.revealed?.includes(tile))(r.revealed??=[]).push(tile);
          }else{
            (r.clearedTraps??=[]).push(tile);
            if(r.placedTraps)delete r.placedTraps[tile];
            delete f.traps[tile];
          }
        }
        break;
      case 182:case 183:case 191:{
        let end=k,other;
        for(let i=1;i<=10;i++){
          const tile=k+i*step;
          other=list.find(u=>index(u)===tile);
          if(other||!open(ctx,tile))break;
          end=tile;
        }
        if(id===191)move(ctx,hero,end);
        else if(!other)return false;
        else if(id===182){move(ctx,hero,index(other));move(ctx,other,k);}
        else push(ctx,hero,other);
        break;
      }
      case 203:r.drained=true;terrain(f,r);Rescue.updateTerrain(s);break;
      case 214:
        if(![3,4].includes(f.tiles[k+step]))return false;
        (r.filled??=[]).push(k+step);terrain(f,r);Rescue.updateTerrain(s);break;
      case 205:
        for(const ally of list)if(!ally.side&&!ally.leader){
          const spot=RescueResidents.directions.map(([x,y])=>k+x+56*y).find(i=>open(ctx,i));
          if(spot!=null)move(ctx,ally,spot);
        }
        break;
      case 185:{
        if(!v)return false;
        const name=species(ctx,v,roll,true);
        if(!name)return false;
        v.name=name;v.fx={transfer:name};v.hp=Math.min(v.hp,RescueProgress.stats(name,v.level).hp);
        v.pp=M.enemyPP(f,name,v.level);
        break;
      }
      case 208:r.identify=true;break;
      case 215:{
        const weights=RescueVerified.traps[f.params?.trap_spawn_idx];
        if(!weights)return false;
        let trap=18;
        for(let i=0;i<30&&trap===18;i++){
          const ticket=roll(10000);
          trap=weights.findIndex(w=>w&&w>=ticket)+1;
        }
        if(!lay(ctx,hero,!trap||trap===18?17:trap))return false;
        break;
      }
      case 206:delete hero.fx.form;hero.fx.invisible=10+roll(10);break;
      case 219:hero.fx.mobile=127;Rescue.updateTerrain(s);break;
      case 222:case 223:hero.fx.toss=id;break;
      case 181:{
        const foe=v||list.find(u=>u.side&&index(u)===k+2*step);
        if(!foe)return false;
        C.hit(hero,foe,"Bloop Slash",r,random);break;
      }
      case 163:case 179:case 195:case 199:case 207:case 211:case 212:case 217:case 218:
        if(!v)return false;
        if(id===163)C.hit(hero,v,"Rock Tomb",r,random);
        if(id===179)C.hit(hero,v,"Takeaway",r,random);
        if(id===195){C.setEffect(v.fx,"decoy",20+roll(30));v.fx.decoySide=hero.side||0;}
        if(id===199)v.fx.silence=10;
        if(id===207&&roll(100)<RescueCombatData.moves[C.items[id].move].first)v.hp=0;
        if(id===211)v.fx.cower=10+roll(2);
        if(id===212)v.hp=Math.max(0,v.hp-F.size(v.name));
        if(id===217){
          if(!f.params||f.loot[index(v)]!=null)return false;
          (r.drops??={})[index(v)]=f.loot[index(v)]=RescueFloor.rollItem(f.params.item_spawn_idx,roll);
          v.hp=0;
        }
        if(id===218)push(ctx,hero,v,10);
        break;
      default:return false;
    }
    RescueAI.store(ctx);
    if(ctx.report.to){
      if(r.basket?.length&&f.shop&&!f.shop.carpet.includes(index(hero)))RescueFloor.steal(p,f);
      return {to:{...p.location,...ctx.report.to}};
    }
    return true;
  }
  function use(p,id,row){
    const s=p.realms.rescue;
    if(!s.run||!I.additional.includes(id)||!B.amount(s,id)||row?.[2]||B.blocked(s,id))return false;
    if(C.items[id].category===4){
      const ok=B.give(s,F.leader(s),id,row,true);
      if(ok)Rescue.updateTerrain(s);
      return ok;
    }
    if(C.items[id].category===9)return I.useOrb(p,id,{slot:row});
    const result=eat(s,id);
    if(result)I.consume(s,id,row);
    return result;
  }
  return {orb,impact,caps,sleepTalk,use,warp,terrain,called,label,enter,restore,refresh,advance,exposure,cast,sky,healing,support,eat};
})();
