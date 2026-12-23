// Characters have their own progression. Pokémon retain their native growth
// curves and records, regardless of battle position or who ended the fight.
window.UltimaxParty=(()=>{
  "use strict";
  const threshold=lv=>25*lv*(lv-1);
  function restore(r,raw){
    if(Array.isArray(raw?.ultimaxPokemon)){
      r.ultimaxPokemon=[...new Set(raw.ultimaxPokemon.filter(id=>Number.isInteger(id)&&id>=0&&id<=0xffffffff))].slice(0,6);
    }
    for(const [key,v] of Object.entries(raw?.ultimaxVitals||{})){
      if(!/^(player|kiryu|nishiki|mon--?\d+)$/.test(key)||!v)continue;
      const points=n=>Number.isSafeInteger(n)&&n>0?n:0;
      (r.ultimaxVitals??={})[key]={damage:points(v.damage),spent:points(v.spent),down:v.down===true,
        learned:Array.isArray(v.learned)?v.learned.filter(n=>typeof n==="string"&&Object.hasOwn(MOVES,n)).slice(0,Ultimax.abilityLimit):[]};
    }
    for(const key of ["player","kiryu","nishiki"]){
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
    const unit=key==="player"?Ultimax.hero(p,lv):Ultimax.yakuza(key==="kiryu"?"Kiryu":"Nishiki",lv,key);
    if(key!=="player")unit.hp=unit.maxHp=28+5*(lv-1);
    techniques(unit);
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
  const capacity=r=>r.metNishiki&&!r.nishikiLeft?5:6;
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
  function roster(p,{rescue=false}={}){
    const team=[character(p,"player")];
    const order=[...(p.realms.formation||[])];
    const allies=["player"];
    if(rescue||(p.realms.metNishiki&&["hub","kamurocho"].includes(p.realms.area))){
      allies.push("kiryu");
      if(rescue||!p.realms.nishikiLeft)allies.push("nishiki");
      for(let i=1;i<allies.length;i++){
        const key=allies[i],after=order.indexOf(allies[i-1]);
        team.push(character(p,key));
        if(after>=0&&!order.includes(key))order.splice(after+1,0,key);
      }
    }
    // A sixth selection waits while both story allies occupy slots.
    for(const m of selected(p).slice(0,8-team.length).filter(Party.canFight)){
      const next=Experience.expForLevel(Experience.growthRate(m.species),m.level+1);
      const key="mon-"+m.personality;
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
    const standing=team.some(f=>f.hp&&(!rescue||f.key==="player"||f.record));
    if(!standing)team[0].hp=1;
    // Guest fighters stand with the player for the rescue, even if the
    // player normally occupies a reserve slot. Keep the saved order intact.
    const rank=f=>rescue&&allies.includes(f.key)?allies.indexOf(f.key)-3:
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
  return {restore,selected,capacity,toggle,roster,award,saveVitals,finish,learn};
})();
