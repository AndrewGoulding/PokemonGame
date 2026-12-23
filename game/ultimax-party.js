// Characters have their own progression. Pokémon retain their native growth
// curves and records, regardless of battle position or who ended the fight.
window.UltimaxParty=(()=>{
  "use strict";
  const partySize=8;
  const threshold=lv=>25*lv*(lv-1);
  function restore(r,raw){
    for(const field of ["recruits","benched"]){
      if(Array.isArray(raw?.[field]))r[field]=[...new Set(raw[field].filter(key=>cast.has(key)))];
    }
    if(Array.isArray(raw?.ultimaxPokemon)){
      r.ultimaxPokemon=[...new Set(raw.ultimaxPokemon.filter(id=>Number.isInteger(id)&&id>=0&&id<=0xffffffff))].slice(0,partySize-1);
    }
    for(const [key,v] of Object.entries(raw?.ultimaxVitals||{})){
      if((!/^(player|mon--?\d+)$/.test(key)&&!cast.has(key))||!v)continue;
      const points=n=>Number.isSafeInteger(n)&&n>0?n:0;
      (r.ultimaxVitals??={})[key]={damage:points(v.damage),spent:points(v.spent),down:v.down===true,
        learned:Array.isArray(v.learned)?v.learned.filter(n=>typeof n==="string"&&Object.hasOwn(MOVES,n)).slice(0,Ultimax.abilityLimit):[]};
    }
    for(const key of ["player",...cast.keys()]){
      const n=raw?.ultimaxExp?.[key];
      if(Number.isSafeInteger(n)&&n>0)(r.ultimaxExp??={})[key]=Math.min(n,threshold(100));
    }
  }
  // Track deficits so growth adds only the increase in capacity. Store by
  // identity, since reserve switches and formation changes reorder the team.
  function saveVitals(r,team){
    for(const f of team){
      const v=(r.ultimaxVitals??={})[f.key]??={};
      v.down=f.hp<=0;
      v.damage=Math.max(0,f.maxHp-f.hp);
      v.spent=f.resource==="Heat"?0:Math.max(0,f.maxMp-f.mp);
    }
  }
  function finish(p,team,b){
    saveVitals(p.realms,[...b.allies,...b.reserve]);
    for(const f of team)if(f.record)p.realms.ultimaxVitals[f.key].learned=Object.keys(f.abilities);
  }
  // Native moves stay available and can only be replaced in the Pokémon realm.
  function learn(r,m,move,forget){
    const v=r.ultimaxVitals?.["mon-"+m.personality];
    if(!v?.learned||!MOVES[move]||v.learned.includes(move))return false;
    if(v.learned.length<Ultimax.abilityLimit)v.learned.push(move);
    else{
      const i=v.learned.indexOf(forget);
      if(i<0||m.moves.some(slot=>slot.name===forget))return false;
      v.learned[i]=move;
    }
    return true;
  }
  const lessons=[
    [10,"Guard Break",5,"boost","one",{def:-2}],
    [15,"Quick Step",5,"boost","self",{spd:2}],
    [20,"Cross Counter",8,"phys","one",95],
    [25,"Steel Nerves",7,"boost","self",{def:1,will:1}],
    [30,"Sweeping Kick",10,"phys","all",75],
    [35,"Second Wind",12,"heal","self",[80,100]],
    [40,"Rally",8,"boost","self",{str:1,int:1}],
    [45,"Feint",9,"boost","all",{spd:-1,def:-1}],
    [50,"Rising Knee",13,"phys","one",125],
    [55,"Focus",10,"boost","self",{acc:1,int:2}],
    [60,"Intimidate",12,"boost","all",{str:-1,int:-1}],
    [65,"Shockwave",16,"magic","all",95],
    [70,"Iron Guard",14,"boost","self",{def:2,will:2}],
    [75,"First Aid",20,"heal","ally",[170,210]],
    [80,"Cyclone Kick",22,"phys","all",115],
    [85,"Finishing Blow",25,"phys","one",170],
    [90,"Last Stand",25,"boost","self",{str:2,def:2,spd:1}],
    [95,"Meteor Fist",30,"phys","one",200]
  ];
  function techniques(unit){
    // Shared martial training supplements the race's starting skills.
    const heat=unit.resource==="Heat";
    for(const [lv,name,cost,kind,target,effect] of lessons){
      if(unit.lv<lv||Object.keys(unit.abilities).length>=Ultimax.abilityLimit)break;
      unit.abilities[name]={name,mp:heat?25*Math.ceil(cost/8):cost,kind,target,element:"Neutral",
        ...(kind==="boost"?{boosts:effect}:{power:effect})};
    }
  }
  function character(p,key){
    const exp=p.realms.ultimaxExp?.[key]||0;
    let lv=1;
    while(lv<100&&exp>=threshold(lv+1))lv++;
    const unit=key==="player"?Ultimax.hero(p,lv):cast.get(key).create(p,lv);
    if(key==="player")techniques(unit);
    return {...unit,key,exp,nextExp:lv===100?0:threshold(lv+1)-exp};
  }
  // Use the same identity as vitals and formation, never a mutable box slot.
  function selected(p){
    const ids=p.realms.ultimaxPokemon;
    if(!ids?.length)return [];
    const owned=new Map();
    for(const m of [...p.party,...Player.boxed(p)])if(!m.egg)owned.set(m.personality,m);
    return ids.map(id=>owned.get(id)).filter(Boolean);
  }
  // Register stable companion keys before loading saves. create(player, level)
  // builds the fighter, look supplies overworld art, absent hides a departed
  // ally and required protects a current story member from being benched.
  // Pass the incoming keys to UltimaxScreen.chooseJoin and commitJoin only
  // after the player accepts. A cancelled choice returns null.
  const cast=new Map();
  function register(key,spec){
    if(!/^[a-z][a-z0-9_-]{0,47}$/.test(key)||Object.hasOwn(Object.prototype,key)||typeof spec?.create!=="function"||key==="player"||key.startsWith("mon-")||cast.has(key))
      throw new Error("Invalid or duplicate Ultimax companion: "+key);
    cast.set(key,spec);
  }
  for(const [key,name] of [["kiryu","Kiryu"],["nishiki","Nishiki"],["majima","Majima"]]){
    register(key,{
      legacy:r=>(key==="kiryu"||key==="nishiki")&&r.metNishiki,
      absent:r=>key==="nishiki"&&r.nishikiLeft,
      get look(){return KAMUROCHO.cast[key].look;},
      create(p,lv){
        const unit=Ultimax.yakuza(name,lv,key);
        unit.hp=unit.maxHp=28+5*(lv-1);
        techniques(unit);
        return unit;
      }
    });
  }
  register("dq1hero",{
    look:{sprite:"dq1hero",width:24,height:32,frames:12,hasRightFrames:true},
    create(p,lv){
      const abilities={};
      for(const [level,name,kind,element,mp,power,target] of [
        [1,"Heal","heal","Light",3,[16,24],"ally"],
        [1,"Sizz","magic","Fire",3,60,"one"],
        [5,"Flame Slash","phys","Fire",5,80,"one"],
        [10,"Midheal","heal","Light",6,[52,68],"ally"],
        [15,"Sizzle","magic","Fire",8,75,"all"],
        [20,"Dragon Slash","phys","Light",8,115,"one"]
      ])if(lv>=level)abilities[name]={name,kind,element,mp,power,target};
      const hp=28+5*(lv-1),mp=10+2*lv;
      const hero=Ultimax.fighter({name:"Hero",race:"Human",lv,avatar:"assets/alefgard/hero.png",
        types:["Fairy"],resource:"MP",hp,maxHp:hp,mp,maxMp:mp,str:7+2*lv,def:6+2*lv,
        int:6+lv,will:6+lv,spd:5+lv,abilities});
      techniques(hero);
      return hero;
    }
  });
  function companions(r,includeBench=false){
    return [...cast.keys()].filter(key=>{
      const spec=cast.get(key);
      return (r.recruits?.includes(key)||spec.legacy?.(r))&&!spec.absent?.(r)&&
        (includeBench||!r.benched?.includes(key));
    });
  }
  const capacity=r=>partySize-1-companions(r).length;
  const monKey=m=>"mon-"+m.personality;
  function toggleCompanion(p,key){
    const r=p.realms;
    if(!companions(r,true).includes(key))return false;
    const bench=new Set(r.benched);
    if(bench.has(key)){
      if(selected(p).length>=capacity(r))return false;
      bench.delete(key);
    }else{
      if(cast.get(key).required?.(r))return false;
      bench.add(key);
    }
    r.benched=[...bench];
    return true;
  }
  // Plan without changing the save. Guests, existing members and incoming
  // recruits are counted once. Only outgoing teammates appear in the picker.
  function planJoin(p,keys){
    const r=p.realms,incoming=[...new Set(keys)];
    if(incoming.some(key=>!cast.has(key)||cast.get(key).absent?.(r)))throw new Error("Unavailable recruit");
    const current=companions(r),mons=selected(p);
    const allies=[...new Set([...current,...incoming])];
    const needed=Math.max(0,1+allies.length+mons.length-partySize);
    const candidates=current.filter(key=>!incoming.includes(key)&&!cast.get(key).required?.(r))
      .map(key=>character(p,key));
    for(const record of mons)candidates.push({key:monKey(record),name:Party.displayName(record),lv:record.level,record});
    if(needed>candidates.length)throw new Error("Too many required party members");
    return {incoming,needed,candidates,names:incoming.map(key=>character(p,key).name)};
  }
  function prepareJoin(p,keys,returning){
    const {incoming,needed,candidates}=planJoin(p,keys);
    if(returning.size!==needed||[...returning].some(key=>!candidates.some(f=>f.key===key)))
      throw new Error("Invalid party replacement");
    const r=p.realms,bench=new Set(r.benched);
    for(const key of incoming)bench.delete(key);
    for(const key of returning)if(cast.has(key))bench.add(key);
    return {
      incoming,
      changes:{
        recruits:[...new Set([...(r.recruits||[]),...incoming])],
        benched:[...bench],
        ultimaxPokemon:selected(p).filter(m=>!returning.has(monKey(m))).map(m=>m.personality)
      }
    };
  }
  function commitJoin(p,join){
    Object.assign(p.realms,join.changes);
  }
  function toggle(p,m){
    const ids=selected(p).map(record=>record.personality);
    const at=ids.indexOf(m.personality);
    if(at>=0)ids.splice(at,1);
    else{
      if(!Party.canFight(m)||!Number.isInteger(m.personality))return false;
      if(ids.length>=capacity(p.realms)||(!p.party.includes(m)&&!p.boxes.some(box=>box.includes(m))))return false;
      ids.push(m.personality);
    }
    p.realms.ultimaxPokemon=ids;
    return true;
  }
  function roster(p,{join}={}){
    if(join)p={...p,realms:{...p.realms,...join.changes}};
    const team=[character(p,"player")];
    const order=[...(p.realms.formation||[])];
    const allies=["player"];
    if(join||!["pokemon","duel"].includes(p.realms.area)){
      allies.push(...companions(p.realms));
      for(let i=1;i<allies.length;i++){
        const key=allies[i],after=order.indexOf(allies[i-1]);
        team.push(character(p,key));
        if(after>=0&&!order.includes(key))order.splice(after+1,0,key);
      }
    }
    const mons=selected(p);
    // Older saves may still have a waiting sixth selection after recruitment.
    for(const m of mons.slice(0,partySize-team.length).filter(Party.canFight)){
      const next=Experience.expForLevel(Experience.growthRate(m.species),m.level+1);
      const key=monKey(m);
      // Always retain the four native slots. Fill the rest with recent
      // level-up moves and remembered techniques from earlier forms.
      const learned=(LEARNSETS_GEN6[m.species]?.levelup||[]).filter(([lv,n])=>lv<=m.level&&MOVES[n]).reverse().map(([,n])=>n);
      const names=[...m.moves.map(s=>s.name),...(p.realms.ultimaxVitals?.[key]?.learned||[]),...learned];
      team.push({...Ultimax.pokemon(m,names),key,record:m,exp:m.exp,nextExp:Math.max(0,next-m.exp)});
    }
    for(const f of team){
      const v=p.realms.ultimaxVitals?.[f.key];
      if(!v)continue;
      f.hp=v.down?0:Math.max(1,f.maxHp-v.damage);
      if(f.resource!=="Heat")f.mp=Math.max(0,f.maxMp-v.spent);
    }
    // A wiped party must still be able to flee and reach a restaurant.
    const front=["player",...(join?.incoming||[])];
    const standing=team.some(f=>f.hp&&!join?.incoming.includes(f.key));
    if(!standing)team[0].hp=1;
    // Guest fighters stand with the player for the rescue, even if the
    // player normally occupies a reserve slot. Keep the saved order intact.
    const rank=f=>join&&front.includes(f.key)?front.indexOf(f.key)-front.length:
      order.includes(f.key)?order.indexOf(f.key):order.length;
    return team.sort((a,b)=>rank(a)-rank(b));
  }
  function award(p,team,foes){
    const exp=foes.reduce((sum,f)=>sum+20+5*f.lv,0);
    const levels=[];
    for(const f of team){
      const m=f.record,moves=[];
      let level;
      if(m){
        const rate=Experience.growthRate(m.species),cap=Player.levelCap(p);
        if(m.level>=cap)continue;
        if(m.shadow&&m.heart!=null){
          if(OrreHeart.banks(m))m.shadowExp=(m.shadowExp||0)+exp;
          continue;
        }
        m.exp=Math.min(Experience.expForLevel(rate,cap),m.exp+exp);
        while(m.level<cap&&m.exp>=Experience.expForLevel(rate,m.level+1)){
          moves.push(...Bag.levelUp(m,{here:p.location.map}));
        }
        level=m.level;
      }else{
        const saved=p.realms.ultimaxExp??={};
        saved[f.key]=Math.min(threshold(100),(saved[f.key]||0)+exp);
        const grown=character(p,f.key);
        level=grown.lv;
        moves.push(...Object.keys(grown.abilities).filter(name=>!f.abilities[name]));
      }
      if(level>f.lv)levels.push({name:f.name,level,record:m,moves});
    }
    return {exp,levels};
  }
  return {restore,selected,capacity,toggle,roster,award,saveVitals,finish,learn,
    register,companions,character,look:key=>cast.get(key)?.look,toggleCompanion,planJoin,prepareJoin,commitJoin};
})();
