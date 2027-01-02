// Mushroom Kingdom travel screen. The overworld event stays open until
// the player leaves for the hub or enters the existing kart lobby.
window.KingdomScreen = (() => {
  "use strict";
  const titles=["GRASS LAND","DESERT LAND","WATER LAND","GIANT LAND"];
  const locations=[
    [[40,77],[72,45],[136,45],[168,45],[168,77],[200,141]],
    [[40,173],[72,109],[136,45],[200,77],[200,109]],
    [[40,173],[72,141],[72,77],[136,45],[200,77]],
    [[40,77],[40,141],[168,141],[200,141],[200,77]]
  ];
  // Road segments share the same 16-pixel grid as the stage markers.
  const roads=[
    [[[40,77],[72,77],[72,45],[200,45],[200,77],[136,77],[136,45]],
     [[72,77],[72,141],[200,141]]],
    [[[40,173],[72,173],[72,77],[104,77],[104,45],[136,45],[136,109],
      [168,109],[168,45],[200,45],[200,109],[168,109]]],
    [[[40,173],[72,173],[72,45],[136,45],[136,109],[200,109],[200,77]]],
    [[[40,77],[40,141],[200,141],[200,77]]]
  ];
  const directions={left:[-16,0],right:[16,0],up:[0,-16],down:[0,16]};
  function connected(world,x,y,u,v) {
    return roads[world].some(line=>line.some(([a,b],i)=>{
      if(!i) return false;
      const [c,d]=line[i-1];
      const inside=(p,q)=>p>=Math.min(a,c) && p<=Math.max(a,c) &&
        q>=Math.min(b,d) && q<=Math.max(b,d);
      return inside(x,y) && inside(u,v);
    }));
  }
  const keys = {arrowup:"up",arrowdown:"down",arrowleft:"left",arrowright:"right",
    select:"worlds",backspace:"worlds",w:"up",s:"down",a:"left",d:"right",z:"jump",x:"run",enter:"pause",start:"pause",escape:"pause",m:"pause"};
  // Draw from the shared artwork atlas at the game's pixel resolution.
  function render(g,sheet,s) {
    const {p,camera,level,tick}=s;
    const sky=level.sky;
    g.fillStyle="rgb("+(sky&255)+","+((sky>>8)&255)+","+(sky>>16)+")";
    g.fillRect(0,0,256,240);
    function sprite(id,x,y,palette=0,flip=false,invert=false) {
      if(flip || invert) {
        g.save();g.translate(x+(flip?8:0),y+(invert?8:0));g.scale(flip?-1:1,invert?-1:1);x=y=0;
      }
      g.drawImage(sheet,(id%64)*8,palette*32+(id>>6)*8,8,8,x,y,8,8);
      if(flip || invert) g.restore();
    }
    function figure(ids,x,y,palette,flip=false) {
      for(let i=0;i<ids.length;i++) {
        const id=ids[i];
        sprite(Math.abs(id),x+8*((i&1)^Number(flip)),y-4*ids.length+8*(i>>1),palette,flip!==(id<0));
      }
    }
    g.save();
    g.beginPath();g.rect(0,32,256,208);g.clip();
    g.translate(-camera,32);
    for(let x=camera>>4;x<Math.min(s.columns,(camera>>4)+17);x++) for(let y=0;y<13;y++) {
      const i=x*13+y, cell=s.cells[i];
      if(!cell) continue;
      const art=cell>>8, bump=s.bumps.find(b=>b.i===i);
      const offset=bump?Math.round(5*Math.sin(bump.age*Math.PI/12)):0;
      g.drawImage(sheet,(art%32)*16,160+(art>>5)*16,16,16,x*16,y*16-offset,16,16);
    }
    if(!s.castle && s.room!=="bonus" && !(s.room==="main" && s.stage===2 && s.world!==3)) {
      const x=level.goal*16+9,y=s.phase==="clear"?Math.min(139,14+(70-s.delay)*4):14;
      g.fillStyle="white";g.beginPath();g.moveTo(x,y);g.lineTo(x-15,y+7);g.lineTo(x,y+14);g.fill();
      g.fillStyle="#009a43";g.fillRect(x-7,y+5,4,4);
    }
    for(const pop of s.pops) {
      const t=pop.age, id=96+((t>>1)&3), y=Math.round(pop.y-16-t*(5-.15625*t));
      sprite(id,pop.x,y,2);
      sprite(id,pop.x,y+8,2,false,true);
    }
    for(const a of s.actors) {
      const x=Math.round(a.x),f=(a.age>>3)&1,flip=a.vx<0;
      let y=Math.round(a.y);
      if(x<camera-64 || x>camera+272) continue;
      if(a.emerging) {
        g.save();g.beginPath();g.rect(x-1,y-16,16,16);g.clip();
        y+=Math.ceil(a.emerging/4);
      }
      switch(a.kind) {
        case "lift":
          for(let j=0;j<a.w;j+=8) sprite(0x5b,x+j,y,2);
          break;
        case "bar":
          for(let j=1;j<=a.length;j++) sprite(100,Math.round(x+8*j*Math.cos(a.angle||0))-4,Math.round(y+8*j*Math.sin(a.angle||0))-4,2,!!f);
          break;
        case "goomba":figure([112,113,114,115],x,y,3,!!f);break;
        case "turtle":case "hopper":case "wings":
          if(a.beetle) figure(f?[170,171,172,173]:[174,175,176,177],x,y,3,flip);
          else {
            // Each walking pose starts with an empty tile beside the head.
            // Paratroopas replace that tile and the back with a pair of wings.
            const wing=a.kind!=="turtle";
            const ids=f?[wing?105:252,165,wing?106:166,167,168,169]
                       :[wing?107:252,160,wing?108:161,162,163,164];
            figure(ids,x,y,a.red?2:1,flip);
          }
          break;
        case "shell":
          if(a.beetle) figure([245,-245,244,-244],x,y,3);
          else figure([110,-110,111,-111],x,y,a.red?2:1);
          break;
        case "fish":figure(f?[178,179,180,181]:[182,179,183,181],x,y,2,flip);break;
        case "squid":figure(f?[220,-220,221,-221,222,-222]:[220,-220,223,-223],x,y,3);break;
        case "lava":
          for(let j=0;j<2;j++) {
            sprite(208,x+8*j,y-(a.vy>0?8:16),2,!!j,a.vy>0);
            sprite(215,x+8*j,y-(a.vy>0?16:8),2,!!j,a.vy>0);
          }
          break;
        case "plant":
          g.save();g.beginPath();g.rect(x,y-24,16,24);g.clip();
          figure(f?[236,-236,237,-237,238,-238]:[229,-229,230,-230,235,-235],x,y+24-Math.round(a.h),1);g.restore();break;
        case "boss":
          figure(f?[191,190,193,192,194,252]:[191,190,202,201,194,252],x,y-8,1);
          figure(f?[196,195,198,197,200,199]:[196,195,204,203,200,199],x+16,y,1);
          break;
        case "hammer":figure(f?[125,124,209,140,211,210]:[125,124,137,136,139,138],x,y,1,flip);break;
        case "cloud":figure([185,184,187,186,188,-188],x,y,1);break;
        case "spiny":figure(f?[150,151,152,153]:[154,155,156,157],x,y,2,flip);break;
        case "mushroom":case "life":figure([118,119,120,121],x,y,a.kind==="life"?1:2);break;
        case "flower":
          figure([214,-214],x,y-8,(tick>>1)&3);
          figure([217,-217],x,y,1);
          break;
        case "star":figure([141,-141,228,-228],x,y,(tick>>1)&3);break;
      }
      if(a.emerging) g.restore();
    }
    for(const shot of s.shots) {
      const x=Math.round(shot.x), y=Math.round(shot.y)-8;
      const sideways=!!(tick&4), turn=!!(tick&8);
      if(shot.kind==="hammer") {
        // The two halves rotate around the projectile's hitbox.
        const dx=sideways?4:0, dy=sideways?0:4, tile=sideways?130:128;
        sprite(tile+Number(turn),x-dx,y-dy,3,turn,turn);
        sprite(tile+Number(!turn),x+dx,y+dy,3,turn,turn);
      } else sprite(sideways?101:100,x,y,2,turn,turn);
    }
    const frame=p.ground?(Math.abs(p.vx)<.1?3:Math.floor(tick/6)%3):4;
    const small=[[50,51,52,53],[54,55,56,57],[58,55,59,60],[58,55,79,-79],[50,65,66,67]];
    const big=[8,16,24,0,32][frame];
    if(!p.safe || tick&4) {
      let ids=small[frame];
      if(p.h>15) ids=Array.from({length:8},(_,i)=>big+i);
      else if(p.power) ids=[8,9,88,89,90,-90];
      if(s.phase==="death") ids=[158,-158,159,-159];
      figure(ids,Math.round(p.x)-2,Math.round(p.y),p.star?(tick>>2)%4:p.power===2?4:0,p.face<0);
    }
    g.restore();
    g.fillStyle="white";g.font="bold 9px monospace";g.textAlign="center";
    const hud=[[36,"MARIO",String(s.score).padStart(6,"0")],[99,"COINS",s.coins],
      [157,"WORLD",s.world+"-"+s.stage],[218,"TIME",Math.ceil(s.time/24)]];
    for(const [x,title,value] of hud) {g.fillText(title,x,18);g.fillText(value,x,28);}
    g.fillStyle="#171324";g.fillRect(9,36,40,13);
    g.fillStyle="white";g.fillText("LIFE "+s.lives,29,46);
  }

  async function open(canvas,player,fromKart,sfx) {
    const [sheet,...maps] = await Promise.all([KINGDOM_DATA.sheet,...KINGDOM_DATA.maps].map(async src=>{
      const image=new Image();
      image.src=src;
      await image.decode();
      return image;
    }));
    let world=0, choice=null, points=locations[0];
    function name() {
      return node===0?"START":node===5?"MARIO KART":(world+1)+"-"+node;
    }
    const g = canvas.getContext("2d");
    const screen = document.createElement("canvas");
    screen.width=256; screen.height=240;
    const video = screen.getContext("2d");
    video.imageSmoothingEnabled=false;
    let node=fromKart?5:0, target=null, [x,y]=points[node];
    let locked=false, game=null, paused=false, result="", last=performance.now(), elapsed=0, destination;
    const held = new Set();
    const ink="#161327", gold="#ffda59", mint="#89fff1";
    function text(str,x,y,color="white",size=14) {
      g.font="bold "+size+"px monospace";
      g.fillStyle=color;
      g.textAlign="center";
      g.fillText(str,x,y);
    }
    function clears(index) {
      return ((player.flags.kingdomClears||0) >>> (index*4)) & 15;
    }
    function unlocked(index,stage=1) {
      const required=(1<<(index*4+stage-1))-1;
      return ((player.flags.kingdomClears||0)&required)===required;
    }
    function nextStage() {
      for(let i=0;i<16;i++) {
        if(!((player.flags.kingdomClears||0)&(1<<i))) return (1+(i>>2))+"-"+(1+i%4);
      }
    }
    function count(index) {
      return [1,2,4,8].filter(bit=>clears(index)&bit).length+" / 4";
    }
    function picker() {
      g.fillStyle="rgba(12,10,26,0.65)";
      g.fillRect(0,0,480,384);
      g.fillStyle=ink;
      g.fillRect(49,75,382,234);
      g.strokeStyle=mint;g.lineWidth=3;g.strokeRect(55,81,370,222);
      text("CHOOSE WORLD",240,117,gold,22);
      titles.forEach((title,i)=>{
        const y=154+i*42, selected=i===choice;
        if(selected) {
          g.fillStyle=gold;
          g.fillRect(70,y-24,340,36);
        }
        text(i+1,97,y,selected?ink:gold,19);
        text(title,216,y,selected?ink:"white",18);
        text(unlocked(i)?count(i):"LOCKED",363,y,selected?ink:mint,17);
      });
    }
    function map(now) {
      const atlas=maps[world];
      g.fillStyle=ink;
      g.fillRect(0,0,480,384);
      g.drawImage(atlas,8,28,240,162,0,28,480,324);
      text("WORLD "+(world+1),55,20,gold,17);
      text(titles[world],240,20,"white",17);
      const cleared = clears(world);
      text(count(world),425,20,mint,17);
      if(world===0) {
        // Checkered banner above the island castle.
        g.fillStyle=ink;
        g.fillRect(350,167,72,23);
        for(let i=0;i<4;i++) for(let j=0;j<2;j++){
          g.fillStyle=(i+j)%2?"white":ink;
          g.fillRect(354+i*4,174+j*4,4,4);
        }
        text("KART",396,184,gold,15);
      }
      const px=Math.round(x)*2-16, py=Math.round(y)*2-28;
      g.drawImage(atlas,232,0,24,28,px-24,py-46-(Math.sin(now/155)>0?2:0),48,56);
      if(!target) {
        g.strokeStyle=gold;g.lineWidth=3;
        g.strokeRect(px-18,py-27,36,36);
      }
      // Keep the badge visible even while the player stands on the number.
      for(let i=1;i<=4;i++) {
        const done=cleared & (1<<(i-1));
        if(!done && unlocked(world,i)) continue;
        const [u,v]=points[i], bx=u*2+4, by=v*2-24;
        g.fillStyle=ink;
        g.fillRect(bx-10,by-10,21,21);
        if(done) {
          g.fillStyle=mint;
          g.fillRect(bx-8,by-8,17,17);
          g.strokeStyle=ink;
          g.lineWidth=3;
          g.beginPath();
          g.moveTo(bx-6,by);g.lineTo(bx-2,by+4);g.lineTo(bx+6,by-5);
          g.stroke();
        } else {
          g.strokeStyle=gold;g.lineWidth=2;
          g.strokeRect(bx-4,by-6,8,8);
          g.fillStyle=gold;
          g.fillRect(bx-6,by-1,13,8);
        }
      }
      if(!target) {
        const done=node>=1 && node<=4 && (cleared & (1<<(node-1)));
        if(locked) text("CLEAR "+nextStage()+" FIRST",240,373,gold,17);
        else if(node>=0) text(name()+(done?"   COMPLETED":""),240,373,done?mint:gold,17);
      }
      if(choice!==null) picker();
    }
    function release() {
      for (const k of held) game?.button(k,false);
      held.clear();
    }
    function blur() {
      release();
      if(game && !result) paused=true;
    }
    function play() {
      release();
      result=""; paused=false;
      game=Kingdom.start(node,world+1,sfx);
      elapsed=0;
      last=performance.now();
    }
    function key(e) {
      const action=keys[e.key.toLowerCase()];
      if (!action) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if(e.type==="keyup") {
        if(held.delete(action)) game?.button(action,false);
        return;
      }
      if(e.repeat) return;
      if(game) {
        if(action==="worlds") return;
        if(paused || result) {
          if(action==="run" || (result && (action==="pause" || action==="jump"))) {
            game=null; result=""; paused=false;
          } else if(action==="jump" || action==="pause") {
            paused=false;
          }
        } else if(action==="pause") blur();
        else {
          held.add(action);
          game.button(action,true);
        }
        return;
      }
      if(target) return;
      locked=false;
      if(choice!==null) {
        if(action==="run") choice=null;
        else if(action==="jump" || action==="pause" || action==="worlds") {
          if(!unlocked(choice)) return;
          if(choice!==world) {
            world=choice;
            points=locations[world];
            node=0;
            [x,y]=points[0];
          }
          choice=null;
        } else choice=(choice+(action==="up" || action==="left"?3:1))%4;
        sfx("se_select");
        return;
      }
      if(action==="run") destination="hub";
      else if(action==="pause" || action==="worlds") choice=world;
      else if(action==="jump") {
        if(node===5) destination="kart";
        else if(node>0 && unlocked(world,node)) play();
      } else if(directions[action]) {
        const [dx,dy]=directions[action], u=x+dx, v=y+dy;
        if(!connected(world,x,y,u,v)) return;
        const next=points.findIndex(([a,b])=>a===u && b===v);
        if(next>=1 && next<=4 && !unlocked(world,next)) {
          locked=true;
          return;
        }
        target=[u,v];
        node=next;
        sfx("se_select");
      }
    }
    function step() {
      if(game) {
        if(paused || result) return;
        result=game.step();
        if(result) {
          release();
          if(result==="Stage clear!") {
            player.flags.kingdomClears=(player.flags.kingdomClears||0)|(1<<(world*4+node-1));
            sfx("se_pin");
          }
        }
      } else if(target) {
        const [tx,ty]=target;
        const delta=n=>Math.sign(n)*Math.min(3,Math.abs(n));
        x+=delta(tx-x); y+=delta(ty-y);
        if(x===tx && y===ty) target=null;
      }
    }
    function drawStage() {
      render(video,sheet,game.state);
      g.drawImage(screen,8,8,240,224,0,0,480,358);
      g.fillStyle=ink;
      g.fillRect(0,358,480,26);
      if(!result) text("A JUMP     B RUN / FIRE     START PAUSE",240,377,mint,16);
      if(paused || result) {
        g.fillRect(70,136,340,88);
        g.strokeStyle=mint;g.lineWidth=3;g.strokeRect(76,142,328,76);
        text(name()+"   "+(result||"Paused"),240,175,gold,23);
        text(result?"A   RETURN TO MAP":"A RESUME     B MAP",240,204);
      }
    }
    g.save();
    g.resetTransform();
    g.imageSmoothingEnabled=false;
    canvas.classList.remove("hidden");
    window.addEventListener("keydown",key,true);
    window.addEventListener("keyup",key,true);
    window.addEventListener("blur",blur);
    try {
      while(!destination) {
        const now=await new Promise(requestAnimationFrame);
        elapsed+=Math.max(0,Math.min(100,now-last));
        last=now;
        while(elapsed>=1000/60) {step();elapsed-=1000/60;}
        canvas.dataset.kingdom=game?name():choice===null?"map":"worlds";
        if(game) drawStage();
        else map(now);
      }
      return destination;
    } finally {
      window.removeEventListener("keydown",key,true);
      window.removeEventListener("keyup",key,true);
      window.removeEventListener("blur",blur);
      g.restore();
      canvas.classList.add("hidden");
      delete canvas.dataset.kingdom;
    }
  }
  return {open};
})();
