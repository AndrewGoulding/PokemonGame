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
    const grid=new Uint8Array(side*side),runs=atob(raw.terrain);
    let cursor=0;
    for(let i=0;i<runs.length;i+=2){
      const end=cursor+runs.charCodeAt(i);
      grid.fill(runs.charCodeAt(i+1),cursor,end);
      cursor=end;
    }
    function tile(x,y){
      if(x<0||y<0||x>=side*2||y>=side*2)return 0x20;
      return grid[(y>>1)*side+(x>>1)];
    }
    // Progress only follows neighbouring gates, even at a crossover.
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
    return {id,name,index,path,length,at,size,raw,lines,tile,slotAt,breakWall,locate,gates:points.length};
  }
  const drivers = [
    ["Mario","#ef3939"],["Luigi","#3cca63"],["Bowser","#ef8522"],["Peach","#ff87bc"],
    ["Donkey Kong","#995231"],["Wario","#ffcc1b"],["Toad","#4381ef"],["Yoshi","#94da2b"],
    ["My Racer","#fffadc"]
  ];
  const points=[9,6,3,1,0,0,0,0];
  const names=["Green shell","3 green shells","Red shell","3 red shells","Spiny shell","Banana",null,
    "Mushroom",null,null,"Star","Boo","Lightning"];
  const hz=KartMotion.hz;
  function place(k,p){
    k.x=p.x;k.y=p.y;
    k.motion.heading=Math.round((p.angle+Math.PI/2)*65536/(2*Math.PI))&65535;
    k.angle=p.angle;
  }
  function start(index,driver,trial,engine=1,seed=Math.floor(Math.random()*4294967296)){
    const track=course(index),raw=track.raw;
    function racer(id,slot){
      const [,x,y]=raw.grid.find(([kind])=>kind===129+slot);
      const k={id,motion:KartMotion.setup(id,engine),coins:trial?0:2+(slot>>1),boost:0,hit:0,star:0,ghost:0,
        shrink:0,item:null,uses:0,speed:0,air:0,charge:0};
      place(k,{x:x*2+1,y:y*2+1,angle:-Math.PI/2});
      k.line=raw.plan[slot*5];
      k.slot=track.locate(k.x,k.y,0,200);
      k.d=wrap(track.path[k.slot].d+track.length/2,track.length)-track.length/2;
      return k;
    }
    const bots=trial?[]:drivers.slice(0,8).map((_,i)=>i).filter(i=>i!==driver).slice(0,7).map(racer);
    const spawn=rows=>rows.map(([kind,x,y,gate])=>({kind,x,y,gate,cool:0}));
    const r={...racer(driver,trial?0:7),track,driver,trial,bots,engine,lap:1,rank:trial?1:8,
      clock:0,frames:0,boxes:trial?[]:spawn(raw.boxes),money:trial?[]:spawn(raw.coins),
      seed:seed>>>0,hazards:spawn(raw.objects).map(h=>hazard(h,raw.codes[h.kind])),shots:[],history:[]};
    r.safe={x:r.x,y:r.y,angle:r.angle,d:r.d,slot:r.slot};
    r.history.push(r.safe);
    if(trial){r.item=7;r.uses=3;}
    return r;
  }
  const close=(a,b,radius)=>(a.x-b.x)**2+(a.y-b.y)**2<radius*radius;
  function hit(k,duration=42){
    if(k.star||k.ghost||k.hit||k.air||k.invulnerable)return;
    k.invulnerable=duration+90;
    k.hit=duration;k.coins=Math.max(0,k.coins-3);
    k.motion.velocity>>=2;k.boost=k.dash=0;k.charge=k.motion.skid=k.motion.slip=0;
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
      const position=pack.filter(o=>o.d>k.d).length;
      const item=KART_ROM.cpuItems[bank][8*k.id+position];
      if(item!==null&&itemCost(item)<=freeSlots(r,pack)){
        k.item=item;k.uses=1;
      }
      return;
    }
    const first=pack.reduce((a,b)=>a.d>=b.d?a:b);
    // The guide has 40 samples per gate. Use the unwrapped gate index
    // across the lap boundary, since consecutive gates vary in length.
    const gate=o=>Math.floor(o.d/r.track.length)*r.track.gates+Math.floor(r.track.slotAt(o.d)/40);
    const gap=gate(first)-gate(k);
    const table=first===k?1-(random15(r)&1):KART_ROM.gap[gap]??10;
    const odds=KART_ROM.odds[table];
    const draw=odds[random15(r)%odds.length];
    // 44176 and 3d6ac: held and deployed shells/bananas share a budget.
    const free=freeSlots(r,pack);
    k.item=itemCost(draw)<=free?draw:odds.find(id=>itemCost(id)<=free)??7;
    k.uses=k.item===1||k.item===3?3:1;
  }
  function use(r,k,pack){
    if(k.item===null||k.hit)return;
    const kind=k.item;
    if(!--k.uses)k.item=null;
    const others=pack.filter(o=>o!==k&&!o.ghost&&o.d<3*r.track.length).sort((a,b)=>b.d-a.d);
    if(kind===7)k.boost=k.dash=KART_ROM.timers.mushroom;
    else if(kind===10){k.star=KART_ROM.timers.star;k.hit=k.shrink=k.ghost=0;}
    else if(kind===11){
      k.ghost=KART_ROM.timers.boo;
      const victim=others.find(o=>o.item!==null);
      if(victim){k.item=victim.item;k.uses=victim.uses;victim.item=null;victim.uses=0;}
    }else if(kind===12){
      for(const o of others)if(!o.star){hit(o);o.shrink=300;}
    }else{
      const target=kind===4?others[0]:kind>=2&&kind<=3?others.filter(o=>o.d>k.d).at(-1):null;
      const offset=kind===5?-4:3;
      r.shots.push({kind,owner:k,x:k.x+offset*Math.cos(k.angle),y:k.y+offset*Math.sin(k.angle),
        angle:k.angle,target,life:kind===5?1200:300});
    }
  }
  function objects(r,pack){
    for(const b of [...r.money,...r.boxes]){
      if(b.cool){b.cool--;continue;}
      const k=pack.find(o=>close(o,b,2.6)&&(b.kind!==1||o.item===null&&!o.wait));
      if(!k)continue;
      if(b.kind===1){k.spin=0;k.wait=k===r?2:KART_ROM.timers.cpu+1;}else k.coins=Math.min(99,k.coins+1);
      b.cool=b.kind===1?120:600;
    }
    for(const s of r.shots){
      if(s.kind!==5){
        if(s.target)s.angle=Math.atan2(s.target.y-s.y,s.target.x-s.x);
        const dx=1.55*Math.cos(s.angle),dy=1.55*Math.sin(s.angle);
        if(!s.target&&r.track.tile(s.x+dx,s.y+dy)>=128){
          s.angle=r.track.tile(s.x+dx,s.y)>=128?Math.PI-s.angle:-s.angle;
        }else{s.x+=dx;s.y+=dy;}
      }
      for(const o of pack)if(o!==s.owner&&!o.ghost&&!o.air&&close(o,s,2.5)){
        hit(o);s.life=0;break;
      }
    }
    r.shots=r.shots.filter(s=>--s.life>0);
    for(const h of r.hazards){
      moveHazard(h,r.frames);
      if(h.hidden||h.height>16)continue;
      for(const k of pack)if(close(k,h,h.radius??2.6))hit(k);
    }
  }
  // AMKE 53dc4. The same local object ID can refer to completely
  // different actors. Preserve both halves of the resolved descriptor.
  const actors={
    1:"post",3:"tent",6:"cactus",8:"rock",10:"rock",11:"rock",12:"tree",
    0x80:"crab",0x81:"thwomp",0x82:"lava",0x84:"bomb",0x86:"pool",
    0x87:"fish",0x8a:"plant",0x8d:"boo",0x8e:"mouse",0x8f:"star",
    0x92:"snowman",0x97:"spark",0x98:"block",0x9c:"penguin",
    0xa0:"thwomp",0xa1:"thwomp",0xa2:"boulder",0xa3:"boo"
  };
  function hazard(h,code){
    const family=code>>>16,variant=code&65535;
    const type=family===12&&variant===3?"pipe":actors[family];
    return {...h,code,type,variant,ox:h.x,oy:h.y,height:0,hidden:["lava","bomb","boulder"].includes(type)};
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
  function moveHazard(h,frame){
    const v=h.variant;
    if(h.type==="boulder")return boulder(h);
    if(h.type==="crab"){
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
      // 540a0. Rise, hold, warning, drop, impact, rest.
      const t=frame-(KART_ROM.thwomp[v]??1)-36;
      const phase=t%204;
      h.height=t<0?0:Math.max(0,Math.min(phase/2,32,(140-phase)*4));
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
      const phase=(h.code>>>16)===0xa3?h.gate:0;
      h.height=8+3*KART_ROM.sine[((frame-1+phase)*16)&1023]/65536;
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
    // Leave a run-up before the ramp, even after a failed jump.
    const repeat=r.frames-r.lastFall<240||r.safe===r.lastRescue;
    r.lastRescue=r.safe;
    r.lastFall=r.frames;
    const retreat=repeat?65:r.frames-r.lastRamp<100?38:0;
    while(retreat&&r.history.length>1&&r.history.at(-1).d>r.d-retreat)r.history.pop();

    r.safe=r.history.at(-1);
    r.d=r.safe.d;
    r.slot=r.safe.slot;
    const centre=r.track.at(r.d),surface=r.track.tile(centre.x,centre.y);
    place(r,retreat&&surface>=0x40&&surface<0x54?centre:r.safe);
    r.motion.velocity=r.motion.accel=r.motion.steer=0;
    r.motion.skid=r.motion.slip=0;
    r.invulnerable=150;
    r.hit=45;r.boost=r.dash=r.charge=r.air=r.speed=0;
    r.coins=Math.max(0,r.coins-3);
  }
  function drive(r,k){
    const t=r.track,m=r.motion,tile=t.tile(r.x,r.y);
    if(k.reset){recover(r);return;}
    const turn=!!k.left!==!!k.right;
    if(k.b&&!r.held&&!r.air&&r.speed>8)KartMotion.launch(r);
    r.held=k.b;
    const drift=k.b&&turn&&!r.hit&&m.velocity>=448*65536;
    if(!k.b&&r.charge>=.75)r.boost=Math.max(r.boost,KART_ROM.timers.skid);
    KartMotion.slide(m,drift?(k.right?1:-1):0,drift?7:tile===0x4e?6:0);
    if(!k.b)m.skid=0;
    r.charge=Math.min(1,Math.abs(m.skid)/0x7a00);
    const grip=drift?2:tile===0x4e?1:0;
    const {dx,dy}=KartMotion.step(m,r.hit?{}:k,tile,r.coins,r.dash?"dash":r.boost||r.star,grip,r.air,r.shrink);
    r.angle=m.heading*Math.PI/32768-Math.PI/2;
    const x=r.x+dx,y=r.y+dy;
    const next=t.tile(x,y);
    if(next>=128&&!r.air){
      if(next===0x84||next===0x82)t.breakWall(x,y);
      if(tile>=128){recover(r);return;}
      // Reflect the heading at the contacted wall, leaving room to steer away.
      m.heading=(t.tile(x,r.y)>=128?-m.heading:32768-m.heading)&65535;
      m.velocity>>=1;
    }else{
      r.x=x;r.y=y;
      if(!r.air){
        if(next>=0x20&&next<=0x2a){recover(r);return;}
        if(next===0x10||next===0x12){
          r.lastRamp=r.frames;
          KartMotion.launch(r,next,t.raw.theme);
        }
        if(next===0x16)r.boost=r.dash=KART_ROM.timers.pad;
        if(next!==tile&&(next===0x14||next===0x1c))hit(r,25);
      }
    }
    const slot=t.locate(r.x,r.y,r.slot),p=t.path[slot];
    const delta=wrap(p.d-t.path[r.slot].d+t.length/2,t.length)-t.length/2;
    r.d+=delta;r.slot=slot;
    if(!close(r,p,36)){recover(r);return;}
    if(!r.air&&next>=0x40&&next<0x54&&close(r,p,6)&&r.d-r.safe.d>8){
      r.safe={x,y,angle:t.at(r.d).angle,d:r.d,slot};
      r.history.push(r.safe);
      if(r.history.length>64)r.history.shift();
    }
    r.speed=Math.hypot(dx,dy)*hz;
  }
  function tick(r,k){
    if(r.done)return;
    const t=r.track,pack=[r,...r.bots];
    r.clock=++r.frames/hz;
    for(const o of pack){
      for(const timer of ["boost","dash","hit","invulnerable","ghost","star","shrink"])if(o[timer])o[timer]--;
    }
    if(k.use)use(r,r,pack);
    for(const o of pack){
      KartMotion.fall(o);
      if(o.wait)spin(r,o,pack,k.use);
    }
    drive(r,k);
    for(const b of r.bots){
      if(b.d>=3*t.length)continue;
      // Wait for an open straight to boost and a nearby opponent
      // for aimed shots. Don't hold a blocked item for an entire lap.
      if(b.item!==null){
        b.hold=(b.hold||0)+1;
        const gap=b.item===5?-1:1;
        const nearby=pack.some(o=>o!==b&&!o.ghost&&gap*(o.d-b.d)>0&&close(b,o,32));
        const ready=b.item===7?Math.abs(Math.sin(t.at(b.d+22).angle-b.angle))<.25:
          b.item===11?pack.some(o=>o!==b&&o.item!==null):b.item>=10||b.item===4||nearby;
        if(!b.hit&&!b.air&&((ready&&b.hold>=12)||b.hold>=150)){
          use(r,b,pack);b.hold=0;
        }
      }else b.hold=0;
      const line=t.lines[b.line];
      const distance=b.d*line.length/t.length;
      const bend=Math.abs(Math.sin(line.at(distance+15).angle-b.angle));
      const target=(b.motion.limit+KartMotion.coinBonus(b.coins))*(1-.38*bend);
      const gas=!b.hit&&(b.motion.velocity>>16)<target;
      const tile=t.tile(b.x,b.y);
      if(!b.air){
        if(tile===0x16)b.boost=b.dash=KART_ROM.timers.pad;
        if(tile===0x10||tile===0x12)KartMotion.launch(b,tile,t.raw.theme);
      }
      const {dy}=KartMotion.step(b.motion,{a:gas},tile,b.coins,b.dash?"dash":b.boost||b.star,0,b.air,b.shrink);
      const lap=Math.floor(b.d/t.length);
      b.d+=Math.abs(dy)*t.length/line.length;
      const nextLap=Math.floor(b.d/t.length);
      if(nextLap>lap&&nextLap>0&&nextLap<3){
        const rank=pack.filter(o=>o.d>b.d).length;
        b.line=t.raw.plan[5*rank+nextLap];
      }
      const route=t.lines[b.line];
      const pos=route.at(b.d*route.length/t.length);
      // Ease the starting grid and line changes into the new guide.
      const step=Math.hypot(pos.x-b.x,pos.y-b.y);
      const fraction=step?Math.min(1,(Math.abs(dy)+.18)/step):1;
      b.x+=(pos.x-b.x)*fraction;b.y+=(pos.y-b.y)*fraction;
      b.angle=pos.angle;
      if(!b.ghost&&!r.ghost&&!r.air&&!b.air&&close(b,r,2.8)){
        if(r.star)hit(b);
        else if(b.star)hit(r);
        else if(!r.bump){
          r.motion.velocity=Math.trunc(r.motion.velocity*.85);
          r.coins=Math.max(0,r.coins-1);r.bump=25;
        }
      }
    }
    if(r.bump)r.bump--;
    objects(r,pack.filter(o=>o.d<3*t.length));
    r.rank=1+r.bots.filter(b=>b.d>r.d).length;
    r.lap=clamp(1+Math.floor(r.d/t.length),1,3);
    r.done=r.d>=t.length*3;
  }
  const time = s => Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")+"."+String(Math.floor(s*100)%100).padStart(2,"0");
  return {routes,cups,points,drivers,gate,spawn,start,tick,time,wrap,names,hz};
})();
