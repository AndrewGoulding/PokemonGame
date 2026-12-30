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
  // Corners between consecutive stops, in source map pixels.
  const bends=[
    [[[76,77],[76,45]],[],[],[[204,45],[204,77]]],
    [[[76,173]],[[76,77],[108,77],[108,45]],[[140,109],[172,109],[172,45],[204,45]],[]],
    [[[76,173]],[],[[76,45]],[[140,109],[204,109]]],
    [[],[],[],[]]
  ];
  const grassRoads = [
    {right:1, up:1, down:5},
    {right:2, left:0, down:0},
    {left:1, right:3, down:4},
    {left:2, down:4, right:4},
    {up:3, right:3, left:2},
    {up:0, left:0}
  ];
  const keys = {arrowup:"up",arrowdown:"down",arrowleft:"left",arrowright:"right",
    select:"worlds",backspace:"worlds",w:"up",s:"down",a:"left",d:"right",z:"jump",x:"run",enter:"pause",start:"pause",escape:"pause",m:"pause"};
  const buttons = {jump:0,run:1,up:4,down:5,left:6,right:7};
  const routes=[
    grassRoads,
    [{right:1,up:1},{down:0,left:0,up:2,right:2},{left:1,down:3,right:3},{up:2,left:2,down:4,right:4},{up:3,left:3}],
    [{right:1,up:1},{down:0,left:0,up:2,right:2},{down:1,left:1,up:3,right:3},{left:2,down:4,right:4},{down:3,left:3}],
    [{down:1,right:1},{up:0,left:0,right:2},{left:1,right:3},{left:2,up:4,right:4},{down:3,left:3}]
  ];
  async function open(canvas,player,fromKart,sfx) {
    const maps = await Promise.all(KINGDOM_DATA.maps.map(async src=>{
      const image=new Image();
      image.src=src;
      await image.decode();
      return image;
    }));
    let world=0, choice=null, points=locations[0];
    function name() {
      return node===0?"START":node===5?"MARIO KART":(world+1)+"-"+node;
    }
    function path(a,b) {
      if (a>b) return path(b,a).reverse();
      let via=bends[world][a];
      if (b===5) via=[[76,77],[76,141]];
      if (a===2 && b===4) via=[[140,45],[140,77]];
      return [points[a],...via,points[b]];
    }
    const g = canvas.getContext("2d");
    const screen = document.createElement("canvas");
    screen.width=256; screen.height=240;
    const video = screen.getContext("2d"), frame = video.createImageData(256,240);
    const pixels = new Uint32Array(frame.data.buffer);
    let buffer, node=fromKart?5:0, route=[], [x,y]=points[node];
    let game=null, paused=false, result="", last=performance.now(), elapsed=0, destination;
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
    function count(index) {
      return [1,2,4,8].filter(bit=>clears(index)&bit).length+" / 4";
    }
    function picker() {
      g.fillStyle="rgba(12,10,26,0.65)";
      g.fillRect(0,0,480,384);
      g.fillStyle=ink;
      g.fillRect(49,55,382,274);
      g.strokeStyle=mint;g.lineWidth=3;g.strokeRect(55,61,370,262);
      text("CHOOSE WORLD",240,95,gold,22);
      titles.forEach((title,i)=>{
        const y=132+i*42, selected=i===choice;
        if(selected) {
          g.fillStyle=gold;
          g.fillRect(70,y-24,340,36);
        }
        text(i+1,97,y,selected?ink:gold,19);
        text(title,216,y,selected?ink:"white",18);
        text(count(i),363,y,selected?ink:mint,17);
      });
      text("↑ ↓ MOVE     A ENTER     B BACK",240,302,mint,16);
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
      for(let i=1;i<=4;i++) if(cleared & (1<<(i-1))) {
        const [u,v]=points[i];
        g.fillStyle=mint;
        g.fillRect(u*2-31,v*2-55,30,5);
      }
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
      if(!route.length) {
        g.strokeStyle=gold;g.lineWidth=3;
        g.strokeRect(px-18,py-27,36,36);
      }
      text(name(),66,373,gold,17);
      text(node===0 && !world?"↓ KART   → 1-1   START WORLDS":"D-PAD MOVE   A PLAY   START WORLDS",244,373,"white",13);
      text("B HUB",436,373,mint,15);
      if(choice!==null) picker();
    }
    function release() {
      for (const k of held) game?.button(buttons[k],false);
      held.clear();
    }
    function blur() {
      release();
      if(game && !result) paused=true;
    }
    function play() {
      release();
      result=""; paused=false;
      game=Kingdom.start(node,f=>{buffer=f;},world+1);
      elapsed=0;
      last=performance.now();
    }
    function key(e) {
      const action=keys[e.key.toLowerCase()];
      if (!action) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if(e.type==="keyup") {
        if(held.delete(action)) game?.button(buttons[action],false);
        return;
      }
      if(e.repeat) return;
      if(game) {
        if(action==="worlds") return;
        if(paused || result) {
          if(action==="run" || (result && action==="pause")) {
            game=null; result=""; paused=false;
          } else if(action==="jump" || action==="pause") {
            if(result) play();
            else paused=false;
          }
        } else if(action==="pause") blur();
        else {
          held.add(action);
          game.button(buttons[action],true);
        }
        return;
      }
      if(route.length) return;
      if(choice!==null) {
        if(action==="run") choice=null;
        else if(action==="jump" || action==="pause" || action==="worlds") {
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
      const roads=routes[world];
      if(action==="run") destination="hub";
      else if(action==="pause" || action==="worlds") choice=world;
      else if(action==="jump") {
        if(node===5) destination="kart";
        else if(node===0) move(1);
        else play();
      } else if(roads[node][action]!==undefined) move(roads[node][action]);
    }
    function move(next) {
      route=path(node,next).slice(1);
      node=next;
      sfx("se_select");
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
      } else if(route.length) {
        const [tx,ty]=route[0];
        const delta=n=>Math.sign(n)*Math.min(3,Math.abs(n));
        x+=delta(tx-x); y+=delta(ty-y);
        if(x===tx && y===ty) route.shift();
      }
    }
    function drawStage() {
      for(let i=0;i<pixels.length;i++) pixels[i]=buffer[i]|0xff000000;
      video.putImageData(frame,0,0);
      g.drawImage(screen,8,8,240,224,0,0,480,358);
      g.fillStyle=ink;
      g.fillRect(0,358,480,26);
      text("A JUMP     B RUN / FIRE     START PAUSE",240,377,mint,16);
      if(paused || result) {
        g.fillRect(70,136,340,88);
        g.strokeStyle=mint;g.lineWidth=3;g.strokeRect(76,142,328,76);
        text(name()+"   "+(result||"Paused"),240,175,gold,23);
        text(result?"A REPLAY     B MAP":"A RESUME     B MAP",240,204);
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
