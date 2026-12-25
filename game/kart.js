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
  function course(index) {
    const [name,id,points] = routes[index], path = [];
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
    function point(dist) {
      const s=wrap(dist,length);
      let lo=0,hi=path.length-1;
      while (hi-lo>1) {
        const mid=(lo+hi)>>1;
        if (path[mid].d>s) hi=mid; else lo=mid;
      }
      const a=path[lo],b=path[hi],t=(s-a.d)/(b.d-a.d);
      return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    }
    function at(dist,lane=0) {
      const p=point(dist),a=point(dist-2),b=point(dist+2);
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      return {x:p.x-lane*Math.sin(angle),y:p.y+lane*Math.cos(angle),angle};
    }
    const raw=KART_ROM.tracks[id],size=+id>=24?2048:1024,side=size/8;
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
    return {id,name,index,path,length,at,size,raw,tile,breakWall,locate,gates:points.length};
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
  function start(index,driver,trial,engine=1){
    const track=course(index),raw=track.raw;
    function racer(id,slot){
      const [,x,y]=raw.grid.find(([kind])=>kind===129+slot);
      const k={id,motion:KartMotion.setup(id,engine),coins:trial?0:5,boost:0,hit:0,star:0,ghost:0,
        shrink:0,item:null,uses:0,speed:0,air:0,charge:0};
      place(k,{x:x*2+1,y:y*2+1,angle:-Math.PI/2});
      k.slot=track.locate(k.x,k.y,0,200);
      k.d=wrap(track.path[k.slot].d+track.length/2,track.length)-track.length/2;
      return k;
    }
    const bots=trial?[]:drivers.slice(0,8).map((_,i)=>i).filter(i=>i!==driver).slice(0,7).map(racer);
    const spawn=rows=>rows.map(([kind,x,y,gate])=>({kind,x,y,gate,cool:0}));
    const r={...racer(driver,trial?0:7),track,driver,trial,bots,engine,lap:1,rank:trial?1:8,
      clock:0,frames:0,boxes:trial?[]:spawn(raw.boxes),money:trial?[]:spawn(raw.coins),
      hazards:spawn(raw.objects),shots:[],history:[]};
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
  function take(r,k,pack){
    // AMKE 43c18: distance from first place in gates, not just rank.
    const lead=Math.max(...pack.map(o=>o.d));
    const gap=Math.max(0,Math.floor((lead-k.d)*r.track.gates/r.track.length));
    const table=lead===k.d?r.frames%2:KART_ROM.gap[gap]??10;
    const odds=KART_ROM.odds[table];
    k.item=odds[Math.floor(Math.random()*odds.length)];
    k.uses=k.item===1||k.item===3?3:1;
  }
  function use(r,k,pack){
    if(k.item===null||k.hit)return;
    const kind=k.item;
    if(!--k.uses)k.item=null;
    const others=pack.filter(o=>o!==k&&!o.ghost).sort((a,b)=>b.d-a.d);
    if(kind===7)k.boost=k.dash=50;
    else if(kind===10){k.star=210;k.hit=k.shrink=0;}
    else if(kind===11){
      k.ghost=240;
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
      const k=pack.find(o=>close(o,b,2.6)&&(b.kind!==1||o.item===null));
      if(!k)continue;
      if(b.kind===1)take(r,k,pack);else k.coins=Math.min(99,k.coins+1);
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
      const phase=r.clock*2+h.gate;
      h.type=hazardType(+r.track.id,h.kind);
      h.offset=h.type==="crab"||h.type==="mouse"?Math.sin(phase)*4:0;
      h.raised=h.type==="thwomp"&&Math.sin(phase)>.05;
      if(!h.raised)for(const k of pack)if(close(k,{x:h.x+h.offset,y:h.y},2.6))hit(k);
    }
  }
  function hazardType(id,kind){
    if([27,31,35,42].includes(id))return "thwomp";
    if(id===25||id===33)return "crab";
    if(id===38)return "mouse";
    if(id===36)return "snowman";
    if(id===37||id===41)return "boo";
    if(id===39)return "spark";
    if(id===30||id===26)return "cactus";
    if(id===34)return "block";
    return kind===2?"tree":"rock";
  }
  function recover(r){
    // Leave a run-up before the ramp, even after a failed jump.
    const repeat=r.frames-r.lastFall<240;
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
    if(k.b&&!r.held&&!r.air&&r.speed>8)r.air=13;
    r.held=k.b;
    const drift=k.b&&turn&&!r.hit&&m.velocity>=448*65536;
    if(!k.b&&r.charge>=.75)r.boost=Math.max(r.boost,36);
    KartMotion.slide(m,drift?(k.right?1:-1):0,drift?7:tile===0x4e?6:0);
    if(!k.b)m.skid=0;
    r.charge=Math.min(1,Math.abs(m.skid)/0x7a00);
    const grip=drift?2:tile===0x4e?1:0;
    const {dx,dy}=KartMotion.step(m,r.hit?{}:k,tile,r.coins,r.dash?"dash":r.boost||r.star,grip,r.air);
    r.angle=m.heading*Math.PI/32768-Math.PI/2;
    const scale=r.shrink ? .55 : 1;
    const x=r.x+dx*scale,y=r.y+dy*scale;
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
          // Short ramps occur in succession. Boosted ramps can span a
          // wider chasm or a lower road with barriers on either side.
          r.lastRamp=r.frames;
          r.air=r.boost?64:r.engine===0?21:18;
        }
        if(next===0x16)r.boost=55;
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
    r.speed=Math.hypot(dx,dy)*scale*hz;
  }
  function tick(r,k){
    if(r.done)return;
    const t=r.track,pack=[r,...r.bots];
    r.clock=++r.frames/hz;
    for(const o of pack){
      for(const timer of ["boost","dash","hit","invulnerable","ghost","star","shrink","air"])if(o[timer])o[timer]--;
    }
    if(k.use)use(r,r,pack);
    drive(r,k);
    for(const b of r.bots){
      if(b.d>=3*t.length)continue;
      if(b.item!==null&&(r.frames+17*b.id)%97===0)use(r,b,pack);
      // CPU drivers lift before bends. Their engines still run the same
      // throttle and coasting routines, including surface and coin effects.
      const bend=Math.abs(Math.sin(t.at(b.d+15).angle-b.angle));
      const target=b.motion.limit*(.92+.025*r.engine-.018*b.id-.38*bend);
      const gas=!b.hit&&(b.motion.velocity>>16)<target;
      const {dy}=KartMotion.step(b.motion,{a:gas},t.tile(b.x,b.y),b.coins,b.dash?"dash":b.boost||b.star);
      b.d+=Math.abs(dy)*(b.shrink ? .55 : 1);
      Object.assign(b,t.at(b.d,3*Math.sin(b.d*.028+b.id*2)));
      if(!b.ghost&&!r.ghost&&!r.air&&close(b,r,2.8)){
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
