// The course guides are in quarter-size map coordinates. Distance along the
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
  const routes = [
    ["Peach Parkway","00",[[234,165],[234,116],[228,101],[210,90],[65,19],[46,17],[27,28],[20,50],[20,160],[23,177],[37,182],[114,146],[130,146],[140,153],[173,216],[185,226],[209,229],[226,222],[234,209]]],
    ["Pipe Gardens","04",[[230,129],[228,98],[217,78],[200,72],[165,71],[153,64],[151,38],[143,25],[128,20],[41,20],[25,27],[20,45],[20,108],[25,124],[38,134],[71,131],[113,114],[134,110],[146,116],[154,131],[154,201],[146,220],[129,226],[49,227],[31,231],[22,222],[24,207],[49,180],[62,176],[138,176],[170,176],[208,174],[226,164]]],
    ["Ribbon Run","09",[[20,146],[20,53],[26,30],[42,19],[65,20],[78,32],[96,66],[110,76],[143,76],[156,69],[170,31],[184,19],[209,20],[229,35],[238,60],[235,88],[220,102],[106,130],[92,142],[96,157],[113,159],[207,158],[228,166],[237,181],[237,204],[230,222],[216,229],[173,230],[160,227],[151,207],[142,202],[120,203],[88,237],[59,246],[36,240],[22,216]]],
    ["Crown Circuit","14",[[233,163],[233,54],[223,31],[203,20],[181,25],[171,44],[158,99],[150,115],[125,118],[95,118],[77,109],[76,84],[85,65],[107,42],[110,29],[99,20],[44,20],[27,26],[21,42],[21,126],[26,138],[39,143],[170,143],[191,146],[199,156],[198,170],[185,180],[161,180],[111,169],[73,169],[55,176],[28,207],[24,222],[32,234],[54,234],[102,215],[127,202],[143,201],[197,229],[221,227],[233,211]]]
  ];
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
    return {id,name,index,path,length,at};
  }
  const drivers = [
    ["Ruby","#ef3939",47,22],["Azure","#2684ed",49,19],
    ["Mint","#16bc83",45,26],["Honey","#ffac17",48,21]
  ];
  function start(index,driver,trial) {
    const track=course(index);
    const bots=trial?[]:drivers.map((_,i)=>i).filter(i=>i!==driver).map((id,i)=>({
      id,d:-4-i*4,lane:[-5,5,0][i],pace:[42,39,36][i]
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
  return {routes,drivers,gate,spawn,start,tick,time,wrap};
})();
