// Ordinary B24E jobs. Scripted notices and legacy requests stay in RescueStory.
window.RescueMissions=(()=>{
  "use strict";
  const D=RescueMissionData;
  const ranks=["Normal","Bronze","Silver","Gold","Platinum","Diamond","Lucario"];
  const grades=["E","D","C","B","A","S","★"];
  const names=["Rescue","Rescue","Escort","Find","Deliver"];
  const areas=["Sky Blue Plains","Boulder Cave","Dragon Cave","Mt. Moonview"];
  const species=id=>RescueLearnsets.species[id]?.[0];
  const rank=points=>D.ranks.findIndex(n=>Math.min(99999999,points)<n);
  function rating({zone,depth,type}){
    const difficulty=Math.min(15,(D.floors[zone]?.list[depth]??1)+(type===2?2:0));
    const grade=Math.min(6,difficulty>>1);
    return {difficulty,grade,letter:grades[grade],points:D.points[difficulty]};
  }
  function summary(s){
    const points=s.missions?.points||0,i=rank(points);
    return ranks[i]+" Rank • "+points+" pts"+(i<6?"\n"+(D.ranks[i]-points)+" to "+ranks[i+1]:"");
  }
  const sort=(a,b)=>a.zone-b.zone||a.depth-b.depth;
  const validItem=id=>RescueItems.catalog.includes(id)||id===234||id===235;
  const validMon=id=>Number.isInteger(id)&&id>0&&id<=414&&Object.hasOwn(RescueGrowth,species(id));
  const sameJob=(a,b)=>a.zone===b.zone&&a.depth===b.depth&&a.seed===b.seed;
  const accepted=(s,j)=>s.missions.list.some(v=>sameJob(v,j));
  function load(s,m){
    if(!m)return;
    const state=s.missions={points:Math.max(0,Math.min(99999999,m.points|0)),day:m.day|0,seed:m.seed>>>0,
      seen:Array.isArray(m.seen)?[...new Set(m.seen.filter(validMon))]:[]};
    const used=new Set();
    for(const group of ["list","mail","board"]){
      const out=state[group]=[];
      if(!Array.isArray(m[group]))continue;
      for(const j of m[group]){
        if(!j||!Number.isInteger(j.zone)||!s.cleared.includes(j.zone)||!Number.isInteger(j.depth)||
           !D.floors[j.zone]?.list[j.depth]||!names[j.type]||!Number.isInteger(j.type)||
           !validMon(j.client)||!validMon(j.target)||!validItem(j.item)||!validItem(j.prize)||
           ![0,1,2,3,5,6,7,8,9].includes(j.reward)||j.reward===9&&!areas.includes(j.area))continue;
        const key=j.zone+"/"+j.depth;
        // Accepted requests remain posted until the next board refresh.
        if(used.has(key)&&!(group==="board"&&accepted(s,j)&&!out.some(v=>sameJob(v,j))))continue;
        used.add(key);
        const {zone,depth,type,client,target,item,prize,reward}=j;
        const job={zone,depth,type,client,target,item,prize,reward,seed:j.seed>>>0};
        if(reward===9)job.area=j.area;
        if(group==="list"&&j.active&&!conflict(out,job))job.active=true;
        out.push(job);
        if(out.length===(group==="mail"?4:8))break;
      }
    }
  }
  function init(s){
    return s.missions??={points:0,day:-1,seed:crypto.getRandomValues(new Uint32Array(1))[0],seen:[],board:[],list:[],mail:[]};
  }
  // Town Rand32Bit sign-extends the low half. RandInt uses the low 16 bits.
  function random(m){
    const next=()=> (m.seed=(Math.imul(m.seed,1566083941)+1)>>>0)>>16;
    const word=()=>next()<<16|next();
    const int=n=>Math.floor((word()&65535)*n/65536);
    return {word,int,pick:a=>a[int(a.length)]};
  }
  function rewardItem(s,d,rng,exclude=[]){
    const {categories,items}=D.sets[d-1];
    const draw=rows=>{
      const ticket=rng.int(9999);
      return rows.find(([,w])=>w>=ticket)?.[0]??70;
    };
    // 0x803C37C discards a complete category and item selection first.
    const roll=()=>draw(items[draw(categories)]);
    for(let tries=0;tries<256;tries++){
      roll();
      let id=roll();
      while((id===234||id===235)&&s.story.includes("figure"+id))id=roll();
      if(!exclude.includes(id))return id;
    }
    throw Error("No distinct reward in mission set "+d);
  }
  function seen(s,name){
    const id=RescueLearnsets.species.findIndex(row=>row[0]===name);
    if(validMon(id)&&!init(s).seen.includes(id))s.missions.seen.push(id);
  }
  function candidates(s){
    const m=init(s);
    for(const n of RescueFriends.members(s))seen(s,RescueFriends.speciesName(n));
    const post=s.cleared.includes(17);
    return m.seen.filter(i=>!D.never.includes(i)&&!(i>201&&i<=226)&&!(i>=377&&i<=379)&&
      (post||!D.later.includes(i)&&![s.hero,s.partner].includes(species(i)))).sort((a,b)=>a-b);
  }
  function location(zones,occupied,rng){
    const first=rng.int(zones.length);
    for(let i=0;i<zones.length;i++){
      const zone=zones[(first+i)%zones.length],rows=D.floors[zone].list;
      const min=rows.length>>1,size=rows.length-min,start=rng.int(size);
      for(let k=0;k<size;k++){
        const depth=min+(start+k)%size;
        if(rows[depth]&&!occupied.some(j=>j.zone===zone&&(j.type===2||j.depth===depth)))return {zone,depth};
      }
    }
  }
  function generate(s,source,mons,rng){
    const m=s.missions,zones=Object.keys(D.floors).map(Number).filter(i=>s.cleared.includes(i));
    const j=location(zones,[...m.list,...m.board,...m.mail],rng);
    if(!j)return;
    j.type=rng.pick(D.types);
    if(j.type===2&&!rank(m.points))j.type=0;
    j.seed=rng.word()&0xffffff;
    j.client=mons.length?rng.pick(mons):16;
    j.target=mons.length?rng.pick(mons):290;
    if(![1,2].includes(j.type))j.target=j.client;
    const possible=D.floors[j.zone].targets;
    if(!possible.length){
      j.type=0;j.target=j.client;j.item=rewardItem(s,rating(j).difficulty,rng);
    }else j.item=rng.pick(possible);
    if(j.type===4&&!Rescue.rules(j.zone).items)j.type=0;
    const {difficulty,grade}=rating(j);
    j.prize=rewardItem(s,difficulty,rng,[j.item]);
    // Named family, friend, couple and item requests override generic pairs.
    if(j.type===1||j.type===2){
      const bits=rng.word()&(j.type===1?0x70:0x3000);
      const pool=j.type===1?(bits===16?D.family:bits===48?D.friends:[]):bits===0x1000?D.lovers:[];
      const pairs=pool.filter(([a,b])=>mons.includes(a)&&mons.includes(b));
      if(pairs.length){
        const [a,b]=rng.pick(pairs);
        [j.client,j.target]=pool===D.family||rng.word()&16?[a,b]:[b,a];
      }
    }else if(j.type>=3){
      const bits=rng.word()&0x700;
      const pool=bits===0x300?D.favorites:[0x100,0x600].includes(bits)?D.requests:[];
      const pairs=pool.filter(([a,b])=>mons.includes(a)&&possible.includes(b));
      if(pairs.length){[j.client,j.item]=rng.pick(pairs);j.target=j.client;}
    }
    if(source==="mail"){
      const options=[...m.list,...m.mail].some(v=>v.reward===9)?[]:
        RescueFriends.areas.filter(a=>areas.includes(a.name)&&!RescueFriends.owned(s,a));
      const area=options.length?rng.pick(options).name:null;
      j.reward=5+rng.int(5);
      if(j.reward===9){
        if(area&&grade)j.area=area;
        else j.reward=5;
      }
    }else j.reward=rng.int(4);
    return j;
  }
  function refresh(s){
    const m=init(s);
    if(!s.cleared.includes(1)||m.day===s.marketDay||s.run)return m;
    m.day=s.marketDay;m.board=[];
    const rng=random(m),mons=candidates(s);
    for(const key of ["board","mail"]){
      const group=m[key];
      const capacity=4-(s.records?.inbox.length||0);
      if(key==="mail"&&(s.records?.paperDay===s.marketDay||group.length>=capacity||RescueStory.fleeing(s)))continue;
      const limit=key==="board"?5+rng.int(4)-RescueStory.at(s,"bulletin").length:
        group.length+1+rng.int(capacity-group.length);
      while(group.length<limit){
        const job=generate(s,key,mons,rng);
        if(!job)break;
        group.push(job);
      }
      group.sort(sort);
    }
    return m;
  }
  const conflict=(list,j)=>list.some(v=>v.active&&v.zone===j.zone&&(v.depth===j.depth||v.type===2&&j.type===2));
  function accept(s,j){
    const m=s.missions,group=m.board.includes(j)?m.board:m.mail;
    if(s.run||!group.includes(j)||m.list.length>=8||accepted(s,j))return false;
    if(group===m.mail)group.splice(group.indexOf(j),1);
    m.list.push({...j});m.list.sort(sort);
    return true;
  }
  const active=(s,zone)=>s.missions?.list.filter(j=>j.active&&j.zone===zone)||[];
  const cash=j=>[0,1,5,6].includes(j.reward)?(rating(j).grade+1)*(j.reward>=5?200:100):0;
  function rewardText(j){
    const primary=j.area|| (cash(j)?cash(j)+" Poké":RescueItems.label(j.prize));
    return primary+([1,3,6,8].includes(j.reward)?" + ?":"");
  }
  const place=j=>(j.type===3?"Near ":"")+Rescue.zones[j.zone].name+" "+(Rescue.zones[j.zone].up?"":"B")+j.depth+"F";
  const task=j=>j.type===2?"Escort "+species(j.client)+" to "+species(j.target):
    names[j.type]+" "+(j.type<2?species(j.target):RescueItems.label(j.item));
  const details=j=>[species(j.client)+" • "+place(j),task(j),rating(j).letter+" • "+rating(j).points+" pts • "+rewardText(j)];
  // The cartridge truncates each seed sum to a byte before indexing prose.
  function letter(j){
    const l=D.letters,a=(j.seed+j.zone)&255,b=(j.seed+j.depth)&255;
    const subject=j.type<3?species(j.target):RescueItems.label(j.item);
    const format=str=>str.replaceAll("%s",subject);
    const title=l.title[j.type],pair=(x,y)=>x===j.client&&y===j.target||y===j.client&&x===j.target;
    let heading=title[a%title.length],body;
    let lines=l.body[Math.min(j.type,3)];
    if(j.type===1){
      const family=D.family.findIndex(([x,y])=>x===j.client&&y===j.target);
      const friend=D.friends.findIndex(([x,y])=>pair(x,y));
      if(family>=0){heading=l.child;body=l.family[family];}
      else if(friend>=0)[heading,body]=l.friends[friend];
    }else if(j.type===2&&D.lovers.some(([x,y])=>pair(x,y))){
      heading=l.love;lines=l.body[4];
    }else if(j.type>=3){
      const matches=([x,y])=>x===j.client&&y===j.item;
      if(D.requests.some(matches))body=l.evolve;
      else if(D.favorites.some(matches))body=l.favorite;
    }
    const message=body||lines[0][a%lines[0].length]+"\n"+lines[1][b%lines[1].length];
    const location=place(j);
    return {title:format(heading),body:format(message),location,grade:rating(j).letter,
      values:[species(j.client),format(l.objectives[j.type]),location,rating(j).letter,j.area?"Friend Area":rewardText(j)]};
  }
  // A client has a temporary party key, including when a teammate has the
  // same species. Never store the guest as a permanent recruit.
  function start(s,raw){
    const r=s.run,group=active(s,Rescue.entrance(r.zone));
    // Reserve the guest slot on both legs of Gengar's story, including
    // the Mt. Freeze checkpoint and restored floors.
    if(RescueStory.escort(s,Rescue.entrance(r.zone))){
      r.escort="Gengar #9999";
      r.partyLimit=Math.min(r.partyLimit,3);
    }
    if(!group.length)return;
    r.completed=group.filter(j=>j.type!==3&&Array.isArray(raw?.completed)&&raw.completed.includes(j.depth)&&
      (r.zone!==j.zone||r.depth>=j.depth)).map(j=>j.depth);
    const escort=group.find(j=>j.type===2&&!r.completed.includes(j.depth));
    if(escort)r.escort=species(escort.client)+" #9999";
    if(raw&&Number.isInteger(raw.clientTile))r.clientTile=raw.clientTile;
  }
  function objective(s){
    const r=s.run;
    return r&&active(s,r.zone).find(j=>j.type!==3&&j.depth===r.depth&&!r.completed?.includes(j.depth));
  }
  function placeClient(s,f){
    const j=objective(s);
    if(!j)return;
    const r=s.run;
    const open=new Set([f.start]);
    for(const k of open)for(const d of [1,-1,56,-56])if([1,2].includes(f.tiles[k+d]))open.add(k+d);
    const slots=[...open].filter(k=>f.tiles[k]===1&&k!==f.start&&k!==f.goal&&k!==f.treasure?.k&&k!==f.treasure?.door&&k!==f.shop?.keeper&&
      !f.shop?.carpet.includes(k)&&!f.traps?.[k]&&f.loot?.[k]==null&&!f.objects[k]);
    if(!open.has(r.clientTile)||r.clientTile===f.start||r.clientTile===f.goal||f.objects[r.clientTile])
      r.clientTile=slots[j.seed%slots.length]??[...open].find(k=>k!==f.start&&k!==f.goal&&!f.objects[k]);
    f.client=r.clientTile;
  }
  function rescue(s,f){
    const j=objective(s),r=s.run;
    if(!j)return false;
    if(j.type===2){
      const guest=r.board?.allies.find(a=>a.name===r.escort);
      if(!guest||!RescueGuard.sees(f,{x:f.client%56,y:Math.floor(f.client/56)},{x:guest.k%56,y:Math.floor(guest.k/56)}))return false;
      r.board.allies=r.board.allies.filter(a=>a!==guest);
      delete r.escort;
    }
    if(j.type===4){
      if(RescueBag.blocked(s,j.item))return false;
      if(!RescueItems.consume(s,j.item))return false;
    }
    r.completed.push(j.depth);
    delete r.clientTile;delete f.client;
    return true;
  }
  function pay(s,j,windows){
    const m=s.missions,old=rank(m.points),rng=random(m);
    const {points,difficulty}=rating(j),money=cash(j),loot=[];
    const subject=j.type<3?species(j.target):RescueItems.label(j.item);
    windows[0]=["jobThanks",j.type,subject];
    const thanks=RescueStory.scene(s,"jobThanks",false,[subject])[j.type];
    const client=species(j.client)+": ",lines=[client+thanks];
    const key=RescueFriends.leader(s);
    const leader=key===RescueFriends.identity(s,RescueQuiz.hero(s))?RescueStory.heroName(s):RescueStory.displayName(s,key);
    const party=RescueFriends.party(s).length>1?"Team":"Solo";
    const pages=(name,value,who=leader)=>{
      const key="reward_"+name,receipt=RescueStory.scene(s,key,false,[who,value]);
      // Preserve template and slots for the ground scene. Carry-limit and
      // other local notices have no cartridge template.
      receipt.forEach((_,i)=>windows[lines.length+i]=[key,i,who,value]);
      return receipt;
    };
    const offer=(name,value)=>lines.push(client+pages(name,value)[0]);
    // Include money left at home on restricted trips. Keep over-limit
    // balances on older saves intact, but never add to them.
    const award=amount=>{
      const gain=Math.max(0,Math.min(amount,99999-s.money-(s.run?.stash?.money||0)));
      s.money+=gain;
      if(gain<amount)lines.push("Kept "+gain+" Poké after the carry limit.");
    };
    if(money){
      offer("cashOffer",money);
      lines.push(...pages("cash"+party,money));
      award(money);
    }
    if(j.area){
      offer("areaOffer",j.area);
      if(RescueFriends.owned(s,RescueFriends.areas.find(a=>a.name===j.area))){
        lines.push(...pages("duplicateArea",j.area));
        award(1000);
      }else{
        RescueStory.give(s,j.area);
        lines.push(...pages("area"+party,j.area));
      }
    }else if(j.reward!==0&&j.reward!==5){
      loot.push(j.prize);
      const count=j.reward===8?3:j.reward===3?2:1;
      while(loot.length<count)loot.push(rewardItem(s,difficulty,rng,loot));
      for(const [index,id] of loot.entries()){
        const qty=RescueCombat.items[id].category<2?10:1;
        const label=RescueItems.label(id)+(qty>1?" ×"+qty:"");
        const promised=!money&&index===0;
        if(promised)offer("itemOffer",label);
        if(id===234||id===235){
          // Two already-accepted jobs can promise the same unique decoration.
          const flag="figure"+id,owned=s.story.includes(flag);
          RescueStory.give(s,flag);
          lines.push(...pages(owned?"duplicateStatue":"statue",label));
          if(owned)award(1000);
          continue;
        }
        const dest=RescueBag.reward(s,id,qty);
        lines.push(...pages(promised?"item"+party:"extraItem",label));
        // Bind the choice to this item, before the next item or rank message.
        if(dest==="full")windows[lines.length-1][4]=[id,qty];
        if(dest==="storage")lines.push(...pages("stored"));
      }
    }
    m.points=Math.min(D.ranks.at(-1)-1,m.points+points);
    if(points)lines.push(...pages("points",points));
    const next=rank(m.points);
    if(next!==old){
      lines.push(...pages("promotion",ranks[next]+" Rank",ranks[old]+" Rank"));
      if(next===6){RescueStory.give(s,"Lucario Statue");lines.push("Your team earned the Lucario Statue!");}
    }
    RescueStory.credit(s);
    s.rescues++;
    return lines;
  }
  // Reserve each clean item only once, in Job List order. A reward from
  // one client cannot supply another client's request on the same trip.
  function readyJobs(s){
    const ready=new Set(),remaining=new Map(),r=s.run;
    if(!r?.completed)return ready;
    for(const j of active(s,Rescue.entrance(r.zone))){
      if(j.type!==3){
        if(r.completed.includes(j.depth))ready.add(j);
        continue;
      }
      const id=j.item;
      if(!remaining.has(id)){
        const stuck=(s.bag||[]).reduce((n,row)=>n+(row[0]===id&&row[2]?row[1]:0),0);
        remaining.set(id,RescueBag.blocked(s,id)?0:RescueBag.amount(s,id)-stuck);
      }
      if(remaining.get(id)>0){
        ready.add(j);
        remaining.set(id,remaining.get(id)-1);
      }
    }
    return ready;
  }
  function settle(s){
    const r=s.run,lines=[];
    if(!r?.completed)return lines;
    const m=s.missions;
    const ready=readyJobs(s);
    for(const j of ready)if(j.type===3)RescueItems.consume(s,j.item);
    for(const j of ready){
      m.list.splice(m.list.indexOf(j),1);
      const windows=[],receipt=pay(s,j,windows);
      // Keep the settled client available for the Post Office scene after
      // the mission has been removed from the list and the run has ended.
      (r.thanks??=[]).push({client:j.client,target:j.target,type:j.type,text:receipt[0],count:receipt.length,windows});
      lines.push(...receipt);
    }
    return lines;
  }
  const townRoll=(s,max)=>random(init(s)).int(max);
  return {townRoll,init,load,refresh,seen,rating,summary,rank,ranks,accept,accepted,letter,conflict,active,details,task,place,
    rewardText,species,start,objective,placeClient,rescue,readyJobs,settle};
})();
