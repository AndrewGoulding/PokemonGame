// B24E monster parameters and the checks in SetMonEvolveStatus.
window.RescueEvolution=(()=>{
  "use strict";
  const F=RescueFriends,I=RescueItems;
  const species=id=>RescueLearnsets.species[id][0];
  const routes=RescueEvolutionData.map(([from,to,type,main,extra])=>{
    const items=type===3?[main]:[];
    const second={4:118,8:48,9:49,10:47}[extra];
    if(second)items.push(second);
    return {from:species(from),to:species(to),type,main,extra,items};
  });
  const options=n=>routes.filter(row=>row.from===F.speciesName(n));
  const unlocked=s=>s.cleared.includes(17)&&s.story.includes("Luminous Cave");
  const solo=s=>!s.run&&unlocked(s)&&F.rosterParty(s).length===1;
  function room(s,n,to){
    const a=F.home(to);
    if(!a||!F.owned(s,a))return "You need the Friend Area "+a?.name+".";
    if(F.members(s).filter(k=>k!==n&&F.home(k)===a).length>=a.capacity)return a.name+" is full.";
  }
  function check(s,n,row,items,roll){
    const {type,main,extra,to}=row;
    const block=room(s,n,to);
    if(block)return block;
    if(type===1&&F.level(s,n)<main)return "You need to reach Lv. "+main+".";
    if(type===2&&RescueIQ.points(s,n)<main)return "You need "+main+" IQ points.";
    if(!row.items.every(id=>items.includes(id)))return "You need "+row.items.map(I.label).join(" and ")+".";
    if(extra>=5&&extra<=7){
      const {atk,def}=RescueProgress.stats(n,F.level(s,n),s);
      if(Math.sign(atk-def)!==[1,-1,0][extra-5])return "Your Attack and Defense do not meet the requirements.";
    }
    if((extra===11||extra===12)&&(roll&1)!==extra-11)return "You cannot evolve that way.";
  }
  const available=(s,id)=>I.quantity(s,id)-Number(s.gear===id||id===46&&!!s.bowHolder);
  // Inspect every branch without drawing a random outcome or offering items.
  function requirements(s,n){
    return options(n).map(row=>{
      const needs=[];
      if(row.type===1)needs.push("Lv. "+row.main);
      if(row.type===2)needs.push(row.main+" IQ");
      if(row.extra>=5&&row.extra<=7)needs.push(["Atk > Def","Atk < Def","Atk = Def"][row.extra-5]);
      if(row.extra===11||row.extra===12)needs.push("random branch");
      needs.push(...row.items.map(I.label));
      const items=row.items.filter(id=>available(s,id)>0);
      const reason=check(s,n,row,items,row.extra===12?1:0);
      return {target:row.to,needs,reason};
    });
  }
  function result(s,items,roll){
    const n=F.leader(s);
    if(!solo(s))return {error:"Only one Pokémon may enter Luminous Cave."};
    if(items.length>2||items.some(id=>!I.catalog.includes(id)||available(s,id)<items.filter(v=>v===id).length))
      return {error:"Check the items in your bag."};
    let target,error="You cannot evolve any further.";
    for(const row of options(n)){
      const reason=check(s,n,row,items,roll);
      if(!reason)target=row.to;
      else error=reason;
    }
    return target?{target}:{error};
  }
  const fields=["nicknames","levels","moves","links","movePP","setMoves","disabled","skills","iq","gummiStats","ginseng","evolution","held","heldQty"];
  function evolve(s,items=[],roll){
    let attempt=result(s,items,roll??0);
    if(roll==null&&options(F.leader(s)).some(row=>row.extra===11)){
      const other=result(s,items,1);
      if(!attempt.error||!other.error){
        if(RescueMissions.townRoll(s,255)&1)attempt=other;
      }
    }
    if(attempt.error)return attempt;
    const n=F.leader(s),lv=F.level(s,n),to=attempt.target;
    const key=F.uniqueKey(s,to),oldHome=F.home(n);
    const shed=to==="Ninjask"&&!room(s,null,"Shedinja")?F.uniqueKey(s,"Shedinja"):null;
    for(const id of items)I.consume(s,id);
    // The cartridge copies the individual, then sets EXP to the new
    // species' threshold. Leave EXP implicit until the next gain.
    s.levels[n]=lv;
    s.moves[n]=[...RescueMoves.known(s,n)];
    (s.evolution??={})[n]=[...(s.evolution[n]||[]),[F.speciesName(n),lv]];
    for(const field of fields){
      const data=s[field];
      if(data?.[n]===undefined)continue;
      data[key]=data[n];
      if(shed&&field!=="nicknames"&&field!=="held"&&field!=="heldQty")data[shed]=structuredClone(data[n]);
      delete data[n];
    }
    delete s.exp[n];
    if(s.bowHolder===n)s.bowHolder=key;
    const index=s.recruits.indexOf(n);
    if(index>=0)s.recruits[index]=key;
    else {
      const role=[RescueQuiz.hero(s),s.partner,"Magnemite"].find(k=>F.identity(s,k)===n);
      (s.identities??={})[role]=key;
    }
    if(shed){s.recruits.push(shed);RescueRecords.join(s);}
    RescueMissions.seen(s,F.speciesName(n));
    RescueMissions.seen(s,to);
    if(shed)RescueMissions.seen(s,"Shedinja");
    RescueStory.give(s,oldHome.name);
    s.leader=key;
    s.numEvolved=Math.min(99999,(s.numEvolved||0)+1);
    RescueRecords.remember(s);
    return {target:key,shed};
  }
  // History is per individual. Derive the old stats from that species'
  // growth up to each change, then use the new gains from that point on.
  function restore(s,raw){
    // A story restart keeps existing evolutions. New ones still require the cave.
    if(!unlocked(s)&&!raw?.evolution)return;
    if(raw.numEvolved>0)s.numEvolved=Math.min(99999,raw.numEvolved|0);
    for(const [key,path] of Object.entries(raw.evolution||{})){
      if(!F.home(key)||!Array.isArray(path)||!path.length||path.length>2)continue;
      let prev=0;
      if(path.every((step,i)=>{
        if(!Array.isArray(step)||typeof step[0]!=="string")return false;
        const [name,lv]=step,to=path[i+1]?.[0]??F.speciesName(key);
        if(!RescueGrowth[name]||!Number.isInteger(lv)||lv<1||lv<prev||lv>(raw.levels?.[key]||0)||lv>100)return false;
        prev=lv;
        return options(name).some(row=>row.to===to)||name==="Nincada"&&to==="Shedinja";
      }))(s.evolution??={})[key]=path;
    }
    for(const role of [RescueQuiz.hero(s),s.partner,"Magnemite"]){
      const key=raw.identities?.[role];
      if(s.evolution?.[key]?.[0][0]===role)(s.identities??={})[role]=key;
    }
  }
  // Tile actions 16 and higher refer to fixed room entity records.
  function place(f,raw){
    const contents={70:"Fly",72:"Dive",73:"Waterfall",74:47,76:46,77:175,78:209,79:48,80:49,
      82:"Cut",84:"Flash",85:"Rock Smash"};
    const door=raw.chamber.find(v=>v.action===12)?.k;
    const prize=raw.chamber.find(v=>contents[v.action]);
    if(prize&&door!=null){
      f.treasure={k:prize.k,item:contents[prize.action],door,locked:true,cells:raw.chamber};
    }else{
      const open={54:54,109:109,110:110,226:"Surf",227:"Strength"};
      const loot=raw.fixedItems.find(v=>open[v.id]);
      if(loot)f.treasure={k:loot.k,item:open[loot.id]};
    }
  }
  function restoreRoom(f,r){
    const t=f.treasure;
    if(!t)return;
    if(t.locked&&r.spent?.includes(t.door)){
      for(const {k,terrain} of t.cells)f.tiles[k]=terrain===2?3:terrain;
      t.locked=false;
    }
    if(r.spent?.includes(t.k))delete f.treasure;
  }
  function unlock(s,f){
    const t=f.treasure;
    if(!t?.locked||!s.item123||RescueBag.blocked(s,123))return false;
    I.consume(s,123);
    (s.run.spent??=[]).push(t.door);
    restoreRoom(f,s.run);
    Rescue.updateTerrain(s);
    return true;
  }
  function prize(s,item){
    const duplicate=I.owned(s,typeof item==="string"?I.hmId(item):item);
    return duplicate?118:item;
  }
  function collect(s,f){
    if(!f.treasure||f.treasure.locked)return;
    const {k,item}=f.treasure;
    const reward=prize(s,item),hm=typeof reward==="string";
    const id=hm?I.hmId(reward):reward;
    if(!RescueBag.fits(s,id))return s.run.zone===36?RescueDirection.solarText[3]:"Your bag is full.";
    I.receive(s,id);
    if(hm)RescueStory.give(s,reward);
    (s.run.spent??=[]).push(k);
    delete f.treasure;
    const label=hm?reward:I.label(reward);
    if(s.run.zone===36)return RescueDirection.solarText[hm?1:2].replace("$i0",label);
    return "Found "+label+"!";
  }
  return {available,place,restoreRoom,unlock,prize,collect,routes,options,requirements,unlocked,solo,check,result,evolve,restore};
})();
