// Mushroom Kingdom travel screen. The overworld event stays open until
// the player leaves for the hub or enters the existing kart lobby.
window.KingdomScreen = (() => {
  "use strict";
  const names = ["START","1-1","1-2","1-3","1-4","MARIO KART"];
  const points = [[40,77],[72,45],[136,45],[168,45],[168,77],[200,141]];
  const fork = [76,77], turn = [76,45];
  const roads = [
    {right:1, up:1, down:5},
    {right:2, left:0, down:0},
    {left:1, right:3, down:4},
    {left:2, down:4, right:4},
    {up:3, right:3, left:2},
    {up:0, left:0}
  ];
  const keys = {arrowup:"up",arrowdown:"down",arrowleft:"left",arrowright:"right",
    w:"up",s:"down",a:"left",d:"right",z:"jump",x:"run",enter:"pause",start:"pause",escape:"pause",m:"pause"};
  const buttons = {jump:0,run:1,up:4,down:5,left:6,right:7};
  function path(a,b) {
    if (a>b) return path(b,a).reverse();
    let via = [];
    if (b===5) via = [fork,[76,141]];
    else if (a===0) via = [fork,turn];
    else if (a===2 && b===4) via = [[140,45],[140,77]];
    else if (a===3 && b===4) via = [[204,45],[204,77]];
    return [points[a],...via,points[b]];
  }
  async function open(canvas,player,fromKart,sfx) {
    const atlas = new Image();
    atlas.src = KINGDOM_DATA.map;
    await atlas.decode();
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
    function map(now) {
      g.fillStyle=ink;
      g.fillRect(0,0,480,384);
      g.drawImage(atlas,8,28,240,162,0,28,480,324);
      text("WORLD 1",55,20,gold,17);
      text("MUSHROOM KINGDOM",240,20,"white",17);
      const cleared = player.flags.kingdomClears || 0;
      text([1,2,4,8].filter(b=>cleared&b).length+" / 4",425,20,mint,17);
      for(let i=1;i<=4;i++) if(cleared & (1<<(i-1))) {
        const [u,v]=points[i];
        g.fillStyle=mint;
        g.fillRect(u*2-15,v*2-51,30,5);
      }
      // Checkered banner above the island castle.
      g.fillStyle=ink;
      g.fillRect(350,167,72,23);
      for(let i=0;i<4;i++) for(let j=0;j<2;j++){
        g.fillStyle=(i+j)%2?"white":ink;
        g.fillRect(354+i*4,174+j*4,4,4);
      }
      text("KART",396,184,gold,15);
      const px=Math.round(x)*2-16, py=Math.round(y)*2-28;
      g.drawImage(atlas,232,0,24,28,px-24,py-46-(Math.sin(now/155)>0?2:0),48,56);
      if(!route.length) {
        g.strokeStyle=gold;g.lineWidth=3;
        g.strokeRect(px-18,py-27,36,36);
      }
      text(names[node],66,373,gold,17);
      text(node===0?"↑ / →  1-1     ↓  KART":"D-PAD MOVE    A PLAY",244,373,"white",15);
      text("B HUB",426,373,mint,15);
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
      game=Kingdom.start(node,f=>{buffer=f;});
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
      if(action==="run") destination="hub";
      else if(action==="jump" || action==="pause") {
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
            player.flags.kingdomClears=(player.flags.kingdomClears||0)|(1<<(node-1));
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
        text(names[node]+"   "+(result||"Paused"),240,175,gold,23);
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
        canvas.dataset.kingdom=game?names[node]:"map";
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
