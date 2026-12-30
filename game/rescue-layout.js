// Bounded Thumb-1 runner for B24E GenerateFloor. Only the floor routine and
// its tables are mapped. Calls to unrelated engine services stop at the boundary.
window.RescueLayout=(()=>{
  "use strict";
  // SetupBossFightHP (B24E 08086A70). Skarmory keeps its level-based HP.
  const bossHP={Skarmory:0,Zapdos:300,Moltres:400,Articuno:450,Groudon:500,Rayquaza:600,
    Kyogre:600,Lugia:800,Deoxys:950,Mewtwo:900,Jirachi:350,
    Regirock:450,Regice:450,Registeel:450,Latios:600,
    Entei:600,Suicune:650,Raikou:650,"Ho-Oh":800};
  const base=0x8000000,D=0x2001000,tiles=D+0x3a18,props=D+0x1c574;
  const ram=new Uint8Array(0x40000),half=new Uint16Array(ram.buffer),word=new Int32Array(ram.buffer);
  const code=new Uint8Array(0x4a0600),ops=new Uint16Array(code.buffer),constants=new Int32Array(code.buffer);
  let layouts;
  for(const [p,data] of window.RescueFloorCore||[]){
    const bytes=Uint8Array.from(atob(data),v=>v.charCodeAt(0));
    if(p===0x4a9f74)layouts=bytes;else code.set(bytes,p);
  }
  const read=p=>p>=base?constants[(p-base)>>>2]:word[(p&0x3ffff)>>>2];
  const put=(p,v)=>{word[(p&0x3ffff)>>>2]=v;};
  const read8=p=>p>=base?code[p-base]:ram[p&0x3ffff];
  const read16=p=>p>=base?ops[(p-base)>>>1]:half[(p&0x3ffff)>>>1];
  const put16=(p,v)=>{half[(p&0x3ffff)>>>1]=v;};
  const tile=(x,y)=>x<0||x>=56||y<0||y>=32?0x202f190:tiles+(x+56*y)*24;
  const sign=(x,b)=>x<<(32-b)>>(32-b);
  function generate(r,id,zone=0,depth=1){
    if(!layouts||id<0||id>=1764)return;
    const fixed=layouts[id*28+18],boss=fixed>0&&fixed<50;
    const entities=[],entitySpecies=[],fixedItems=[];
    ram.fill(0);
    put16(D+0x3a14,fixed);
    put(0x203b418,D);
    ram.set(layouts.subarray(id*28,id*28+28),props&0x3ffff);
    put16(D+0x3a0e,read8(props+2));put16(D+0x644,zone+depth*256);
    ram[0x2f199]=255;
    const R=new Int32Array(16);R[13]=0x203ff00;R[14]=1;
    let pc=0x4afac,z=0,c=0,v=0,keeper=-1;
    function sub(a,b){z=(a-b)|0;c=(a>>>0)>=(b>>>0);v=((a^b)&(a^z))<0;return z;}
    function add(a,b){z=(a+b)|0;c=(z>>>0)<(a>>>0);v=((a^z)&(b^z))<0;return z;}
    for(let budget=55000000;pc;budget--){
      if(budget<=0||pc<0x4afac||pc>=0x51e3c)throw Error("Invalid layout PC "+pc.toString(16));
      const op=ops[pc>>1],a=op&7,b=op>>3&7,d=op>>8&7,i=op&255,j=op>>6&31;
      pc+=2;
      if(op<0x1800){
        const type=op>>11,x=R[b];
        R[a]=z=type===0?x<<j:type===1?(j?x>>>j:0):x>>(j||31);
      }else if(op<0x2000){
        const y=op&1024?j&7:R[j&7];
        R[a]=op&512?sub(R[b],y):add(R[b],y);
      }else if(op<0x4000){
        switch(op>>11){
          case 4:R[d]=z=i;break;case 5:sub(R[d],i);break;
          case 6:R[d]=add(R[d],i);break;case 7:R[d]=sub(R[d],i);break;
        }
      }else if(op<0x4400){
        const x=R[a],y=R[b];
        switch(op>>6&15){
          case 0:z=x&y;break;case 1:z=x^y;break;case 2:z=x<<y;break;
          case 3:z=x>>>y;break;case 4:z=x>>y;break;
          case 5:z=add(x,y+Number(c));break;case 6:z=sub(x,y+Number(!c));break;
          case 8:z=x&y;continue;case 9:z=sub(0,y);break;case 10:sub(x,y);continue;
          case 11:add(x,y);continue;case 12:z=x|y;break;case 13:z=Math.imul(x,y);break;
          case 14:z=x&~y;break;case 15:z=~y;break;default:throw Error("Rotate");
        }
        R[a]=z;
      }else if(op<0x4800){
        const dst=a+(op>>4&8),src=R[op>>3&15],type=op>>8&3;
        if(type===3||dst===15)pc=src&0xfffffe;
        else if(type===1)sub(R[dst],src);
        else R[dst]=type===0?R[dst]+src:src;
      }else if(op<0x5000)R[d]=constants[((pc+2)>>2)+i];
      else if(op<0x6000){
        const p=R[b]+R[j&7];
        switch(op>>9&7){
          case 0:put(p,R[a]);break;case 1:put16(p,R[a]);break;case 2:ram[p&0x3ffff]=R[a];break;
          case 3:R[a]=sign(read8(p),8);break;case 4:R[a]=read(p);break;case 5:R[a]=read16(p);break;
          case 6:R[a]=read8(p);break;case 7:R[a]=sign(read16(p),16);break;
        }
      }else if(op<0x9000){
        const size=op<0x7000?4:op<0x8000?1:2,p=R[b]+j*size;
        if(op&2048)R[a]=size===4?read(p):size===2?read16(p):read8(p);
        else if(size===4)put(p,R[a]);else if(size===2)put16(p,R[a]);else ram[p&0x3ffff]=R[a];
      }else if(op<0xa000){
        if(op&2048)R[d]=read(R[13]+i*4);else put(R[13]+i*4,R[d]);
      }else if(op<0xb000)R[d]=((op&2048)?R[13]:base+((pc+2)&~3))+4*i;
      else if(op<0xb100)R[13]+=((i&128)?-4:4)*(i&127);
      else if(op<0xc000){
        if(op&2048){
          for(let n=0;n<8;n++)if(i>>n&1){R[n]=read(R[13]);R[13]+=4;}
          if(op&256){pc=read(R[13])&0xfffffe;R[13]+=4;}
        }else{
          if(op&256){R[13]-=4;put(R[13],R[14]);}
          for(let n=7;n>=0;n--)if(i>>n&1){R[13]-=4;put(R[13],R[n]);}
        }
      }else if(op<0xd000){
        let p=R[d];
        for(let n=0;n<8;n++)if(i>>n&1){if(op&2048)R[n]=read(p);else put(p,R[n]);p+=4;}
        R[d]=p;
      }else if(op<0xe000){
        const test=op>>9&7,lt=(z<0)!==!!v;
        const yes=test===0?z===0:test===1?c:test===2?z<0:test===3?v:test===4?c&&z!==0:test===5?!lt:test===6?!lt&&z!==0:false;
        if(!!yes!==!!(op&256))pc+=2+sign(i,8)*2;
      }else if(op<0xe800)pc+=2+sign(op,11)*2;
      else{
        const target=pc+2+sign(op,11)*4096+2*(ops[pc>>1]&2047);
        pc+=2;
        const x=R[0],y=R[1];
        switch(target){
          // Hot leaf routines. The shuffle calls the RNG four times per position.
          case 0x4fed0:
            for(let n=0;n<2*y;n++){
              const a=x+4*RescueRng.int(r,y),b=x+4*RescueRng.int(r,y),tmp=read(a);
              put(a,read(b));put(b,tmp);
            }
            break;
          case 0x4fd30:
            ram.fill(0,tiles&0x3ffff,(tiles&0x3ffff)+1792*24);
            for(let k=0;k<1792;k++){
              const p=tiles+24*k;
              ram[(p+9)&0x3ffff]=255;
              if(k<56||k>=1736||k%56===0||k%56===55)put16(p,16);
            }
            put(D+0xe21c,-1);
            break;
          case 0x84100:R[0]=RescueRng.int(r,x);break;
          case 0x8411c:R[0]=RescueRng.range(r,x,y);break;
          case 0xb0cc0:R[0]=x/y|0;break;
          case 0x4954c:case 0x49590:R[0]=tile(x,y);break;
          case 0x43d10:R[0]=Number(boss);break;
          case 0xa9ec:R[0]=base+0x49e904;break;
          case 0x51998:entities.push(y+R[2]*56);entitySpecies.push(x);break;
          case 0x5193c:fixedItems.push({id:x,k:y+R[2]*56});R[0]=0;break;
          case 0x49840:case 0x51a24:case 0xaa14:R[0]=0;break;
          case 0x6c330:keeper=x+y*56;break;
          default:R[14]=base+pc+1;pc=target;
        }
      }
    }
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
    return {entities,entitySpecies,fixedItems,chamber,start:pos(0xe218),goal:pos(0xe21c),keeper,bytes:ram.slice(tiles&0x3ffff,(tiles&0x3ffff)+1792*24)};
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
    const {start,keeper,bytes}=raw,tiles=[],rooms=[],carpet=[],house=[],flags=[];
    const water=[9,10,15,16,34].includes(zone)?4:[17,18].includes(zone)?5:3;
    for(let k=0;k<1792;k++){
      const p=k*24,t=bytes[p],room=bytes[p+9];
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
    const f=RescueAI.layout({...info,params,tiles,start,goal,objects:{},levels:{},spawns:[],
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
  return {generate,floor,spawnWild,available:!!layouts};
})();
