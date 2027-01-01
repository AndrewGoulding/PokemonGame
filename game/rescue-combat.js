// Rescue Team combat. The supplied modifier order and timing are exact inputs.
// Attack and defense tables use 8 fractional bits in the supplied B24E ROM.
window.RescueCombat=(()=>{
  "use strict";
  const D=RescueCombatData,{multipliers:mult,items}=D;
  // Rescue Team uses the pre-Gen IV type split. Typeless actions use
  // the physical stat pair. Support routines still bypass damage.
  const category=type=>D.split.Special.includes(type)?"Special":"Physical";
  D.moves.forEach((move,i)=>{
    move.category=category(move.type);
    RescueMoves.info.get(RescueLearnsets.moves[i][0]).category=move.category;
  });
  const moves=new Map(RescueLearnsets.moves.map(([name],i)=>[name,D.moves[i]]));
  // Use the repository's move index only to avoid treating unsupported
  // non-damaging actions as attacks. Power and type come from the rescue ROM.
  const normalize=n=>n.toLowerCase().replace(/[^a-z]/g,"");
  const nonDamage=new Set(Object.keys(MOVES).filter(n=>MOVES[n].cat==="Status").map(normalize));
  const has=(u,name)=>u.abilities.includes(name);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function unit(name,level,hp,fx={},gear=0,s){
    const profile=RescueProgress.stats(name,level,s);
    if(!s&&fx.boosts)for(const key of ["hp","atk","spAtk","def","spDef"])
      profile[key]=Math.min(key==="hp"?999:255,profile[key]+(fx.boosts[key]||0));
    if(s)profile.ginseng=RescueIQ.record(s,name).ginseng?.[name];
    if(s)profile.skills=RescueIQ.active(s,name);
    if(fx.trace)profile.abilities=[fx.trace];
    if(fx.abilities)profile.abilities=fx.abilities;
    if(fx.color)profile.types=[fx.color];
    return {...profile,name,level,fx,gear:gear||(!s&&fx.held)||0,actions:0,max:profile.hp,hp:hp??profile.hp};
  }
  function effectiveness(type,types){
    return types.reduce((scale,t)=>{
      // Steel still resisted Ghost and Dark in generation III.
      const v=t==="Steel"&&["Ghost","Dark"].includes(type)?0.5:TYPE_CHART[type]?.[t]??1;
      return scale*(v===0?mult.immune_or_little_effect:v<1?mult.not_very_effective:v>1?mult.super_effective:1);
    },1);
  }
  // B24E 080F504C and 080F50A0, neutral at index ten.
  const attackStages=[64,69,74,79,84,89,102,115,128,179,256,332,384,409,422,435,448,460,473,486,512];
  const defenseStages=[64,69,74,79,84,89,102,140,179,222,256,332,384,409,422,435,448,460,473,486,512];
  const staged=(stat,table,delta)=>Math.trunc(stat*table[clamp(10+(delta||0),0,20)]/256);
  // B24E 0806ABAC checks independent bytes at A8, AC, B0 and BC.
  // Keep the first condition in the original save fields. Other slots carry
  // their own turn counts, including zero for untimed ailments.
  const ongoing=["Burned","Poisoned","Badly poisoned"];
  const major=[...ongoing,"Paralyzed"];
  const groups=[["Sleep"],major,["Frozen","Petrified"],["Cringing","Confused","Terrified","Infatuated"]];
  const ailments=groups.flat();
  const groupOf=name=>groups.find(g=>g.includes(name));
  const afflicted=(fx,name)=>fx?.status===name||!!fx?.extra&&Object.hasOwn(fx.extra,name);
  const statuses=fx=>fx?.status?[fx.status,...Object.keys(fx.extra||{})]:[];
  const turns=(fx,name)=>fx.status===name?fx.sleep:fx.extra?.[name];
  function setTurns(fx,name,n){
    if(fx.status!==name)(fx.extra??={})[name]=n;
    else if(n)fx.sleep=n;
    else delete fx.sleep;
  }
  function addStatus(fx,name,n){
    fx.status??=name;
    setTurns(fx,name,n);
  }
  // 08070A58 is shared by Guts, Marvel Scale and Shed Skin. Ingrain
  // (movement slot 5) and beneficial screens are not status problems.
  const negative=["yawn","bound","wrapped","constricted","paused","cower","taunt","encore",
    "curse","decoy","seeded","whiff","blind","silence","perish","identified"];
  const impaired=fx=>!!(fx.status||negative.some(k=>fx[k])||fx.sealed?.length);
  function cure(fx,name){
    if(!name){
      delete fx.extra;delete fx.status;delete fx.sleep;
      delete fx.ailmentClock;delete fx.nightmare;delete fx.sealed;
      for(const key of negative)delete fx[key];
      for(const key of ["constrictedClock","wrappedClock","curseClock","seededClock"])delete fx[key];
      return;
    }
    if(!afflicted(fx,name))return;
    if(name==="Sleep")delete fx.nightmare;
    if(major.includes(name))delete fx.ailmentClock;
    if(fx.status===name){
      delete fx.status;delete fx.sleep;
      if(!fx.extra)return;
      const next=Object.keys(fx.extra)[0];
      addStatus(fx,next,fx.extra[next]);
      delete fx.extra[next];
    }else delete fx.extra[name];
    if(!Object.keys(fx.extra).length)delete fx.extra;
  }
  const stages=["atk","def","spAtk","spDef","accuracy","evasion","speed"];
  // Each row shares one B24E status byte. A new effect replaces
  // only that class, leaving other conditions and clocks intact.
  const classes=[
    ["reflect","safeguard","screen","counter","coat","wish","protect","mirror","endure","reflectMoves","conversion","mist"],
    ["curse","decoy","snatch"],["seeded","destiny"],["sure","whiff","focus"],
    ["charge","rage","bide","charging"]
  ];
  function setEffect(fx,key,value){
    const group=classes.find(row=>row.includes(key));
    if(group)for(const k of group){
      delete fx[k];delete fx[k+"Clock"];
      if(k==="decoy")delete fx.decoySide;
      if(k==="bide")delete fx.bideDamage;
    }
    fx[key]=value;
  }
  function snatch(u,list,turns){
    for(const v of list||[])delete v.fx.snatch;
    setEffect(u.fx,"snatch",turns);
  }
  function storeBide(u,damage){
    if(u.fx.bide)u.fx.bideDamage=Math.min(999,(u.fx.bideDamage||0)+damage);
  }
  const timers=["constricted","wrapping","cower","reflectMoves","conversion","blind","invisible","mobile","decoy","reflect","screen","safeguard","protect","seeded","coat","snatch","taunt","encore",
    "yawn","perish","paused","bound","rooted","wrapped","sleepless","endure","counter","mirror","mist",
    "focus","whiff","wish","truant","silence","sure","charge","speedTurns","identified","destiny","rage","curse"];
  const charging=name=>name!=="Charge"&&moves.get(name)?.target===0x74;
  const airborne=["Sky Uppercut","Twister","Gust","Thunder"];
  const counters={Fly:airborne,Bounce:airborne,Dig:["Earthquake","Magnitude"],Dive:["Whirlpool","Surf"]};
  // B24E 080F51A4. Quarter thresholds are inclusive. Preserve the 24.8 fractions.
  function moveMultiplier(a,b,name,weather,strike=0){
    const band=a.hp*4<=a.max?0:a.hp*2<=a.max?1:a.hp*4<=a.max*3?2:3;
    switch(name){
      case "Rollout":case "Ice Ball":return 1+strike/2;
      case "Triple Kick":return 1+strike;
      case "Flail":case "Reversal":return [8,4,2,1][band];
      case "Water Spout":case "Eruption":return [25,51,128,256][band]/256;
      case "Facade":return major.some(n=>afflicted(a.fx,n))?2:1;
      case "Smellingsalt":return afflicted(b.fx,"Paralyzed")?2:1;
      case "Solarbeam":return ["rain","sand","hail"].includes(weather)?1:2;
      case "Gust":case "Twister":return ["Fly","Bounce"].includes(b.fx.charging)?2:1;
      case "Earthquake":return b.fx.charging==="Dig"?2:1;
      case "Surf":case "Whirlpool":return b.fx.charging==="Dive"?2:1;
      default:return charging(name)?2:1;
    }
  }
  function restore(raw={}){
    const fx={};
    if(ailments.includes(raw?.status)){
      fx.status=raw.status;
      if(raw.sleep>0)fx.sleep=raw.sleep===127?127:clamp(raw.sleep|0,1,99);
    }
    for(const name of Object.keys(raw?.extra||{})){
      if(!ailments.includes(name)||!Number.isInteger(raw.extra[name])||groupOf(name).some(n=>afflicted(fx,n)))continue;
      const n=raw.extra[name];
      if(ongoing.includes(name)?n===0:n>0&&(n<=99||n===127))addStatus(fx,name,n);
    }
    for(const k of stages)if(raw?.[k])fx[k]=clamp(raw[k]|0,-10,10);
    for(const k of timers)if(raw?.[k]>0)setEffect(fx,k,k==="mobile"&&raw[k]===127?127:clamp(raw[k]|0,1,99));
    if(raw?.flash>0)fx.flash=clamp(raw.flash|0,1,2);
    if(raw?.speedBoostFrames>0)fx.speedBoostFrames=clamp(raw.speedBoostFrames|0,0,249);
    if(raw?.speedBoost>0)fx.speedBoost=clamp(raw.speedBoost|0,1,3);
    if(fx.decoy&&[0,1].includes(raw.decoySide))fx.decoySide=raw.decoySide;
    if(raw?.stockpile>0)fx.stockpile=clamp(raw.stockpile|0,1,3);
    if(Array.isArray(raw?.sealed))fx.sealed=raw.sealed.filter(n=>moves.has(n)).slice(0,4);
    if(moves.has(raw?.disabled))fx.disabled=raw.disabled;
    if(Array.isArray(raw?.abilities)&&raw.abilities.length&&raw.abilities.every(a=>D.abilities.includes(a)))fx.abilities=raw.abilities.slice(0,2);
    for(const k of ["form","transfer"])if(Object.hasOwn(RescueGrowth,raw?.[k]))fx[k]=raw[k];
    if(Number.isInteger(raw?.warpTurns)&&raw.warpTurns>0&&raw.warpTurns<=19)fx.warpTurns=raw.warpTurns;
    if(raw?.eyedrops===127)fx.eyedrops=127;
    if(RescueItems.catalog.includes(raw?.held)){
      fx.held=raw.held;fx.quantity=clamp(raw.quantity|0,1,RescueBag.stack(raw.held));
    }
    for(const k of ["ailmentClock","constrictedClock","wrappedClock","rootedClock","curseClock","seededClock","fraction"])
      if(Number.isInteger(raw?.[k]))fx[k]=clamp(raw[k],0,k==="fraction"?199:20);
    if(raw?.wakingDamage===8)fx.wakingDamage=8;
    if(raw?.nightmare&&afflicted(fx,"Sleep"))fx.nightmare=1;
    if([222,223].includes(raw?.toss))fx.toss=raw.toss;
    if(raw?.hungry)fx.hungry=true;
    if(Number.isInteger(raw?.itemLevel))fx.itemLevel=clamp(raw.itemLevel,1,100);
    for(const key of ["hp","atk","spAtk","def","spDef"])if(Number.isInteger(raw?.boosts?.[key]))
      (fx.boosts??={})[key]=clamp(raw.boosts[key],0,key==="hp"?999:255);
    if(raw?.grudge)fx.grudge=1;
    if(moves.has(raw?.last))fx.last=raw.last;
    if(charging(raw?.charging))setEffect(fx,"charging",raw.charging);
    if(raw?.bide>0){
      setEffect(fx,"bide",clamp(raw.bide|0,1,5));
      fx.bideDamage=clamp(raw.bideDamage|0,0,999);
    }
    if(D.split.Physical.includes(raw?.color)||D.split.Special.includes(raw?.color))fx.color=raw.color;
    if(D.abilities.includes(raw?.trace))fx.trace=raw.trace;
    return fx;
  }
  const durations={Frozen:[3,5],Paralyzed:[1,2],Confused:[6,12],Sleep:[3,7],Infatuated:[4,6]};
  function immune(u,status){
    if(status==="Burned"&&(u.types.includes("Fire")||has(u,"Water Veil")))return true;
    if(["Poisoned","Badly poisoned"].includes(status)){
      if(u.types.some(t=>t==="Poison"||t==="Steel")||has(u,"Immunity")||u.gear===20)return true;
    }
    if(status==="Paralyzed"&&has(u,"Limber")||status==="Frozen"&&has(u,"Magma Armor")||
       status==="Confused"&&(has(u,"Own Tempo")||u.gear===18)||status==="Cringing"&&has(u,"Inner Focus")||
       status==="Infatuated"&&has(u,"Oblivious")||status==="Sleep"&&(u.fx.sleepless||has(u,"Insomnia")||has(u,"Vital Spirit")||u.gear===21))return true;
    return false;
  }
  // Ability changes can remove one condition without clearing other slots.
  function reconcile(u){
    for(const name of statuses(u.fx))if(immune(u,name))cure(u.fx,name);
    if(has(u,"Insomnia")||has(u,"Vital Spirit"))delete u.fx.yawn;
  }
  function duration(u,status,n,rolled=true){
    if(n===127)return n;
    if(u.skills?.includes(18))n=Math.max(1,rolled?Math.floor(n/2):Math.ceil(n/2));
    if(has(u,"Natural Cure"))n=Math.min(n,5);
    if(status==="Sleep"&&has(u,"Early Bird"))n=Math.max(1,Math.floor(n/2));
    return n;
  }
  function inflict(u,status,source,roll,list){
    if(status==="Sleep"&&source&&u.skills?.includes(17))return false;
    if(u.fx.safeguard||!ailments.includes(status)||immune(u,status)||afflicted(u.fx,status))return false;
    const group=groupOf(status),prior=group.find(n=>afflicted(u.fx,n));
    if(prior){
      if(status==="Poisoned"&&prior==="Badly poisoned")return false;
      cure(u.fx,prior);
    }
    let n=0;
    if(!ongoing.includes(status)){
      n=status==="Cringing"?1:3;
      if(roll&&durations[status]){
        const [lo,hi]=durations[status];
        n=lo+roll(hi-lo);
      }
      n=duration(u,status,n,!!roll);
    }
    if(status==="Sleep")delete u.fx.yawn;
    addStatus(u.fx,status,n);
    // 0807634A and the poison/paralysis handlers scan eight neighbors.
    // The recursive application cannot trigger another Synchronize.
    if(source&&group===major&&has(u,"Synchronize")){
      for(const v of list||[source]){
        if(v===u||!v.hp||u.side!=null&&v.side===u.side)continue;
        if(Math.max(Math.abs(v.x-u.x),Math.abs(v.y-u.y))>1)continue;
        inflict(v,status,undefined,roll);
      }
    }
    return true;
  }
  function blocked(u,random=RescueRng.stream(u),ai=false){
    const f=u.fx;
    let stop=!!(f.bide||f.wrapped||f.paused||f.truant);
    const confused=afflicted(f,"Confused");
    for(const name of statuses(f)){
      if(["Sleep","Frozen","Cringing","Paralyzed","Infatuated","Petrified"].includes(name)||!ai&&name==="Terrified")stop=true;
      const n=turns(f,name);
      if(!n||n===127)continue;
      if(n>1)setTurns(f,name,n-1);
      else{
        if(name==="Sleep"&&f.nightmare)f.wakingDamage=8;
        cure(f,name);
      }
    }
    return stop||!ai&&confused&&random()<0.25;
  }
  function allowed(fx,name){
    const move=moves.get(name||"attack");
    return !!move&&(!name||fx.disabled!==name&&!fx.sealed?.includes(name))&&(!fx.taunt||move.ignoresTaunt)&&(!fx.silence||!move.mouth)&&
      (!fx.encore||!fx.last||fx.last===name)&&(!fx.charging||fx.charging===name);
  }
  function inRange(move,{dx=1,dy=0,sameRoom=true,obstructed=false}={}){
    const distance=Math.max(Math.abs(dx),Math.abs(dy));
    // Low nibble identifies eligible actors, high nibble selects the footprint.
    switch((move.target>>4)&15){
      case 3:return sameRoom;
      case 6:case 7:return true;
      case 4:case 5:return !obstructed&&distance>0&&distance<=((move.target&0xf0)===0x40?2:10)&&
        (!dx||!dy||Math.abs(dx)===Math.abs(dy));
      default:return distance===1;
    }
  }
  function change(u,k,n){
    if(n<0&&(u.gear===11||u.fx.mist||has(u,"Clear Body")||has(u,"White Smoke")||k==="atk"&&has(u,"Hyper Cutter")||
       k==="accuracy"&&has(u,"Keen Eye")))return false;
    const old=u.fx[k]||0;
    u.fx[k]=clamp(old+n,-10,10);
    if(!u.fx[k])delete u.fx[k];
    if(k==="speed")u.fx.speedTurns=6;
    return old!==(u.fx[k]||0);
  }
  const changes={
    Growl:["atk",-1],Charm:["atk",-2],Leer:["def",-1],"Tail Whip":["def",-1],Screech:["def",-2],
    "Sand-Attack":["accuracy",-1],Kinesis:["accuracy",-1],Flash:["accuracy",-1],"Sweet Scent":["evasion",-1],
    "Fake Tears":["spDef",-2],"Metal Sound":["spDef",-2],Harden:["def",1],"Defense Curl":["def",1],
    Withdraw:["def",1],"Iron Defense":["def",2],"Double Team":["evasion",1],Minimize:["evasion",1],
    Sharpen:["atk",1],Meditate:["atk",1],"Tail Glow":["spAtk",2],"Acid Armor":["def",2],Barrier:["def",2],
    Featherdance:["atk",-2],"String Shot":["speed",-1],"Scary Face":["speed",-1],"Cotton Spore":["speed",-2],Agility:["speed",1],
    Howl:["atk",1],"Swords Dance":["atk",2],Growth:["spAtk",1],Amnesia:["spDef",2]
  };
  const conditions={"Thunder Wave":"Paralyzed","Stun Spore":"Paralyzed",Glare:"Paralyzed",
    "Will-O-Wisp":"Burned",Poisonpowder:"Poisoned","Poison Gas":"Poisoned",Toxic:"Badly poisoned",
    "Sleep Powder":"Sleep",Spore:"Sleep",Sing:"Sleep",Hypnosis:"Sleep","Lovely Kiss":"Sleep",
    Disable:"Paralyzed",Grasswhistle:"Sleep","Sweet Kiss":"Confused",Swagger:"Confused",Flatter:"Confused","Teeter Dance":"Confused",
    Attract:"Infatuated","Confuse Ray":"Confused",Supersonic:"Confused"};
  const secondary={Ember:"Burned",Flamethrower:"Burned","Fire Punch":"Burned",Thunderbolt:"Paralyzed",
    Thundershock:"Paralyzed","Body Slam":"Paralyzed","Poison Sting":"Poisoned",Bite:"Cringing",
    "Ice Beam":"Frozen",Blizzard:"Frozen",Confusion:"Confused"};
  const screens={Reflect:"reflect","Light Screen":"screen",Safeguard:"safeguard",Protect:"protect",Detect:"protect"};
  const weather={"Rain Dance":"rain","Sunny Day":"sun",Hail:"hail",Sandstorm:"sand"};
  const healing=["Recover","Softboiled","Slack Off","Milk Drink","Morning Sun","Moonlight","Synthesis","Rest"];
  const wards={"Magic Coat":"coat",Snatch:"snatch",Endure:"endure",Counter:"counter","Mirror Coat":"mirror",
    Mist:"mist","Focus Energy":"focus",Ingrain:"rooted",Charge:"charge","Mind Reader":"sure","Lock-On":"sure",
    Rage:"rage","Destiny Bond":"destiny"};
  const wardTurns={coat:[10,2],snatch:[3,2],endure:[3,2],counter:[6,6],mirror:[10,2],mist:[10,4],
    focus:[2,2],rooted:[15,15],sure:[10,2],rage:[4,6],destiny:[10,0]};
  const locks={Taunt:"taunt",Encore:"encore","Spider Web":"bound","Mean Look":"bound",Block:"bound",
    Smokescreen:"whiff",Yawn:"yawn","Perish Song":"perish",Foresight:"identified","Odor Sleuth":"identified"};
  function support(a,b,name,field,roll=n=>RescueRng.int(field,n),ctx){
    const extra=RescueEffects.support(a,b,name,field,roll,ctx);
    if(extra!==undefined)return extra;
    const entry=changes[name];
    if(entry)return change(entry[1]>0?a:b,...entry);
    if(wards[name]){
      const [min,width]=wardTurns[wards[name]]||[5,0];
      // Timed effects count down on the user's activation turn too.
      const turns=min+(width?roll(width):0)+1;
      if(name==="Snatch")snatch(a,ctx?.list,turns);
      else setEffect(a.fx,wards[name],turns);
      return true;
    }
    if(name==="Torment"||name==="Spite"){
      if(!b.fx.last)return false;
      if(name==="Torment")b.fx.disabled=b.fx.last;
      else if(b.emptyPP)b.emptyPP(b.fx.last);
      else return false;
      return true;
    }
    if(name==="Bide"){
      setEffect(a.fx,"bide",4+roll(2));a.fx.bideDamage=0;
      return true;
    }
    if(name==="Stockpile"){
      if(a.fx.stockpile===3)return false;
      a.fx.stockpile=(a.fx.stockpile||0)+1;return true;
    }
    if(name==="Swallow"){
      if(!a.fx.stockpile)return false;
      a.hp=Math.min(a.max,a.hp+[0,20,40,80][a.fx.stockpile]);delete a.fx.stockpile;return true;
    }
    if(name==="Belly Drum"){
      if(a.leader&&field.belly<=1)return false;
      if(a.leader)field.belly=1;
      a.fx.atk=6;return true;
    }
    if(name==="Curse"){
      if(a.types.includes("Ghost"))setEffect(b.fx,"curse",4+roll(2));
      else {change(a,"atk",1);change(a,"def",1);change(a,"speed",-1);}
      return true;
    }
    if(name==="Psych Up"){
      for(const k of [...stages,"speedBoost","speedTurns"])if(b.fx[k])a.fx[k]=b.fx[k];else delete a.fx[k];
      return true;
    }
    if(name==="Memento"){
      change(b,"atk",-2);change(b,"spAtk",-2);a.hp=1;return true;
    }
    if(locks[name]){
      if(locks[name]==="identified"&&b.fx.evasion>0)delete b.fx.evasion;
      if(name==="Encore"&&!b.fx.last)return false;
      setEffect(b.fx,locks[name],name==="Yawn"?2:name==="Perish Song"?3:5);
      return true;
    }
    if(name==="Wrap"){a.fx.wrapping=a.fx.wrapped=b.fx.wrapped=2+roll(3);return true;}
    if(name==="Uproar"){cure(a.fx,"Sleep");delete a.fx.yawn;a.fx.sleepless=5;return true;}
    if(name==="Wish"){setEffect(a.fx,"wish",11+roll(2));return true;}
    if(name==="Tickle"){change(b,"atk",-1);change(b,"def",-1);return true;}
    if(name==="Pain Split"){
      const avg=Math.floor((a.hp+b.hp)/2);
      a.hp=Math.min(a.max,avg);b.hp=Math.min(b.max,avg);return true;
    }
    if(name==="Swagger"||name==="Flatter")change(b,name==="Swagger"?"atk":"spAtk",2);
    if(conditions[name])return inflict(b,conditions[name],a,roll,ctx?.list);
    if(screens[name])setEffect(a.fx,screens[name],screens[name]==="protect"?3+roll(4):name==="Safeguard"?16+roll(5):11+roll(2));
    else if(weather[name])RescueEffects.cast(field,weather[name]);
    else if(name==="Leech Seed"){
      if(b.types.includes("Grass"))return false;
      setEffect(b.fx,"seeded",11+roll(2));
    }else if(healing.includes(name)){
      a.hp=Math.min(a.max,a.hp+(["Synthesis","Moonlight","Morning Sun"].includes(name)?RescueEffects.healing(a,field):Math.ceil(a.max/2)));
      if(name==="Rest"){cure(a.fx);inflict(a,"Sleep");}
    }else if(["Refresh","Heal Bell","Aromatherapy"].includes(name))cure(a.fx);
    else if(name==="Calm Mind"||name==="Bulk Up"||name==="Cosmic Power"||name==="Dragon Dance"){
      const stats=name==="Dragon Dance"?["atk","speed"]:name==="Calm Mind"?["spAtk","spDef"]:name==="Bulk Up"?["atk","def"]:["def","spDef"];
      for(const k of stats)a.fx[k]=Math.min(6,(a.fx[k]||0)+1);
    }else if(name==="Haze"){
      for(const k of [...stages,"speedBoost","speedTurns"]){delete a.fx[k];delete b.fx[k];}
    }else if(name&&nonDamage.has(normalize(name)))return false;
    else return;
    return true;
  }
  // B24E CalcDamage uses signed 48.16. Split the integer part off so
  // even squaring a boosted attack stays within JS's exact integer range.
  const one=0x10000;
  function mul(x,y){
    const hi=Math.floor(x/one);
    return hi*y+Math.floor(((x-hi*one)*y+0x8000)/one);
  }
  function baseFixed(attack,defense,level,wildAttack){
    const bonus=wildAttack==null?level*0xaaaa:Math.round(wildAttack*one/3);
    const x=(attack-defense)*8192+bonus;
    return clamp(mul(mul(x,x),0xccc)+2*x+(10-defense)*one,one,999*one);
  }
  function baseDamage(attack,power,defense,level,wildAttack){
    return baseFixed(clamp(attack+power,0,999),defense,level,wildAttack)/one;
  }
  const form=(u,defending)=>u.name==="Deoxys S"?-2:
    (u.name==="Deoxys A"?2:u.name==="Deoxys D"?-2:0)*(defending?-1:1);
  function matchup(type,b){
    let scale=one,advantage=0;
    for(const t of b.types){
      if(t==="Ghost"&&b.fx.identified&&(type==="Normal"||type==="Fighting"))continue;
      const v=effectiveness(type,[t]);
      // The numeric multiplier and the combined effectiveness category
      // are separate. A resistance paired with a weakness is neutral.
      if(v<1){scale=mul(scale,v===0.5?0x8000:0xe666);advantage-=v===0.5?2:1;}
      if(v>1){scale=mul(scale,0x18000);advantage++;}
    }
    return {scale,advantage,superEffective:advantage>0};
  }
  function modifiedFixed(a,b,move,critical,weather){
    const type=move.type,special=(move.category??category(type))==="Special",off=special?"spAtk":"atk",def=special?"spDef":"def";
    const atkStage=(a.fx[off]||0)+form(a,false)+(type==="Fire"?Math.min(2,a.fx.flash||0):0);
    const defStage=(b.fx[def]||0)+form(b,true)+Number(!special&&b.fx.charging==="Skull Bash");
    const attack=staged(a[off]+move.power,attackStages,atkStage)+(a.gear===(special?33:19)?12:a.gear===43?8:0);
    let defense=staged(b[def],defenseStages,defStage)+(b.gear===(special?34:30)?8:0);
    let num=has(a,"Guts")&&impaired(a.fx)?2:1,den=1;
    if(special&&a.partnerPower){num*=3;den*=2;}
    if(!special){
      if(has(a,"Hustle")){num*=3;den*=2;}
      if(move.powerBoost){num*=3;den*=2;}
      if(has(b,"Intimidate")){num*=4;den*=5;}
      if(has(b,"Marvel Scale")&&impaired(b.fx))defense=Math.trunc(defense*3/2);
    }
    const boost=v=>Math.trunc(v*num/den);
    const base=baseFixed(boost(clamp(attack,0,999)),defense,a.level,a.side?boost(a[off]):undefined);
    let {scale}=matchup(type,b);
    if(has(b,"Thick Fat")&&["Ice","Fire"].includes(type))scale=mul(scale,0x8000);
    if(a.hp*4<=a.max&&has(a,({Fire:"Blaze",Water:"Torrent",Grass:"Overgrow",Bug:"Swarm"})[type]))scale*=2;
    if(a.types.includes(type))scale=mul(scale,0x18000);
    if(a.gear===45||[a,b].some(u=>has(u,"Cloud Nine")||has(u,"Air Lock")))weather=undefined;
    if((weather==="sun"||weather==="rain")&&(type==="Fire"||type==="Water"))
      scale=mul(scale,(type==="Fire")===(weather==="sun")?0x18000:0x8000);
    if(weather==="cloudy"&&type!=="Normal")scale=mul(scale,0xc000);
    if(move.sport||weather==="fog"&&type==="Electric")scale=mul(scale,0x8000);
    if(a.fx.charge&&type==="Electric")scale*=2;
    if(b.fx[special?"screen":"reflect"])scale=mul(scale,0x8000);
    if(critical)scale=mul(scale,0x18000);
    const factor=move===moves.get("attack")||move.regular?0x8000:move.weatherBoost?2*one:(move.multiplier??1)*one;
    return mul(mul(base,scale),factor);
  }
  function beforeVariance(...args){return modifiedFixed(...args)/one;}
  function damage(a,b,move,critical,weather,variance){
    return Math.round(mul(modifiedFixed(a,b,move,critical,weather),Math.round(variance*one))/one);
  }
  const addedStats={
    "Iron Tail":"def","Crush Claw":"def",Acid:"def",Crunch:"spDef",Psychic:"spDef",
    "Shadow Ball":"spDef","Luster Purge":"spDef","Mist Ball":"spAtk","Aurora Beam":"atk",
    Octazooka:"accuracy","Muddy Water":"accuracy","Mud-Slap":"accuracy",Bubble:"speed",Constrict:"speed",
    "Rock Tomb":"speed","Icy Wind":"speed",Bubblebeam:"speed","Mud Shot":"speed"
  };
  for(const [status,names] of Object.entries({
    Burned:["Flame Wheel","Sacred Fire","Fire Blast","Heat Wave","Blaze Kick"],
    Paralyzed:["Thunder","Thunderpunch","Zap Cannon","Lick","Spark","Bounce","Dragonbreath","Volt Tackle"],
    Frozen:["Ice Punch","Powder Snow"],Poisoned:["Smog","Sludge","Sludge Bomb","Poison Tail","Twineedle"],
    "Badly poisoned":["Poison Fang"],Confused:["Psybeam","Signal Beam","Dynamicpunch","Dizzy Punch","Water Pulse"],
    Cringing:["Snore","Rock Slide","Astonish","Extrasensory","Headbutt","Twister","Needle Arm","Fake Out","Hyper Fang",
      "Stomp","Bone Club","Rolling Kick","Waterfall","Sky Attack"]
  }))for(const n of names)secondary[n]=status;
  const ohko=["Fissure","Sheer Cold","Horn Drill","Guillotine"];
  const sound=["Growl","Hyper Voice","Roar","Perish Song","Snore","Supersonic","Uproar","Grasswhistle","Sing","Screech","Metal Sound","Heal Bell"];
  const secondaryChance={"Iron Tail":30,"Poison Sting":18,"Shadow Ball":20,Smog:40,Twineedle:20,"Poison Fang":30,
    "Metal Claw":10,"Meteor Mash":20,"Steel Wing":10,"Mist Ball":50,"Crush Claw":50,
    "Luster Purge":50,"Sacred Fire":50,Lick:15,Thunder:20,Twister:15,Bite:20,Headbutt:25,"Fake Out":35,
    "Sky Attack":25,"Rock Slide":30,"Dizzy Punch":30,"Tri Attack":20,"Muddy Water":40,Octazooka:60,
    "Aurora Beam":60,Snore:30,Bounce:30};
  function afterHit(a,b,name,move,random,list){
    if(["Hyper Beam","Frenzy Plant","Blast Burn","Hydro Cannon"].includes(name))a.fx.paused=2;
    if(name==="Superpower"){change(a,"atk",-1);change(a,"def",-1);}
    if(name==="Psycho Boost")change(a,"spAtk",-2);
    if(move.type==="Electric")delete a.fx.charge;
    if(b.fx.rage)change(b,"atk",1);
    const chance=secondaryChance[name]??10;
    const proc=()=>random()*100<chance*(has(a,"Serene Grace")?2:1);
    if(["Meteor Mash","Metal Claw","Steel Wing"].includes(name)&&proc())change(a,name==="Steel Wing"?"def":"atk",1);
    if(["Silver Wind","Ancientpower"].includes(name)&&proc())for(const k of ["atk","def","spAtk","spDef","speed"])change(a,k,1);
    if(b.hp&&!has(b,"Shield Dust")){
      if(secondary[name]&&(["Zap Cannon","Dynamicpunch"].includes(name)||proc()))inflict(b,secondary[name],a,undefined,list);
      if(name==="Tri Attack"&&proc())inflict(b,["Frozen","Burned","Paralyzed"][Math.floor(random()*3)],a,undefined,list);
      if(addedStats[name]&&(["Rock Tomb","Icy Wind","Mud-Slap","Mud Shot"].includes(name)||proc()))change(b,addedStats[name],-1);
      if(["Clamp","Bind","Whirlpool","Fire Spin","Sand Tomb"].includes(name)&&proc())b.fx.constricted=b.fx.bound=3+Math.floor(random()*3);
    }
    if(b.hp&&has(b,"Color Change")&&move.type!=="None")b.types=[b.fx.color=move.type];
    if(b.hp&&has(b,"Trace")&&a.abilities.length){
      delete b.fx.abilities;
      b.abilities=[b.fx.trace=a.abilities[0]];
      reconcile(b);
    }
    if(has(b,"Rough Skin"))a.hp=Math.max(0,a.hp-Math.max(1,Math.floor(a.max/8)));
  }
  // The defender's contact hooks run before the move's secondary effect.
  function contact(a,b,physical,roll,position,list){
    const dx=position?.dx??(a.x-b.x),dy=position?.dy??(a.y-b.y);
    if(a===b||!a.hp||!b.hp||Math.max(Math.abs(dx),Math.abs(dy))>1)return;
    const active=ability=>has(b,ability)&&roll(100)<12;
    if(!a.types.includes("Flying")&&!has(a,"Levitate")&&active("Arena Trap"))a.fx.bound=4;
    if(active("Shadow Tag"))a.fx.bound=4;
    if(a.types.includes("Steel")&&active("Magnet Pull"))a.fx.bound=4;
    if(physical&&active("Static"))inflict(a,"Paralyzed",b,undefined,list);
    if(active("Poison Point"))inflict(a,"Poisoned",b,undefined,list);
    if(physical&&active("Effect Spore"))inflict(a,["Poisoned","Paralyzed","Sleep"][roll(3)],b,undefined,list);
    if(active("Flame Body"))inflict(a,"Burned",b,undefined,list);
    if(physical&&active("Cute Charm"))inflict(a,"Infatuated",b,undefined,list);
    if(active("Stench"))inflict(a,"Terrified",b,undefined,list);
  }
  // Two signed fixed-point truncations in AccuracyCalc, tables at 080F50F4.
  const accuracyStages=[84,89,94,102,110,115,140,153,179,204,256,320,384,409,422,435,448,460,473,486,512];
  const evasionStages=[512,486,473,460,448,435,422,409,384,345,256,204,179,153,128,102,89,76,64,51,38];
  function accuracyFor(a,b,field,base,name,special=false,climate){
    if(a.fx.whiff)return 0;
    if(base>100||name==="Thunder"&&climate==="rain")return 101;
    const aim=(a.fx.accuracy||0)+(has(a,"Compoundeyes")?2:0)-(name==="Thunder"&&climate==="sun"?2:0);
    const dodge=(b.fx.identified?0:b.fx.evasion||0)+(has(b,"Sand Veil")&&RescueEffects.sky(b,field)==="sand"?2:0)+(has(a,"Hustle")&&!special?2:0);
    const adjusted=base-(b.gear===35?30:0)-(b.skills?.includes(5)?30:0);
    return Math.trunc(Math.trunc(adjusted*accuracyStages[clamp(10+aim,0,20)]/256)*evasionStages[clamp(10+dodge,0,20)]/256);
  }
  function hit(a,b,name,field={},random=RescueRng.stream(field),position,ctx){
    const regular=!name;
    let move=moves.get(name||"attack");
    if(name==="Weather Ball"){
      const type=({sun:"Fire",sand:"Rock",rain:"Water",hail:"Ice",fog:"Water",snow:"Ice"})[RescueEffects.sky(a,field)]||"Normal";
      move={...move,type,category:category(type),weatherBoost:type!=="Normal"};
    }
    if(a.ginseng?.[name])move={...move,power:move.power+a.ginseng[name]};
    if(field.mudSport&&move?.type==="Electric"||field.waterSport&&move?.type==="Fire")move={...move,sport:true};
    const out={damage:0,affected:false,missed:false,hits:0,critical:false};
    if(!allowed(a.fx,name)||!inRange(move,position))return {...out,blocked:true};
    const type=move.type,special=(move.category??category(type))==="Special";
    if(name==="Snore"&&!afflicted(a.fx,"Sleep"))return out;
    if(name&&!ctx?.bideRelease)a.fx.last=name;
    const clear=[a,b].some(u=>has(u,"Cloud Nine")||has(u,"Air Lock"));
    const climate=clear?undefined:RescueEffects.sky(a,field);
    if(charging(name)){
      if(!a.fx.charging&&!(name==="Solarbeam"&&climate==="sun")){setEffect(a.fx,"charging",name);return {...out,charging:true};}
      delete a.fx.charging;
    }
    if(!regular&&has(a,"Truant"))a.fx.truant=2;
    if(name==="Dream Eater"&&!afflicted(b.fx,"Sleep")||name==="Spit Up"&&!a.fx.stockpile)return out;
    if(sound.includes(name)&&has(b,"Soundproof"))return out;
    if(["Explosion","Selfdestruct"].includes(name)&&(has(a,"Damp")||has(b,"Damp")))return out;
    const diverted=ctx?.lightningrod===b;
    const hostile=[0,2,4,5].includes(move.target&15);
    const stolen=move.snatch&&a!==b&&(ctx?.snatcher===b||b.fx.snatch);
    // 08055988 requires adjacency and a legal attack back through the corner.
    const reflects=move.coat&&b.fx.coat||name&&hostile&&b.fx.reflectMoves;
    if(!diverted&&a!==b&&reflects&&(position?
       Math.max(Math.abs(position.dx),Math.abs(position.dy))===1&&!position.obstructed:
       !ctx?.f||RescueAI.geometry(ctx.f,ctx.list,b,a,moves.get("attack")))){
      b=a;
      out.intercepted=out.returned=true;
    }
    if(stolen)out.intercepted=true;
    const exceptions=counters[b.fx.charging];
    if(a!==b&&exceptions&&!exceptions.includes(name)&&move.target!==0x73)
      return {...out,missed:true};
    const multiplier=moveMultiplier(a,b,name,climate);
    if(multiplier!==1)move={...move,multiplier};
    for(const actor of [a,b])if(has(actor,"Forecast"))actor.types=[({sun:"Fire",rain:"Water",hail:"Ice"})[climate]||"Normal"];
    const sure=move.sure||!!a.fx.sure||regular&&a.skills?.includes(4);
    const accuracy=base=>accuracyFor(a,b,field,base,name,special,climate);
    const roll=random.int??(n=>Math.floor(random()*n));
    const fixed=ctx?.bideRelease||ohko.includes(name)||["Seismic Toss","Night Shade","Sonicboom","Dragon Rage","Super Fang","Vacuum-Cut","Vacuum Cut","Magnitude"].includes(name);
    const advantage=a.skills?.includes(1)&&matchup(type,b).superEffective;
    const repetitions=move.strikes||(/two to five/i.test(move.description)?2+roll(4):1);
    const stopOnMiss=["Rollout","Ice Ball","Triple Kick"].includes(name);
    if(!diverted&&hostile&&b.fx.protect)return out;
    for(let i=0;i<repetitions&&a.hp&&b.hp;i++){
      // AccuracyCalc draws even on a guaranteed hit (0x56b58).
      const first=roll(100);
      if(diverted)return {...out,missed:true};
      if(!sure&&a!==b&&first>=accuracy(move.first)){
        if(stopOnMiss)break;
        continue;
      }
      if(a!==b&&afflicted(b.fx,"Sleep"))out.sleepTarget=true;
      const effect=ctx?.bideRelease?undefined:support(stolen?b:a,b,name,field,roll,ctx);
      if(effect!==undefined)return {...out,affected:effect};
      let critical=false,amount=0;
      if(!fixed){
        if(regular&&has(b,"Wonder Guard")||!a.leader&&a.fx.hungry)amount=1;
        else{
          // CalcDamage draws for power regardless of ability. Armor bypasses
          // the critical draw, but zero critical odds still consume it.
          const power=roll(100);
          const boost=!special&&(has(a,"Pure Power")||has(a,"Huge Power"))&&power<33;
          const odds=a.fx.focus?999:advantage?40:(a.side||regular?0:move.crit)+(a.gear===12?40:0)+(b.gear===13?40:0);
          critical=!has(b,"Shell Armor")&&!has(b,"Battle Armor")&&roll(100)<odds;
          const variance=(0xe000+roll(0x4000))/65536;
          const factor=stopOnMiss?moveMultiplier(a,b,name,climate,i):
            name==="Spit Up"?a.fx.stockpile:move.multiplier;
          amount=damage(a,b,{...move,powerBoost:boost,regular,multiplier:factor},critical,climate,variance);
          if(!amount)critical=false;
          if(name==="Spit Up")delete a.fx.stockpile;
        }
        // TryHitTarget runs the second check after calculating damage.
        const second=roll(100);
        if(!sure&&a!==b&&second>=accuracy(move.accuracy)){
          if(stopOnMiss)break;
          continue;
        }
      }
      if(turns(b.fx,"Sleep")===127)cure(b.fx,"Sleep");
      if(type==="Fire"&&has(b,"Flash Fire")){b.fx.flash=Math.min(2,(b.fx.flash||0)+1);return out;}
      if(type==="Ground"&&has(b,"Levitate")||!regular&&has(b,"Wonder Guard")&&!matchup(type,b).superEffective)return out;
      if(type==="Water"&&has(b,"Water Absorb")||type==="Electric"&&has(b,"Volt Absorb")){
        b.hp=Math.min(b.max,b.hp+amount);return out;
      }
      if(ohko.includes(name)&&(has(b,"Sturdy")||name==="Fissure"&&b.types.includes("Flying")))return out;
      if(!fixed&&!amount){if(stopOnMiss)break;continue;}
      if(ctx?.bideRelease)amount=Math.min(999,2*(a.fx.bideDamage||0));
      if(ohko.includes(name))amount=b.hp;
      if(["Seismic Toss","Night Shade"].includes(name))amount=a.level;
      if(name==="Sonicboom")amount=55;
      if(name==="Dragon Rage")amount=65;
      if(name==="Vacuum-Cut"||name==="Vacuum Cut")amount=35;
      if(name==="Magnitude")amount=[5,10,15,25,30,35,40][ctx?.magnitude??roll(7)]*(b.fx.charging==="Dig"?2:1);
      if(name==="Super Fang")amount=Math.max(1,Math.floor(b.hp/2));
      const dealt=Math.min(amount,b.hp-(b.fx.endure||name==="False Swipe"?1:0));
      if(!fixed&&!regular&&dealt&&!out.hits)out.effectiveness=matchup(type,b).advantage;
      storeBide(b,amount);
      b.hp-=dealt;out.damage+=dealt;out.hits++;out.critical||=critical;
      if(!dealt)continue;
      cure(b.fx,"Petrified");
      if(type==="Fire")cure(b.fx,"Frozen");
      if(["Absorb","Mega Drain","Giga Drain","Leech Life","Dream Eater"].includes(name))
        a.hp=clamp(a.hp+Math.ceil(dealt/2)*(has(b,"Liquid Ooze")?-1:1),0,a.max);
      if(["Take Down","Double-Edge","Submission","Volt Tackle"].includes(name)&&!has(a,"Rock Head"))
        a.hp=Math.max(0,a.hp-Math.max(1,a.max>>3));
      if(name==="Struggle")a.hp=Math.max(0,a.hp-Math.max(1,a.max>>2));
      if(name==="Smellingsalt")cure(b.fx,"Paralyzed");
      if(special?b.fx.mirror:b.fx.counter)a.hp=Math.max(0,a.hp-Math.ceil(dealt*(special?1:0.5)));
      if(!b.hp&&b.fx.destiny)a.hp=0;
      if(!b.hp&&b.fx.grudge&&name)a.emptyPP?.(name);
      if(b.fx.conversion&&!has(b,"Forecast")){
        const resist=[...D.split.Physical,...D.split.Special].filter(t=>effectiveness(type,[t])<1);
        if(resist.length)b.types=[b.fx.color=resist[roll(resist.length)]];
      }
      contact(a,b,!special,roll,position,ctx?.list);
      afterHit(a,b,name,move,random,ctx?.list);
    }
    if(out.hits&&name==="Overheat"&&!ctx?.deferOverheat)change(a,"spAtk",-2);
    if(out.hits&&["Outrage","Petal Dance"].includes(name))inflict(a,"Confused");
    out.missed=!out.hits;
    return out;
  }
  const gearIDs=[17,18,19,20,21,22,23,26,30,31,33,34,45];
  const orbIDs=[131,135,142,161,187,188,189,190,192,193,196,197,198,201,202,213,221];
  const foodIDs=[53,63,66,67,69,70,75,77,82,83,84,85,...Array.from({length:17},(_,i)=>86+i)];
  const projectiles=[1,2,3,4,5,6,7,8];
  const stock=[...foodIDs,...gearIDs,...orbIDs,...projectiles,71,72];
  const key=id=>"item"+id;
  const gear=s=>RescueBag.active(s,RescueFriends.leader(s));
  function equip(s,id){
    const n=RescueFriends.leader(s),current=gear(s);
    if(!gearIDs.includes(id)||RescueBag.blocked(s,id))return false;
    if(current===id)return RescueBag.take(s,n);
    return RescueBag.give(s,n,id,undefined,true);
  }
  function restoreRun(r,raw){
    r.maxBelly=clamp((raw?.maxBelly|0)||100,1,200);
    r.belly=Number.isInteger(raw?.belly)?clamp(raw.belly,0,r.maxBelly):100;
    // Hunger is the fractional part already spent, in tenths of one Belly.
    r.hunger=Number.isFinite(raw?.hunger)?clamp(raw.hunger,0,19):0;
    if(raw?.linkedUses)r.linkedUses=clamp(raw.linkedUses|0,0,4);
    r.regen=clamp(raw?.regen|0,0,5);
    r.fx=restore(raw?.fx);
    for(const n of r.pending||[])if(raw?.allyFx?.[n])(r.allyFx??={})[n]=restore(raw.allyFx[n]);
    RescueEffects.restore(r,raw);
    if(Array.isArray(raw?.sticky))r.sticky=raw.sticky.filter(i=>RescueItems.catalog.includes(i)&&i!==193);
    if(raw?.vision)r.vision=raw.vision&7;
  }
  function grimy(u,roll){
    switch(roll(5)){
      case 0:inflict(u,"Poisoned");break;
      case 1:
        if(!u.fx.safeguard&&!u.fx.bound)u.fx.bound=1+duration(u,"bound",2+roll(3));
        break;
      case 2:inflict(u,"Burned");break;
      case 3:inflict(u,"Paralyzed",null,roll);break;
      case 4:change(u,"atk",-3);change(u,"spAtk",-3);break;
    }
  }
  function eat(s,id,n=RescueFriends.leader(s)){
    if(RescueItems.additional.includes(id)&&[2,3].includes(items[id].category))
      return n===RescueFriends.leader(s)&&RescueEffects.use({realms:{rescue:s}},id);
    const r=s.run,k=id===55?"berries":key(id),gummi=id>=86&&id<=102;
    if(RescueBag.blocked(s,id)||!s[k]||(!r&&!gummi)||(!foodIDs.includes(id)&&id!==55))return false;
    if(gummi)return !!RescueIQ.feed(s,n,id);
    if(!foodEffect(s,id,n))return false;
    return RescueItems.consume(s,id);
  }
  // Ground and held food can be eaten without allocating a toolbox slot.
  function foodEffect(s,id,n=RescueFriends.leader(s)){
    const r=s.run;
    if(!r)return false;
    if(RescueItems.additional.includes(id))return RescueEffects.eat(s,id);
    if(id!==55&&(!foodIDs.includes(id)||id>=86))return false;
    const heal={63:["Burned"],66:["Poisoned","Badly poisoned"],67:["Paralyzed"]};
    if(id===53)cure(r.fx);
    else for(const name of heal[id]||[])cure(r.fx,name);
    if(id===75){
      cure(r.fx,"Sleep");delete r.fx.yawn;
      r.fx.sleepless=5;
    }
    if(id===69)inflict(unit(n,RescueFriends.level(s,n),r.hp,r.fx,gear(s)),"Sleep");
    if(id===55)r.hp=Math.min(Rescue.leaderStats(s)[0],r.hp+100);
    if(id===77){
      const dest=r.temporary||s;
      if(dest.movePP)delete dest.movePP[n];
    }
    // B24E 08048E04: Grimy Food restores 30 Belly and rolls one penalty.
    if(id===84){
      const u=unit(n,RescueFriends.level(s,n),r.hp,r.fx,gear(s),s);
      const roll=max=>RescueRng.int(r,max);
      grimy(u,roll);
    }
    const apples={82:50,83:100,85:200};
    if(apples[id]&&r.belly===r.maxBelly)r.maxBelly=Math.min(200,r.maxBelly+(id===83||id===85?10:5));
    r.belly=Math.min(r.maxBelly,r.belly+(id===84?30:apples[id]||5));
    if(r.belly===r.maxBelly)r.hunger=0;
    return true;
  }
  // This entry point has no location, so only map-wide effects are valid.
  const mapOrbs=[131,135,142,161,188,201,202,221];
  function orb(s,id){
    return mapOrbs.includes(id)&&RescueItems.useOrb({realms:{rescue:s}},id);
  }
  function orbEffect(s,id){
    const r=s.run;
    if(!mapOrbs.includes(id))return false;
    const w=weather[RescueLearnsets.moves[items[id].move][0]];
    if(w)RescueEffects.cast(r,w);
    else r.vision=(r.vision||0)|({188:7,201:1,202:2,221:4})[id];
    if(RescueProgress.stats(RescueFriends.leader(s),1).abilities.includes("Truant"))r.fx.truant=1;
    return true;
  }
  function throwItem(s,id,enemy,dx,dy,obstructed=false,continuing=false,range=10,random=RescueRng.stream(s.run)){
    if(!s.run||!continuing&&!s[key(id)])return false;
    if(id===72){
      if(obstructed||Math.max(Math.abs(dx),Math.abs(dy))!==1)return false;
      RescueItems.consume(s,id);s.run.belly=Math.min(s.run.maxBelly,s.run.belly+5);
      if(s.run.belly===s.run.maxBelly)s.run.hunger=0;
      enemy.hp=Math.max(0,enemy.hp-(Rescue.floor?.guards?.length?30:45));
      return true;
    }
    if(!projectiles.includes(id))return false;
    const distance=Math.max(Math.abs(dx),Math.abs(dy)),arc=id===7||id===8;
    if(!distance||distance>range||!arc&&(obstructed||dx&&dy&&Math.abs(dx)!==Math.abs(dy)))return false;
    if(!continuing)RescueItems.consume(s,id);
    if(projectileHit(gear(s),enemy,random)){
      const n=RescueFriends.leader(s);
      projectileDamage(unit(n,RescueFriends.level(s,n),s.run.hp,s.run.fx,gear(s),s),enemy,id,s.run,random);
    }
    return true;
  }
  function projectileHit(held,target,random){
    const roll=random.int?random.int(100):Math.floor(random()*100);
    return target.gear!==37&&held!==40&&(held===42||roll<90);
  }
  // MOVE_PROJECTILE (405) uses its own base power. The values at 080F503A
  // are assigned to PP by sub_80482FC, not added to the attacker's stat.
  function projectileDamage(a,b,id,r,random){
    const roll=random.int??(n=>Math.floor(random()*n));
    const move=D.moves[405];
    let amount=id===7?20:id===8?15:1,critical=false;
    if(id<7){
      if(a.leader||!a.fx.hungry){
        const powerRoll=roll(100);
        const powerBoost=powerRoll<33&&(has(a,"Huge Power")||has(a,"Pure Power"));
        const odds=a.fx.focus?999:(a.side?0:move.crit)+(a.gear===12?40:0)+(b.gear===13?40:0);
        critical=!has(b,"Shell Armor")&&!has(b,"Battle Armor")&&roll(100)<odds;
        amount=damage(a,b,{...move,powerBoost},critical,RescueEffects.sky(a,r),(0xe000+roll(0x4000))/one);
        if(!amount)critical=false;
      }
      // TryHitTarget checks accuracy even for self-hits after reflection.
      const check=roll(100);
      if(a!==b&&!a.fx.sure&&check>=accuracyFor(a,b,r,move.accuracy))return {missed:true};
    }
    if(afflicted(b.fx,"Frozen"))return {blocked:true};
    if(turns(b.fx,"Sleep")===127)cure(b.fx,"Sleep");
    storeBide(b,amount);
    b.hp=Math.max(0,b.hp-amount);
    return {critical};
  }
  function regenerate(u,field){
    const fx=u.fx;
    // Each of the 419 normal B24E species has regenSpeed 100, returned doubled.
    if(u.hp&&(!u.leader||field.belly)&&!afflicted(fx,"Poisoned")&&!afflicted(fx,"Badly poisoned")){
      const rate=Math.max(30,200-(u.gear===10?100:0)-(fx.wish?220:0)-
        (has(u,"Rain Dish")&&RescueEffects.sky(u,field)==="rain"?150:0));
      const points=(fx.fraction||0)+u.max;
      u.hp=Math.min(u.max,u.hp+Math.floor(points/rate));
      fx.fraction=points%rate;
    }
  }
  function tick(u,field,random=RescueRng.stream(field),team=false,exposed=true,onDamage){
    if(team)regenerate(u,field);
    const fx=u.fx;
    if(fx.yawn===1&&!u.skills?.includes(17))inflict(u,"Sleep");
    function lose(amount,cause){
      const before=u.hp;
      u.hp=Math.max(0,before-amount);
      if(before>u.hp)onDamage?.(cause,before);
    }
    if(fx.wakingDamage){lose(fx.wakingDamage,"nightmare");delete fx.wakingDamage;}
    if(fx.perish===1){delete fx.perish;lose(u.hp,"perish");}
    if(fx.speedTurns===1){
      if(fx.speedBoost)fx.speed=fx.speedBoost;
      else delete fx.speed;
    }
    if(exposed)RescueEffects.exposure(u,field);
    if(!u.hp)return;
    // The ability roll precedes the ability check in DungeonTurnEffects.
    const roll=random.int?random.int(100):Math.floor(random()*100);
    if(roll<50&&has(u,"Shed Skin")&&impaired(fx))cure(fx);
    // B24E 0x744DA counts eligible updates, independently of temporary speed changes.
    if(has(u,"Speed Boost")){
      fx.speedBoostFrames=(fx.speedBoostFrames||0)+1;
      if(fx.speedBoostFrames>=250){
        fx.speedBoostFrames=0;
        if((fx.speed||0)<3&&(fx.speedBoost||0)<3){
          fx.speedBoost=(fx.speedBoost||0)+1;
          fx.speed=(fx.speed||0)+1;
        }else delete fx.speedBoostFrames;
      }
    }
    function periodic(k,period,amount,cause){
      if(!u.hp)return;
      if(!fx[k]||!--fx[k]){
        fx[k]=period;
        if(amount<0)lose(-amount,cause);
        else u.hp=clamp(u.hp+amount,0,u.max);
      }
    }
    if(afflicted(fx,"Burned"))periodic("ailmentClock",20,-5,"burn");
    if(afflicted(fx,"Poisoned"))periodic("ailmentClock",10,-4,"poison");
    if(afflicted(fx,"Badly poisoned"))periodic("ailmentClock",2,-6,"poison");
    if(fx.constricted)periodic("constrictedClock",2,-5,"constricted");
    if(fx.wrapped&&!fx.wrapping)periodic("wrappedClock",2,-6,"wrapped");
    if(fx.rooted)periodic("rootedClock",5,10);
    if(fx.curse)periodic("curseClock",10,-Math.max(1,Math.floor(u.max/4)),"curse");
    if(fx.seeded)periodic("seededClock",2,-10,"seeded");
    for(const k of timers)if(fx[k]&&fx[k]!==127&&!--fx[k]){
      delete fx[k];delete fx[k+"Clock"];
    }
  }
  function hunger(s){
    const r=s.run,n=RescueFriends.leader(s),held=gear(s);
    // B24E 080F54F4 (indices 8..11), 080F60DC. Energy Saver and
    // Stamina Band stack. Tight Belt still pays for linked attacks.
    const index=10+Number([10,27,43].includes(held))-Number(held===31)-Number(!!RescueIQ.has(s,n,16));
    if(held!==23)r.hunger+=[0.5,0.75,1,2][index-8];
    const linked=r.linkedUses>1?[0,0,1,2,4][r.linkedUses]:0;
    delete r.linkedUses;
    r.belly=Math.max(0,r.belly-Math.floor(r.hunger/10)-linked);
    r.hunger=r.belly?r.hunger%10:0;
    r.regen=(r.regen+1)%6;
  }
  function turn(s,enemy,random=RescueRng.stream(s.run)){
    const r=s.run,n=RescueFriends.leader(s),held=gear(s);
    hunger(s);
    const hero=unit(n,RescueFriends.level(s,n),r.hp,r.fx,held,s);
    hero.leader=true;
    const drain=enemy?.fx.seeded&&!(enemy.fx.seededClock>1),reverse=r.fx.seeded&&!(r.fx.seededClock>1);
    tick(hero,r,random,true);
    if(enemy?.hp){
      tick(enemy,r,random);
      if(reverse&&enemy.hp)enemy.hp=Math.min(enemy.max,enemy.hp+10);
      if(drain&&hero.hp&&r.belly)hero.hp=Math.min(hero.max,hero.hp+10);
    }
    for(const key of RescueFriends.party(s).slice(1)){
      if(!r.allyFx?.[key])continue;
      const health=r.pending?.includes(key)?r.recruitHP:(r.allyHP??={});
      if(health[key]===0)continue;
      const ally=unit(key,RescueFriends.level(s,key),health[key],r.allyFx[key],RescueBag.active(s,key),s);
      const before=ally.hp;
      tick(ally,r,random,true);
      if(ally.hp<before)Rescue.takeDamage(s,key,before-ally.hp);
      else health[key]=ally.hp;
    }
    if(!r.hp)return;
    if(!r.belly)hero.hp=Math.max(0,Math.min(r.hp,hero.hp)-1);
    if(hero.hp<r.hp)return Rescue.takeDamage(s,n,r.hp-hero.hp);
    r.hp=hero.hp;
  }
  function climate(u,r){
    if(has(u,"Air Lock")||has(u,"Cloud Nine"))delete r.weather;
    else if(has(u,"Drizzle"))r.weather="rain";
    else if(has(u,"Sand Stream"))r.weather="sand";
    else if(has(u,"Drought"))r.weather="sun";
  }
  function repeats(u,other,field){
    if([u,other].some(v=>has(v,"Air Lock")||has(v,"Cloud Nine")))return false;
    return field.weather==="sun"&&has(u,"Chlorophyll")||field.weather==="rain"&&has(u,"Swift Swim");
  }
  function round(...args){
    return RescueAI.battle(...args);
  }
  function statusText(fx){
    const flags={perish:79,taunt:17,encore:18,wrapped:8,bound:6,paused:15,coat:38,snatch:51,
      reflect:34,screen:36,safeguard:35,protect:40,seeded:53,rooted:9};
    if(fx.status||fx.charging||fx.yawn)return fx.status?statuses(fx).join(", "):fx.charging||"Yawning";
    if(fx.speed)return D.statuses[fx.speed>0?80:33];
    const key=Object.keys(flags).find(k=>fx[k]);
    return key?D.statuses[flags[key]]:"";
  }
  function statusMove(name,fx){
    const change=changes[name];
    if(change&&change[1]<0&&(fx[change[0]]||0)<=(change[0]==="speed"?-1:-10))return true;
    return !!conditions[name]&&afflicted(fx,conditions[name])||!!fx[locks[name]];
  }
  return {change,unit,setEffect,snatch,accuracyFor,invulnerable:u=>!!counters[u.fx.charging],impaired,afflicted,statuses,turns,setTurns,duration,reconcile,moveMultiplier,restore,regenerate,hunger,tick,repeats,statusMove,statusText,allowed,charging,inRange,climate,baseDamage,beforeVariance,damage,effectiveness,hit,inflict,blocked,cure,turn,round,restoreRun,gear,equip,gearIDs,foodIDs,orbIDs,stock,key,items,eat,grimy,foodEffect,orb,orbEffect,projectiles,projectileHit,projectileDamage,throwItem};
})();
