window.RescueIQ=(()=>{
  "use strict";
  const {skills,cap,types,groups,iq,belly}=RescueIQData;
  const ids=skills.map((_,i)=>i).slice(1),defaults=ids.filter(i=>skills[i].on);
  const stats=["atk","spAtk","def","spDef"];
  // Match the move/EXP record for temporary recruits and level-reset dungeons.
  const record=(s,n)=>s.run?.pending?.includes(n)?s.run:(s.run?.temporary||s);
  const points=(s,n)=>record(s,n).iq?.[n]??1;
  const unlocked=(s,n,i)=>Number.isInteger(i)&&i>0&&skills[i]?.points<=points(s,n);
  const active=(s,n)=>(record(s,n).skills?.[n]??defaults).filter(i=>unlocked(s,n,i));
  const has=(s,n,i)=>active(s,n).includes(i);
  function enable(list,i){
    return [...list.filter(j=>groups[j]!==groups[i]),i];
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
  const affinity=(type,defender)=>iq[types.indexOf(defender)]?.[types.indexOf(type)]??0;
  function nourish(s,n,id,area,targets=RescueBattle.profiles[RescueFriends.speciesName(n)].types){
    const type=types[id-86],dest=record(s,n),before=points(s,n);

    const score=targets.reduce((total,t)=>total+affinity(type,t),0);
    const after=Math.min(cap,before+score);
    (dest.iq??={})[n]=after;
    if(s.run&&n===RescueFriends.leader(s)){
      const amount=targets.reduce((sum,t)=>sum+(belly[types.indexOf(t)]?.[id-86]||0),0);
      s.run.belly=Math.min(s.run.maxBelly,s.run.belly+amount);
      if(s.run.belly===s.run.maxBelly)s.run.hunger=0;
    }
    const boosted=[];
    // B24E 08091688 uses the combined score before capping IQ. In a
    // Friend Area roll one stat unless a score above eight wins all four.
    if(area){
      const all=score>8&&RescueMissions.townRoll(s,16)===10;
      const chosen=all?stats:[stats[RescueMissions.townRoll(s,4)]];
      const bonus=(dest.gummiStats??={})[n]??={};
      const current=RescueProgress.stats(n,RescueFriends.level(s,n),s);
      for(const stat of chosen)if(current[stat]<255){
        bonus[stat]=(bonus[stat]||0)+1;
        boosted.push(stat);
      }
    }

    return {gain:after-before,after,boosted,learned:ids.filter(i=>skills[i].points>before&&skills[i].points<=after)};
  }
  function feed(s,n,id,area){
    const F=RescueFriends;
    if(!types[id-86]||!s["item"+id]||RescueBag.blocked(s,id))return;
    if(area?(s.run||!F.residents(s,area).includes(n)):!F.party(s).includes(n))return;
    RescueItems.consume(s,id);
    return nourish(s,n,id,area);
  }
  return {nourish,ids,points,active,has,toggle,restore,affinity,feed,unlocked,record};
})();
