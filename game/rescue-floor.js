// Seeded events. Floors without map parameters replay the previous generator.
window.RescueFloor=(()=>{
  "use strict";
  const I=RescueItems,C=RescueCombat,A=RescueAI,F=RescueFriends;
  const W=56,H=32,cap=16;
  const [wildInterval,guardInterval]=RescueSquare.intervals;
  // 08071C40 checks the Monster House room index against 0xff.
  const wildLimits=[10,4];
  // B24E 0807E19C points into the initialized data copied from 08270000.
  const blastDamage=[40,40,80];
  const index=p=>p.y*W+p.x,point=k=>({x:k%W,y:Math.floor(k/W)});
  const distance=(a,b)=>Math.max(Math.abs(a%W-b%W),Math.abs(Math.floor(a/W)-Math.floor(b/W)));
  const pick=(a,random)=>a[Math.floor(random()*a.length)];
  const pools={money_poke:[0],throwing_item:C.projectiles,food_belly:[82,83,85],berry_seed:[55,58,63,66,67,71,72,75,77],
    gummi:C.foodIDs.filter(i=>i>=86&&i<=102),orb:[...I.orbs,201,202,213],hold_item:C.gearIDs,tm_hm:I.machines,link_box:[232]};
  const weights=[20,12,18,18,10,10,5,5,2];
  function item(rand){
    let n=rand(100);
    const category=RescueFollowups.categories.find((_,i)=>(n-=weights[i])<0);
    const pool=pools[category];
    return pool[rand(pool.length)];
  }
  const D=RescueVerified;
  const keeperName=RescueLearnsets.species[RescueResearch.shopkeeper][0];
  function params(zone,depth){
    // GeneralizeMazeDungeonLoc indexes all courses in the Normal Maze archive.
    if(zone>=75&&zone<=97){depth+=(zone-75)*3;zone=52;}
    const row=D.floors[zone]?.[depth-1];
    return row&&Object.fromEntries(D.fields.map((field,i)=>[field,row[i]]));
  }
  function rollItem(table,rand){
    const {categories,choices}=RescueLoot[table];
    const draw=rows=>{
      const ticket=rand(10000);
      return rows.find(([,threshold])=>ticket<threshold)[0];
    };
    const id=draw(choices[draw(categories)]);
    return id===105?0:id;
  }
  // The earlier decoder used extra random draws on incomplete entries.
  // Replay those draws only while resuming a version 1 floor.
  function legacyItem(table,rand,shop=false){
    const t=D.items[table],roll=rand(10000);
    const category=t?.categories.find(([,w])=>roll<w)?.[0];
    const ticket=rand(10000);
    const id=t?.choices[category]?.find(([,w])=>ticket<w)?.[0];
    if(id===0&&!shop)return 0;
    if(I.legacyCatalog.includes(id)&&(!shop||C.items[id].price))return id;
    const candidates=I.legacyCatalog.filter(i=>C.items[i].category===category&&C.items[i].price);
    if(candidates.length)return candidates[rand(candidates.length)];
    return shop?I.general[rand(I.general.length)]:item(rand);
  }
  function cue(f,r,k){
    if(f.guards?.length)return D.cues[4];
    if(r.thief)return D.cues[3];
    if(f.house?.tiles.includes(k))return D.cues[1];
    if(f.shop?.carpet.includes(k))return D.cues[2];
    return D.cues[0];
  }
  function musicInfo(f,r,k){
    const state=cue(f,r,k),floorID=f.params?.music_id??null;
    const songs=[RescueSoundtrack.floors[floorID],128,17,18,f.target==="Rayquaza"?32:11];
    const songID=songs[D.cues.indexOf(state)]??null;
    return {state,floorID,songID};
  }
  function template(tiles,rooms,kind,rand){
    if(kind==="grid")return;
    tiles.fill(0);rooms.length=0;
    function room(x,y,w,h){
      const cells=[];
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
        const k=j*W+i;tiles[k]=1;cells.push(k);
      }
      rooms.push(cells);
    }
    function line(x,y,a,b){
      while(x!==a||y!==b){
        tiles[y*W+x] ||= 2;
        if(x!==a)x+=Math.sign(a-x);else y+=Math.sign(b-y);
      }
    }
    if(kind==="giant"){room(2,2,52,28);return;}
    if(kind==="beetle"){
      room(3,8,15,16);room(38,8,15,16);
      for(const y of [10,16,22])line(12,y,44,y);
      line(28,10,28,22);return;
    }
    const w=6+rand(6),h=5+rand(4);
    if(kind==="ring"){
      for(const y of [3,21])for(const x of [4,40])room(x,y,w,h);
      for(const y of [5,23])line(6,y,42,y);
      for(const x of [6,42])line(x,5,x,23);
    }else{
      room(25,2,w,h);room(25,22,w,h);room(2,13,w,h);room(42,13,w,h);
      line(5,16,45,16);line(28,5,28,25);
    }
  }
  function populate(f,rooms,rand,version){
    const draw=version===1?legacyItem:rollItem;
    const d=f.params;
    function trapID(){
      if(!d)return 1+rand(20);
      const ticket=rand(10000);
      return D.traps[d.trap_spawn_idx].findIndex(w=>ticket<w)+1;
    }
    const blocked=new Set([f.start,f.goal,...Object.keys(f.objects).map(Number)]);
    const free=room=>room.filter(k=>!blocked.has(k)&&distance(k,f.start)>2);
    const take=list=>{
      if(!list.length)return;
      const k=list.splice(rand(list.length),1)[0];blocked.add(k);return k;
    };
    const eligible=rooms.filter(room=>!room.includes(f.start)&&!room.includes(f.goal)&&free(room).length>=16);
    const choose=()=>eligible.splice(rand(eligible.length),1)[0];
    f.traps={};f.loot={};
    const houseRoll=d&&rand(100)<d.monster_house_chance_pct;
    if(houseRoll&&!eligible.length){
      const fallback=rooms.filter(room=>!room.includes(f.start)&&free(room).length>=6);
      if(fallback.length)eligible.push(fallback[rand(fallback.length)]);
    }
    if(eligible.length>(houseRoll?1:0)&&rand(100)<(d?.kecleon_shop_chance_pct??15)){
      const room=choose(),space=free(room);
      const shop=f.shop={carpet:room.slice(),room:f.rooms[room[0]],keeper:take(space),goods:{}};
      for(let i=0;i<4;i++)shop.goods[take(space)]=d?draw(d.shop_item_idx,rand,true):I.general[rand(I.general.length)];
    }
    if(eligible.length&&(d?houseRoll:rand(100)<15)){
      const room=choose(),space=free(room);
      f.house={tiles:room.slice(),room:f.rooms[room[0]],count:8+rand(8)};
      for(let i=0;i<3;i++)f.loot[take(space)]=d?draw(d.monster_house_item_idx,rand):item(rand);
      for(let i=0;i<(d&&!d.trap_density?0:2);i++)f.traps[take(space)]=trapID();
    }
    const space=free(rooms.flat()).filter(k=>f.rooms[k]!==f.shop?.room);
    const total=d?.item_density??(3+rand(6));
    for(let i=0;i<total&&space.length;i++)f.loot[take(space)]=d?draw(d.item_spawn_idx,rand):item(rand);
    for(let i=0,n=d?.trap_density??(2+rand(5));i<n&&space.length;i++)f.traps[take(space)]=trapID();
    const walls=[];
    f.tiles.forEach((t,k)=>{
      if(!t&&k>W&&k<W*(H-1)&&k%W>0&&k%W<W-1&&[1,-1,W,-W].some(d=>f.tiles[k+d]===1))walls.push(k);
    });
    for(let i=0;i<(d?.buried_item_density??1)&&walls.length;i++)f.loot[take(walls)]=d&&version===2?draw(d.buried_item_idx,rand):item(rand);
    if(d){
      f.sticky=[];
      for(const k in f.loot)if(C.stock.includes(f.loot[k])&&f.loot[k]!==193&&rand(100)<d.sticky_item_chance_pct)f.sticky.push(+k);
    }
    if(d)for(const [tile,id] of Object.entries(f.traps))if(id===19)f.loot[tile]=55;
    return f;
  }
  function restore(r,raw){
    if(!raw.modern)return;
    RescueRecords.restoreWish(r,raw);
    r.modern=true;
    for(const [tile,id] of Object.entries(raw.drops||{})){
      if(Number.isInteger(+tile)&&+tile>=0&&+tile<W*H&&I.catalog.includes(id)){
        (r.drops??={})[tile]=id;
        const qty=raw.dropQty?.[tile];
        if(Number.isInteger(qty)&&qty>1&&qty<=RescueBag.stack(id))(r.dropQty??={})[tile]=qty;
      }
    }
    if([1,2].includes(raw.mapparam))r.mapparam=raw.mapparam;
    if(Array.isArray(raw.clearedTraps))r.clearedTraps=raw.clearedTraps.filter(k=>Number.isInteger(k)&&k>=0&&k<W*H);
    for(const [k,v] of Object.entries(raw.placedTraps||{}))if(Number.isInteger(+k)&&+k>=0&&+k<W*H&&Number.isInteger(v)&&Math.abs(v)>=1&&Math.abs(v)<=20)
      (r.placedTraps??={})[k]=v;
    if(Number.isInteger(raw.wildClock)&&raw.wildClock>=0&&raw.wildClock<wildInterval)r.wildClock=raw.wildClock;
    if(raw.spawnChecked===r.turns)r.spawnChecked=r.turns;
    if(raw.thief&&Number.isInteger(raw.guardTurn))r.guardTurn=raw.guardTurn;
    for(const field of ["revealed","spent","basket"]){
      if(Array.isArray(raw[field]))r[field]=[...new Set(raw[field].filter(k=>Number.isInteger(k)&&k>=0&&k<W*H))].slice(0,64);
    }
    for(const field of ["ambush","thief","openRoom"])if(raw[field]===true)r[field]=true;
  }
  function open(f){
    f.tiles.forEach((t,k)=>{
      if(k>W&&k<W*(H-1)&&k%W>0&&k%W<W-1){
        if(!t&&!f.unbreakable?.has(k)&&!f.treasure?.cells?.some(v=>v.k===k))f.tiles[k]=1;
        f.rooms[k]=1;
      }
    });
    f.doors={1:[]};
  }
  // B9F table 117 contains only Chestnuts. The single item flag can be
  // lost during generation (e.g. seed 440). Repair a missing story pickup
  // deterministically before replaying spent slots, without extra RNG draws.
  function chestnut(f){
    const reachable=new Set([f.start]);
    for(const k of reachable){
      if(f.loot[k]===104)return;
      for(const d of [-W,1,W,-1]){
        if([1,2].includes(f.tiles[k+d]))reachable.add(k+d);
      }
    }
    const spot=[...reachable].find(k=>f.tiles[k]===1&&k!==f.goal&&k!==f.start&&
      !f.objects[k]&&!f.traps[k]&&f.loot[k]==null&&!f.house?.tiles.includes(k));
    if(spot!=null)f.loot[spot]=104;
  }
  function install(f,r){
    if(r.openRoom)open(f);
    for(const k of r.clearedTraps||[])if(f.traps)delete f.traps[k];
    for(const [k,v] of Object.entries(r.placedTraps||{}))if(f.traps)f.traps[k]=Math.abs(v);
    if(!f.loot)return;
    if(r.zone===42&&r.depth===9)chestnut(f);
    for(const [tile,[id,sticky]] of Object.entries(r.wishDrops||{})){
      f.loot[tile]=id;
      if(id&&sticky)f.sticky.push(+tile);
    }
    for(const k of r.spent||[]){delete f.loot[k];if(f.traps[k]===19)delete f.traps[k];if(f.shop)delete f.shop.goods[k];}
    for(const [tile,id] of Object.entries(r.drops||{}))if(f.tiles[tile]){
      f.loot[tile]=id;
      if(f.sticky)f.sticky=f.sticky.filter(k=>k!==+tile);
    }
    if(r.basket)r.basket=r.basket.filter(k=>f.shop?.goods[k]);
  }
  function spend(f,r,k){
    if(f.sticky)f.sticky=f.sticky.filter(tile=>tile!==k);
    if(r.wishDrops)delete r.wishDrops[k];
    if(r.dropQty)delete r.dropQty[k];
    if(r.drops?.[k])delete r.drops[k];
    else (r.spent??=[]).push(k);
    delete f.loot[k];
    if(f.traps[k]===19)delete f.traps[k];
    if(f.shop)delete f.shop.goods[k];
  }
  function grant(s,id,stuck=false){
    if(id===0){RescueBag.credit(s,25);return;}
    I.receive(s,id,stuck);
  }
  const roomLeft=s=>Rescue.itemCount(s)+(s.run.basket?.length||0)<RescueBag.size;
  function collect(s,f,k){
    const id=f.loot[k],qty=s.run.dropQty?.[k]||1;
    const stuck=!!f.sticky?.includes(k);
    if(f.traps[k]===19||id==null||id&&!RescueBag.fits(s,id,qty,stuck))return false;
    if(!id&&s.run.wishDrops?.[k])RescueBag.credit(s,s.run.wishDrops[k][1]);
    else for(let i=0;i<qty;i++)grant(s,id,stuck);
    spend(f,s.run,k);return true;
  }
  // Only ordinary loot tiles can be exchanged. Shop goods must go through trade.
  function ground(f,k){
    if(!f.loot||!f.traps)return false;
    const id=f.loot[k];
    if(f.tiles[k]!==1||k===f.goal||f.shop?.carpet.includes(k)||f.objects[k]!=null&&!f.levels?.[k]||
      f.traps[k]!=null||id!=null&&!I.catalog.includes(id))return false;
    return id??null;
  }
  function drop(r,f,k,id,qty=1){
    if(ground(f,k)!==null)return false;
    (r.drops??={})[k]=f.loot[k]=id;
    if(qty>1)(r.dropQty??={})[k]=qty;
    return true;
  }
  function consumeOne(r,f,k){
    if(r.dropQty?.[k]>1)r.dropQty[k]--;
    else spend(f,r,k);
  }
  function exchange(s,f,k,row){
    const id=ground(f,k),r=s.run;
    if(id===false)return false;
    if(!row)return id!=null&&collect(s,f,k);
    const [out,qty,stuck]=row;
    if(stuck||!s.bag.includes(row)||!I.catalog.includes(out)||RescueBag.amount(s,out)<qty)return false;
    // A whole slot leaves first, so even a full toolbox has room for one stack.
    for(let i=0;i<qty;i++)I.consume(s,out,row);
    if(id!=null)collect(s,f,k);
    return drop(r,f,k,out,qty);
  }
  function price(f,r,p){
    return (r.basket||[]).reduce((sum,k)=>sum+Barter.buy(p,C.items[f.shop.goods[k]].price),0);
  }
  function trade(s,f,k,action,p){
    const r=s.run,id=f.shop?.goods[k];
    if(action==="return"){delete r.basket;return true;}
    if(action==="take"&&id&&roomLeft(s)&&!r.basket?.includes(k)){
      (r.basket??=[]).push(k);return true;
    }
    if(action==="pay"&&r.basket?.length&&s.money>=price(f,r,p)){
      const cost=price(f,r,p);
      s.money-=cost;
      Barter.earn(p,r.basket.length,cost);
      for(const tile of r.basket){grant(s,f.shop.goods[tile]);spend(f,r,tile);}
      delete r.basket;return true;
    }
    return false;
  }
  // B24E DungeonRandInt and 0x8083660. Each fallback draws a fresh origin.
  const wanderChance=[0, 0, 0, 0, 0, 50, 50, 70, 0, 0, 0, 50, 50, 50, 50, 50, 50, 0, 0, 50, 50, 0, 50, 50, 50, 50, 50, 40, 40, 50, 50, 50, 50, 50, 80, 80, 50, 80, 50, 50, 50, 50, 50, 50, 50, 50, 50, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 100, 50, 30, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50];
  function guardTile(f,r,location,primary){
    const leader=index(location),occupied=new Set([leader]);
    if(primary?.hp)occupied.add(index(primary));
    for(const side of [r.board.foes,r.board.allies])for(const v of side)occupied.add(v.k);
    for(let pass=0;pass<3;pass++){
      const x=RescueRng.int(r,W),y=RescueRng.int(r,H),pool=[];
      for(let i=0;i<W;i++)for(let j=0;j<H;j++){
        const k=(x+i)%W+W*((y+j)%H);
        if(f.tiles[k]!==1&&f.tiles[k]!==2)continue;
        if(pass<2&&!f.rooms[k]||!pass&&distance(k,leader)<=5)continue;
        if(k===f.goal||k===f.shop?.keeper||k===f.client||occupied.has(k)||f.objects[k]||f.loot[k]!=null||f.traps[k]!=null||f.shop?.goods[k]!=null)continue;
        pool.push(k);
      }
      if(pool.length)return pool[RescueRng.int(r,pool.length)];
    }
    return -1;
  }
  function guardSpace(f,r,primary,size=1){
    // The wild sprite allocator has 16 body slots, independent of density caps.
    let slots=primary?.hp?F.size(primary.name):0;
    for(const v of r.board.foes)slots+=F.size(v.name||f.objects[v.k]);
    if(f.shop&&!r.thief)slots++;
    return slots+size<=cap&&r.board.foes.length+Number(!!primary?.hp)<cap;
  }
  function spawn(p,f,center,count,kind,random=RescueRng.stream(p.realms.rescue.run),ctx){
    const s=p.realms.rescue,r=s.run;
    const pool=RescueData.pools[RescueData.zones[r.zone].floors[r.depth-1][1]];
    if(!pool?.length&&kind!=="guard")return 0;
    // 08071CC4 draws a species before requesting a tile. A periodic
    // spawn uses the ordinary column and cannot introduce a new Mew.
    let wild;
    if(kind==="wild"){
      const ticket=RescueRng.int(r,10000);
      const rows=RescueSpawns.tables[f.params.pokemon_spawn_idx];
      wild=rows.find(([,,w])=>w&&w>=ticket)||rows.find(([,,w])=>w);
      if(!wild||wild[0]===151||!RescueData.species[wild[0]]||!pool.some(([id])=>id===wild[0]))return 0;
    }
    if(!r.board)A.store(A.scene(s,f,p.location));
    const board=r.board,space=[];
    const house=kind==="house"&&f.layout==="b24e";
    const roll=random.int??(n=>Math.floor(random()*n));
    let moveRandomly=false;
    if(kind==="item"){
      if(board.foes.some(v=>v.k===center)||board.allies.some(v=>v.k===center)||index(p.location)===center)return 0;
      space.push(center);
    }else if(center===null){
      const k=guardTile(f,r,p.location,ctx?.primary);
      if(k<0)return 0;
      moveRandomly=RescueRng.int(r,100)<wanderChance[r.zone];
      space.push(k);
    }else{
      f.tiles.forEach((t,k)=>{
        if(t!==1||k===index(p.location)||k===f.goal||k===f.client||f.objects[k]||!house&&f.loot[k]!=null||f.shop?.goods[k]!=null||board.allies.some(a=>a.k===k))return;
        if(house&&distance(k,center)>4)return;
        if(kind==="house"&&!f.house.tiles.includes(k))return;
        space.push(k);
      });
      if(kind==="summon"&&ctx?.direction!=null){
        const around=RescueResidents.directions.map(([x,y])=>center+x+y*W);
        const available=new Set(space);space.length=0;
        for(let i=0;i<count;i++){
          const k=around[(ctx.direction+i)&7];
          if(available.has(k))space.push(k);
        }
      }else if(house)count=Math.min(space.length,8+roll(4));
      else space.sort((a,b)=>distance(a,center)-distance(b,center));
    }
    let added=0;
    const limit=cap-Number(!!f.shop&&!r.thief);
    // Monster House draws index the original list, probing forward on reuse.
    for(let attempt=0;space.length&&attempt<count&&board.foes.length<limit;attempt++){
      let k,entry=wild;
      if(house){
        let i=roll(space.length);
        while(space[i]==null)i=(i+1)%space.length;
        k=space[i];space[i]=null;
        const ticket=roll(10000),rows=RescueSpawns.tables[f.params.pokemon_spawn_idx];
        entry=rows.find(([,,w])=>w&&w>=ticket)||rows.find(([,,w])=>w);
        if(!entry||!RescueData.species[entry[0]])continue;
      }else k=space.shift();
      const id=Math.min(0,...f.spawns,...r.taken)-1;
      const [species,level]=kind==="guard"?[null,90]:entry||Rescue.pickEnemy(pool,random());
      const name=species===null?keeperName:RescueData.species[species][0];
      if(!guardSpace(f,r,ctx?.primary,F.size(name)))continue;
      if(name==="Mew"){
        if(!RescueItems.carried(s,122)||r.recruitedLegends?.includes("Mew")||r.mewSpawned||r.pending?.includes(name)||board.foes.some(v=>v.name===name))continue;
        r.mewSpawned=true;
      }
      const fx={};
      const motion=center===null?RescueGuard.initialize(f,r,{...p.location,name:F.leader(s)},k,moveRandomly,ctx?.primary):{};
      if(center===null&&RescueRng.int(r,100)<(wild?RescueSpawns.sleep[species]:0))
        Object.assign(fx,{status:"Sleep",sleep:127});
      f.spawns.push(id);f.objects[k]=name;f.levels[k]=level;
      board.foes.push({id,k,name,level,...motion,hp:RescueProgress.stats(name,level).hp,fx,
        pp:RescueMoves.enemyPP(f,name,level)});
      added++;
    }
    return added;
  }
  function steal(p,f){
    const s=p.realms.rescue,r=s.run;
    if(r.thief||!f.shop)return;
    for(const k of r.basket||[]){grant(s,f.shop.goods[k]);spend(f,r,k);}
    delete r.basket;r.thief=true;
    // The normal wild spawn counter carries over when the alert flag changes.
    r.guardTurn=r.turns+Math.max(1,guardInterval-(r.wildClock??r.turns%wildInterval));
    spawn(p,f,f.shop.keeper,1,"guard");
  }
  function reinforce(s,f,location,ctx){
    const r=s.run;
    if(!r.board||r.spawnChecked===r.turns)return;
    const primary=ctx?.primary;
    if(!r.thief){
      if(!r.turns||!f.params||f.guards?.length||f.autoClear)return;
      r.spawnChecked=r.turns;
      // Old saves did not track skipped turns. Continue their current cycle.
      r.wildClock??=(r.turns-1)%wildInterval;
      if(!f.params.initial_enemy_density||r.zone===21&&
          (r.depth<20||Rescue.mirageActive(r,f)||primary?.hp&&primary.name.startsWith("Deoxys")))return;
      if(++r.wildClock<wildInterval)return;
      r.wildClock=0;
      const limit=wildLimits[Number(!!f.house)];
      const count=r.board.foes.length+Number(!!primary?.hp);
      if(count>=limit)return;
      spawn({realms:{rescue:s},location},f,null,1,"wild",undefined,ctx);
      return;
    }
    if(f.params?.initial_enemy_density===0||r.zone===21&&
        (Object.values(f.objects).some(n=>n.startsWith("Deoxys"))||ctx?.primary?.hp&&ctx.primary.name.startsWith("Deoxys"))){
      if(r.guardChecked!==r.turns)r.guardTurn=(r.guardTurn??r.turns+guardInterval)+1;
      r.guardChecked=r.turns;
      return;
    }
    r.guardTurn??=r.turns+guardInterval;
    if(r.turns<r.guardTurn)return;
    r.guardTurn=r.turns+guardInterval;
    spawn({realms:{rescue:s},location},f,null,1,"guard",undefined,ctx);
  }
  function reveal(r,k){
    if(!r.revealed?.includes(k))(r.revealed??=[]).push(k);
  }
  function scan(p,f){
    const s=p.realms.rescue,r=s.run;
    if(!f.traps||!r)return false;
    const [dx,dy]=RescueResidents.directions[RescueActions.aim(s,p.location)],k=index(p.location)+dy*W+dx;
    if(f.traps[k])reveal(r,k);
    return !!f.traps[k];
  }
  function trap(p,f,k,id,random=RescueRng.stream(p.realms.rescue.run),live,actor){
    const s=p.realms.rescue,r=s.run,n=actor?.name??F.leader(s);
    const fx=actor?.fx??r.fx,keys=["atk","def","spAtk","spDef","accuracy","evasion"];
    const result={message:D.rules[id-1].name_rom+"!"};
    const unit=actor??C.unit(n,F.level(s,n),r.hp,fx,C.gear(s),s);
    const hurt=amount=>{
      if(actor?.side){actor.hp=Math.max(0,actor.hp-amount);return;}
      const outcome=Rescue.takeDamage(s,n,amount);
      if(actor)actor.hp=outcome==="lost"?0:r.recruitHP?.[n]??r.allyHP?.[n]??0;
    };
    const roll=random.int??(n=>Math.floor(random()*n));
    const choose=a=>a.length?a[roll(a.length)]:undefined;
    const inventory=()=>!actor||actor.leader?RescueBag.slots(s).slice():[];
    const floating=unit.types.includes("Flying")||unit.abilities.includes("Levitate");
    if(f.guards?.length&&[5,6,19].includes(id)||id===6&&(floating||unit.types.includes("Ghost"))||id===8&&(floating||unit.abilities.includes("Suction Cups")))
      return {message:result.message+" It had no effect."};
    const occupied=i=>live?live.list.some(u=>u.hp&&index(u)===i):f.objects[i]||r.board?.allies.some(a=>a.k===i);
    switch(id){
      case 1:{
        if(!unit.gear||actor?.side)break;
        const tile=RescueResidents.directions.map(([x,y])=>k+x+y*W)
          .find(i=>[1,2].includes(f.tiles[i])&&i!==f.goal&&!occupied(i)&&f.loot[i]==null&&!f.traps[i]&&!f.shop?.carpet.includes(i));
        if(tile!=null){
          (r.drops??={})[tile]=f.loot[tile]=unit.gear;
          const qty=RescueBag.heldQty(s,n);
          if(qty>1)(r.dropQty??={})[tile]=qty;
          RescueBag.remove(s,n);unit.gear=0;
        }
        break;
      }
      case 2:C.change(unit,["atk","spAtk","def","spDef"][Math.floor(roll(100)/25)],-1);break;
      case 3:{
        if(unit.gear===14||actor?.side)break;
        const eligible=id=>![0,105,119,120,121,122].includes(id);
        const rows=inventory().filter(([id,,stuck])=>eligible(id)&&!stuck);
        const held=[unit.gear];
        if(unit.gear&&eligible(unit.gear))rows.push(held);
        const row=choose(rows);
        if(!row)break;
        if(row===held){(r.stickyHeld??=[]).push(n);unit.gear=0;}
        else RescueBag.sticky(s,row);
        result.message+=" Sticky "+I.label(row[0])+"!";
        break;
      }
      case 4:{
        const spoil=id=>id!==84&&C.items[id]?.category===C.items[82].category&&roll(100)<30;
        for(const row of inventory())if(spoil(row[0])){
          const pos=s.bag.indexOf(row);
          I.consume(s,row[0],row);I.receive(s,84);
          s.bag.splice(pos,0,s.bag.pop());
        }
        if(!actor?.side&&spoil(RescueBag.held(s,n))){
          RescueBag.remove(s,n);s.held[n]=unit.gear=84;
        }
        break;
      }
      case 5:{
        const count=2+roll(3),direction=roll(8);
        if(live)(live.summons??=[]).push({k,count,direction});
        else spawn(p,f,k,count,"summon",random,{direction});
        break;
      }
      case 6:hurt(actor?actor.hp:5);result.pit=!actor;break;
      case 7:{
        if(!live)result.to=I.destination(p,random);
        else{
          const tiles=[];
          f.tiles.forEach((t,i)=>{if(t===1&&i!==f.goal&&!occupied(i))tiles.push(i);});
          if(tiles.length)result.to=point(choose(tiles));
        }
        break;
      }
      case 8:{
        const [dx,dy]=choose(RescueResidents.directions);
        let dest=k;
        for(let i=0;i<W;i++){
          const next=dest+dx+dy*W;
          if(![1,2].includes(f.tiles[next])||occupied(next)||next===f.goal){hurt(5);break;}
          dest=next;
        }
        if(dest!==k)result.to={...p.location,...point(dest)};
        break;
      }
      case 9:C.inflict(unit,"Confused",null,roll);break;
      case 10:if(!unit.skills?.includes(17))C.inflict(unit,"Sleep",null,roll);break;
      case 11:if(!fx.safeguard&&C.change(unit,"speed",-1))fx.speedTurns=6+roll(2);break;
      case 12:{
        if(fx.safeguard)break;
        const m=choose((actor?.side?Object.keys(actor.pp):RescueMoves.known(s,n)).filter(m=>!fx.sealed?.includes(m)));
        if(m){(fx.sealed??=[]).push(m);if(fx.charging===m)delete fx.charging;}
        break;
      }
      case 13:C.inflict(unit,"Poisoned");break;
      case 14:case 15:{
        const radius=id===14?1:2;
        const ctx=live??A.scene(s,f,p.location);
        // 0807DF38 checks every live actor for Damp before checking
        // the trigger's effective weather (including Weather Band).
        if(ctx.list.some(u=>u.hp&&u.abilities.includes("Damp")))
          return {message:result.message+" Damp prevented the blast."};
        if(RescueEffects.sky(unit,r)==="rain")
          return {message:result.message+" Rain prevented the blast."};
        // Resolve the trigger last, as in 0807E0E4 and 0807E124.
        const victims=ctx.list.filter(u=>u.hp&&distance(index(u),k)<=radius);
        victims.sort((a,b)=>Number(index(a)===k)-Number(index(b)===k));
        for(const u of victims){
          const base=u.side?blastDamage[radius]:Math.floor(u.hp/2);
          const amount=Math.max(1,u.types.includes("Fire")?Math.floor(base/2):base);
          if(u.side)u.hp=Math.max(0,u.hp-amount);
          else if(u.leader){Rescue.takeDamage(s,u.name,amount);u.hp=r.hp;}
          else{
            const outcome=Rescue.takeDamage(s,u.name,amount);
            u.hp=outcome==="lost"?0:r.recruitHP?.[u.name]??r.allyHP?.[u.name]??0;
          }
        }
        if(!live)A.store(ctx);
        for(let i=0;i<f.tiles.length;i++)if(distance(i,k)<=radius){
          if(f.loot[i]!=null)spend(f,r,i);
          if(["Berry","Money"].includes(f.objects[i])){delete f.objects[i];r.taken.push(i);}
          Rescue.dig(s,i);
        }
        break;
      }
      case 16:{
        const m=choose(actor?.side?Object.keys(actor.pp).filter(m=>actor.pp[m]>0):
          RescueMoves.known(s,n).filter(m=>RescueMoves.pp(s,n,m)>0));
        if(m){if(actor?.side)actor.pp[m]=0;else RescueMoves.emptyPP(s,n,m);}
        break;
      }
      case 17:hurt(10);break;
      case 18:for(const stat of [...keys,"speed","speedTurns","disabled"])delete fx[stat];break;
      case 19:{
        for(const tile of Object.keys(f.loot).map(Number)){
          if(f.rooms[k]?f.rooms[tile]!==f.rooms[k]:distance(k,tile)>2)continue;
          if(f.shop?.goods[tile]!=null||f.tiles[tile]!==1||tile===k)continue;
          if(spawn(p,f,tile,1,"item",random))spend(f,r,tile);
        }
        if(f.loot[k]!=null)spend(f,r,k);
        break;
      }
      case 20:hurt(20);break;
    }
    return result;
  }
  function actorStep(ctx,u,random){
    const {s,f,hero}=ctx,k=index(u),id=f.traps?.[k];
    if(!id||id===19)return;
    const placed=s.run.placedTraps?.[k]>0;
    if(id!==18&&!!u.side!==placed)return;
    const r=s.run,seen=r.revealed?.includes(k)||hero.gear===26||hero.fx?.eyedrops;
    reveal(r,k);
    if(id!==18){
      const roll=random.int?random.int(100):Math.floor(random()*100);
      if(u.gear===28||!seen&&(roll<15||u.skills?.includes(19)))return;
    }
    const p={realms:{rescue:s},location:point(index(hero))};
    const result=trap(p,f,k,id,random,ctx,u);
    if(result.to)Object.assign(u,point(index(result.to)));
    ctx.report.notes.push(u.name+" "+result.message);
  }
  function flush(ctx){
    const {s,f,hero}=ctx;
    for(const {k,count,direction} of ctx.summons||[])spawn({realms:{rescue:s},location:hero},f,k,count,"summon",undefined,{direction});
    reinforce(s,f,hero,ctx);
    // Battles retain the live actor list between inputs.
    if(ctx.primary)for(const v of s.run.board.foes){
      if(v.id>=0||ctx.list.some(a=>a.side&&a.id===v.id))continue;
      const u=C.unit(v.name,v.level,v.hp,v.fx);
      Object.assign(u,point(v.k),{id:v.id,side:1,skills:[],pp:v.pp,moveRandomly:v.moveRandomly,
        facing:v.facing,door:v.door,pursuit:v.pursuit,
        guard:s.run.thief&&v.name===keeperName,emptyPP(m){if(m in v.pp)v.pp[m]=0;}});
      ctx.list.push(u);
    }
  }
  function ambush(p,f,k){
    const r=p.realms.rescue.run;
    if(!f.house||r.ambush||!f.house.tiles.includes(k))return 0;
    r.ambush=true;
    return spawn(p,f,k,f.house.count,"house");
  }
  function enter(p,f,k,report){
    const s=p.realms.rescue,r=s.run;
    if(!f.traps)return;
    const event=details=>({type:"rescue",kind:"floorEvent",offset:{report,...details}});
    if(C.gear(s)===26)for(const tile of Object.keys(f.traps))if(distance(k,+tile)<=2)reveal(r,+tile);
    if(f.shop&&r.thief&&f.shop.goods[k]){
      if(!roomLeft(s))return event({message:"Your bag is full."});
      const item=f.shop.goods[k];grant(s,item);spend(f,r,k);
      return event({message:"Picked up "+I.label(item)+"!"});
    }
    if(f.shop&&!r.thief&&f.shop.carpet.includes(k)&&(f.shop.goods[k]||k===f.shop.keeper))
      return event({shop:k});
    const count=ambush(p,f,k);
    if(count)return event({message:"Monster House! "+count+" foes dropped in!"});
    if(f.loot[k]!=null&&f.traps[k]!==19){
      const id=f.loot[k],money=r.wishDrops?.[k]?.[1]??25;
      return event({message:collect(s,f,k)?"Picked up "+(id?I.label(id):money+" Poké")+"!":"Your bag is full."});
    }
    const id=f.traps[k];
    if(!id||r.placedTraps?.[k]>0)return;
    const name=F.leader(s),seen=r.revealed?.includes(k)||C.gear(s)===26||r.fx.eyedrops;
    reveal(r,k);
    const roll=id===18?100:RescueRng.int(r,100);
    if(id!==18&&(C.gear(s)===28||!seen&&(roll<15||RescueIQ.has(s,name,19))))
      return event({message:"Avoided "+RescueFollowups.traps[id][0]+"!"});
    return event(trap(p,f,k,id));
  }
  return {blastDamage,wildLimits,ambush,keeperName,guardTile,guardSpace,musicInfo,actorStep,flush,reinforce,params,rollItem,cue,template,populate,restore,install,collect,ground,drop,consumeOne,exchange,trade,price,steal,trap,scan,enter,open,cap};
})();
