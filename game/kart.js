// The course guides use four texture pixels per unit. Distance along the
// guide orders racers and checkpoints, independent of the camera projection.
window.Kart = (() => {
  "use strict";
  const spawn = {map:"MushroomKingdom", x:7, y:8, facing:"up"};
  const gate = {x:11, y:16, script:"RealmHub_KartGate"};
  WORLD_MAPS.RealmHub.signs.push(gate);
  const blank = () => Array(180).fill(0);
  const signs = [];
  const collision = blank().map((_,i) => +(i%15<2 || i%15>12 || i<105 || i>=150));
  function stand(xs,y,name) {
    for (const x of xs) signs.push({x,y,script:"RealmHub_Kart"+name});
  }
  stand([3,4,5],6,"Cup");
  stand([9,10,11],6,"Trial");
  stand([6,7,8],6,"Records");
  stand([6,7,8],10,"Exit");
  WORLD_MAPS[spawn.map] = {
    name:spawn.map, title:"Mushroom Kingdom", realm:"hub", type:"hub", fixedCamera:true,
    width:15,height:12, collision, elevation:blank(),behavior:blank(),encounter:blank(),signs,
    connections:[],warps:[],people:[],triggers:[],hidden:[],wild:null,top:false,showName:true,
    townMapSection:"PALLET_TOWN",borderWidth:2,borderHeight:2,cycling:false,music:WORLD_MAPS.RealmHub.music
  };
  // Keep the original four save indices, even when a cup lists them in another order.
  // AMKE cup tables at 0xe7464 and 0x331844 use menu IDs. The map
  // directory at 0x258000 stores SNES courses first, then four arenas.
  const courses = {
    "00":"Mario Circuit 1", "01":"Donut Plains 1", "02":"Ghost Valley 1", "03":"Bowser Castle 1",
    "04":"Mario Circuit 2", "05":"Choco Island 1", "06":"Ghost Valley 2", "07":"Donut Plains 2",
    "08":"Bowser Castle 2", "09":"Mario Circuit 3", "10":"Koopa Beach 1", "11":"Choco Island 2",
    "12":"Vanilla Lake 1", "13":"Bowser Castle 3", "14":"Mario Circuit 4", "15":"Donut Plains 3",
    "16":"Koopa Beach 2", "17":"Ghost Valley 3", "18":"Vanilla Lake 2", "19":"Rainbow Road",
    "24":"Peach Circuit", "25":"Shy Guy Beach", "26":"Sunset Wilds", "27":"Bowser Castle 1",
    "28":"Luigi Circuit", "29":"Riverside Park", "30":"Yoshi Desert", "31":"Bowser Castle 2",
    "32":"Mario Circuit", "33":"Cheep-Cheep Island", "34":"Ribbon Road", "35":"Bowser Castle 3",
    "36":"Snow Land", "37":"Boo Lake", "38":"Cheese Land", "39":"Rainbow Road",
    "40":"Sky Garden", "41":"Broken Pier", "42":"Bowser Castle 4", "43":"Lakeside Park"
  };
  const ids=["00","04","09","14",...Object.keys(courses).filter(id=>!["00","04","09","14"].includes(id)).sort()];
  const routes=ids.map(id=>[courses[id],id,KART_LINES[id]]);
  const cups=[
    ["Mushroom",[24,25,29,27]], ["Flower",[32,37,38,31]], ["Lightning",[28,40,33,26]],
    ["Star",[36,34,30,35]], ["Special",[43,41,42,39]],
    ["Extra Mushroom",[0,1,2,3]], ["Extra Flower",[4,5,6,7]],
    ["Extra Lightning",[8,9,10,11]], ["Extra Star",[12,13,14,15]],
    ["Extra Special",[16,17,18,19]], ["Crown",[0,4,9,14]]
  ].map(([name,list])=>({name,indices:list.map(id=>ids.indexOf(String(id).padStart(2,"0")))}));
  const wrap = (v,n) => (v%n+n)%n;
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  function guide(points) {
    const path=[];
    let length = 0;
    // Round each corner through the midpoints of the two adjacent segments.
    function append(x,y) {
      const prev = path.at(-1);
      if (prev) length += Math.hypot(x-prev.x,y-prev.y);
      path.push({x,y,d:length});
    }
    points.forEach(([x,y],i) => {
      const [a,b]=points[wrap(i-1,points.length)], [c,d]=points[(i+1)%points.length];
      for (let j=0;j<40;j++) {
        const t=j/40,u=1-t;
        append(x+(a-x)*u*u/2+(c-x)*t*t/2,y+(b-y)*u*u/2+(d-y)*t*t/2);
      }
    });
    append(path[0].x,path[0].y);
    function slotAt(dist) {
      const s=wrap(dist,length);
      let lo=0,hi=path.length-1;
      while (hi-lo>1) {
        const mid=(lo+hi)>>1;
        if (path[mid].d>s) hi=mid; else lo=mid;
      }
      return lo;
    }
    function point(dist){
      const lo=slotAt(dist),a=path[lo],b=path[lo+1],t=(wrap(dist,length)-a.d)/(b.d-a.d);
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    }
    function at(dist,lane=0) {
      const p=point(dist),a=point(dist-2),b=point(dist+2);
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      return {x:p.x-lane*Math.sin(angle),y:p.y+lane*Math.cos(angle),angle};
    }
    return {path,length,at,slotAt};
  }
  function course(index){
    const [name,id,points]=routes[index],main=guide(points);
    const {path,length,at,slotAt}=main;
    const raw=KART_ROM.tracks[id],size=+id>=24?2048:1024,side=size/8;
    const lines=[main,...raw.lines.slice(1).map(guide)];
    function decode(data,width){
      const grid=new Uint8Array(width*width),runs=atob(data);
      let cursor=0;
      for(let i=0;i<runs.length;i+=2){
        const end=cursor+runs.charCodeAt(i);
        grid.fill(runs.charCodeAt(i+1),cursor,end);
        cursor=end;
      }
      return grid;
    }
    const grid=decode(raw.terrain,side),zones=decode(raw.checkpoints,side/2);
    function zone(x,y){
      if(x<0||y<0||x>=side*2||y>=side*2)return 127;
      return zones[(y>>2)*(side/2)+(x>>2)];
    }
    function tile(x,y){
      if(x<0||y<0||x>=side*2||y>=side*2)return 0x20;
      return grid[(y>>1)*side+(x>>1)];
    }
    // Project onto the guide for steering and within-checkpoint distance.
    function locate(x,y,near,range=70){
      let best=Infinity,slot=near;
      const count=path.length-1;
      for(let j=near-range;j<=near+range;j+=5){
        const i=wrap(j,count),p=path[i],dist=(x-p.x)**2+(y-p.y)**2;
        if(dist<best){best=dist;slot=i;}
      }
      return slot;
    }
    function breakWall(x,y){
      const i=(y>>1)*side+(x>>1);
      grid[i]=grid[i]===0x84?0x4e:0x20;
    }
    return {id,name,index,path,length,at,size,raw,lines,tile,zone,progress,slotAt,breakWall,locate,gates:points.length};
  }
  const drivers = [
    ["Mario","#ef3939"],["Luigi","#3cca63"],["Bowser","#ef8522"],["Peach","#ff87bc"],
    ["Donkey Kong","#995231"],["Wario","#ffcc1b"],["Toad","#4381ef"],["Yoshi","#94da2b"],
    ["My Racer","#fffadc"]
  ];
  const points=[9,6,3,1,0,0,0,0];
  const names=["Green shell","3 green shells","Red shell","3 red shells","Spiny shell","Banana",null,
    "Mushroom",null,null,"Star","Boo","Lightning"];
  const hz=KartMotion.hz,trialEngine=2;
  function place(k,p){
    k.x=p.x;k.y=p.y;
    k.motion.heading=Math.round((p.angle+Math.PI/2)*65536/(2*Math.PI))&65535;
    k.wall=null;k.motion.accel=0;
    k.motion.travel=k.motion.heading;k.motion.previousSlip=0;
    k.angle=p.angle;
  }
  function start(index,driver,trial,engine=trial?trialEngine:1,seed=Math.floor(Math.random()*4294967296),score=[],round=score.some(Boolean)?1:0){
    const track=course(index),raw=track.raw;
    function racer(id,slot){
      const [,x,y]=raw.grid.find(([kind])=>kind===129+slot);
      const k={id,motion:KartMotion.setup(id,engine),coins:trial?0:5,boost:0,hit:0,star:0,ghost:0,
        shrink:0,item:null,uses:0,speed:0,air:0,charge:0,driftTime:0,charged:false};
      // Time Trial starts between the two front markers, not in GP slot 1.
      if(trial){
        const [left,right]=[137,138].map(id=>raw.grid.find(([kind])=>kind===id));
        place(k,{x:left[1]+right[1]+1,y:left[2]+right[2]+1,angle:-Math.PI/2});
      }else place(k,{x:x*2+1,y:y*2+1,angle:-Math.PI/2});
      k.priority=4;
      k.line=0;
      k.gridSlot=slot;
      k.place=slot;
      k.crossings=-1;
      k.checkpoint=track.zone(k.x,k.y)&127;
      if(k.checkpoint===127)k.checkpoint=track.gates-1;
      k.pace=slot===4?1:0;
      k.slot=track.locate(k.x,k.y,0,200);
      k.d=wrap(track.path[k.slot].d+track.length/2,track.length)-track.length/2;
      return k;
    }
    // AMKE 49306. The trainer uses Mario's rivals as well as his handling.
    const bots=trial?[]:KART_ROM.grids[driver===8?0:driver].map(racer);
    // 42de0. Later rounds rank the player alongside the rivals using a
    // descending selection sort. Swapping matters when points are tied.
    const rivals=[{id:driver},...bots.slice().reverse()];
    const pointsOf=k=>score[k.id]||0;
    let difficulty=0;
    if(round&&!trial){
      for(let i=0;i<7;i++){
        let best=i;
        for(let j=i+1;j<8;j++)if(pointsOf(rivals[j])>pointsOf(rivals[best]))best=j;
        [rivals[i],rivals[best]]=[rivals[best],rivals[i]];
      }
      const margin=(score[driver]||0)-pointsOf(rivals.find(k=>k.id!==driver));
      difficulty=margin>8?2:margin>2?1:0;
    }
    let bonus=8;
    (round?rivals:bots).forEach((b,i)=>{
      if(b.id===driver)return;
      b.priority=2*engine+bonus+(i<4?(round||1):0);
      bonus=Math.max(0,bonus-2);
    });
    // Boxes are centered on the tile origin, coins on the tile center.
    const spawn=rows=>rows.map(([kind,x,y,gate])=>({
      kind,x:kind===1?x-1:x,y:kind===1?y-1:y,gate,cool:0
    }));
    const r={...racer(driver,trial?0:7),track,driver,trial,bots,engine,difficulty,itemWait:0,crossings:-1,lap:1,rank:trial?1:8,
      clock:0,frames:0,rev:0,boxes:trial?[]:spawn(raw.boxes),money:trial?[]:spawn(raw.coins),
      seed:seed>>>0,hazards:spawn(raw.objects).map(h=>hazard(h,raw.codes[h.kind])),shots:[],history:[]};

    for(const h of r.hazards)if(h.type==="thwomp"&&h.variant<4){
      h.firstStrike=KART_ROM.thwomp[h.variant]+(track.id==="27"?57:58);
    }
    // 59ebc. Give Broken Pier its own phase draws without advancing items.
    let phase=r.seed;
    for(const h of r.hazards)if((h.code>>>16)===0xa3){
      phase=(Math.imul(phase,KART_ROM.rng[0])+KART_ROM.rng[1])>>>0;
      h.phase=phase>>>26;
    }
    r.safe={x:r.x,y:r.y,angle:r.angle,d:r.d,slot:r.slot,checkpoint:r.checkpoint,crossings:-1};
    r.history.push(r.safe);
    if(trial){r.item=7;r.uses=3;}
    return r;
  }
  const close=(a,b,radius)=>(a.x-b.x)**2+(a.y-b.y)**2<radius*radius;
  function clearDrift(k){
    k.charge=k.driftTime=0;
    k.charged=false;
  }
  function hit(k,duration=42,coinLoss=3){
    if(k.star||k.ghost||k.hit||k.air||k.invulnerable)return;
    if(k.trailing)dropItem(k);
    k.invulnerable=duration+90;
    k.spinTime=k.spinAngle=0;
    k.hit=duration;k.coins=Math.max(0,k.coins-coinLoss);
    k.motion.accel=0;k.motion.recoil=k.motion.sliding=false;k.motion.previousSlip=0;k.wall=null;
    k.motion.velocity>>=2;k.boost=k.dash=0;k.motion.skid=k.motion.slip=0;
    clearDrift(k);
  }
  // AMKE 43840, 43c18, 44028. Keep the item stream local to this race.
  function random15(r){
    const [mult,add]=KART_ROM.rng;
    r.seed=(Math.imul(r.seed,mult)+add)>>>0;
    return (r.seed>>>16)&32767;
  }
  function itemCost(id){
    return id===1||id===3?3:[0,2,4,5].includes(id)?1:0;
  }
  function freeSlots(r,pack){
    return r.track.raw.capacity-r.shots.length-pack.reduce((n,o)=>n+(itemCost(o.item)?o.uses:0),0);
  }
  // 44384 starts separate player and CPU timers. 440c4 allows stopping
  // the roulette once three icon changes have elapsed.
  function spin(r,k,pack,stop){
    if(--k.wait<=0){
      if(k===r&&k.spin<KART_ROM.spin.length)k.wait=KART_ROM.spin[k.spin++];
      else k.wait=0;
    }
    if(k.wait&&!(k===r&&stop&&k.spin>2))return;
    k.wait=k.spin=0;
    if(k!==r){
      const bank=r.track.raw.banks[r.engine]+k.line;
      const position=k.place;
      const item=KART_ROM.cpuItems[bank][8*k.id+position];
      if(item!==null&&itemCost(item)<=freeSlots(r,pack)){
        k.item=item;k.uses=1;
      }
      return;
    }
    const first=pack.reduce((a,b)=>a.place<=b.place?a:b);
    // Compare unwrapped checkpoints across the lap boundary.
    const gap=raceGate(r,first)-raceGate(r,k);
    const table=first===k?1-(random15(r)&1):KART_ROM.gap[gap]??10;
    const odds=KART_ROM.odds[table];
    const draw=odds[random15(r)%odds.length];
    // 44176 and 3d6ac: held and deployed shells/bananas share a budget.
    const free=freeSlots(r,pack);
    k.item=itemCost(draw)<=free?draw:odds.find(id=>itemCost(id)<=free)??7;
    k.uses=k.item===1||k.item===3?3:1;
  }
  function use(r,k,pack,backward=k.item===5){
    if(k.item===null||k.hit||k.trailing)return;
    const kind=k.item;
    if(!--k.uses)k.item=null;
    const others=pack.filter(o=>o!==k&&!o.ghost&&!o.finish&&!o.rescue&&o.crossings<3).sort((a,b)=>a.place-b.place);
    if(kind===7)k.boost=k.dash=KART_ROM.timers.mushroom;
    else if(kind===10){k.star=k===r?KART_ROM.timers.star:KART_ROM.timers.cpuStar;k.hit=k.shrink=k.ghost=0;}
    else if(kind===11){
      k.ghost=KART_ROM.timers.boo;
      const victim=others.find(o=>o.item!==null);
      if(victim){k.item=victim.item;k.uses=victim.uses;victim.item=null;victim.uses=0;}
    }else if(kind===12){
      for(const o of others)if(!o.star){hit(o);o.shrink=300;}
    }else{
      const shot={kind,owner:k};
      if(k===r){
        shot.held=true;shot.life=1;shot.armed=r.frames;
        k.trailing=shot;
      }else launchItem(shot,others,backward);
      r.shots.push(shot);
    }
  }
  // AMKE 44ba0, 44d4c, 45dfc, 47aac. One unit is four screen pixels.
  function trail(s){
    const k=s.owner;
    s.x=k.x-2*Math.cos(k.angle);s.y=k.y-2*Math.sin(k.angle);
  }
  function launchItem(s,others,backward){
    const {kind,owner:k}=s;
    s.held=false;s.age=0;
    s.target=backward?null:kind===4?others[0]??null:kind===2||kind===3?others.filter(o=>o.place<k.place).at(-1):null;
    s.angle=k.angle+(backward?Math.PI:0);
    s.life=kind===5||backward&&kind>=2?1200:300;
    s.parked=backward&&kind>=2;
    if(s.parked||kind===5)trail(s);
    else {s.x=k.x;s.y=k.y;}
    s.speed=Math.min(kind<2?1600:1856,768+Math.max(0,(k.motion.velocity>>20)*16));
    if(kind===5&&!backward){s.z=256;s.vz=416;}
  }
  function dropItem(k){
    k.trailing.life=0;
    k.trailing=k.aimItem=null;
  }
  // Both blocked axes and an exposed outside corner reflect both
  // components. In either case the ROM uses the Y damping row.
  function reflection(t,x,y,dx,dy){
    const blockX=t.tile(x+dx,y)>=128,blockY=t.tile(x,y+dy)>=128;
    return {x:blockX||!blockY?-dx:dx,y:blockY||!blockX?-dy:dy,vertical:blockX&&!blockY};
  }
  function fly(r,s,pack){
    if(s.held){trail(s);return;}
    if(s.age++===0)return;
    if(s.parked){
      // 45dd4, 45a3c, 45910. A dropped homing shell waits 96
      // ticks for the proximity check, then winds up before pursuit.
      if(s.kind===5||s.age<=97)return;
      if(!s.wake){
        s.target=pack.find(o=>o!==s.owner&&!o.ghost&&close(o,s,8));
        if(!s.target)return;
        s.wake=30;
      }else if(!--s.wake){
        s.parked=false;s.angle-=Math.PI;s.speed=1024;
      }
      return;
    }
    if(s.kind===5){
      s.x+=2*Math.cos(s.angle);s.y+=2*Math.sin(s.angle);
      s.z=Math.max(0,s.z+s.vz);s.vz-=26;
      if(!s.z)s.parked=true;
      return;
    }
    if(s.kind>=2){
      s.speed=Math.min([1728,1856,2016][r.engine],s.speed+64);
      const eligible=o=>o!==s.owner&&!o.ghost&&!o.finish&&!o.rescue;
      if(s.kind===4)s.target=pack.filter(eligible).sort((a,b)=>a.place-b.place)[0]??null;
      if(s.target&&!eligible(s.target))s.target=null;
      if(s.target){
        let aim=s.target;
        if(!close(s,aim,24)){
          const gate=r.track.zone(s.x,s.y)&127;
          if(gate<r.track.gates){
            const [x,y]=r.track.raw.lines[0][(gate+1)%r.track.gates];
            aim={x,y};
          }
        }
        const diff=Math.atan2(aim.y-s.y,aim.x-s.x)-s.angle;
        s.angle+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-Math.PI/32,Math.PI/32);
      }
    }
    const dx=s.speed*Math.cos(s.angle)/1024,dy=s.speed*Math.sin(s.angle)/1024;
    const tile=r.track.tile(s.x,s.y);
    if(tile>=128){
      if(s.kind>=2){s.life=0;return;}
      const bounce=reflection(r.track,s.x-dx,s.y-dy,dx,dy);
      s.angle=Math.atan2(bounce.y,bounce.x);
      s.x+=bounce.x;s.y+=bounce.y;
    }else if(tile>=0x20&&tile<=0x28)s.life=0;
    else {s.x+=dx;s.y+=dy;}
  }
  function destroy(s){
    if(s.held)dropItem(s.owner);
    s.life=0;
  }
  function projectiles(r,pack){
    for(const s of r.shots)if(s.life&&s.owner)fly(r,s,pack);
    for(const [i,s] of r.shots.entries()){
      if(!s.life||!s.owner||s.z>1024||s.held&&s.owner.air)continue;
      // Resolve shields and projectile pairs before kart contact.
      for(let j=0;j<i;j++){
        const other=r.shots[j];
        if(!other.life||!other.owner||other.z>1024||other.held&&other.owner.air||
           s.owner===other.owner&&(s.age<8||other.age<8)||!close(other,s,1.25))continue;
        if(s.held||s.kind!==4||other.kind===4)destroy(s);
        if(other.held||other.kind!==4||s.kind===4)destroy(other);
        if(!s.life)break;
      }
    }
    for(const s of r.shots){
      if(!s.life||!s.owner||s.z>1024||s.held&&s.owner.air)continue;
      for(const o of pack){
        if(o===s.owner&&(s.held||s.age<=8)||o.ghost||o.air>=KART_ROM.contact.height||
           o.invulnerable||o.crushed||o.caught||Math.abs(o.x-s.x)>1||Math.abs(o.y-s.y)>1)continue;
        if(!o.star)knockout(r,o,s);
        if(s.kind!==4||s.held||s.parked||s.target===o){destroy(s);break;}
      }
    }
    r.shots=r.shots.filter(s=>s.life&&(s.held||--s.life>0));
  }
  function knockout(r,o,s){
    const human=o===r,banana=s?.kind===5;
    const duration=human?(banana?81:71):135;
    // The seven-frame contact lock expires during state 10. A second
    // impact can then restart the spin without waiting for control.
    o.air=o.vz=o.hit=o.bump=0;o.hopping=o.ramp=false;o.rebound=null;
    hit(o,duration,human&&!banana?4:0);
    o.invulnerable=banana?2:7;
    o.crash={age:0,banana,human,angle:s?.angle??o.angle};
    o.motion.velocity=0;o.motion.vectorSpeed=null;
    crashFrame(o,r.track);
  }
  function crashFrame(o,t){
    const c=o.crash,i=c.age++;
    if(c.banana&&c.human){
      if(i===3)o.coins=Math.max(0,o.coins-4);
      o.crashAngle=(-2560*Math.max(0,i-3))&65535;
      return;
    }
    const n=clamp(i-(c.human?8:63),0,61);
    const angle=n*4096-32*n*(n-1);
    o.crashAngle=(c.human?angle-960*Math.max(0,i-69):
      i<64?-(i+1)*4096:-angle+960*Math.max(0,i-124))&65535;
    const v=Math.max(0,384-56*Math.max(0,i-9));
    const speed=c.human?v:i<9?384:0;
    o.motion.velocity=c.human&&i<14?Math.max(0,384-56*Math.max(0,i-8))*65536:0;
    const x=o.x+speed*Math.cos(c.angle)/1024,y=o.y+speed*Math.sin(c.angle)/1024;
    if(t.tile(x,y)<128){o.x=x;o.y=y;}
  }
  // AMKE 42ae4. Each rival has one opportunity per eight-slot cycle.
  // 0x03002e30 reads 612 on the first active GP tick in all three classes.
  function rivalItem(r,b,order){
    if(b.hit||b.air)return;
    const step=KART_ROM.itemStep[r.engine];
    if(!b.aimItem?.active){
      if(r.itemWait||(611+r.frames)%(8*step)!==(7-b.gridSlot)*step)return;
      const half=r.track.gates>>1;
      if(b.crossings<0||!b.crossings&&b.checkpoint<=half||b.crossings===2&&b.checkpoint>=half)return;
    }
    const i=order.indexOf(b),front=order[i-1],back=order[i+1];
    const chase=order[0]===r&&(i===7||b.priority>2);
    const kind=b.trailing?.kind??b.item;
    const group=kind===0?0:kind===5?1:kind===2||kind===4?2:-1;
    if(!b.aimItem?.active){
      const adjacent=back===r||front===r&&(group<0||i<=5);
      const stronger=b.priority-(front||back).priority>(front||group<0?1:2);
      if(group>=0){
        const active=adjacent||chase||stronger;
        b.aimItem={kind:b.item,remaining:KART_ROM.timers.aim,active};
        if(active){
          r.itemWait=KART_ROM.itemWait[r.engine];
          // 420a4 transfers the item from +17a to +18c. The held
          // object still occupies one slot but frees the roulette.
          b.trailing={kind,owner:b,held:true,life:1};
          r.shots.push(b.trailing);
          b.item=null;b.uses=0;
        }
        return;
      }
      if(!adjacent&&!chase&&!((b.item===7||b.item===10)&&stronger))return;
    }else{
      // 421f4, 42454, 4279c. After arming, sample the gap again.
      // +17a must be nonzero again (including an active roulette)
      // before the held item's 48-tick release timer can advance.
      if(b.item===null&&!b.wait)return;
      if(b.aimItem.remaining){b.aimItem.remaining--;return;}
      b.aimItem=null;
      const ahead=front===r&&(i<=5);
      let backward=!front||chase;
      if(ahead||back===r){
        const gap=Math.abs(raceGate(r,r)-raceGate(r,b));
        const command=KART_ROM.aim[group][(ahead?0:4)+Math.min(3,gap)];
        backward=!!(command&1);
      }
      const others=order.filter(o=>o!==b&&!o.finish&&!o.ghost&&!o.rescue);
      launchItem(b.trailing,others,backward);
      b.trailing=null;
      return;
    }
    r.itemWait=KART_ROM.itemWait[r.engine];
    use(r,b,order);
  }
  // 3fa30 and 3f16c. Quantize the previous positions to pixels,
  // then limit the normal relative to the incoming travel direction.
  function contactNormal(a,b,limit,cpuPair=false){
    // CPU pairs read the cached pixel coordinates at +ee/+f0, one
    // movement older than the positions used for the overlap test.
    const x=cpuPair?a.pixelX-b.pixelX:Math.floor((a.prevX??a.x)*4)-Math.floor((b.prevX??b.x)*4);
    const y=cpuPair?a.pixelY-b.pixelY:Math.floor((a.prevY??a.y)*4)-Math.floor((b.prevY??b.y)*4);
    const angle=KartMotion.direction(x,y);
    const travel=a.incomingTravel??a.motion.travel;
    const delta=((angle-travel)<<16)>>16;
    const turn=((delta<0&&delta!==-32768)||(cpuPair&&delta===0)?-1:1)*clamp(Math.abs(delta),limit,32768-limit);
    const index=Math.trunc((((travel+turn)<<16)>>16)/64);
    return [KART_ROM.sine[index&1023]/32768,-KART_ROM.sine[(256-index)&1023]/32768];
  }
  function recoil(k,x,y){
    KartMotion.impact(k.motion,x,y);
    k.wall={x,y,frames:1};
    k.motion.accel=0;
    k.boost=k.dash=0;
    clearDrift(k);
  }
  // 3fa30–3fbd2. Halve tangential speed and enforce a minimum outward speed.
  function solid(k,h,player){
    if(k.hit||k.invulnerable||k.star||k.bump||k.wall)return;
    const [nx,ny]=contactNormal(k,h,2048);
    const vx=(k.x-k.prevX)*1024,vy=(k.y-k.prevY)*1024;
    const outward=Math.max(256,Math.trunc(-(vx*nx+vy*ny)/2));
    const tangent=Math.trunc((vy*nx-vx*ny)/2);
    const x=clamp(Math.trunc(nx*outward-ny*tangent),-1024,1024);
    const y=clamp(Math.trunc(ny*outward+nx*tangent),-1024,1024);
    k.motion.accel=0;
    clearDrift(k);
    k.hit=KART_ROM.contact.cool;
    k.boost=k.dash=0;
    if(k===player){
      recoil(k,x,y);
    }else{
      k.bump=k.hit;k.pushX=x/1024;k.pushY=y/1024;
      k.motion.velocity=0;
    }
  }
  function objects(r,pack){
    // CPU karts mirror the player's balance and leave course coins alone.
    if(pack.includes(r)&&r.air<=4*256)for(const b of r.money){
      if(b.taken)continue;
      const dx=r.x-b.x,dy=r.y-b.y;
      if(dx>=-1&&dx<1&&dy>=-1&&dy<1){
        b.taken=true;
        r.coins=Math.min(99,r.coins+1);
        r.coinFrame=r.frames;
      }
    }
    for(const b of r.boxes){
      if(b.cool){b.cool--;continue;}
      // Both edges of the 20-pixel square count. Height is in 1/256 pixels.
      const k=pack.find(o=>o.item===null&&!o.wait&&o.air<=10*256&&
        Math.abs(o.x-b.x)<=2.5&&Math.abs(o.y-b.y)<=2.5);
      if(!k)continue;
      k.spin=0;k.wait=k===r?3:KART_ROM.timers.cpu+1;
      b.cool=50;
    }
    projectiles(r,pack);
    for(const h of r.hazards){
      moveHazard(h,r.frames);
      if((h.hidden&&h.type!=="plant")||h.toss!==undefined)continue;
      for(const k of pack){
        if(k.ghost)continue;
        if(h.type==="plant"){
          if(k===r&&r.track.tile(k.x,k.y)===0x2a){
            if(Math.abs(k.x-h.x)>7||Math.abs(k.y-h.y)>7)continue;
          }else if(!close(k,h,2.6))continue;
        }else if(!close(k,h,h.radius??2.6))continue;
        if(h.solid){
          if(k.air<KART_ROM.contact.height&&k.x>=h.x-1&&k.x<h.x+1&&k.y>=h.y-1&&k.y<h.y+1)solid(k,h,r);
          continue;
        }
        if(h.type==="thwomp"&&h.variant<4){
          const dx=k.x-h.x,dy=k.y-h.y;
          if(k.star||k.air||k.invulnerable||dx< -1.75||dy< -1.75||dx>=2||dy>=2)continue;
          if(h.strike){
            k.crushed=k.hit=127;
            k.motion.velocity=k.motion.accel=k.motion.slip=k.motion.steer=0;
            k.boost=k.dash=0;k.wall=null;
            clearDrift(k);
          }else if(k===r&&h.grounded&&!k.crushed&&!k.wall)k.sideHit=true;
          continue;
        }
        if(h.type==="plant"){
          if(!h.hidden||k.air||k.caught)continue;
          // 57228. Contact wakes the plant, which cannot bite twice.
          if(k.star){h.toss=32;h.hidden=false;break;}
          h.hidden=false;h.stage=0;h.bite=KART_ROM.bite[0];
          if(k===r&&!k.invulnerable){
            k.hit=92;k.wall=null;k.boost=k.dash=0;
            k.caught={gate:h.gate,dx:(h.x-k.x)/32,dy:(h.y-k.y)/32};
            k.motion=KartMotion.setup(k.driver,k.engine);
            clearDrift(k);
          }else hit(k);
          break;
        }
        if(h.height>16||k.air)continue;
        if(k.star&&["penguin","walker","fish","flier"].includes(h.type)){
          h.toss=32;break;
        }
        if(h.type==="fish"){
          // 40224. Contact starts the object's jump without spinning the kart.
          if(!h.leap)h.leap=1;
          continue;
        }

        if(h.type==="star"&&!h.live)continue;
        hit(k);
      }
    }
  }
  // AMKE 53dc4. The same local object ID can refer to completely
  // different actors. Preserve both halves of the resolved descriptor.
  const actors={
    1:"post",3:"tent",6:"cactus",8:"rock",10:"rock",11:"rock",12:"tree",
    0x80:"crab",0x81:"thwomp",0x82:"lava",0x84:"bomb",0x86:"pool",
    0x87:"fish",0x8a:"plant",0x8d:"boo",0x8e:"mouse",0x8f:"star",
    0x92:"snowman",0x97:"spark",0x98:"block",0x9c:"penguin",
    0xa0:"flier",0xa1:"walker",0xa2:"boulder",0xa3:"boo"
  };
  function hazard(h,code){
    const family=code>>>16,variant=code&65535;
    const type=family===12&&variant===3?"pipe":actors[family];
    const solid=["tree","pipe","rock","post","cactus","block"].includes(type);
    return {...h,code,type,variant,solid,ox:h.x,oy:h.y,height:0,hidden:["lava","bomb","boulder","plant"].includes(type)};
  }
  // 59938–59dea. Keep z in 16.16 pixels until rendering. The first
  // impact pauses the rock, the second reverses half its vertical speed.
  function boulder(h){
    const cfg=KART_ROM.boulder;
    switch(h.stage){
      case undefined:
        h.x=h.ox;h.y=h.oy;h.hidden=true;
        h.delay=cfg.wait[h.variant];h.stage="wait";
        // fall through
      case "wait":
        if(--h.delay<=0)h.stage="drop";
        break;
      case "drop":
        h.hidden=false;h.z=48*65536;h.vz=0;h.stage="fall";
        // fall through
      case "fall":
        h.vz-=cfg.fall;
        h.z=Math.max(0,h.z+h.vz);
        if(!h.z){h.stage="impact";h.delay=cfg.impact;}
        break;
      case "impact":
        if(--h.delay===0)h.stage="launch";
        break;
      case "launch":
        h.vz=65536;h.stage="bounce";
        // fall through
      case "bounce":
      case "rebound":
        h.x+=1/16;h.y+=1/16;
        h.z=Math.max(0,h.z+h.vz);
        if(h.z)h.vz-=cfg.gravity;
        else if(h.stage==="bounce")h.stage="reverse";
        else {h.stage="rest";h.delay=cfg.rest;}
        break;
      case "reverse":
        h.vz=-Math.trunc(h.vz/2);h.stage="rebound";break;
      case "rest":
        if(!--h.delay)h.stage=undefined;
    }
    h.height=(h.z||0)/65536;
  }
  // The moving variants (54888, 54d50, 551d0, 5563c) have nine
  // states per leg. Initial leg and delay are independent.
  function patrol(h){
    const cfg=KART_ROM.patrol[h.variant];
    if(h.phase===undefined){
      h.phase=0;h.leg=cfg.start;h.left=Math.max(1,cfg.delay);
    }
    const {shake,move,rise,drop}=KART_ROM.crusher;
    switch(h.phase){
      case 1:case 6:case 8:
        h.height=(h.phase===6?32:0)+shake[36-h.left]/2;break;
      case 2:h.height=(rise+1-h.left)/2;break;
      case 4:{
        const dir=cfg.path[h.leg];
        h[dir[1]]+=cfg.step*(dir[0]==="+"?1:-1);
        break;
      }
      case 7:h.height=(h.left-1)*4;break;
    }
    if(!--h.left){
      h.phase=(h.phase+1)%9;
      if(!h.phase)h.leg=(h.leg+1)%cfg.path.length;
      h.left=[16,36,rise,16,move,cfg.hold,36,drop,36][h.phase];
    }
  }
  function moveHazard(h,frame){
    const v=h.variant;
    if(h.type==="boulder")return boulder(h);
    if(h.toss!==undefined){
      // 58878 and 598b8. The defeated actor leaves play after its arc.
      if(h.toss<0)return;
      h.height=48*KART_ROM.sine[h.toss*16]/65536;
      if(--h.toss<0)h.hidden=true;
    }else if(h.type==="walker"){
      // 59710, 5982c. Move for 96 frames and pause for 80 on each side.
      const {period,turn,move}=KART_ROM.walker,t=(frame-1)%period+1;
      h.x=h.ox+(v?-1:1)*clamp(Math.min(t,turn+move-t),0,move)/8;
    }else if(h.type==="flier"){
      // 59398–59670. Accelerate after each movement, reversing on
      // a shorter first leg. The vertical phase also advances on setup.
      const {first,leg,accel,limit}=KART_ROM.flier;
      if(frame===1)h.vx=0;
      else{
        h.x+=h.vx/262144;
        const right=frame<=first+1||Math.floor((frame-first-2)/leg)%2===1;
        h.vx=clamp(h.vx+(right?accel:-accel),-limit*accel,limit*accel);
      }
      h.height=12+3*KART_ROM.sine[(frame*16)&1023]/65536;
    }else if(h.type==="fish"&&h.leap){
      // 5748c–574f6. Four phase steps and a held frame per pose.
      const n=h.leap++;
      h.height=20*KART_ROM.sine[16*(4*Math.floor(n/5)+n%5)]/65536;
      if(n>=40)h.leap=0;
    }else if(h.type==="plant"){
      if(h.bite&&!--h.bite){
        h.stage++;
        h.bite=KART_ROM.bite[h.stage];
        if(!h.bite)h.hidden=true;
      }
    }else if(h.type==="crab"){
      // 5619c / 5631c. 150 half-pixel steps, pause and return.
      const t=(frame-1)%380+1;
      h[v&1?"y":"x"]=(v&1?h.oy:h.ox)+clamp(Math.min(t,340-t),0,150)/8;
    }else if(h.type==="bomb"){
      // Shy Guy Beach, 56440. Staggered drops from 40 pixels,
      // accelerating by 0x800 in 16.16 each frame, then a 32-frame blast.
      const elapsed=frame-1-KART_ROM.bombWait[v];
      const t=elapsed%149;
      h.hidden=elapsed<0||t>=84;
      h.height=Math.max(0,40-t*(t+1)/64);
      h.blast=t>=52;
      h.radius=h.blast?5:1;
    }else if(h.type==="lava"){
      // 55e5c. Each variant waits its own delay, then a 64-frame arc.
      const [initial,repeat]=KART_ROM.lava[v];
      const elapsed=frame-Math.max(1,initial)-1;
      const t=elapsed%(64+repeat);
      h.hidden=elapsed<0||t>=64;
      h.height=h.hidden?0:KART_ROM.sine[(63-t)*8]*48/65536;
    }else if(h.type==="thwomp"){
      if(KART_ROM.patrol[v])return patrol(h);
      // 540a0. Rise, hold, warning, drop, impact, rest.
      const phase=wrap(frame-h.firstStrike,240);
      h.strike=phase===0;h.grounded=phase>0&&phase<=116;
      h.height=clamp(Math.min((phase-100)/2,(240-phase)*4),0,32);
      const warning=phase>=205?phase-205:phase-73;
      if(phase>=1&&phase<=28&&(phase-1)%8<4||
         warning>=0&&warning<28&&KART_ROM.crusher.shake[27-warning])h.height+=.5;
    }else if(h.type==="mouse"){
      // 58408, 58530, 5868c. One variant hops in place.
      if(v===0x8001){
        const t=Math.max(0,(frame-1)%78-60);
        h.height=2*t-t*(t-1)/8;
      }else{
        const t=(frame-1)%621;
        const offset=(Math.min(t+1,151)-clamp(t-310,0,151))/8;
        if(v)h.y=h.oy+offset;else h.x=h.ox+offset;
      }
    }else if(h.type==="boo"){
      // 56f82 and 59f24. Broken Pier starts at a variable phase.
      const phase=h.phase||0;
      h.height=8+3*KART_ROM.sine[((frame-1+phase)*16)&1023]/65536;
    }else if(h.type==="star"){
      // 57836, 57994, 5792c. Only the final pose enables contact.
      const t=(frame-34)%242;
      h.height=4;
      h.live=t>=234;
      h.flash=t>=226||t>=60&&t<64||t>=94&&t<98||t>=158&&t<162||t>=166&&t<170;
    }else if(h.type==="spark"){
      // 57be0. Fall along a parabola, bounce, then wait off screen.
      const t=(frame-1)%(65+41+1+KART_ROM.sparkWait[v]);
      const side=v&1?-1:1;
      h.hidden=t>=106;
      if(t<=64){
        h.x=h.ox+side*10*(1-t*t/4096);
        h.height=64-t*t/64;
      }else if(!h.hidden){
        const n=t-64;
        h.x=h.ox-side*10*n/64;
        h.height=Math.max(0,2.5*n-5*n*(n-1)/64);
      }
    }
  }
  function recover(r){
    if(r.trailing)dropItem(r);
    // Leave a run-up before the ramp, even after a failed jump.
    const repeat=r.frames-r.lastFall<240||r.safe===r.lastRescue;
    r.lastRescue=r.safe;
    r.lastFall=r.frames;
    const retreat=repeat?65:r.frames-r.lastRamp<100?38:0;
    while(retreat&&r.history.length>1&&r.history.at(-1).d>r.d-retreat)r.history.pop();

    r.safe=r.history.at(-1);
    r.d=r.safe.d;
    r.slot=r.safe.slot;
    r.checkpoint=r.safe.checkpoint;r.crossings=r.safe.crossings;
    const centre=r.track.at(r.d),surface=r.track.tile(centre.x,centre.y);
    place(r,retreat&&surface>=0x40&&surface<0x54?centre:r.safe);
    r.motion.velocity=r.motion.accel=r.motion.steer=0;
    r.motion.skid=r.motion.slip=0;r.motion.sliding=false;
    r.pendingHop=r.hopping=r.ramp=r.motion.recoil=r.motion.resetSlide=false;
    r.motion.vectorSpeed=null;r.vz=r.spinTime=r.spinAngle=0;
    r.invulnerable=150;
    clearDrift(r);
    r.hit=45;r.boost=r.dash=r.air=r.speed=0;
    r.coins=Math.max(0,r.coins-3);
  }
  function raceGate(r,o){
    const t=r.track;
    return o.crossings*t.gates+o.checkpoint;
  }
  // 3b98c, 3b7b8. Only flagged cells intersect the finish line.
  // Keep reverse crossings as debt so oscillating cannot earn laps.
  function progress(r,oldY,cellX=r.x,t=r.track){
    const zone=t.zone(cellX,r.y),gate=zone&127;
    if(gate!==127&&(!(t.raw.lines[0][(gate+1)%t.gates][2]&128)||r.air<=1024)){
      r.checkpoint=gate;
      if(zone&128){
        const line=t.raw.finish;
        if(oldY>=line&&r.y<line){r.crossings++;r.checkpoint=0;}
        if(oldY<line&&r.y>=line&&r.crossings>-12)r.crossings--;
      }
    }
    // Reacquire the correct branch after a shortcut. Outside any zone
    // the last valid checkpoint still owns the kart.
    const near=r.checkpoint*40+20;
    r.slot=t.locate(r.x,r.y,near,80);
    const d=t.path[r.slot].d;
    const offset=Math.round((t.path[near].d-d)/t.length);
    r.d=(r.crossings+offset)*t.length+d;
  }
  function beginRescue(r,tile,t=r.track,engine=r.engine){
    if(r.trailing)dropItem(r);
    const m=r.motion;
    // 39828. The last checkpoint uses the preceding target so a
    // rescue doesn't carry the racer over the line.
    const index=Math.min(r.checkpoint+1,t.gates-1);
    const [x,y]=t.raw.lines[0][index];
    const gap=tile===0x20||tile===0x28;
    r.rescue={age:1,tile,gap,start:gap?63:tile===0x22?206:93,
      x:x-1,y:y-1,heading:t.raw.headings[index],...KartMotion.displacement(m)};
    r.air=gap?1:0;
    r.rev=0;r.burnout=false;
    r.vz=r.hit=r.boost=r.dash=r.speed=r.spinTime=r.spinAngle=0;
    r.pendingHop=r.hopping=r.ramp=r.lastGas=r.held=false;
    clearDrift(r);
    r.motion={...KartMotion.setup(r.id,engine),heading:m.heading,travel:m.heading};
  }
  function rescue(r,k,t=r.track){
    const a=r.rescue,m=r.motion,oldY=r.y,oldX=r.x;
    const age=++a.age;
    if(age===2){r.x+=a.dx;r.y+=a.dy;}
    if(age<a.start){
      if(a.gap)r.air=age===62?48*256:-128*Math.min(15,age-1);
      else r.air=clamp(age-a.start+30,0,28)*64;
    }else if(!a.lower){
      const delta=((a.heading-m.heading)<<16)>>16;
      m.heading=m.travel=(m.heading+(Math.abs(delta)<512?delta:Math.sign(delta)*320))&65535;
      r.angle=m.heading*Math.PI/32768-Math.PI/2;
      if(r.x!==a.x)r.x+=clamp(a.x-r.x,-.75,.75);
      else r.y+=clamp(a.y-r.y,-.75,.75);
      a.lower=oldX===a.x&&r.y===a.y&&m.heading===a.heading;
    }else{
      r.air-=128;
      if(r.air<=0){
        if(r.track)r.released={frame:r.frames,coins:Math.min(2,r.coins)};
        r.air=0;r.rescue=null;
        // Rivals mirror the player's coin count. Resume waypoint steering
        // on the next tick without taking coins or sampling player inputs.
        if(!r.track){
          r.aim=null;
          r.invulnerable=90;
          progress(r,r.y,r.x,t);
          return;
        }
        r.coins=Math.max(0,r.coins-2);
        r.invulnerable=90;
        // Landing accepts throttle immediately. A well-timed restart
        // accelerates normally for one tick before the dash begins.
        if(r.burnout)r.coolPhase=r.trial?2:1;
        KartMotion.step(m,k,r.track.tile(r.x,r.y),r.coins,0,0,r.burnout,r.shrink,true);
        if(k.a&&r.rev>=768&&r.rev<=1024)r.dash=r.boost=25;
      }
    }
    // During descent the engine takes one throttle sample every eight
    // frames. Holding gas too early causes a burnout on release.
    if(r.track&&a.lower&&r.rescue){
      if(!r.rev)r.burnout=false;
      if(r.burnout)r.rev=Math.max(0,r.rev-(k.a?16:64));
      if(r.frames%8===(r.trial?2:1)){
        r.rev=k.a?r.rev+256:0;
        if(r.rev>=1792)r.burnout=true;
      }
    }
    // The horizontal carry is committed after the checkpoint sample.
    if(r.track)progress(r,oldY,oldX);
  }
  function drive(r,k){
    const t=r.track,m=r.motion,tile=t.tile(r.x,r.y);
    if(k.reset){recover(r);return;}
    // 3e760. The moving kart strikes the side of a grounded crusher
    // on the frame after entering its bounds. Each axis kicks separately.
    if(r.sideHit){
      r.sideHit=false;
      const {dx,dy}=KartMotion.displacement(m);
      const kick=v=>(v>0?-1:1)*clamp(Math.trunc(Math.abs(v)*512),64,512);
      r.wall={x:kick(dx),y:kick(dy),frames:1};
      KartMotion.impact(m,r.wall.x,r.wall.y);
    }
    const oldHeading=m.heading;
    const wall=r.wall;
    const {dx,dy}=wall?{dx:wall.x/1024,dy:wall.y/1024}:KartMotion.displacement(m);
    const x=r.x+dx,y=r.y+dy,next=t.tile(x,y);
    if(next>=128&&r.air<KART_ROM.contact.height){
      if(tile>=128){recover(r);return;}
      const bounce=reflection(t,r.x,r.y,dx,dy);
      if(next===0x84||next===0x82)t.breakWall(x,y);
      r.wall={x:bounce.x*1024,y:bounce.y*1024,vertical:bounce.vertical,frames:0};
      clearDrift(r);
      m.heading=(m.heading+Math.trunc(m.steer/8))&65535;
    }else if(wall&&wall.frames<8){
      if(!wall.frames){
        KartMotion.rebound(m,wall);
        r.boost=r.dash=0;
      }
      m.heading=(m.heading+Math.trunc(m.steer/8))&65535;
      wall.frames++;
    }else{
      r.wall=null;
      const ground=!r.air&&!r.hopping&&!r.ramp;
      const pad=ground&&next===0x16;
      if(pad)r.boost=r.dash=KART_ROM.timers.pad;
      const spinning=KartMotion.spin(r,next,k);
      if(spinning)clearDrift(r);
      const turn=r.hit||spinning?0:+!!k.right-+!!k.left;
      const drift=k.b&&!r.hit&&!spinning;
      // A neutral drift retains its release rate for one final frame.
      const release=r.held&&!drift&&!r.driftTime;
      if(drift&&!r.held&&!r.air&&!r.hopping)r.pendingHop=true;
      r.held=k.b;
      const powerSlide=drift||k.brake;
      const grip=powerSlide?2:0;
      const profile=powerSlide?7:KartMotion.profile(m,next);
      const hopLimit=KART_ROM.hopLimits[(next-0x54)>>1];
      // 39aa4. A fast off-road hop loses speed after the current
      // movement vector is committed, just like a ramp launch.
      const hopCost=r.hopping&&!r.wasAirborne&&hopLimit!==undefined&&m.velocity+m.accel>=hopLimit*65536;
      if(hopCost)m.accel-=64*65536;
      const ramp=ground&&(next===0x10||next===0||next===0x12&&m.velocity+m.accel>=384*65536);
      KartMotion.drift(r,turn,drift,profile,r.lastGas);
      r.lastGas=!!k.a;
      let boost=r.star;
      if(spinning)boost=r.spinTime?"ramp":"spin";
      else if(ramp||r.ramp)boost="ramp";
      else if(r.dash)boost="dash";
      else if(r.boost)boost=r.boost===1?"turboEnd":"turbo";
      const landing=r.wasAirborne&&!r.air&&!r.hopping;
      const surface=KartMotion.recovering(m,profile)?0x40:next;
      const recoil=m.recoil&&m.slip;
      KartMotion.step(m,r.hit||spinning?{}:k,surface,r.coins,boost,grip,r.burnout,r.shrink,landing);
      if(r.spitting){m.vectorSpeed=0;r.spitting=false;}
      if(hopCost)m.vectorSpeed=m.velocity+64*65536;
      if(ramp){
        r.lastRamp=r.frames;
        if(r.dash)r.dash=r.boost=0;
        KartMotion.launch(r,next||0x10,t.raw.theme);
      }
      if(spinning&&r.spinTime)m.accel=0;
      if(recoil){
        // 393e0 and 3896a. Slip unwinds before choosing the drag band.
        // Falling below 256 clears the slide after this frame's drag.
        if(k.a&&m.velocity>=256*65536)m.slip-=Math.sign(m.slip)*Math.min(1024,Math.abs(m.slip));
        if(m.slip)m.accel=KART_ROM.reboundDrag[Math.min(7,Math.abs(m.slip)>>11)]*65536;
        if(!k.a&&m.velocity<=16*65536){
          m.slip=0;
          m.accel=m.gas[0]<<8;
        }else if(!k.a&&m.velocity< -m.accel){
          m.vectorSpeed=m.velocity;
          m.velocity=m.accel=0;
        }else if(k.a&&m.velocity<256*65536)m.slip=0;
        m.recoil=!!m.slip;
      }else if(pad)m.sliding=false;
      else KartMotion.traction(m,k.brake&&!k.a&&!drift?0:turn,release&&!turn?7:profile,r.coins);
      // Clear residual slip only after the old vector has been sampled.
      if(boost==="turbo"&&r.boost===KART_ROM.timers.skid){m.slip=0;m.sliding=true;}
    }
    r.angle=m.heading*Math.PI/32768-Math.PI/2;
    const oldY=r.y;
    r.x=x;r.y=y;
    progress(r,oldY);
    if(!r.air&&next<128){
      if(!r.wasAirborne&&next>=0x20&&next<=0x28){
        m.heading=oldHeading;r.angle=oldHeading*Math.PI/32768-Math.PI/2;
        beginRescue(r,next);return;
      }
      if(next===0x1e&&m.velocity>=256*65536){r.vz=128;r.air=1;}
    }
    const slot=r.slot,p=t.path[slot];
    if(!r.air&&next>=0x40&&next<0x54&&close(r,p,6)&&r.d-r.safe.d>8){
      r.safe={x,y,angle:t.at(r.d).angle,d:r.d,slot,checkpoint:r.checkpoint,crossings:r.crossings};
      r.history.push(r.safe);
      if(r.history.length>64)r.history.shift();
    }
    r.speed=Math.hypot(dx,dy)*hz;
  }
  // 41a10–41ffe. Compare unwrapped gates, including across the finish.
  function paceFor(r,order,i){
    const b=order[i],front=order[i-1],back=order[i+1];
    if(b.shrink)return 3;
    if(b.star)return b.d<r.d?4:back&&back.gate===b.gate?0:2;
    if(back===r){
      if(r.star)return 2;
      if(b.priority>6)return 1;
    }
    if(!front){
      if(b.crossings<0)return r.engine===0?2:0;
      if(!b.crossings)return b.priority>2?1:0;
      const table=KART_ROM.cpu[r.engine];
      if(b.gate-r.gate>=table.leadGap[b.crossings+1])return 2;
      const [fast,normal,slow]=table.lead[r.difficulty];
      return b.priority>=fast?1:b.priority>=normal?0:b.priority>=slow?2:3;
    }
    const gap=front.gate-b.gate;
    if(front===r&&b.priority>3)return i===1&&gap>=KART_ROM.cpu[r.engine].chase?4:1;
    if(b.priority>front.priority)return 1;
    if(!back){
      if(gap<=1)return 2;
      const limit=KART_ROM.cpu[r.engine].last[Math.max(0,Math.floor(b.d/r.track.length)+1)];
      const behind=order[0].gate-b.gate;
      return behind>=limit?1:behind>=(limit>>1)?0:2;
    }
    if(back.priority-b.priority>=4)return 2;
    const rear=b.gate-back.gate;
    if(gap+(gap>>1)>=rear)return 1;
    if(gap*2<=rear)return 3;
    return b.priority-back.priority>1?1:0;
  }
  // 3e424, 3f0e8–3f42a. Resolve the two velocities along the contact
  // normal, keeping tangential motion. Only the player gets coin mass.
  function collide(a,b,player){
    const cfg=KART_ROM.contact;
    if(a.swimming||b.swimming||a.bump||b.bump||a.ghost||b.ghost||
       a.air>=cfg.height||b.air>=cfg.height||
       Math.abs(a.prevX-b.prevX)>1.25||Math.abs(a.prevY-b.prevY)>1.25)return;
    if(a.star||b.star){
      // AMKE state 10. The player and rivals have different stun
      // lengths. Only the player loses the contact coin and three more.
      const victim=a.star?b:a;
      if(victim.star||victim.invulnerable||victim.air||victim.hit&&!victim.crash)return;
      knockout(player,victim);
      return;
    }
    if(a.hit||b.hit)return;
    if(!!a.shrink!==!!b.shrink){hit(a.shrink?a:b);return;}
    const weight=k=>k.shrink?1:k.motion.spec.mass+(k===player?12*k.coins:0);
    if(weight(a)<weight(b))[a,b]=[b,a];
    const ma=weight(a),mb=weight(b);
    const cpuPair=a!==player&&b!==player;
    const [nx,ny]=contactNormal(a,b,8192,cpuPair);
    const normal=k=>cpuPair?Math.trunc(nx*k.inX+ny*k.inY):
      Math.trunc((k.motion.velocity>>16)*(nx*Math.cos(k.angle)+ny*Math.sin(k.angle)));
    const u=normal(a),v=normal(b);
    let x=Math.trunc(((ma-mb)*u+2*mb*v)/(ma+mb));
    let y=Math.trunc(((mb-ma)*v+2*ma*u)/(ma+mb));
    if(x-y<=cfg.split){
      if(a.motion.spec.mass!==b.motion.spec.mass)y=x-cfg.split;
      else{
        x=y+Math.trunc((x-y)/2)+cfg.split/2;
        y+=Math.trunc((x-y)/2)-cfg.split/2;
      }
    }
    function apply(k,outward,inward){
      k.bump=cfg.cool;
      if(cpuPair){
        // The collision replaces this frame's displacement. Truncate the
        // tangent before rotating back, then hold the vector for eight ticks.
        const tangent=Math.trunc(nx*k.inY-ny*k.inX);
        k.rebound={dx:clamp(Math.trunc(nx*outward-ny*tangent),-cfg.cap,cfg.cap)/1024,
          dy:clamp(Math.trunc(ny*outward+nx*tangent),-cfg.cap,cfg.cap)/1024};
        const angle=KartMotion.direction(k.rebound.dx*1024,k.rebound.dy*1024);
        k.motion.impactAngle=(angle-k.incomingTravel)<<16>>16;
        return;
      }
      const impulse=outward-inward,speed=k.motion.velocity>>16;
      const vx=clamp(Math.trunc(speed*Math.cos(k.angle)+impulse*nx),-cfg.cap,cfg.cap);
      const vy=clamp(Math.trunc(speed*Math.sin(k.angle)+impulse*ny),-cfg.cap,cfg.cap);
      k.motion.accel=0;
      if(k===player){
        k.coins=Math.max(0,k.coins-1);
        recoil(k,vx,vy);
        k.x+=vx/1024;k.y+=vy/1024;
      }else{
        // Keep lateral recoil separate from forward speed.
        k.motion.velocity=Math.max(0,Math.trunc(vx*Math.cos(k.angle)+vy*Math.sin(k.angle)))*65536;
        k.pushX=impulse*nx/1024;k.pushY=impulse*ny/1024;
      }
    }
    apply(a,x,u);apply(b,y,v);
  }
  // Grid frames advance only engine revs. The clock and opponents wait for GO.
  const gridFrames=180;
  function countdown(r,k){
    if(!k.a){
      r.rev=Math.max(0,r.rev-256);
      r.limiter=false;
    }else if(r.limiter||r.rev>=4032){
      r.rev-=512;
      r.limiter=r.rev>=3072;
    }else r.rev+=32;
    r.burnout=r.rev>=1504||(r.burnout&&r.rev>=1152);
    r.rocket=k.a&&r.rev>=480&&r.rev<=960;
  }

  function coolEngine(r,k){
    // Rev updates have an eight-frame cadence, phased differently at
    // the two starting signals. A lift cools the engine faster.
    if(r.rev<512){r.burnout=false;r.coolPhase=null;return;}
    const pulse=r.frames%8===(r.coolPhase??(r.trial?1:6));
    if(!pulse)r.rev-=k.a?16:64;
    else if(!k.a)r.rev-=192+32*r.engine;
    else r.rev=Math.min(2048+512*r.engine,r.rev+4*r.engine);
  }

  function recoverRival(r,b,tile){
    const t=r.track;
    if(b.trailing)dropItem(b);
    beginRescue(b,tile,t,r.engine);
    b.bump=b.blocked=0;b.rebound=null;
    if(!b.rescue.gap){
      b.rescue.start=3;
      if(tile===0x24)b.air=48*256;
    }
    // A waypoint can lie on a barrier or a broken tile. Search outward
    // from the original landing rather than awarding another checkpoint.
    const a=b.rescue;
    const safe=(x,y)=>{const v=t.tile(x,y);return v>=0x40&&v<128;};
    if(safe(a.x,a.y))return;
    for(let d=1;d<=12;d++)for(let i=-d;i<=d;i++){
      for(const [dx,dy] of [[i,d],[i,-d],[d,i],[-d,i]]){
        if(safe(a.x+dx,a.y+dy)){a.x+=dx;a.y+=dy;return;}
      }
    }
  }
  // Rivals crossing on the same tick retain grid order. An unfinished
  // kart cannot win on projected distance around the finish line.
  function standings(r){
    return [...r.bots,r].sort((a,b)=>
      (a.finish??Infinity)-(b.finish??Infinity)|| (a.finish?0:a.place-b.place));
  }
  function tick(r,k){
    if(r.done)return;
    const t=r.track,pack=[r,...r.bots];
    const order=pack.slice().sort((a,b)=>a.place-b.place);
    r.clock=++r.frames/hz;
    if(r.itemWait&&((611+r.frames)&7))r.itemWait--;
    // A collected coin reaches opponents two frames after contact.
    if(r.frames!==r.coinFrame+1)for(const b of r.bots)b.coins=r.coins;
    for(const o of pack){
      o.gate=raceGate(r,o);
      o.pixelX=Math.floor((o.prevX??o.x)*4);o.pixelY=Math.floor((o.prevY??o.y)*4);
      o.prevX=o.x;o.prevY=o.y;
      for(const timer of ["boost","dash","hit","invulnerable","ghost","star","shrink","bump","crushed"])if(o[timer])o[timer]--;
    }
    for(const o of pack){
      o.crashAngle=0;
      if(!o.crash)continue;
      if(!o.rescue)crashFrame(o,t);
      if(!o.hit||o.rescue){o.crash=null;o.motion.velocity=0;}
    }
    if(r.frames===1&&r.rocket)r.dash=r.boost=24;
    // Mushroom acceleration starts one tick after the input.
    const mushroom=k.use&&!r.rescue&&r.item===7&&!r.hit;
    if(k.use&&!r.rescue&&!mushroom)use(r,r,pack);
    for(const o of pack){
      o.wasAirborne=!!(o.air||o.hopping);
      if(!o.rescue)KartMotion.fall(o);
      if(o.wait)spin(r,o,pack,k.use);
    }
    if(r.caught){
      // Pull toward the plant for 34 ticks, then launch toward its
      // assigned waypoint. Horizontal travel starts two ticks later.
      const h=r.caught;
      if(r.hit>=58){r.x+=h.dx;r.y+=h.dy;}
      if(!r.hit){
        r.caught=null;
        const heading=t.raw.spits[h.gate];
        place(r,{x:r.x,y:r.y,angle:heading*Math.PI/32768-Math.PI/2});
        r.motion.velocity=496*65536;
        r.motion.vectorSpeed=0;r.spitting=true;
        r.air=1;r.vz=752;r.ramp=true;
      }
    }else if(r.rescue)rescue(r,k);
    else if(!r.crushed&&!r.crash)drive(r,k);
    if(r.trailing&&r.trailing.armed<r.frames&&!k.holdItem){
      const others=order.filter(o=>o!==r&&!o.finish&&!o.ghost&&!o.rescue);
      launchItem(r.trailing,others,r.trailing.kind===5?!k.throwForward:k.brake);
      r.trailing=null;
    }
    if(mushroom)use(r,r,pack);
    if(r.burnout&&!r.rescue)coolEngine(r,k);
    // Resolve CPU pairs before advancing their checkpoints and steering.
    for(const [i,b] of r.bots.entries()){
      if(b.finish||b.rescue)continue;
      b.incomingTravel=b.motion.travel;
      const {dx,dy}=b.rebound??KartMotion.displacement(b.motion);
      b.inX=dx*1024;b.inY=dy*1024;
      if(!b.bump)b.rebound=null;
      for(let j=0;j<i;j++)if(!r.bots[j].finish&&!r.bots[j].rescue)collide(r.bots[j],b,r);
    }
    for(const b of r.bots){
      if(b.finish)continue;
      if(b.rescue){rescue(b,null,t);continue;}
      if(b.crash)continue;
      if(!b.swimming&&(b.item!==null||b.trailing))rivalItem(r,b,order);
      else if(!b.trailing)b.aimItem=null;
      // Turn toward the target sampled at the end of the previous tick.
      // Commit the incoming vector before computing the next one.
      const points=t.raw.lines[b.line];
      const waypoint=points[(b.checkpoint+1)%t.gates];
      const aim=b.aim??KartMotion.cpuAim(b.x,b.y,waypoint);
      b.x+=b.rebound?.dx??b.inX/1024;
      b.y+=b.rebound?.dy??b.inY/1024;
      if(b.bump&&!b.rebound){b.x+=b.pushX*b.bump/KART_ROM.contact.cool;b.y+=b.pushY*b.bump/KART_ROM.contact.cool;}
      // Keep the component along a wall. If both axes are obstructed
      // for a full second, tow the rival back onto the racing line.
      if(b.air<KART_ROM.contact.height&&t.tile(b.x,b.y)>=128){
        if(t.tile(b.prevX,b.y)<128)b.x=b.prevX;
        else if(t.tile(b.x,b.prevY)<128)b.y=b.prevY;
        else {b.x=b.prevX;b.y=b.prevY;}
        b.blocked=(b.blocked||0)+1;
        if(b.blocked>=60){recoverRival(r,b,0x26);continue;}
      }else b.blocked=0;
      const lap=b.crossings;
      progress(b,b.prevY,b.x,t);
      if(b.crossings>=3){
        b.finish=r.frames;
        if(b.trailing)dropItem(b);
        b.item=null;b.uses=b.wait=0;
        continue;
      }
      if(b.crossings>lap&&b.crossings>0&&b.crossings<3){
        const rank=b.place;
        b.line=t.raw.plan[5*rank+b.crossings];
      }
      b.angle=KartMotion.cpuTurn(b.motion,r.engine,b.pace,aim);
      const tile=t.tile(b.x,b.y);
      // A CPU swims across 22 and hops back onto dry land. On 28
      // it keeps driving and makes a regular hop instead of a pickup.
      if(!b.hopping)b.waterExit=false;
      if(b.swimming&&tile!==0x22){
        b.swimming=false;b.waterExit=b.hopping=true;b.vz=255;
        b.motion.velocity=11*65536;b.motion.vectorSpeed=null;
      }
      if(!b.air&&!b.hopping){
        if(tile===0x22){
          if(!b.swimming){
            b.swimming=true;b.motion.velocity=0;b.motion.vectorSpeed=null;
            b.boost=b.dash=b.bump=0;b.rebound=null;
          }else b.motion.velocity+=b.motion.velocity>=124*65536?-65536:65536;
          b.motion.accel=0;
        }else if(tile===0x28)KartMotion.launch(b);
        else if(!b.wasAirborne&&(tile===0x20||tile===0x24||tile===0x26)){
          recoverRival(r,b,tile);
          continue;
        }
        if(tile===0x16)b.boost=b.dash=KART_ROM.timers.pad;
        if(tile===0x10||tile===0x12)KartMotion.launch(b,tile,t.raw.theme);
      }
      // 3ba10 bypasses the waypoint speed lookup in finish cells.
      const speedCode=t.zone(b.x,b.y)&128?0:t.raw.lines[0][(b.checkpoint+1)%t.gates][2];
      if(!b.rebound&&!b.swimming&&!b.waterExit)KartMotion.cpuStep(b.motion,r.engine,b.id,b.pace,speedCode,b.coins,b.hit,
        b.dash?"dash":b.boost,b.air,b.shrink,tile);
      const next=t.raw.lines[b.line][(b.checkpoint+1)%t.gates];
      b.aim=KartMotion.cpuAim(b.x,b.y,next);
    }
    // AMKE 4a774, 3daa8. Update in kart-memory order, starting with
    // the player and then the rear of the grid. A tie keeps its place.
    for(let n=0;n<pack.length;n++){
      const o=n?pack[pack.length-n]:r;
      o.gate=raceGate(r,o);
      let i=order.indexOf(o);
      while(i>0&&!order[i-1].finish&&o.gate>order[i-1].gate){
        order[i]=order[i-1];i--;
      }
      order[i]=o;
    }
    order.forEach((o,i)=>o.place=i);
    // Rival decisions cycle through the grid once every eight frames.

    for(const b of r.bots){
      if(((r.frames+b.gridSlot)&7)===4)b.pace=paceFor(r,order,order.indexOf(b));
    }
    const active=pack.filter(o=>!o.rescue&&!o.finish&&o.crossings<3);
    if(active[0]===r)for(let i=1;i<active.length;i++)collide(r,active[i],r);
    objects(r,active);
    if(r.crossings>=3)r.finish=r.frames;
    r.rank=r.finish?standings(r).indexOf(r)+1:r.place+1;
    r.lap=clamp(1+r.crossings,1,3);
    r.done=r.crossings>=3;
  }
  const time = s => Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")+"."+String(Math.floor(s*100)%100).padStart(2,"0");
  // A cup carries forward the balances frozen at each previous finish.
  function collect(r,wallet){
    if(r.trial||r.paid)return 0;
    r.paid=true;
    const earned=Math.min(Player.MAX_REALM_BALANCE-wallet.kingdomCoins,(r.priorCoins??0)+r.coins);
    wallet.kingdomCoins+=earned;
    return earned;
  }
  return {trialEngine,routes,cups,points,drivers,gate,spawn,start,gridFrames,countdown,tick,standings,time,wrap,names,hz,collect};
})();
