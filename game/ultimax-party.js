// Characters have their own progression. Pokémon retain their native growth
// curves and records, regardless of battle position or who ended the fight.
window.UltimaxParty=(()=>{
  "use strict";
  const threshold=lv=>25*lv*(lv-1);
  function restore(r,raw){
    for(const key of ["player","kiryu"]){
      const n=raw?.ultimaxExp?.[key];
      if(Number.isSafeInteger(n)&&n>0)(r.ultimaxExp??={})[key]=Math.min(n,threshold(100));
    }
  }
  function character(p,key){
    const exp=p.realms.ultimaxExp?.[key]||0;
    let lv=1;
    while(lv<100&&exp>=threshold(lv+1))lv++;
    const unit=key==="player"?Ultimax.hero(p,lv):Ultimax.yakuza("Kiryu",lv,"kiryu");
    return {...unit,key,exp,nextExp:lv===100?0:threshold(lv+1)-exp};
  }
  function roster(p){
    const team=[character(p,"player")];
    const order=[...(p.realms.formation||[])];
    if(p.realms.debtCollected&&["hub","kamurocho"].includes(p.realms.area)){
      team.push(character(p,"kiryu"));
      if(!order.includes("kiryu")&&order.includes("player"))order.splice(order.indexOf("player")+1,0,"kiryu");
    }
    for(const m of p.party.filter(Party.canFight).slice(0,6)){
      const next=Experience.expForLevel(Experience.growthRate(m.species),m.level+1);
      team.push({...Ultimax.pokemon(m),key:"mon-"+m.personality,record:m,exp:m.exp,nextExp:Math.max(0,next-m.exp)});
    }
    const rank=f=>order.includes(f.key)?order.indexOf(f.key):8;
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
        level=character(p,f.key).lv;
      }
      if(level>f.lv)levels.push({name:f.name,level,record:m,moves});
    }
    return {exp,levels};
  }
  return {restore,roster,award};
})();
