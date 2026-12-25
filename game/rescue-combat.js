// Rescue Team combat. The supplied modifier order and timing are exact inputs.
// Stage ratios and proc rates are estimates pending the battle routines.
window.RescueCombat=(()=>{
  "use strict";
  const D=RescueCombatData,{mod,multipliers:mult,items}=D;
  const moves=new Map(RescueLearnsets.moves.map(([name],i)=>[name,D.moves[i]]));
  // Use the repository's move index only to avoid treating unsupported
  // non-damaging actions as attacks. Power and type come from the rescue ROM.
  const normalize=n=>n.toLowerCase().replace(/[^a-z]/g,"");
  const nonDamage=new Set(Object.keys(MOVES).filter(n=>MOVES[n].cat==="Status").map(normalize));
  const has=(u,name)=>u.abilities.includes(name);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function unit(name,level,hp,fx={},gear=0){
    const profile=RescueProgress.stats(name,level);
    return {...profile,name,level,fx,gear,actions:0,max:profile.hp,hp:hp??profile.hp};
  }
  function effectiveness(type,types){
    return types.reduce((scale,t)=>{
      // Steel still resisted Ghost and Dark in generation III.
      const v=t==="Steel"&&["Ghost","Dark"].includes(type)?0.5:TYPE_CHART[type]?.[t]??1;
      return scale*(v===0?mult.immune_or_little_effect:v<1?mult.not_very_effective:v>1?mult.super_effective:1);
    },1);
  }
  const stage=(u,k)=>Math.pow(1.25,u.fx[k]||0);
  const ailments=["Burned","Poisoned","Badly poisoned","Paralyzed","Frozen","Cringing","Confused","Sleep"];
  const damaging=fx=>ailments.slice(0,3).includes(fx.status);
  const stages=["atk","def","spAtk","spDef","accuracy","evasion"];
  function restore(raw={}){
    const fx={};
    if(ailments.includes(raw?.status))fx.status=raw.status;
    for(const k of stages)if(raw?.[k])fx[k]=clamp(raw[k]|0,-6,6);
    for(const k of ["reflect","screen","safeguard","protect","sleep","seeded"])if(raw?.[k]>0)fx[k]=clamp(raw[k]|0,1,99);
    return fx;
  }
  function inflict(u,status){
    if(u.fx.safeguard||u.fx.status)return false;
    if(status==="Burned"&&(u.types.includes("Fire")||has(u,"Water Veil")))return false;
    if(["Poisoned","Badly poisoned"].includes(status)){
      if(u.types.some(t=>t==="Poison"||t==="Steel")||has(u,"Immunity")||u.gear===20)return false;
    }
    if(status==="Paralyzed"&&has(u,"Limber")||status==="Frozen"&&has(u,"Magma Armor")||
       status==="Confused"&&(has(u,"Own Tempo")||u.gear===18)||status==="Cringing"&&has(u,"Inner Focus")||
       status==="Sleep"&&(has(u,"Insomnia")||has(u,"Vital Spirit")||u.gear===21))return false;
    u.fx.status=status;
    if(["Sleep","Frozen","Confused","Cringing"].includes(status))u.fx.sleep=status==="Cringing"?1:3;
    return true;
  }
  function cure(fx){delete fx.status;delete fx.sleep;}
  function blocked(u,random=Math.random){
    const status=u.fx.status;
    if(u.fx.sleep&&--u.fx.sleep===0)cure(u.fx);
    return ["Sleep","Frozen","Cringing"].includes(status)||(["Paralyzed","Confused"].includes(status)&&random()<0.25);
  }
  const changes={
    Growl:["atk",-1],Charm:["atk",-2],Leer:["def",-1],"Tail Whip":["def",-1],Screech:["def",-2],
    "Sand-Attack":["accuracy",-1],Smokescreen:["accuracy",-1],Flash:["accuracy",-1],"Sweet Scent":["evasion",-1],
    "Fake Tears":["spDef",-2],"Metal Sound":["spDef",-2],Harden:["def",1],"Defense Curl":["def",1],
    Withdraw:["def",1],"Iron Defense":["def",2],"Double Team":["evasion",1],Minimize:["evasion",1],
    Howl:["atk",1],"Swords Dance":["atk",2],Growth:["spAtk",1],Amnesia:["spDef",2]
  };
  const conditions={"Thunder Wave":"Paralyzed","Stun Spore":"Paralyzed",Glare:"Paralyzed",
    "Will-O-Wisp":"Burned",Poisonpowder:"Poisoned","Poison Gas":"Poisoned",Toxic:"Badly poisoned",
    "Sleep Powder":"Sleep",Spore:"Sleep",Sing:"Sleep",Hypnosis:"Sleep","Lovely Kiss":"Sleep",
    "Confuse Ray":"Confused",Supersonic:"Confused"};
  const secondary={Ember:"Burned",Flamethrower:"Burned","Fire Punch":"Burned",Thunderbolt:"Paralyzed",
    Thundershock:"Paralyzed","Body Slam":"Paralyzed","Poison Sting":"Poisoned",Bite:"Cringing",
    "Ice Beam":"Frozen",Blizzard:"Frozen",Confusion:"Confused"};
  const screens={Reflect:"reflect","Light Screen":"screen",Safeguard:"safeguard",Protect:"protect",Detect:"protect"};
  const weather={"Rain Dance":"rain","Sunny Day":"sun",Hail:"hail",Sandstorm:"sand"};
  const healing=["Recover","Softboiled","Slack Off","Milk Drink","Morning Sun","Moonlight","Synthesis","Rest"];
  function support(a,b,name,field){
    const change=changes[name];
    if(change){
      const [stat,n]=change,u=n>0?a:b;
      if(n<0&&(has(u,"Clear Body")||has(u,"White Smoke")||stat==="atk"&&has(u,"Hyper Cutter")||stat==="accuracy"&&has(u,"Keen Eye")))return false;
      const old=u.fx[stat]||0;
      u.fx[stat]=clamp(old+n,-6,6);
      return old!==u.fx[stat];
    }
    if(conditions[name])return inflict(b,conditions[name]);
    if(screens[name])a.fx[screens[name]]=screens[name]==="protect"?1:10;
    else if(weather[name])field.weather=weather[name];
    else if(name==="Leech Seed"){
      if(b.types.includes("Grass"))return false;
      b.fx.seeded=8;
    }else if(healing.includes(name)){
      a.hp=Math.min(a.max,a.hp+Math.ceil(a.max/2));
      if(name==="Rest"){cure(a.fx);inflict(a,"Sleep");}
    }else if(["Refresh","Heal Bell","Aromatherapy"].includes(name))cure(a.fx);
    else if(name==="Calm Mind"||name==="Bulk Up"||name==="Cosmic Power"){
      const stats=name==="Calm Mind"?["spAtk","spDef"]:name==="Bulk Up"?["atk","def"]:["def","spDef"];
      for(const k of stats)a.fx[k]=Math.min(6,(a.fx[k]||0)+1);
    }else if(name==="Haze"){
      for(const k of stages){delete a.fx[k];delete b.fx[k];}
    }else if(name&&nonDamage.has(normalize(name)))return false;
    else return;
    return true;
  }
  // Documented Rescue Team model. Keep fractional values until the final roll.
  function baseDamage(attack,power,defense,level){
    const argument=10*(level+(attack-defense)/8)+500;
    // Extreme boosted defenses can put the logarithm outside its domain.
    if(argument<=0)return 1;
    return Math.max(1,153/256*(attack+power)-defense/2+50*Math.log(argument)-311);
  }
  function beforeVariance(a,b,move,critical,weather){
    const type=move.type,special=D.split.Special.includes(type),off=special?"spAtk":"atk",def=special?"spDef":"def";
    let attack=(a[off]+(a.gear===(special?33:19)?8:0))*stage(a,off);
    let defense=(b[def]+(b.gear===(special?34:30)?8:0))*stage(b,def);
    if(!special){
      if(has(a,"Hustle")||has(a,"Guts")&&a.fx.status)attack*=1.5;
      if(has(a,"Pure Power")||has(a,"Huge Power"))attack*=2;
      if(has(b,"Marvel Scale")&&b.fx.status)defense*=1.5;
    }
    let value=baseDamage(attack,move.power,defense,a.level);
    if(a.types.includes(type))value*=mod.stab;
    value*=effectiveness(type,b.types);
    if(critical)value*=mod.critical_hit;
    if(![a,b].some(u=>has(u,"Cloud Nine")||has(u,"Air Lock")||u.gear===45)){
      if(weather==="sun"||weather==="rain"){
        if(type==="Fire"||type==="Water")value*=(type==="Fire")===(weather==="sun")?mod.weather_boost:mod.weather_penalty;
      }
    }
    if(!special&&a.fx.status==="Burned")value*=mod.burn_physical_penalty;
    if(b.fx[special?"screen":"reflect"])value*=mod.reflect_or_light_screen;
    if(has(b,"Thick Fat")&&["Ice","Fire"].includes(type))value*=0.5;
    if(a.hp*3<=a.max&&has(a,({Fire:"Blaze",Water:"Torrent",Grass:"Overgrow",Bug:"Swarm"})[type]))value*=1.5;
    return value;
  }
  function damage(a,b,move,critical,weather,variance){
    return Math.max(1,Math.round(beforeVariance(a,b,move,critical,weather)*variance));
  }
  function hit(a,b,name,field={},random=Math.random){
    const regular=!name,move=moves.get(name||"attack"),type=regular?"None":move.type;
    const out={damage:0,affected:false,missed:false};
    const accuracy=move.accuracy*stage(a,"accuracy")/stage(b,"evasion")*(has(a,"Compoundeyes")?1.3:1);
    if(!move.sure&&random()*100>=accuracy)return {...out,missed:true};
    const effect=support(a,b,name,field);
    if(effect!==undefined)return {...out,affected:effect};
    if(b.fx.protect||type==="Fire"&&has(b,"Flash Fire")||type==="Ground"&&has(b,"Levitate")||
       !regular&&has(b,"Wonder Guard")&&effectiveness(type,b.types)<=1)return out;
    if(type==="Water"&&has(b,"Water Absorb")||type==="Electric"&&has(b,"Volt Absorb")){
      b.hp=Math.min(b.max,b.hp+Math.ceil(b.max/4));
      return out;
    }
    const critical=!regular&&!has(b,"Shell Armor")&&!has(b,"Battle Armor")&&random()*100<move.crit;
    const [lo,hi]=mod.random_variance_range;
    let amount=damage(a,b,move,critical,field.weather,lo+random()*(hi-lo));
    if(["Seismic Toss","Night Shade"].includes(name))amount=a.level;
    if(name==="Sonicboom")amount=20;
    if(name==="Dragon Rage")amount=40;
    if(name==="Super Fang")amount=Math.max(1,Math.floor(b.hp/2));
    out.damage=Math.min(amount,b.hp);b.hp-=out.damage;
    if(b.hp&&secondary[name]&&random()<(has(a,"Serene Grace")?0.2:0.1))inflict(b,secondary[name]);
    if(["Absorb","Mega Drain","Giga Drain","Leech Life","Dream Eater"].includes(name)){
      a.hp=clamp(a.hp+Math.ceil(out.damage/2)*(has(b,"Liquid Ooze")?-1:1),0,a.max);
    }
    if(["Take Down","Double-Edge","Submission","Volt Tackle"].includes(name)&&!has(a,"Rock Head"))
      a.hp=Math.max(0,a.hp-Math.ceil(out.damage/4));
    return {...out,critical};
  }
  const gearIDs=[17,18,19,20,21,23,30,31,33,34,45];
  const orbIDs=[131,135,142,161,188,201,202];
  const foodIDs=[53,63,66,67,77,82,83,85,...Array.from({length:17},(_,i)=>86+i)];
  const projectiles=[1,2,3,4,5,6,7,8];
  const stock=[...foodIDs,...gearIDs,...orbIDs,...projectiles];
  const key=id=>"item"+id;
  const gear=s=>s[key(s.gear)]&&s.bowHolder!==RescueFriends.leader(s)?s.gear:0;
  function equip(s,id){
    if(!gearIDs.includes(id)||!s[key(id)])return false;
    if(s.gear===id)delete s.gear;
    else{
      if(s.bowHolder===RescueFriends.leader(s))delete s.bowHolder;
      s.gear=id;
    }
    return true;
  }
  function restoreRun(r,raw){
    r.maxBelly=clamp(raw?.maxBelly|0,100,200);
    r.belly=Number.isInteger(raw?.belly)?clamp(raw.belly,0,r.maxBelly):100;
    r.hunger=clamp(raw?.hunger|0,0,19);
    r.regen=clamp(raw?.regen|0,0,5);
    r.fx=restore(raw?.fx);
    for(const n of r.pending||[])if(raw?.allyFx?.[n])(r.allyFx??={})[n]=restore(raw.allyFx[n]);
    if(Object.values(weather).includes(raw?.weather))r.weather=raw.weather;
    if(raw?.vision)r.vision=raw.vision&3;
  }
  function eat(s,id,n=RescueFriends.leader(s)){
    const r=s.run,k=id===55?"berries":key(id),gummi=id>=86&&id<=102;
    if(!s[k]||(!r&&!gummi)||(!foodIDs.includes(id)&&id!==55))return false;
    if(gummi){
      if(!RescueFriends.party(s).includes(n))return false;
      const type=items[id].description.match(/(\w+)-type/)[1];
      const match=RescueBattle.profiles[RescueFriends.speciesName(n)].types.includes(type);
      (s.iq??={})[n]=Math.min(999,(s.iq[n]||0)+(match?7:1));
    }
    if(r){
      const heal={53:ailments,63:["Burned"],66:["Poisoned","Badly poisoned"],67:["Paralyzed"]};
      if(heal[id]?.includes(r.fx.status))cure(r.fx);
      if(id===55)r.hp=Math.min(Rescue.leaderStats(s)[0],r.hp+100);
      if(id===77){
        const dest=r.temporary||s;
        if(dest.movePP)delete dest.movePP[n];
      }
      const apples={82:50,83:100,85:200};
      if(apples[id]&&r.belly===r.maxBelly)r.maxBelly=Math.min(200,r.maxBelly+(id===85?10:5));
      r.belly=Math.min(r.maxBelly,r.belly+(apples[id]||(gummi?20:5)));
    }
    s[k]--;
    return true;
  }
  function orb(s,id){
    const r=s.run;
    if(!r||!orbIDs.includes(id)||!s[key(id)]||Rescue.floorRules(r)?.orbs===false)return false;
    const w=weather[RescueLearnsets.moves[items[id].move][0]];
    if(w)r.weather=w;
    else r.vision=(r.vision||0)|({188:3,201:1,202:2})[id];
    s[key(id)]--;
    return true;
  }
  function throwItem(s,id,enemy,dx,dy,obstructed=false){
    if(!s.run||!projectiles.includes(id)||!s[key(id)])return false;
    const distance=Math.max(Math.abs(dx),Math.abs(dy)),arc=id===7||id===8;
    if(!distance||distance>10||!arc&&(obstructed||dx&&dy&&Math.abs(dx)!==Math.abs(dy)))return false;
    s[key(id)]--;
    const amount=arc?(id===7?20:10):Math.max(1,Rescue.leaderStats(s)[1]+id*2-enemy.def);
    enemy.hp=Math.max(0,enemy.hp-amount);
    return true;
  }
  function tick(fx){
    for(const k of ["reflect","screen","protect","safeguard","seeded"])if(fx[k]&&!--fx[k])delete fx[k];
  }
  function turn(s){
    const r=s.run,n=RescueFriends.leader(s),held=gear(s);
    const slow=held===31||s.skills?.[n]?.includes(16);
    if(held!==23&&++r.hunger>=(slow?20:10)){
      r.hunger=0;r.belly=Math.max(0,r.belly-1);
    }
    r.regen=(r.regen+1)%6;
    const hurt=damaging(r.fx)||r.fx.seeded;
    tick(r.fx);
    if(!r.belly||hurt&&!r.regen)return Rescue.takeDamage(s,n,!r.belly?1:r.fx.status==="Badly poisoned"?4:2);
    if(!hurt&&!r.regen)r.hp=Math.min(Rescue.leaderStats(s)[0],r.hp+1);
  }
  function round(s,enemy,chain,enemyPP,exp,random=Math.random){
    const r=s.run,n=RescueFriends.leader(s),level=RescueFriends.level(s,n);
    const hero=unit(n,level,r.hp,r.fx,gear(s)),notes=[];
    const skip=chain===null;
    if(skip)chain=[];
    const kind=!chain.length?"attack":chain.length>1||s.link?"linked":"move";
    if(s.link&&chain.length){chain=[...chain,chain[0]];s.link=0;}
    const sequence=skip?[]:chain.length?chain:[null];
    for(const move of sequence){
      if(!enemy.hp||!hero.hp)break;
      const result=hit(hero,enemy,move,r,random);
      exp.record({kind:result.affected&&kind!=="linked"?"self":kind,...result});
      if(result.missed)notes.push("Miss!");
      else if(result.critical)notes.push("Critical hit!");
    }
    if(!hero.hp){Rescue.takeDamage(s,n,r.hp);hero.hp=r.hp;}
    else r.hp=hero.hp;
    if(!enemy.hp||!r.hp)return {notes};
    if((damaging(enemy.fx)||enemy.fx.seeded)&&!r.regen){
      enemy.hp=Math.max(0,enemy.hp-2);
      if(!enemy.hp)return {notes,indirect:true};
    }
    tick(enemy.fx);
    if(blocked(enemy,random))return {notes};
    const targets=[n,...(r.pending||[])],target=targets[(r.counterIndex||0)%targets.length];
    if(targets.length>1)r.counterIndex=(r.counterIndex||0)+1;
    const defender=target===n?hero:unit(target,RescueFriends.level(s,target),r.recruitHP[target],
      (r.allyFx??={})[target]??={});
    const options=Object.keys(enemyPP).filter(m=>enemyPP[m]>0);
    const move=options.length?options[enemy.actions%options.length]:null;
    enemy.actions++;
    if(move)enemyPP[move]--;
    const result=hit(enemy,defender,move,r,random);
    const damage=result.damage?Math.max(1,result.damage-s.training):0;
    if(target===n&&defender.hp>r.hp)r.hp=defender.hp;
    if(target!==n&&defender.hp>r.recruitHP[target])r.recruitHP[target]=defender.hp;
    const outcome=damage?Rescue.takeDamage(s,target,damage):undefined;
    if(!enemy.hp)return {target,damage,result:outcome,notes,indirect:true};
    if(move)notes.push(move+(result.missed?" missed":damage?" -"+damage:""));
    return {target,damage,result:outcome,notes};
  }
  return {unit,baseDamage,beforeVariance,damage,effectiveness,hit,inflict,blocked,cure,turn,round,restoreRun,gear,equip,gearIDs,foodIDs,orbIDs,stock,key,items,eat,orb,projectiles,throwItem};
})();
