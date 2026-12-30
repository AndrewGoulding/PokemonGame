// Native B24E layout generation. See tools/compile-rescue-layout.py.
window.RescueLayout=(()=>{
  "use strict";
  // SetupBossFightHP (B24E 08086A70). Skarmory keeps its level-based HP.
  const bossHP={Skarmory:0,Zapdos:300,Moltres:400,Articuno:450,Groudon:500,Rayquaza:600,
    Kyogre:600,Lugia:800,Deoxys:950,Mewtwo:900,Jirachi:350,
    Regirock:450,Regice:450,Registeel:450,Latios:600,
    Entei:600,Suicune:650,Raikou:650,"Ho-Oh":800};
  const D=0x1000,tiles=D+0x3a18,props=D+0x1c574,tableStart=0x40000;
  const available=typeof window.RescueFloorBuilder==="function"&&!!window.RescueFloorTables;
  // Packed 24-byte tiles, room records and temporary grid storage. Tables
  // occupy the immutable tail. The returned tile buffer is a separate copy.
  const data=atob(window.RescueFloorTables||"");
  const bytes=new Uint8Array(tableStart+data.length);
  bytes.set(Uint8Array.from(data,c=>c.charCodeAt(0)),tableStart);
  const halves=new Uint16Array(bytes.buffer),words=new Int32Array(bytes.buffer);
  const shorts=new Int16Array(bytes.buffer),signed=new Int8Array(bytes.buffer);
  const read=p=>words[p>>>2],read16=p=>halves[p>>>1],read8=p=>bytes[p];
  const tile=(x,y)=>x<0||x>=56||y<0||y>=32?0x2f190:tiles+(x+56*y)*24;
  function resetFloor(){
    bytes.fill(0,tiles,tiles+1792*24);
    for(let k=0;k<1792;k++){
      const p=tiles+24*k;
      bytes[p+9]=255;
      if(k<56||k>=1736||k%56===0||k%56===55)halves[p>>>1]=16;
    }
    words[(D+0xe21c)>>>2]=-1;
  }
  function generate(r,id,zone=0,depth=1){
    if(!available||!Number.isInteger(id)||id<0||id>=1764)return;
    const row=0x43500+28*id,fixed=bytes[row+18];
    const entities=[],entitySpecies=[],fixedItems=[];
    let keeper=-1;
    bytes.fill(0,0,tableStart);
    bytes.copyWithin(props,row,row+28);
    words[0x3b418>>>2]=D;
    halves[(D+0x3a14)>>>1]=fixed;
    halves[(D+0x3a0e)>>>1]=bytes[props+2];
    halves[(D+0x644)>>>1]=zone+depth*256;
    bytes[0x2f199]=255;
    const roll=n=>RescueRng.int(r,n);
    window.RescueFloorBuilder({
      bytes,halves,words,shorts,signed,roll,tile,resetFloor,
      fixedRooms:tableStart,boss:Number(fixed>0&&fixed<50),
      range:(lo,hi)=>RescueRng.range(r,lo,hi),
      shuffle(start,count){
        // Two swaps per position, including draws that pick the same slot.
        for(let n=0;n<2*count;n++){
          const i=(start>>>2)+roll(count),j=(start>>>2)+roll(count),v=words[i];
          words[i]=words[j];words[j]=v;
        }
      },
      species(id,x,y){entities.push(x+y*56);entitySpecies.push(id);},
      item(id,x,y){fixedItems.push({id,k:x+y*56});return 0;},
      shop(x,y){keeper=x+y*56;}
    });
    const pos=p=>read16(D+p)+56*read16(D+p+2);
    // Locked fixed rooms keep an x-major 8×8 copy of the open room.
    // The action byte survives even when the tile has become a wall.
    const chamber=[];
    if(fixed>=50&&fixed<=66){
      const x=read(D+0xe250),y=read(D+0xe254);
      for(let i=1;i<read(D+0xe258)-x-1;i++)for(let j=1;j<read(D+0xe25c)-y-1;j++){
        const slot=i*8+j;
        chamber.push({k:x+i+56*(y+j),action:read8(D+0xe87c+slot),terrain:read16(D+0xe27c+24*slot)&3});
      }
    }
    return {entities,entitySpecies,fixedItems,chamber,start:pos(0xe218),goal:pos(0xe21c),keeper,bytes:bytes.slice(tiles,tiles+1792*24)};
  }
  // Decode the x/y fields, terrain, room numbers and independent spawn flags.
  function floor(r,params,zone,depth,enemies,info,enemyRng){
    // RunDungeon draws a form before loading every map, even outside Meteor Cave.
    const form=RescueRng.int(r,4);
    const table=params.pokemon_spawn_idx;
    if(enemyRng){
      info.enemyMoves={};
      info.initial={};
      RescueMoves.preload(table,r).forEach((slots,i)=>{
        const [id,level]=RescueSpawns.tables[table][i];
        const name=RescueData.species[id]?.[0]??RescueLearnsets.species[id][0];
        (info.enemyMoves[name]??={})[level]=slots;
      });
    }
    const raw=generate(r,params.layout_idx,zone,depth);
    if(!raw)return;
    const {start,keeper,bytes}=raw,tiles=[],rooms=[],carpet=[],house=[],flags=[],unbreakable=new Set();
    const water=[9,10,15,16,34].includes(zone)?4:[17,18].includes(zone)?5:3;
    for(let k=0;k<1792;k++){
      const p=k*24,t=bytes[p],room=bytes[p+9];
      if(t&16)unbreakable.add(k);
      flags.push(bytes[p+4]);
      tiles.push((t&3)===1?room===255?2:1:(t&3)===2?water:0);
      if(tiles[k]===1)(rooms[room]??=[]).push(k);
      if(t&32)carpet.push(k);
      if(t&64)house.push(k);
    }
    // A scripted boss encounter has no stairs. The existing interface triggers
    // its event on a reachable encounter tile without drawing another number.
    let goal=raw.goal;
    if(goal>=1792||!tiles[goal]){
      const reachable=new Set([start]);
      for(const k of reachable)for(const d of [1,-1,56,-56]){
        if([1,2].includes(tiles[k+d]))reachable.add(k+d);
      }
      goal=raw.entities.find(k=>k!==start&&reachable.has(k))??[...reachable].at(-1);
    }
    const f=RescueAI.layout({...info,params,tiles,unbreakable,start,goal,objects:{},levels:{},spawns:[],
      layout:"b24e",dark:params.darkness>0,loot:{},sticky:[],traps:{}},56,32,rooms.filter(Boolean));
    // Allies in the two Pit rooms are only present during the entrance dialogue.
    if(zone===16&&[20,7].includes(params.fixed_room_id)){
      f.rescuers=raw.entities.flatMap((k,i)=>{
        const name=RescueData.species[raw.entitySpecies[i]]?.[0];
        return ["Charizard","Tyranitar","Alakazam"].includes(name)?[[k,name]]:[];
      });
    }
    if(keeper>=0)f.shop={keeper,carpet,room:f.rooms[keeper],goods:{}};
    if(house.length)f.house={tiles:house,count:0,room:f.rooms[house[0]]};
    const roll=n=>RescueRng.int(r,n);
    spawnWild(f,r,flags,enemies,zone,form);
    for(let k=0;k<1792;k++)if(flags[k]&4){
      const ticket=flags[k]&64?null:roll(10000);
      const id=ticket==null?7:RescueVerified.traps[params.trap_spawn_idx].findIndex(w=>w&&w>=ticket)+1;
      if(id)f.traps[k]=id;
      if(id===19)f.loot[k]=55;
    }
    scan(r,flags,2,k=>{
      if(k===goal)return;
      const shop=f.shop&&carpet.includes(k);
      const table=shop?params.shop_item_idx:tiles[k]===0?params.buried_item_idx:
        house.includes(k)?params.monster_house_item_idx:params.item_spawn_idx;
      const id=RescueFloor.rollItem(table,n=>Math.max(0,roll(n)-1));
      if(id===0)roll(100); // Money quantity
      else if(![190,191,192,193].includes(id)&&roll(100)<params.sticky_item_chance_pct)f.sticky.push(k);
      if(shop&&id&&RescueCombat.items[id]?.price)f.shop.goods[k]=id;
      else f.loot[k]=id;
    });
    // B24E 08051998 supplies a species ID as well as the tile. Diglett
    // and Alakazam share the Skarmory and Groudon rooms with the bosses.
    // The first objective is Medicham. Later visits use the room's stairs.
    if(zone===26&&params.fixed_room_id===26&&info.target==="Medicham")
      f.goal=raw.entities[raw.entitySpecies.indexOf(333)]??goal;
    const solo=info.guards.length===1&&Object.hasOwn(bossHP,info.guards[0][0]);
    const boss=solo?raw.entitySpecies.findIndex(id=>RescueData.species[id]?.[0]===info.guards[0][0]):-1;
    const group=info.guards.length>1&&raw.entities.length===info.guards.length;
    if(boss>=0||group){
      const exit=[-56,56,-1,1,-57,-55,55,57].map(d=>goal+d)
        .find(k=>tiles[k]===1&&!raw.entities.includes(k)&&k!==start&&!f.objects[k]);
      if(exit!=null){
        f.goal=exit;
        f.guardSpawns=group?raw.entities.slice():[raw.entities[boss]];
        if(!group){f.soloBoss=true;f.bossHP=bossHP[info.guards[0][0]];}
        // Fixed room 2 has no stairs. The roster starts with Gengar,
        // while the room places Medicham, Gengar and Ekans left to right.
        if(group&&zone===3&&params.fixed_room_id===2){
          f.guardSpawns=info.guards.map(([name])=>raw.entities[
            raw.entitySpecies.findIndex(id=>RescueData.species[id]?.[0]===name)]);
          f.teamBoss=true;
        }
        // Room 11 has three identical Mankey and no stairs.
        if(group&&zone===42&&params.fixed_room_id===11)f.teamBoss=true;
        // 808C938 ends the maze when the last opposing team member falls.
        if(group&&zone>=75)f.teamBoss=true;
        if(f.soloBoss||f.teamBoss)f.autoClear=true;
        f.guardSpawns.forEach((k,i)=>{
          [f.objects[k],f.levels[k]]=info.guards[i];
          f.spawns.push(k);
        });
      }
    }
    RescueEvolution.place(f,raw);
    return f;
  }
  // Monster and item scans each draw an origin and advance before visiting.
  function scan(r,flags,flag,visit){
    const roll=n=>RescueRng.int(r,n);
    const x=roll(56),y=roll(32);
    for(let j=1;j<=32;j++)for(let i=1;i<=56;i++){
      const k=(y+j)%32*56+(x+i)%56;
      if(flags[k]&flag)visit(k);
    }
  }
  function spawnWild(f,r,flags,enemies,zone,form){
    const {start,goal}=f,keeper=f.shop?.keeper,enemyRng=!!f.initial;
    const table=f.params.pokemon_spawn_idx,roll=n=>RescueRng.int(r,n);
    const board={foes:[],allies:[]};
    let slots=f.shop?1:0;
    scan(r,flags,8,k=>{
      const ticket=roll(10000);
      if(!enemies?.length||k===start||k===goal||k===keeper)return;
      if(zone===21&&board.foes.length)return;
      const entry=enemyRng&&RescueSpawns.tables[table].find(([,,limit])=>limit&&ticket<=limit);
      if(entry&&!enemies.some(([id])=>id===entry[0]))return;
      const [id,level]=zone===21&&form&&enemies[form-1]?enemies[form-1]:
        entry||Rescue.pickEnemy(enemies,Math.max(0,ticket-1)/10000);
      const name=RescueData.species[id][0],size=RescueFriends.size(name);
      if(slots+size>16||enemyRng&&name==="Mew"&&board.foes.some(v=>v.name===name))return;
      slots+=size;
      // InitEntityFromSpawnInfo sets a target before checking sleep.
      const hero={x:start%56,y:Math.floor(start/56),name:"leader"};
      const state={board,rng:r.rng,trace:r.trace};
      const motion=RescueGuard.initialize(f,state,hero,k,false);
      r.rng=state.rng;
      const asleep=roll(100)<RescueSpawns.sleep[id];
      if(enemyRng)f.initial[k]={...motion,fx:asleep?{status:"Sleep",sleep:127}:{}};

      f.spawns.push(k);f.levels[k]=level;f.objects[k]=name;
      board.foes.push({k,name});
    });
  }
  return {generate,floor,spawnWild,available};
})();
