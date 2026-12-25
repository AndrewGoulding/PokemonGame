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
    return {id,name,index,path,length,at,size:+id>=24?2048:1024};
  }
  const drivers = [
    ["Mario","#ef3939",47,22],["Luigi","#3cca63",47,22],
    ["Bowser","#ef8522",50,18],["Peach","#ff87bc",45,26],
    ["Donkey Kong","#995231",49,19],["Wario","#ffcc1b",49,19],
    ["Toad","#4381ef",45,26],["Yoshi","#94da2b",46,24],
    ["My Racer","#fffadc",47,22]
  ];
  const points=[9,6,3,1,0,0,0,0];
  function start(index,driver,trial) {
    const track=course(index);
    const bots=trial?[]:drivers.slice(0,8).map((_,i)=>i).filter(i=>i!==driver).slice(0,7).map((id,i)=>({
      id,d:-4-i*4,lane:i%2?5:-5,pace:40-i*1.6
    }));
    const boxes=Array.from({length:10},(_,i)=>({d:(i+.5)*track.length/10,lane:[0,4,-4,0,-3][i%5],lap:-1}));
    return {track,trial,driver,bots,boxes,d:0,lane:0,speed:0,slide:0,clock:0,boost:0,charge:0,item:false,rank:1,lap:1,hit:0};
  }
  function tick(r,k,dt) {
    if (r.done) return;
    const {track:t}=r, [, ,top,steer]=drivers[r.driver];
    const turn=+!!k.right-+!!k.left;
    const bend=Math.sin(t.at(r.d+7).angle-t.at(r.d).angle);
    const drift=k.b && turn && r.speed>20 && Math.abs(r.lane)<9;
    if (drift) r.charge=Math.min(1,r.charge+dt*1.6);
    else if (!k.b || r.speed<15) {
      if (r.charge>=.75) r.boost=Math.max(r.boost,.84);
      r.charge=0;
    }
    if (k.use && r.item) {r.boost=1.65;r.item=false;}
    r.boost=Math.max(0,r.boost-dt);
    r.hit=Math.max(0,r.hit-dt);
    const target=k.brake?0:r.boost?66:!k.a?0:Math.abs(r.lane)>9?21:top;
    r.speed=clamp(target,r.speed-dt*(k.brake?65:29),r.speed+dt*(r.boost?85:24));
    const lateral=turn*steer*(drift?1.28:1)-bend*r.speed*.92;
    r.slide+=(lateral-r.slide)*Math.min(1,dt*9);
    r.lane+=r.slide*dt*Math.min(1,r.speed/12);
    if (Math.abs(r.lane)>13) {
      r.lane=Math.sign(r.lane)*12.9;
      r.slide=-r.slide*.4;
      if (!r.hit) {r.speed*=.6;r.hit=.65;}
    }
    const prev=r.d;
    r.d=Math.min(t.length*3,r.d+dt*r.speed);
    r.clock+=dt;
    for (const box of r.boxes) {
      const lap=Math.floor(r.d/t.length),d=box.d+lap*t.length;
      if (prev<d && r.d>=d && Math.abs(r.lane-box.lane)<3.5) {
        box.lap=lap;
        if (r.trial) r.boost=1; else r.item=true;
      }
    }
    for (const bot of r.bots) {
      bot.d+=dt*bot.pace*Math.min(1,r.clock*.55);
      bot.lane+=dt*2*(5*Math.sin(bot.d*.028+bot.id*2)-bot.lane);
      if (Math.abs(r.d-bot.d)<3 && Math.abs(r.lane-bot.lane)<3 && !r.hit) {
        r.slide=r.lane<bot.lane?-19:19;r.hit=.42;
      }
    }
    r.rank=1+r.bots.filter(b=>b.d>r.d).length;
    r.lap=Math.min(3,1+Math.floor(r.d/t.length));
    r.done=r.d>=t.length*3;
  }
  const time = s => Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")+"."+String(Math.floor(s*100)%100).padStart(2,"0");
  return {routes,cups,points,drivers,gate,spawn,start,tick,time,wrap};
})();
