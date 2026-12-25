window.RescueMoves=(()=>{
  "use strict";
  const D=RescueLearnsets,byName=new Map(),info=new Map();
  // Keep the normal form first. The last Rayquaza row is an empty placeholder.
  for(const [name,levels,tm] of D.species)if(!byName.has(name))byName.set(name,{levels,tm});
  for(const [name,pp,power] of D.moves)info.set(name,{pp,power});
  const machines=D.machines.map(([id,price,hm])=>({id,name:D.moves[id][0],price,hm}));
  const hm=new Set(machines.filter(m=>m.hm).map(m=>m.name));
  const row=n=>byName.get(RescueFriends.speciesName(n));
  const record=(s,n)=>s.run?.pending?.includes(n)?s.run:(s.run?.temporary||s);
  function pool(n,lv,after=0){
    return (row(n)?.levels||[]).filter(([l])=>l>after&&l<=lv).map(([,id])=>D.moves[id][0]);
  }
  // Some evolved species repeat their starting moves later in the table.
  const wild=(n,lv)=>[...new Set(pool(n,lv).reverse())].slice(0,4).reverse();
  const known=(s,n)=>record(s,n).moves?.[n]||wild(n,RescueProgress.level(s,n));
  const links=(s,n)=>record(s,n).links?.[n]||[];
  const pp=(s,n,m)=>record(s,n).movePP?.[n]?.[m]??info.get(m)?.pp??1;
  function unlink(s,n,m){
    const dest=record(s,n);
    if(!dest.links?.[n])return;
    dest.links[n]=dest.links[n].map(group=>group.filter(v=>v!==m)).filter(group=>group.length>1);
    if(!dest.links[n].length)delete dest.links[n];
    if(!Object.keys(dest.links).length)delete dest.links;
  }
  function link(s,n,moves){
    if(moves.length<2||moves.length>4||new Set(moves).size!==moves.length||
       !moves.every(m=>!RescueCombat.charging(m)&&known(s,n).includes(m)&&pp(s,n,m)>0))return false;
    for(const m of moves)unlink(s,n,m);
    const dest=record(s,n);
    ((dest.links??={})[n]??=[]).push([...moves]);
    return true;
  }
  function emptyPP(s,n,m){
    if(!known(s,n).includes(m))return;
    const dest=record(s,n);
    ((dest.movePP??={})[n]??={})[m]=0;
    unlink(s,n,m);
  }
  function spendPP(s,n,m){
    const dest=record(s,n),left=pp(s,n,m);
    if(left<=1)emptyPP(s,n,m);
    else ((dest.movePP??={})[n]??={})[m]=left-1;
  }
  function use(s,n,m,fx=s.run?.fx||{}){
    const group=links(s,n).find(g=>g.includes(m))||[m];
    const used=[];
    for(const move of group){
      const left=pp(s,n,move);
      if(!known(s,n).includes(move)||!left||!RescueCombat.allowed(fx,move))continue;
      spendPP(s,n,move);
      used.push(move);
    }
    return used;
  }
  function learn(s,n,m,slot,shop=false){
    const dest=record(s,n),list=[...known(s,n)];
    if(!info.has(m)||list.includes(m))return false;
    if(list.length===4){
      if(!Number.isInteger(slot)||!list[slot]||(!shop&&hm.has(list[slot])))return false;
      unlink(s,n,list[slot]);
      if(dest.movePP?.[n])delete dest.movePP[n][list[slot]];
      list[slot]=m;
    }else list.push(m);
    (dest.moves??={})[n]=list;
    return true;
  }
  function advance(s,n,old,lv,prompts){
    const dest=record(s,n);
    (dest.moves??={})[n]??=wild(n,old);
    if(n!==RescueFriends.leader(s))return;
    for(const m of pool(n,lv,old)){
      if(known(s,n).includes(m))continue;
      if(!learn(s,n,m))prompts?.push([n,m]);
    }
  }
  function forget(s,n,m){
    const list=known(s,n);
    if(s.run||list.length<=1||!list.includes(m))return false;
    unlink(s,n,m);
    if(s.movePP?.[n])delete s.movePP[n][m];
    s.moves[n]=list.filter(v=>v!==m);
    return true;
  }
  function relearnable(s,n){
    return [...new Set(pool(n,RescueProgress.level(s,n)))].filter(m=>!known(s,n).includes(m));
  }
  function compatible(n,m){return !!row(n)?.tm.includes(m.id);}
  function owned(s,m){return m.hm?s.story.includes(m.name):s.tms.includes(m.id);}
  function teach(s,n,id,slot){
    const m=machines.find(t=>t.id===id);
    if(!m||!compatible(n,m)||!owned(s,m)||!learn(s,n,m.name,slot))return false;
    if(!m.hm){s.tms.splice(s.tms.indexOf(id),1);s.usedTMs++;}
    return true;
  }
  const stars=iq=>D.stars.filter(t=>t<=iq).length;
  function toggle(s,n,id){
    if(!Number.isInteger(id)||id<1||!D.skills[id])return;
    const active=s.skills?.[n]||[],groups=D.groups.filter(g=>g.includes(id));
    (s.skills??={})[n]=active.includes(id)?active.filter(i=>i!==id):
      [...active.filter(i=>!groups.some(g=>g.includes(i))),id];
  }
  function restore(dest,raw,n,lv){
    const saved=raw?.moves?.[n];
    if(Array.isArray(saved)){
      const list=[...new Set(saved.filter(m=>info.has(m)))].slice(0,4);
      if(list.length)(dest.moves??={})[n]=list;
    }
    const list=dest.moves?.[n]||wild(n,lv);
    for(const m of list){
      const value=raw?.movePP?.[n]?.[m];
      if(Number.isInteger(value))((dest.movePP??={})[n]??={})[m]=Math.max(0,Math.min(info.get(m).pp,value));
    }
    const groups=raw?.links?.[n];
    if(Array.isArray(groups))for(const group of groups.slice(0,2)){
      if(Array.isArray(group)&&group.every(m=>list.includes(m)))link(dest,n,group);
    }
    if(Number.isInteger(raw?.iq?.[n]))(dest.iq??={})[n]=Math.min(999,Math.max(0,raw.iq[n]));
    if(Array.isArray(raw?.skills?.[n]))for(const id of new Set(raw.skills[n]))toggle(dest,n,id);
  }
  return {known,wild,info,links,link,unlink,emptyPP,spendPP,use,pp,learn,forget,advance,relearnable,machines,compatible,owned,teach,hm,stars,toggle,restore};
})();
