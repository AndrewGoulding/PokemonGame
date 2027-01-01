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
  // B24E 0x6ad3c runs 0x72ac8 once per file entry, including shopkeepers
  // and zero-weight rows. Each learned move after slot four replaces one slot.
  function preload(table,r){
    return RescueSpawns.tables[table].map(([id,level])=>{
      const slots=[0,0,0,0];
      let count=0;
      for(const [lv,move] of D.species[id][1]){
        if(lv>level)break;
        slots[count<4?count++:RescueRng.int(r,4)]=move;
      }
      if(!slots[0])slots[0]=368;
      return slots;
    });
  }
  function enemy(f,name,level){
    const slots=f?.enemyMoves?.[name]?.[level];
    return slots?slots.filter(Boolean).map(id=>D.moves[id][0]):wild(name,level);
  }
  // Repeated level-up moves occupy independent slots. Keep the first key
  // compatible with existing saves and distinguish additional copies by slot.
  function enemyPP(f,name,level,saved){
    const result={};
    enemy(f,name,level).forEach((move,i)=>{
      const key=Object.hasOwn(result,move)?move+"#"+i:move;
      const max=info.get(move).pp;
      result[key]=Number.isInteger(saved?.[key])?Math.min(max,Math.max(0,saved[key])):max;
    });
    return result;
  }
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
  // Older saves can store link order independently of move slot order.
  function groups(s,n){
    const chains=links(s,n);
    return known(s,n).filter(m=>!chains.some(g=>g.slice(1).includes(m)))
      .map(m=>chains.find(g=>g[0]===m)||[m]);
  }
  function configure(s,n,move,on){
    if(!known(s,n).includes(move))return;
    if(n===RescueFriends.leader(s)){
      if(on)(s.setMoves??={})[n]=move;
      else if(s.setMoves)delete s.setMoves[n];
    }else{
      const disabled=new Set(s.disabled?.[n]);
      for(const m of links(s,n).find(g=>g.includes(move))||[move]){
        if(on)disabled.delete(m);else disabled.add(m);
      }
      (s.disabled??={})[n]=[...disabled];
    }
  }
  function forgetGroup(s,n,group,next){
    const list=known(s,n);
    if(s.run||!group.length||!group.every(m=>list.includes(m)))return false;
    if(next&&!relearnable(s,n).includes(next))return false;
    if(!next&&group.length>=list.length)return false;
    // With four slots full the shop temporarily adds the recalled move
    // before deleting the selected sequence, even a four-move chain.
    if(next)(s.moves??={})[n]=[...list,next];
    for(const m of group)forget(s,n,m);
    if(next)RescueRecords.remember(s);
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
  function clearMove(s,n,m){
    const dest=record(s,n);
    unlink(s,n,m);
    if(dest.movePP?.[n])delete dest.movePP[n][m];
    if(dest.ginseng?.[n])delete dest.ginseng[n][m];
    // A reset dungeon has temporary moves. Leave the home moveset intact.
    for(const data of s.run&&dest!==s.run?[dest,s.run]:[dest]){
      if(data.setMoves?.[n]===m)delete data.setMoves[n];
      if(data.disabled?.[n])data.disabled[n]=data.disabled[n].filter(v=>v!==m);
    }
  }
  function learn(s,n,m,slot,shop=false){
    const dest=record(s,n),list=[...known(s,n)];
    if(!info.has(m)||list.includes(m))return false;
    if(list.length===4){
      if(!Number.isInteger(slot)||!list[slot]||(!shop&&hm.has(list[slot])))return false;
      clearMove(s,n,list[slot]);
      list[slot]=m;
    }else list.push(m);
    (dest.moves??={})[n]=list;
    if(dest===s)RescueRecords.remember(s);
    return true;
  }
  function advance(s,n,old,lv,prompts){
    const dest=record(s,n);
    (dest.moves??={})[n]??=wild(n,old);
    for(const m of pool(n,lv,old)){
      if(known(s,n).includes(m))continue;
      if(!learn(s,n,m))prompts?.push([n,m]);
    }
  }
  function forget(s,n,m){
    const list=known(s,n);
    if(s.run||list.length<=1||!list.includes(m))return false;
    clearMove(s,n,m);
    (s.moves??={})[n]=list.filter(v=>v!==m);
    return true;
  }
  function relearnable(s,n){
    const learned=pool(n,RescueProgress.level(s,n));
    for(const [prior,lv] of record(s,n).evolution||[])learned.push(...pool(prior,lv));
    return [...new Set(learned)].filter(m=>!known(s,n).includes(m));
  }
  function compatible(n,m){return !!row(n)?.tm.includes(m.id);}
  function owned(s,m){return m.hm?!s.run&&RescueBag.amount(s,RescueItems.hmId(m.name))>0:s.tms.includes(m.id);}
  function teach(s,n,id,slot){
    const m=machines.find(t=>t.id===id);
    if(!m||!compatible(n,m)||!owned(s,m)||!learn(s,n,m.name,slot))return false;
    if(!m.hm){
      const item=RescueItems.machines.find(i=>RescueCombat.items[i].move===id);
      RescueItems.consume(s,item);
      RescueItems.receive(s,124);
      (s.usedMachines??=[]).push(item);
    }
    return true;
  }
  const stars=iq=>D.stars.filter(t=>t<=iq).length;
  const toggle=RescueIQ.toggle;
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
    if(list.includes(raw?.setMoves?.[n]))(dest.setMoves??={})[n]=raw.setMoves[n];
    if(Array.isArray(raw?.disabled?.[n]))(dest.disabled??={})[n]=list.filter(m=>raw.disabled[n].includes(m));
    const groups=raw?.links?.[n];
    if(Array.isArray(groups))for(const group of groups.slice(0,2)){
      if(Array.isArray(group)&&group.every(m=>list.includes(m)))link(dest,n,group);
    }
    for(const [m,v] of Object.entries(raw?.ginseng?.[n]||{}))if(list.includes(m)&&Number.isInteger(v)&&v>0)
      ((dest.ginseng??={})[n]??={})[m]=Math.min(99,v);
    RescueIQ.restore(dest,raw,n);
  }
  return {known,groups,configure,forgetGroup,wild,preload,enemy,enemyPP,info,links,link,unlink,emptyPP,spendPP,use,pp,learn,forget,advance,relearnable,machines,compatible,owned,teach,hm,stars,toggle,restore};
})();
