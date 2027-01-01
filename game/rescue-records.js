// Adventure Log, PKMN News and permanent rewards. Counters change on events,
// never when a saved floor is reconstructed or a menu is opened.
window.RescueRecords=(()=>{
  "use strict";
  const D=RescueRecordData,F=RescueFriends;
  const species=[...new Set(RescueLearnsets.species.slice(1,417).map(row=>row[0]))];
  const moveIds=new Map(RescueLearnsets.moves.slice(1,413).map(([name],i)=>[name,i+1]).filter(([,id])=>![355,356,357].includes(id)));
  const valid=(a,ok)=>Array.isArray(a)?[...new Set(a.filter(ok))]:[];
  const count=(n,max=99999)=>Number.isSafeInteger(n)?Math.max(0,Math.min(n,max)):0;
  const add=(a,x)=>{if(!a.includes(x))a.push(x);};
  function load(s,raw){
    const data=raw||{};
    s.records={
      floors:count(data.floors),thefts:count(data.thefts,9999),rescues:count(data.rescues),
      joined:count(raw?data.joined:Math.max(0,F.members(s).length-2)+(s.run?.pending?.length||0),9999),
      species:valid(data.species,n=>species.includes(n)),leaders:valid(data.leaders,n=>species.includes(n)),
      moves:valid(data.moves,n=>Number.isInteger(n)&&n>0&&n<=412&&![355,356,357].includes(n)),
      news:valid(data.news,n=>Number.isInteger(n)&&n>=0&&n<56),
      deliveryDay:Number.isInteger(data.deliveryDay)?data.deliveryDay:-1,
      paperDay:Number.isInteger(data.paperDay)?data.paperDay:-1,
      inbox:[],read:[],
      munchDay:count(data.munchDay),appleDay:count(data.appleDay),
      nextSquareRoll:count(data.nextSquareRoll),
      squareGuest:["food","apple"].includes(data.squareGuest)?data.squareGuest:null
    };
    const a=s.records;
    const pending=valid(data.inbox,n=>Number.isInteger(n)&&n>=0&&n<56&&!a.news.includes(n))
      .sort((x,y)=>x-y);
    // Preserve over-capacity mail from older saves without evicting jobs.
    a.inbox=pending.splice(0,Math.max(0,4-(s.missions?.mail.length||0)));
    a.news.push(...pending);
    if(RescueMissions.rank(s.missions?.points||0)===6)RescueStory.give(s,"Lucario Statue");
    a.read=valid(data.read,n=>a.news.includes(n)||a.inbox.includes(n));
    if(s.story.includes("Munchlax"))s.records.munchDay=0;
    if(s.story.includes("Munchlax Apple"))s.records.appleDay=0;
    // Saves made before the Apple scene can still receive a second visit.
    if(data.nextSquareRoll==null&&!s.story.includes("Munchlax Apple")&&s.story.includes("Munchlax")&&!s.records.appleDay)s.records.appleDay=s.marketDay+1;
    if(!raw&&s.cleared.includes(0)){
      const limit=s.story.includes("Team Meanies")?50:3;
      for(let i=0;i<Math.min(limit,s.marketDay);i++)s.records.news.push(i);
    }
  }
  function remember(s){
    const a=s.records;
    if(!a||!s.hero)return;
    for(const key of F.members(s)){
      const n=F.speciesName(key);
      if(species.includes(n))add(a.species,n);
      for(const move of s.moves[key]||RescueMoves.wild(key,s.levels[key]||F.level(s,key))){
        const id=moveIds.get(move);
        if(id)add(a.moves,id);
      }
    }
  }
  function join(s){
    if(s.records)s.records.joined=Math.min(9999,s.records.joined+1);
  }
  function floor(s){
    const a=s.records;
    a.floors=Math.min(99999,a.floors+1);
    const n=F.speciesName(F.leader(s));
    if(species.includes(n))add(a.leaders,n);
  }
  function success(s){
    if(s.run?.thief)s.records.thefts=Math.min(9999,s.records.thefts+1);
  }
  function lines(s){
    remember(s);
    const a=s.records,cleared=id=>s.cleared.includes(id),has=k=>s.story.includes(k);
    const flags=[cleared(7),has("Fugitives")||cleared(8),cleared(17),cleared(40),has("base"),
      cleared(53),has("Munchlax"),a.moves.length,a.rescues,s.numEvolved||0,a.joined,a.thefts,a.floors,
      F.areas.every(area=>F.owned(s,area)),a.leaders.length===species.length,a.species.length===species.length];
    return D.log.map((line,i)=>{
      const value=i<16?flags[i]:a.species.includes(line.split(" joined")[0]);
      return value?line.replace("$d0",String(value)):"---------------";
    });
  }
  // Keep zero-based issue IDs when moving a newspaper into the archive.
  function storePaper(s,id){
    const a=s.records,index=a.inbox.indexOf(id);
    if(index<0)return false;
    a.inbox.splice(index,1);
    add(a.news,id);
    return true;
  }
  // B24E 080961D8: the last eligible special wins. A newspaper takes
  // the place of the day's job mail. 080963B4 can add one numbered issue.
  function deliver(s){
    const a=s.records;
    if(!a||a.deliveryDay===s.marketDay||!s.cleared.includes(0)||RescueStory.fleeing(s))return;
    a.deliveryDay=s.marketDay;
    const room=()=>a.inbox.length+(s.missions?.mail.length||0)<4;
    if(!room())return;
    const available=i=>!a.news.includes(i)&&!a.inbox.includes(i);
    const expanded=s.story.includes("Team Meanies")||s.cleared.includes(3);
    const numbered=()=>{
      let i=0;
      while(i<(expanded?50:3)){
        if(available(i))return i;
        i++;
      }
    };
    const priority=[];
    if(s.cleared.includes(17))priority.push(55);
    if(RescueMissions.rank(s.missions?.points||0)===6)priority.push(54);
    if(s.cleared.includes(13))priority.push(50,51,52);
    if(s.cleared.includes(19)&&!s.story.includes("Relic mail"))priority.push(53);
    const id=priority.find(available)??numbered();
    if(id==null)return;
    a.paperDay=s.marketDay;
    a.inbox.push(id);
    if(expanded&&room()){
      const extra=numbered();
      if(extra!=null)a.inbox.push(extra);
    }
    a.inbox.sort((x,y)=>x-y);
  }
  // B24E 0xA1F94 and P01 0x13A554. Only entering the Square can
  // draw a guest. The absolute market day persists across saving and travel.
  function enterSquare(s,from,random){
    const a=s.records;
    if(!s.cleared.includes(17)||from===Rescue.office||s.marketDay<a.nextSquareRoll||
       a.munchDay||a.appleDay||RescueStory.at(s,"visitor").length||
       s.story.includes("Clear Wing")&&!s.story.includes("Farewell")||
       RescueStory.relicNews(s))return;
    random??=RescueItems.visitorRoll(s);
    const visit=Math.floor(random()*256)===0;
    a.nextSquareRoll=s.marketDay+(visit?4:1);
    if(visit)a.squareGuest=random()<0.5?"food":"apple";
  }
  function issues(s){
    const a=s.records;
    if(s.story.includes("Relic mail")){
      storePaper(s,53);
      add(a.news,53);
    }
    return [...a.news].sort((x,y)=>x-y);
  }
  function article(s,id,formatted=false){
    if(!issues(s).includes(id)&&!s.records.inbox.includes(id))return [];
    add(s.records.read,id);
    const pages=D.news[id][1].split("#P");
    const name=RescueStory.heroName(s);
    return pages.map(page=>(formatted?page:page.replace(/#C.|#R|#\+/g,""))
      .replaceAll("$m1",s.girl?D.paper.she:D.paper.he).replaceAll("$m0",()=>name));
  }
  const hungry=s=>s.records?.squareGuest==="food"||s.records?.munchDay>0&&s.marketDay>=s.records.munchDay&&!s.story.includes("Munchlax");
  const droppedApple=s=>s.records?.squareGuest==="apple"||s.records?.appleDay>0&&s.marketDay>=s.records.appleDay&&!s.story.includes("Munchlax Apple");
  function decorations(s){
    const names=["Bonsly Doll","Lucario Statue"].filter(name=>s.story.includes(name));
    for(const id of [234,235])if(s.story.includes("figure"+id))names.push(RescueItems.label(id));
    return names;
  }
  function gift(s,id){
    const dest=RescueBag.reward(s,id,1),name=RescueItems.label(id);
    if(dest==="full")return "There was no room for the "+name+".";
    return "Received "+name+(dest==="storage"?" in storage!":"!");
  }
  function feed(s,row){
    if(!hungry(s))return [];
    const [,sad,happy,thanks,bye]=D.munch;
    const [,,empty,gave,favorite,eating,delicious,kind]=D.feeding;
    RescueStory.give(s,"Munchlax");
    if(s.records.munchDay){
      s.records.munchDay=0;
      s.records.appleDay=s.marketDay+1; // Finish a legacy two-visit schedule.
    }
    s.records.squareGuest=null;
    if(!row||!s.bag.includes(row)||!RescueCombat.foodIDs.includes(row[0])||row[2]||
       !RescueItems.consume(s,row[0],row))return row===undefined?[empty,sad]:[sad];
    const item=RescueItems.label(row[0]);
    return [gave.replace("$n0",F.leader(s)).replace("$i0",item),favorite.replace("$i0",item),
      eating,eating,delicious,happy,kind,thanks,gift(s,D.belt),bye];
  }
  function apple(s,choice){
    if(!droppedApple(s)||![0,1].includes(choice))return [];
    const id=choice===1?82:D.belt;
    if(!RescueBag.fits(s,id)&&s.storage[id]>=RescueBag.maxStorage)
      return ["Your Toolbox and storage are full. Make room and speak to Munchlax again."];
    RescueStory.give(s,"Munchlax");
    RescueStory.give(s,"Munchlax Apple");
    s.records.squareGuest=null;
    s.records.appleDay=0;
    const [,,,returned,really,question,moved,honest,cry,sad,angry]=D.apple;
    if(choice===1)return [cry,sad,angry,gift(s,82)];
    return [returned.replace("$n0",F.leader(s)),really,question,moved,honest,D.munch[3],gift(s,D.belt),D.munch[4]];
  }
  function dojo(s){
    // T01P05 checks TRAINING_CONQUEST_LIST before TRAINING_PRESENT_LIST.
    // Both the doll ceremony and each team maze award one Ginseng.
    const doll=!s.story.includes("Bonsly Doll")&&Array.from({length:17},(_,i)=>75+i).every(id=>s.cleared.includes(id));
    let key=doll?"Bonsly Doll":null;
    for(let id=92;!key&&id<=96;id++){
      if(s.cleared.includes(id)&&!s.story.includes("Maze prize "+id))key="Maze prize "+id;
    }
    if(!key)return null;
    RescueStory.give(s,key);
    return {doll,dest:RescueBag.reward(s,73,1)};
  }
  // B24E JirachiWish_Async. A wish can leave loose items on the floor.
  // Persist the tiles, not a seed that would reroll them on reload.
  function scatter(s,f,choice){
    const r=s.run,roll=n=>RescueRng.int(r,n),strength=choice===3;
    const prizes=r.wishDrops={},flights={};
    let waves=0;
    for(let wave=0;wave<(strength?5:6);wave++){
      const batch=[];
      for(let i=0;i<(strength?4:9);i++){
        const id=strength?D.strength[roll(8)]:choice===0?0:
          RescueFloor.rollItem(f.params.item_spawn_idx,n=>Math.max(0,roll(n)-1));
        if(id===0){
          let index=roll(100);
          const cap=f.params.max_coin_amount_raw*40;
          while(index&&D.money[index]>cap)index>>=1;
          batch.push([0,D.money[index]<=cap?D.money[index]:D.money[1]]);
        }else{
          const sticky=![190,191,192,193].includes(id)&&roll(100)<f.params.sticky_item_chance_pct;
          batch.push([id,sticky]);
        }
      }
      const center=f.goal+roll(3)-1+(roll(3)-1)*56;
      if(!f.tiles[center])continue;
      const start=waves*24;
      let landed=false;
      for(const prize of batch){
        for(const [dx,dy] of D.offsets){
          const k=center+dx+dy*56;
          if(!f.tiles[k]||k===f.goal||f.loot[k]!=null||f.traps[k]!=null)continue;
          flights[k]={center,start};
          landed=true;
          prizes[k]=prize;
          f.loot[k]=prize[0];
          if(prize[0]&&prize[1])f.sticky.push(k);
          break;
        }
      }
      if(landed)waves++;
    }
    return {count:Object.keys(prizes).length,flights,frames:waves*24};
  }
  function restoreWish(r,raw){
    if(r.zone!==26||r.depth!==99||!Number.isInteger(raw.wish)||raw.wish<0||raw.wish>4)return;
    r.wish=raw.wish;
    if(!raw.wishDrops)return;
    r.wishDrops={};
    for(const [key,v] of Object.entries(raw.wishDrops).slice(0,54)){
      if(!Number.isInteger(+key)||+key<0||+key>=1792||!Array.isArray(v))continue;
      if(v[0]===0&&D.money.includes(v[1]))r.wishDrops[key]=[0,v[1]];
      else if(v[0]&&RescueItems.catalog.includes(v[0]))r.wishDrops[key]=[v[0],v[1]===true];
    }
  }
  // Optional postgame substitute for exchanging Blue Rescue Team mail.
  // B24E 0x10AD0C. Keep the Red encounter and Jirachi tables unchanged.
  const visitors=["Magikarp","Gyarados","Lapras","Aipom","Minun","Porygon2"];
  function invite(s,n){
    if(s.run||!s.cleared.includes(17)||!visitors.includes(n)||!F.owned(s,F.home(n))||
      !F.available(s,n)||F.members(s).some(key=>F.speciesName(key)===n))return false;
    s.recruits.push(n);
    s.levels[n]=1;
    join(s);
    remember(s);
    return true;
  }
  function wishVisitor(s){
    const roll=n=>RescueMissions.townRoll(s,n);
    let index=roll(418)+1,skip=roll(32);
    const excluded=new Set([...F.legendary,"Magikarp","Lapras","Aipom","Minun","Porygon2"]);
    const known=new Set(F.members(s).map(F.speciesName)),candidates=[];
    for(let i=0;i<419;i++){
      index=index%419+1;
      if(index>=417||index>=377&&index<=379)continue;
      const n=RescueLearnsets.species[index][0],area=F.home(n);
      if(!area||known.has(n)||excluded.has(n)||F.members(s).filter(k=>F.home(k)===area).length>=area.capacity)continue;
      candidates.push(n);
    }
    return candidates.length?candidates[skip<candidates.length?skip:roll(candidates.length)]:null;
  }
  function surprise(s,n=wishVisitor(s)){
    if(n){
      RescueStory.give(s,F.home(n).name);
      s.recruits.push(n);s.levels[n]=1;join(s);
      return n+" joined the rescue team at Lv. 1!";
    }
    const m=RescueMissions.init(s),rank=RescueMissions.rank(m.points);
    if(rank<6){
      m.points=RescueMissionData.ranks[rank];
      if(rank===5)RescueStory.give(s,"Lucario Statue");
      return "Promoted to "+RescueMissions.ranks[rank+1]+" Rank!";
    }
    return "Received "+RescueBag.credit(s,10000)+" Poké!";
  }
  // B24E 080860A8 searches bag slots, then the active team's held items.
  function hasStone(s){
    return RescueBag.amount(s,54)>0||F.party(s).some(n=>RescueBag.held(s,n)===54);
  }
  function wish(s,f,choice){
    const r=s.run;
    if(r?.zone!==26||r.depth!==99||r.wish!=null||!D.wishes[choice]||!Number.isInteger(choice)||
       !hasStone(s)||r.pending?.includes("Jirachi")||F.members(s).includes("Jirachi"))return;
    if(choice===2){
      const options=F.areas.filter(a=>a.unlock<2&&!F.owned(s,a));
      if(!options.length)return {retry:true,message:"You already have all the Friend Areas I can give you."};
      const area=options[RescueRng.int(r,options.length)];
      RescueStory.give(s,area.name);
      r.wish=choice;
      return {area:area.name,message:"Obtained the Friend Area "+area.name+"!"};
    }
    r.wish=choice;
    if(choice===4)return {message:"Something good awaits you back at the base!"};
    const drops=scatter(s,f,choice);
    return {...drops,message:"Jirachi scattered "+drops.count+" prizes! Collect them before returning to the warp tile."};
  }
  return {visitors,invite,enterSquare,wish,hasStone,restoreWish,wishVisitor,surprise,load,remember,join,floor,success,lines,deliver,storePaper,issues,article,hungry,feed,droppedApple,apple,decorations,dojo};
})();
