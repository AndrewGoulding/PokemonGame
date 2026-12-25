window.RescueIQ=(()=>{
  "use strict";
  const {skills,cap,types,gain}=RescueIQData;
  const ids=skills.map((_,i)=>i).slice(1),defaults=ids.filter(i=>skills[i].on);
  const stats=["atk","def","spAtk","spDef"];
  // Match the move/EXP record for temporary recruits and level-reset dungeons.
  const record=(s,n)=>s.run?.pending?.includes(n)?s.run:(s.run?.temporary||s);
  const points=(s,n)=>record(s,n).iq?.[n]??1;
  const unlocked=(s,n,i)=>Number.isInteger(i)&&i>0&&skills[i]?.points<=points(s,n);
  const active=(s,n)=>(record(s,n).skills?.[n]??defaults).filter(i=>unlocked(s,n,i));
  const has=(s,n,i)=>active(s,n).includes(i);
  function enable(list,i){
    const conflicts=RescueLearnsets.groups.filter(g=>g.includes(i));
    return [...list.filter(j=>j!==i&&!conflicts.some(g=>g.includes(j))),i];
  }
  function toggle(s,n,id){
    if(!unlocked(s,n,id))return false;
    const dest=record(s,n),list=active(s,n);
    (dest.skills??={})[n]=list.includes(id)?list.filter(i=>i!==id):enable(list,id);
    return true;
  }
  function restore(dest,raw,n){
    const iq=raw?.iq?.[n],saved=raw?.skills?.[n];
    if(Number.isInteger(iq))(dest.iq??={})[n]=Math.min(cap,Math.max(1,iq));
    if(Array.isArray(saved)){
      const list=saved.filter(i=>Number.isInteger(i)&&i>0&&skills[i]?.points<=(dest.iq?.[n]??1));
      (dest.skills??={})[n]=list.reduce(enable,[]);
    }
    const bonus=raw?.gummiStats?.[n];
    if(bonus)for(const k of ["hp",...stats])if(Number.isInteger(bonus[k])&&bonus[k]>0)
      ((dest.gummiStats??={})[n]??={})[k]=Math.min(k==="hp"?999:255,bonus[k]);
  }
  function affinity(type,defender){
    if(type===defender)return gain.favorite;
    // Steel resisted both Ghost and Dark in generation III.
    const scale=defender==="Steel"&&["Dark","Ghost"].includes(type)?0.5:TYPE_CHART[type]?.[defender]??1;
    return scale===0?gain.immune:scale<1?gain.resist:scale>1?gain.weak:gain.neutral;
  }
  function feed(s,n,id,area){
    const type=types[id-86],F=RescueFriends,k="item"+id;
    if(!type||!s[k]||RescueBag.blocked(s,id))return;
    if(area?(s.run||!F.residents(s,area).includes(n)):!F.party(s).includes(n))return;
    const dest=record(s,n),before=points(s,n),targets=RescueBattle.profiles[F.speciesName(n)].types;
    const favorite=targets.includes(type);
    // The export specifies individual scores but leaves dual-type rounding open.
    const score=targets.reduce((total,t)=>total+affinity(type,t),0);
    const after=Math.min(cap,before+score);
    (dest.iq??={})[n]=after;
    if(s.run&&n===F.leader(s))s.run.belly=Math.min(s.run.maxBelly,s.run.belly+(favorite?20:15));
    const boosted=[];
    if(area&&favorite){
      const bonus=(dest.gummiStats??={})[n]??={};
      const current=RescueProgress.stats(n,F.level(s,n),s);
      for(const stat of stats)if(current[stat]<255){
        bonus[stat]=(bonus[stat]||0)+1;
        boosted.push(stat);
      }
    }
    RescueItems.consume(s,id);
    return {gain:after-before,after,boosted,learned:ids.filter(i=>skills[i].points>before&&skills[i].points<=after)};
  }
  return {ids,points,active,has,toggle,restore,affinity,feed,unlocked,record};
})();
