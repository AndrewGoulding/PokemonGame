// Species growth is independent of the short battle system's EXP awards.
window.RescueProgress=(()=>{
  "use strict";
  const table=name=>RescueGrowth[RescueFriends.speciesName(name)][1];
  const record=(s,name)=>s.run?.pending?.includes(name)?s.run:(s.run?.temporary??s);
  // Saves predating the level-5 start may still have level-1 starters.
  function initial(s,name){
    const levels=RescueScripted.levels;
    if(s.starterLevel===5){
      if(name===RescueQuiz.hero(s))return levels["Starter (Player)"];
      if(name===s.partner)return levels.Partner;
    }
    if(!s.story)return 1;
    if(name==="Magnemite"&&(s.story.includes("friends")||s.cleared.includes(1)))return levels.Magnemite;
    if(name==="Absol"&&s.cleared.includes(11))return levels.Absol;
    if(name==="Smeargle")return s.cleared.includes(53)||s.story.includes("Smeargle rescued")?levels.Smeargle:1;
    return s.story.includes(name)?RescueFollowups.recruits[name]?.level??levels[name]??1:1;
  }
  function level(s,name){
    const dest=record(s,name);
    return dest.levels?.[name]||initial(dest,name);
  }
  function stats(name,lv,s){
    const record=s&&RescueIQ.record(s,name);
    const bonuses=record?.gummiStats?.[name],history=record?.evolution?.[name];
    name=RescueFriends.speciesName(name);
    const p={...RescueBattle.profiles[name]},rows=RescueGrowth[name][2];
    for(let i=0;i<lv;i++){
      const [hp,atk,spAtk,def,spDef]=rows[i];
      p.hp+=hp;p.atk+=atk;p.spAtk+=spAtk;p.def+=def;p.spDef+=spDef;
    }
    for(let i=0;i<(history?.length||0);i++){
      const [before,at]=history[i],next=history[i+1]?.[0]||name;
      const old=stats(before,Math.min(lv,at)),after=stats(next,Math.min(lv,at));
      for(const k of ["hp","atk","def","spAtk","spDef"])p[k]+=old[k]-after[k];
    }
    if(bonuses?.hp)p.hp=Math.min(999,p.hp+bonuses.hp);
    if(bonuses)for(const k of ["atk","def","spAtk","spDef"])if(bonuses[k])p[k]=Math.min(255,p[k]+bonuses[k]);
    return p;
  }
  function total(s,name){
    return record(s,name).exp?.[name]??table(name)[level(s,name)-1];
  }
  function summary(s,name){
    const xp=total(s,name),lv=level(s,name);
    return "EXP "+xp+(lv===100?"   MAX":"   Next "+(table(name)[lv]-xp));
  }
  function restore(dest,raw,name){
    const curve=table(name);
    const lv=Math.max(1,Math.min(100,(raw?.levels?.[name]|0)||initial(dest,name)));
    const floor=curve[lv-1],next=curve[lv]??floor;
    const saved=raw?.exp?.[name];
    // Older saves advanced every five wins. Preserve their partial progress.
    const partial=Math.max(0,raw?.wins?.[name]|0)%5;
    const xp=Number.isSafeInteger(saved)?saved:floor+Math.floor((next-floor)*partial/5);
    if(raw?.levels?.[name])dest.levels[name]=lv;
    if(xp>floor&&lv<100)(dest.exp??={})[name]=Math.min(next-1,xp);
  }
  function gain(s,name,amount,prompts,levelUps){
    const dest=record(s,name),curve=table(name),old=level(s,name);
    if(old===100||!Number.isSafeInteger(amount)||amount<=0)return 0;
    const xp=Math.min(curve[99],total(s,name)+amount);
    let lv=old;
    while(lv<100&&xp>=curve[lv])lv++;
    if(xp>curve[lv-1])(dest.exp??={})[name]=xp;
    else if(dest.exp)delete dest.exp[name];
    if(lv===old)return 0;
    if(levelUps){
      const before=stats(name,old,s),after=stats(name,lv,s);
      const gains=[];
      for(const [key,label] of Object.entries({hp:"HP",atk:"Attack",def:"Defense",spAtk:"Sp. Atk.",spDef:"Sp. Def."})){
        const increase=after[key]-before[key];
        if(increase>0)gains.push(label+" went up "+increase+"!");
      }
      levelUps.push({name,lv,gains});
    }
    RescueMoves.advance(s,name,old,lv,prompts);
    dest.levels[name]=lv;
    if(s.run){
      const r=s.run,extra=stats(name,lv).hp-stats(name,old).hp;
      if(name===RescueFriends.leader(s))r.hp+=extra;
      else if(r.pending?.includes(name))r.recruitHP[name]+=extra;
      else if(r.allyHP?.[name]>0)r.allyHP[name]+=extra;
    }
    return lv-old;
  }
  function reward(foe,lv,usage="regular_attack_only"){
    // Red Rescue Team 0x0808dd18 truncates the level bonus before move modifiers.
    const base=RescueGrowth[foe][0];
    const scaled=base+Math.trunc(base*(lv-1)/10);
    return Math.floor(scaled*RescueBattle.expMultipliers[usage]);
  }
  function encounter(s,foe,lv){
    // Snapshot before recruiting the defeated enemy. Existing recruits participate.
    const members=RescueFriends.party(s).filter(n=>n!==s.run?.escort);
    let usage="regular_attack_only";
    function record({kind,damage=0,missed=false,affected=false}){
      if(missed||usage==="linked_move")return;
      if(kind==="self"&&affected)usage="single_move";
      if(damage>0&&(kind==="move"||kind==="linked"))
        usage=kind==="linked"?"linked_move":"single_move";
    }
    function finish(cause="party",prompts,levelUps){
      const xp=reward(foe,lv,cause==="environment"?"indirect_environment_ko":usage);
      const active=RescueFriends.party(s);
      const recipients=members.filter(name=>xp>0&&active.includes(name)&&level(s,name)<100);
      const promoted=recipients.filter(name=>gain(s,name,xp,prompts,levelUps)>0);
      return {xp,promoted,recipients};
    }
    return {record,finish};
  }
  function joySeed(s,name,prompts,levelUps){
    if(!s.joySeeds||!RescueFriends.party(s).includes(name))return false;
    const lv=level(s,name);
    if(lv>=100)return false;
    gain(s,name,table(name)[lv]-total(s,name),prompts,levelUps);
    RescueItems.consume(s,74);
    return true;
  }
  return {level,stats,total,summary,restore,gain,reward,encounter,joySeed};
})();
