// Rescue Team combat. The supplied modifier order and timing are exact inputs.
// Stage ratios and proc rates are estimates pending the battle routines.
window.RescueCombat=(()=>{
  "use strict";
  const D=RescueCombatData,{mod,multipliers:mult,items}=D;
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
    if(s)profile.skills=RescueIQ.active(s,name);
    if(fx.trace)profile.abilities=[fx.trace];
    if(fx.color)profile.types=[fx.color];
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
  const ailments=["Burned","Poisoned","Badly poisoned","Paralyzed","Frozen","Cringing","Confused","Sleep","Terrified","Petrified","Infatuated"];
  const damaging=fx=>ailments.slice(0,3).includes(fx.status);
  const stages=["atk","def","spAtk","spDef","accuracy","evasion","speed"];
  const timers=["decoy","reflect","screen","safeguard","protect","seeded","coat","snatch","taunt","encore",
    "yawn","perish","paused","bound","rooted","wrapped","sleepless","endure","counter","mirror","mist",
    "focus","whiff","wish","truant","silence","sure","charge","flash","speedTurns","identified","destiny","rage","curse"];
  const charging=name=>moves.get(name)?.target===0x74;
  function restore(raw={}){
    const fx={};
    if(ailments.includes(raw?.status)){
      fx.status=raw.status;
      if(raw.sleep>0)fx.sleep=raw.sleep===127?127:clamp(raw.sleep|0,1,99);
    }
    for(const k of stages)if(raw?.[k])fx[k]=clamp(raw[k]|0,-6,6);
    for(const k of timers)if(raw?.[k]>0)fx[k]=clamp(raw[k]|0,1,99);
    if(raw?.stockpile>0)fx.stockpile=clamp(raw.stockpile|0,1,3);
    if(moves.has(raw?.disabled))fx.disabled=raw.disabled;
    if(moves.has(raw?.last))fx.last=raw.last;
    if(charging(raw?.charging))fx.charging=raw.charging;
    if(D.split.Physical.includes(raw?.color)||D.split.Special.includes(raw?.color))fx.color=raw.color;
    if(D.abilities.includes(raw?.trace))fx.trace=raw.trace;
    return fx;
  }
  function inflict(u,status,source){
    if(status==="Sleep"&&source&&u.skills?.includes(17))return false;
    if(u.fx.safeguard||u.fx.status||!ailments.includes(status))return false;
    if(status==="Burned"&&(u.types.includes("Fire")||has(u,"Water Veil")))return false;
    if(["Poisoned","Badly poisoned"].includes(status)){
      if(u.types.some(t=>t==="Poison"||t==="Steel")||has(u,"Immunity")||u.gear===20)return false;
    }
    if(status==="Paralyzed"&&has(u,"Limber")||status==="Frozen"&&has(u,"Magma Armor")||
       status==="Confused"&&(has(u,"Own Tempo")||u.gear===18)||status==="Cringing"&&has(u,"Inner Focus")||
       status==="Infatuated"&&has(u,"Oblivious")||status==="Sleep"&&(u.fx.sleepless||has(u,"Insomnia")||has(u,"Vital Spirit")||u.gear===21))return false;
    u.fx.status=status;
    if(!damaging(u.fx))u.fx.sleep=status==="Cringing"||status==="Sleep"&&has(u,"Early Bird")?1:3;
    if(u.fx.sleep>1&&u.skills?.includes(18))u.fx.sleep=Math.ceil(u.fx.sleep/2);
    if(source&&has(u,"Synchronize"))inflict(source,status);
    return true;
  }
  function cure(fx){delete fx.status;delete fx.sleep;delete fx.yawn;}
  function blocked(u,random=RescueRng.stream(u)){
    const f=u.fx,status=f.status;
    if(f.sleep&&f.sleep!==127&&--f.sleep===0)cure(f);
    return !!(f.wrapped||f.paused||f.truant||["Sleep","Frozen","Cringing","Paralyzed","Infatuated","Terrified","Petrified"].includes(status)||
      status==="Confused"&&random()<0.25);
  }
  function allowed(fx,name){
    const move=moves.get(name||"attack");
    return !!move&&(!name||fx.disabled!==name)&&(!fx.taunt||move.ignoresTaunt)&&(!fx.silence||!move.mouth)&&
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
    if(n<0&&(u.fx.mist||has(u,"Clear Body")||has(u,"White Smoke")||k==="atk"&&has(u,"Hyper Cutter")||
       k==="accuracy"&&has(u,"Keen Eye")))return false;
    const old=u.fx[k]||0;
    u.fx[k]=clamp(old+n,-6,6);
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
  const locks={Taunt:"taunt",Encore:"encore","Spider Web":"bound","Mean Look":"bound",Block:"bound",
    Smokescreen:"whiff",Yawn:"yawn","Perish Song":"perish",Foresight:"identified","Odor Sleuth":"identified"};
  function support(a,b,name,field){
    const entry=changes[name];
    if(entry)return change(entry[1]>0?a:b,...entry);
    if(wards[name]){a.fx[wards[name]]=5;return true;}
    if(name==="Torment"||name==="Spite"){
      if(!b.fx.last)return false;
      if(name==="Torment")b.fx.disabled=b.fx.last;
      else if(b.emptyPP)b.emptyPP(b.fx.last);
      else return false;
      return true;
    }
    if(name==="Stockpile"){
      if(a.fx.stockpile===3)return false;
      a.fx.stockpile=(a.fx.stockpile||0)+1;return true;
    }
    if(name==="Swallow"){
      if(!a.fx.stockpile)return false;
      a.hp=Math.min(a.max,a.hp+Math.ceil(a.fx.stockpile*a.max/3));delete a.fx.stockpile;return true;
    }
    if(name==="Belly Drum"){
      if(a.leader&&field.belly<=1)return false;
      if(a.leader)field.belly=1;
      a.fx.atk=6;return true;
    }
    if(name==="Curse"){
      if(a.types.includes("Ghost"))b.fx.curse=6;
      else {change(a,"atk",1);change(a,"def",1);change(a,"speed",-1);}
      return true;
    }
    if(name==="Psych Up"){
      for(const k of stages)if(b.fx[k])a.fx[k]=b.fx[k];else delete a.fx[k];
      return true;
    }
    if(name==="Memento"){
      change(b,"atk",-2);change(b,"spAtk",-2);a.hp=1;return true;
    }
    if(locks[name]){
      if(locks[name]==="identified"&&b.fx.evasion>0)delete b.fx.evasion;
      if(name==="Encore"&&!b.fx.last)return false;
      b.fx[locks[name]]=name==="Yawn"?2:name==="Perish Song"?3:5;
      return true;
    }
    if(name==="Wrap"){a.fx.wrapped=3;b.fx.wrapped=3;return true;}
    if(name==="Uproar"){if(a.fx.status==="Sleep")cure(a.fx);a.fx.sleepless=5;return true;}
    if(name==="Wish"){a.fx.wish=3;return true;}
    if(name==="Tickle"){change(b,"atk",-1);change(b,"def",-1);return true;}
    if(name==="Pain Split"){
      const avg=Math.floor((a.hp+b.hp)/2);
      a.hp=Math.min(a.max,avg);b.hp=Math.min(b.max,avg);return true;
    }
    if(name==="Swagger"||name==="Flatter")change(b,name==="Swagger"?"atk":"spAtk",2);
    if(conditions[name])return inflict(b,conditions[name],a);
    if(screens[name])a.fx[screens[name]]=screens[name]==="protect"?1:10;
    else if(weather[name])field.weather=weather[name];
    else if(name==="Leech Seed"){
      if(b.types.includes("Grass"))return false;
      b.fx.seeded=8;
    }else if(healing.includes(name)){
      a.hp=Math.min(a.max,a.hp+Math.ceil(a.max/2));
      if(name==="Rest"){cure(a.fx);inflict(a,"Sleep");}
    }else if(["Refresh","Heal Bell","Aromatherapy"].includes(name))cure(a.fx);
    else if(name==="Calm Mind"||name==="Bulk Up"||name==="Cosmic Power"||name==="Dragon Dance"){
      const stats=name==="Dragon Dance"?["atk","speed"]:name==="Calm Mind"?["spAtk","spDef"]:name==="Bulk Up"?["atk","def"]:["def","spDef"];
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
    const type=move.type,special=(move.category??category(type))==="Special",off=special?"spAtk":"atk",def=special?"spDef":"def";
    let attack=(a[off]+(a.gear===(special?33:19)?8:0))*stage(a,off);
    let defense=(b[def]+(b.gear===(special?34:30)?8:0))*stage(b,def);
    if(special&&a.partnerPower)attack*=1.5;
    if(!special){
      if(has(a,"Hustle")||has(a,"Guts")&&a.fx.status)attack*=1.5;
      if(move.powerBoost)attack*=2;
      if(has(b,"Intimidate"))attack*=0.8;
      if(has(b,"Marvel Scale")&&b.fx.status)defense*=1.5;
    }
    let value=baseDamage(attack,move.power,defense,a.level);
    if(a.fx.flash&&type==="Fire")value*=1.5;
    if(a.fx.charge&&type==="Electric")value*=2;
    if(a.types.includes(type))value*=mod.stab;
    value*=effectiveness(type,b.fx.identified?b.types.filter(t=>t!=="Ghost"):b.types);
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
  function afterHit(a,b,name,move,random){
    if(["Hyper Beam","Frenzy Plant","Blast Burn","Hydro Cannon"].includes(name))a.fx.paused=2;
    if(name==="Superpower"){change(a,"atk",-1);change(a,"def",-1);}
    if(name==="Psycho Boost")change(a,"spAtk",-2);
    if(name==="Overheat")change(a,"spDef",-2);
    if(move.type==="Electric")delete a.fx.charge;
    if(b.fx.rage)change(b,"atk",1);
    const proc=()=>random()<(has(a,"Serene Grace")?0.2:0.1);
    if(["Meteor Mash","Metal Claw","Steel Wing"].includes(name)&&proc())change(a,name==="Steel Wing"?"def":"atk",1);
    if(["Silver Wind","Ancientpower"].includes(name)&&proc())for(const k of ["atk","def","spAtk","spDef","speed"])change(a,k,1);
    if(b.hp&&!has(b,"Shield Dust")){
      if(secondary[name]&&(["Zap Cannon","Dynamicpunch","Fake Out"].includes(name)||proc()))inflict(b,secondary[name],a);
      if(name==="Tri Attack"&&proc())inflict(b,["Frozen","Burned","Paralyzed"][Math.floor(random()*3)],a);
      if(addedStats[name]&&(["Rock Tomb","Icy Wind","Mud-Slap","Mud Shot"].includes(name)||proc()))change(b,addedStats[name],-1);
      if(["Clamp","Bind","Whirlpool","Fire Spin","Sand Tomb"].includes(name)&&proc())b.fx.bound=4;
    }
    if(b.hp&&has(b,"Color Change")&&move.type!=="None")b.types=[b.fx.color=move.type];
    if(b.hp&&has(b,"Trace")&&a.abilities.length)b.abilities=[b.fx.trace=a.abilities[0]];
    if(has(b,"Rough Skin"))a.hp=Math.max(0,a.hp-Math.max(1,Math.floor(a.max/8)));
  }
  // The defender's contact hooks run before the move's secondary effect.
  function contact(a,b,physical,roll,position){
    const dx=position?.dx??(a.x-b.x),dy=position?.dy??(a.y-b.y);
    if(a===b||!a.hp||!b.hp||Math.max(Math.abs(dx),Math.abs(dy))>1)return;
    const active=ability=>has(b,ability)&&roll(100)<12;
    if(!a.types.includes("Flying")&&!has(a,"Levitate")&&active("Arena Trap"))a.fx.bound=4;
    if(active("Shadow Tag"))a.fx.bound=4;
    if(a.types.includes("Steel")&&active("Magnet Pull"))a.fx.bound=4;
    if(physical&&active("Static"))inflict(a,"Paralyzed",b);
    if(active("Poison Point"))inflict(a,"Poisoned",b);
    if(physical&&active("Effect Spore"))inflict(a,["Poisoned","Paralyzed","Sleep"][roll(3)],b);
    if(active("Flame Body"))inflict(a,"Burned",b);
    if(physical&&active("Cute Charm"))inflict(a,"Infatuated",b);
    if(active("Stench"))inflict(a,"Terrified",b);
  }
  function hit(a,b,name,field={},random=RescueRng.stream(field),position){
    const regular=!name,move=moves.get(name||"attack");
    const out={damage:0,affected:false,missed:false,hits:0,critical:false};
    if(!allowed(a.fx,name)||!inRange(move,position))return {...out,blocked:true};
    const type=move.type,special=(move.category??category(type))==="Special";
    if(name)a.fx.last=name;
    if(charging(name)){
      if(!a.fx.charging){a.fx.charging=name;return {...out,charging:true};}
      delete a.fx.charging;
    }
    if(!regular&&has(a,"Truant"))a.fx.truant=2;
    if(name==="Dream Eater"&&b.fx.status!=="Sleep"||name==="Spit Up"&&!a.fx.stockpile)return out;
    if(sound.includes(name)&&has(b,"Soundproof"))return out;
    if(["Explosion","Selfdestruct"].includes(name)&&(has(a,"Damp")||has(b,"Damp")))return out;
    if((move.coat&&b.fx.coat)||(move.snatch&&b.fx.snatch)){
      if(move.snatch&&b.fx.snatch)delete b.fx.snatch;
      [a,b]=[b,a];out.intercepted=true;
    }
    if(["Fly","Bounce","Dig","Dive"].includes(b.fx.charging)&&
       !["Gust","Twister","Thunder","Earthquake","Magnitude","Surf","Whirlpool"].includes(name)&&move.target!==0x73)
      return {...out,missed:true};
    const clear=[a,b].some(u=>has(u,"Cloud Nine")||has(u,"Air Lock"));
    const climate=clear?undefined:field.weather;
    for(const actor of [a,b])if(has(actor,"Forecast"))actor.types=[({sun:"Fire",rain:"Water",hail:"Ice"})[climate]||"Normal"];
    const sure=move.sure||!!a.fx.sure||regular&&a.skills?.includes(4);
    if(a.fx.sure)delete a.fx.sure;
    const accuracy=move.accuracy*(b.skills?.includes(5)?0.9:1)*stage(a,"accuracy")/stage(b,"evasion")*(has(a,"Compoundeyes")?1.3:1)*
      (has(a,"Hustle")&&!special?0.8:1)*(has(b,"Sand Veil")&&climate==="sand"?0.8:1)*(a.fx.whiff?0.1:1);
    const roll=random.int??(n=>Math.floor(random()*n));
    const fixed=ohko.includes(name)||["Seismic Toss","Night Shade","Sonicboom","Dragon Rage","Super Fang"].includes(name);
    const critBoost=a.skills?.includes(1)&&effectiveness(type,b.types)>1?2:1;
    const repetitions=move.strikes||(/two to five/i.test(move.description)?2+roll(4):1);
    const stopOnMiss=["Rollout","Ice Ball","Triple Kick"].includes(name);
    if(b.fx.protect&&a!==b)return out;
    for(let i=0;i<repetitions&&a.hp&&b.hp;i++){
      // AccuracyCalc draws even on a guaranteed hit (0x56b58).
      const first=roll(100);
      if(!sure&&first>=move.first){
        if(stopOnMiss)break;
        continue;
      }
      const effect=support(a,b,name,field);
      if(effect!==undefined)return {...out,affected:effect};
      let critical=false,amount=0;
      if(!fixed){
        if(regular&&has(b,"Wonder Guard"))amount=1;
        else{
          // CalcDamage draws for power regardless of ability. Armor bypasses
          // the critical draw, but zero critical odds still consume it.
          const power=roll(100);
          const boost=!special&&(has(a,"Pure Power")||has(a,"Huge Power"))&&power<33;
          const odds=a.fx.focus?999:a.side||regular?0:move.crit*critBoost;
          critical=!has(b,"Shell Armor")&&!has(b,"Battle Armor")&&roll(100)<odds;
          const variance=(0xe000+roll(0x4000))/65536;
          amount=damage(a,b,boost?{...move,powerBoost:true}:move,critical,climate,variance);
        }
        // TryHitTarget runs the second check after calculating damage.
        const second=roll(100);
        if(!sure&&second>=accuracy){
          if(stopOnMiss)break;
          continue;
        }
      }
      if(b.fx.sleep===127)cure(b.fx);
      if(type==="Fire"&&has(b,"Flash Fire")){b.fx.flash=99;return out;}
      if(type==="Ground"&&has(b,"Levitate")||!regular&&has(b,"Wonder Guard")&&effectiveness(type,b.types)<=1)return out;
      if(type==="Water"&&has(b,"Water Absorb")||type==="Electric"&&has(b,"Volt Absorb")){
        b.hp=Math.min(b.max,b.hp+Math.ceil(b.max/4));return out;
      }
      if(ohko.includes(name)&&(has(b,"Sturdy")||name==="Fissure"&&b.types.includes("Flying")))return out;
      if(["Rollout","Ice Ball","Triple Kick"].includes(name))amount*=i+1;
      if(name==="Spit Up"){amount*=a.fx.stockpile;delete a.fx.stockpile;}
      if(ohko.includes(name))amount=b.hp;
      if(["Seismic Toss","Night Shade"].includes(name))amount=a.level;
      if(name==="Sonicboom")amount=20;
      if(name==="Dragon Rage")amount=40;
      if(name==="Super Fang")amount=Math.max(1,Math.floor(b.hp/2));
      const dealt=Math.min(amount,b.hp-(b.fx.endure?1:0));
      b.hp-=dealt;out.damage+=dealt;out.hits++;out.critical||=critical;
      if(!dealt)continue;
      if(b.fx.status==="Petrified"||type==="Fire"&&b.fx.status==="Frozen")cure(b.fx);
      if(["Absorb","Mega Drain","Giga Drain","Leech Life","Dream Eater"].includes(name))
        a.hp=clamp(a.hp+Math.ceil(dealt/2)*(has(b,"Liquid Ooze")?-1:1),0,a.max);
      if(["Take Down","Double-Edge","Submission","Volt Tackle"].includes(name)&&!has(a,"Rock Head"))
        a.hp=Math.max(0,a.hp-Math.ceil(dealt/4));
      if(special?b.fx.mirror:b.fx.counter)a.hp=Math.max(0,a.hp-Math.ceil(dealt*(special?1:0.5)));
      if(!b.hp&&b.fx.destiny)a.hp=0;
      contact(a,b,!special,roll,position);
      afterHit(a,b,name,move,random);
    }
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
    if(!s[key(id)]||current&&!RescueBag.take(s,n))return false;
    return RescueBag.give(s,n,id);
  }
  function restoreRun(r,raw){
    r.maxBelly=clamp(raw?.maxBelly|0,100,200);
    r.belly=Number.isInteger(raw?.belly)?clamp(raw.belly,0,r.maxBelly):100;
    r.hunger=clamp(raw?.hunger|0,0,19);
    r.regen=clamp(raw?.regen|0,0,5);
    r.fx=restore(raw?.fx);
    for(const n of r.pending||[])if(raw?.allyFx?.[n])(r.allyFx??={})[n]=restore(raw.allyFx[n]);
    if(Object.values(weather).includes(raw?.weather))r.weather=raw.weather;
    if(Array.isArray(raw?.sticky))r.sticky=raw.sticky.filter(i=>RescueItems.catalog.includes(i)&&i!==193);
    if(raw?.vision)r.vision=raw.vision&7;
  }
  function eat(s,id,n=RescueFriends.leader(s)){
    const r=s.run,k=id===55?"berries":key(id),gummi=id>=86&&id<=102;
    if(RescueBag.blocked(s,id)||!s[k]||(!r&&!gummi)||(!foodIDs.includes(id)&&id!==55))return false;
    if(gummi)return !!RescueIQ.feed(s,n,id);
    if(r){
      const heal={53:ailments,63:["Burned"],66:["Poisoned","Badly poisoned"],67:["Paralyzed"]};
      if(heal[id]?.includes(r.fx.status))cure(r.fx);
      if(id===75){
        if(r.fx.status==="Sleep")cure(r.fx);
        r.fx.sleepless=5;
      }
      if(id===69)inflict(unit(n,RescueFriends.level(s,n),r.hp,r.fx,gear(s)),"Sleep");
      if(id===55)r.hp=Math.min(Rescue.leaderStats(s)[0],r.hp+100);
      if(id===77){
        const dest=r.temporary||s;
        if(dest.movePP)delete dest.movePP[n];
      }
      if(id===84){
        r.belly=Math.max(0,r.belly-10);
        inflict(unit(n,RescueFriends.level(s,n),r.hp,r.fx,gear(s),s),"Poisoned");
        RescueItems.consume(s,id);return true;
      }
      const apples={82:50,83:100,85:200};
      if(apples[id]&&r.belly===r.maxBelly)r.maxBelly=Math.min(200,r.maxBelly+(id===85?10:5));
      r.belly=Math.min(r.maxBelly,r.belly+(apples[id]||5));
    }
    RescueItems.consume(s,id);
    return true;
  }
  function orb(s,id){
    const r=s.run;
    if(!r||!orbIDs.includes(id)||!s[key(id)]||Rescue.floorRules(r)?.orbs===false)return false;
    if(![131,135,142,161,188,201,202,221].includes(id))return false;
    const w=weather[RescueLearnsets.moves[items[id].move][0]];
    if(w)r.weather=w;
    else r.vision=(r.vision||0)|({188:7,201:1,202:2,221:4})[id];
    if(RescueProgress.stats(RescueFriends.leader(s),1).abilities.includes("Truant"))r.fx.truant=1;
    RescueItems.consume(s,id);
    return true;
  }
  function throwItem(s,id,enemy,dx,dy,obstructed=false){
    if(!s.run||!s[key(id)])return false;
    if(id===72){
      if(obstructed||Math.max(Math.abs(dx),Math.abs(dy))!==1)return false;
      RescueItems.consume(s,id);s.run.belly=Math.min(s.run.maxBelly,s.run.belly+5);
      enemy.hp=Math.max(0,enemy.hp-45);
      return true;
    }
    if(!projectiles.includes(id))return false;
    const distance=Math.max(Math.abs(dx),Math.abs(dy)),arc=id===7||id===8;
    if(!distance||distance>10||!arc&&(obstructed||dx&&dy&&Math.abs(dx)!==Math.abs(dy)))return false;
    RescueItems.consume(s,id);
    const amount=arc?(id===7?20:10):Math.max(1,Rescue.leaderStats(s)[1]+id*2-enemy.def);
    enemy.hp=Math.max(0,enemy.hp-amount);
    return true;
  }
  function tick(u,field,random){
    const fx=u.fx;
    if(fx.yawn===1&&!u.skills?.includes(17))inflict(u,"Sleep");
    if(fx.perish===1)u.hp=0;
    if(fx.curse&&!field.regen)u.hp=Math.max(0,u.hp-Math.ceil(u.max/8));
    if(fx.wish===1&&u.hp)u.hp=Math.min(u.max,u.hp+Math.ceil(u.max/2));
    if(fx.speedTurns===1)delete fx.speed;
    if(fx.status&&(has(u,"Shed Skin")||has(u,"Natural Cure"))&&random()<1/3)cure(fx);
    for(const k of timers)if(fx[k]&&!--fx[k])delete fx[k];
    if(!u.hp||field.regen)return;
    if(damaging(fx)||fx.seeded)u.hp=Math.max(0,u.hp-(fx.status==="Badly poisoned"?4:2));
    else if(fx.rooted||has(u,"Rain Dish")&&field.weather==="rain")u.hp=Math.min(u.max,u.hp+1);
  }
  function turn(s,enemy,random=RescueRng.stream(s.run)){
    const r=s.run,n=RescueFriends.leader(s),held=gear(s);
    const slow=held===31||RescueIQ.has(s,n,16);
    if(held!==23&&++r.hunger>=(slow?20:10)){
      r.hunger=0;r.belly=Math.max(0,r.belly-1);
    }
    r.regen=(r.regen+1)%6;
    const hero=unit(n,RescueFriends.level(s,n),r.hp,r.fx,held,s);
    const hurt=damaging(r.fx)||r.fx.seeded;
    const drain=enemy?.fx.seeded&&!r.regen,reverse=r.fx.seeded&&!r.regen;
    tick(hero,r,random);
    if(enemy?.hp){
      tick(enemy,r,random);
      if(reverse&&enemy.hp)enemy.hp=Math.min(enemy.max,enemy.hp+2);
      if(drain&&hero.hp&&r.belly)hero.hp=Math.min(hero.max,hero.hp+2);
    }
    for(const key of RescueFriends.party(s).slice(1)){
      if(!r.allyFx?.[key])continue;
      const health=r.pending?.includes(key)?r.recruitHP:(r.allyHP??={});
      if(health[key]===0)continue;
      const ally=unit(key,RescueFriends.level(s,key),health[key],r.allyFx[key],0,s);
      const before=ally.hp;
      tick(ally,r,random);
      if(ally.hp<before)Rescue.takeDamage(s,key,before-ally.hp);
      else health[key]=ally.hp;
    }
    if(!r.hp)return;
    if(!r.belly)hero.hp=Math.max(0,Math.min(r.hp,hero.hp)-1);
    else if(!hurt&&!r.regen&&hero.hp)hero.hp=Math.min(hero.max,hero.hp+1);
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
    if(fx.status||fx.charging||fx.yawn)return fx.status||fx.charging||"Yawning";
    if(fx.speed)return D.statuses[fx.speed>0?80:33];
    const key=Object.keys(flags).find(k=>fx[k]);
    return key?D.statuses[flags[key]]:"";
  }
  return {change,unit,restore,tick,repeats,statusMove:(n,fx)=>!!conditions[n]&&conditions[n]===fx.status||!!fx[locks[n]],statusText,allowed,charging,inRange,climate,baseDamage,beforeVariance,damage,effectiveness,hit,inflict,blocked,cure,turn,round,restoreRun,gear,equip,gearIDs,foodIDs,orbIDs,stock,key,items,eat,orb,projectiles,throwItem};
})();
