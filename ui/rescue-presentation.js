// B24E display assets. Durations are GBA frames, independent of browser refresh.
window.RescueVisuals=(()=>{
  "use strict";
  const data=RescuePresentation,hz=59.7275;
  const clock=()=>Math.floor(performance.now()*hz/1000);
  const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function image(name){
    const img=new Image();
    img.src="assets/world/rescue/presentation/"+name+".png";
    return img;
  }
  const team=image("team"),hud=image("hud"),icons=image("status"),cache=new Map();
  const marks=image("marks");
  function number(g,label,cx,feet,age){
    if(!marks.naturalWidth)return;
    let x=cx-label.length*3;
    const y=feet-24-(reduced?.matches?0:Math.floor(age*3/16));
    for(const c of label){
      const i="0123456789+-".indexOf(c);
      if(i>=0)g.drawImage(marks,i*8,0,8,8,x,y,8,8);
      x+=6;
    }
  }
  function arrow(g,d,dx,dy){
    if(!marks.naturalWidth)return;
    const radius=reduced?.matches?14:10+(clock()>>1&7);
    g.save();
    g.translate(dx*radius,dy*radius);
    g.scale(dx<0?-1:1,dy>0?-1:1);
    g.drawImage(marks,(d%2?13:dx?14:12)*8,0,8,8,-4,-4,8,8);
    g.restore();
  }
  const screens=new Map(Object.entries(data.moves).map(([id,v])=>[RescueLearnsets.moves[id][0],v]));
  const background=move=>load(screens.get(move));
  async function load(entry){
    if(!entry||reduced?.matches)return;
    const [id,slot]=entry,frames=data.backgrounds[id];
    if(!cache.has(id)){
      const img=image("bg"+id);
      cache.set(id,img.decode().then(()=>img,()=>null));
    }
    const img=await cache.get(id);
    if(img)return {img,frames,slot,length:frames.reduce((n,[ticks])=>n+ticks,0)};
  }
  function screen(g,{background:bg,tick,launch}){
    if(!bg)return;
    tick+=bg.slot===0?bg.length:-launch;
    if(tick<0||tick>=bg.length)return;
    let i=0;
    while(tick>=bg.frames[i][0])tick-=bg.frames[i++][0];
    const light=bg.frames[i][1];
    g.save();
    g.resetTransform();
    g.imageSmoothingEnabled=false;
    g.globalAlpha=10/16;
    if(light!==31)g.filter="brightness("+light/31+")";
    // Extend the native 160 lines into the extra field margin without scaling.
    for(let y=0;y<g.canvas.height;y+=160){
      const h=Math.min(160,g.canvas.height-y);
      g.drawImage(bg.img,i%4*240,(i>>2)*160,240,h,0,y,240,h);
    }
    g.restore();
  }
  let sky;
  async function weatherEffect(name){
    const entry=data.weather[name];
    if(!entry||reduced?.matches)return;
    const [type,file,index]=entry;
    return type===4?load([file,1]):RescueSprites.object(file,index);
  }
  // Weather changes play once, including on arrival. Keep the clock out of saves.
  function weather(g,floor,name){
    if(sky?.floor!==floor||sky.name!==name){
      const next=sky={floor,name};
      weatherEffect(name).then(fx=>{next.fx=fx;next.start=clock();});
    }
    if(!sky.fx||reduced?.matches)return;
    const tick=clock()-sky.start;
    if(tick>=sky.fx.length){sky.fx=null;return;}
    if(sky.fx.frames)screen(g,{background:sky.fx,tick,launch:0});
    else{
      g.save();g.resetTransform();
      RescueSprites.effect(g,sky.fx,112,g.canvas.height/2-16,tick);
      g.restore();
    }
  }
  const offsets={},groups=new Set();
  function register(data){Object.assign(offsets,data);}
  function preload(id){
    const group=(id-1)>>5;
    if(groups.has(group))return;
    groups.add(group);
    const script=document.createElement("script");
    script.src="assets/world/rescue/presentation/anchors"+group+".js";
    script.onload=()=>script.remove();
    document.head.appendChild(script);
  }
  function teamShadow(g,id,action,d,frame,water){
    if(!team.naturalWidth)return;
    const entry=offsets[id];
    let x=0,y=0;
    if(entry){
      const start=entry[0][action*8+d]/2+frame*2;
      const bytes=entry[4]??=Int8Array.from(atob(entry[2]),c=>c.charCodeAt(0));
      x=bytes[start];y=bytes[start+1];
    }
    const index=data.shadowSizes[id]+(water?3:0);
    const [left,top,w,h]=data.shadows[index];
    const phase=water&&!reduced?.matches?Math.floor(clock()/4)%3:0;
    g.drawImage(team,phase*32,index*16,w,h,x+left,y+top,w,h);
  }
  function anchor(id,action,d,frame){
    const entry=offsets[id];
    if(!entry)return;
    const [tracks,bytes]=entry;
    const start=tracks[action*8+d]+frame*4;
    entry[3]??=Int8Array.from(atob(bytes),c=>c.charCodeAt(0));
    return entry[3].subarray(start,start+4);
  }
  const ailments={Burned:2,Poisoned:3,"Badly poisoned":4,Confused:5,Terrified:6,Cringing:6,Sleep:27};
  const timers={sleepless:1,cower:6,taunt:7,encore:8,reflect:9,screen:11,counter:9,mirror:10,
    reflectMoves:12,toss:12,mist:9,
    safeguard:10,protect:12,coat:11,endure:13,curse:15,snatch:16,sure:17,whiff:18,setDamage:19,
    focus:20,blind:21,crossEyed:22,eyedrops:23,silence:24,grudge:25,identified:26};
  const stats=["atk","def","spAtk","spDef","accuracy","evasion","speed"];
  function status(g,x,y,fx={},low=false,tick=clock(),offset=[0,-12,0,-12]){
    if(!icons.naturalWidth)return;
    const active=new Set();
    for(const name of RescueCombat.statuses(fx))if(ailments[name])active.add(ailments[name]);
    for(const key in timers)if(fx[key]>0)active.add(timers[key]);
    if(fx.runAway)active.add(6);
    if(low)active.add(14);
    if(stats.some(key=>fx[key]<0))active.add(28);
    if(!active.size&&!RescueCombat.afflicted(fx,"Frozen"))return;
    const m=g.getTransform();
    g.save();
    g.setTransform(1,0,0,1,Math.round(m.a*(x+8)+m.e),Math.round(m.d*(y+16)+m.f));
    function icon(id){
      const [w,h,n]=data.statuses[id],frame=reduced?.matches?0:(tick>>2)%n;
      const dx=id===29?offset[2]:offset[0]+(id===27?8:0);
      const dy=id===29?offset[3]:offset[1]-16;
      g.drawImage(icons,frame*w,(id-1)*32,w,h,dx-w/2,dy-h/2,w,h);
    }
    if(RescueCombat.afflicted(fx,"Frozen"))icon(29);
    if(active.size)icon([...active][Math.floor(tick/61)%active.size]);
    g.restore();
  }
  function line(g,s,hp,max,tick=clock()){
    if(!hud.naturalWidth)return;
    const r=s.run,level=RescueFriends.level(s);
    const flash=!reduced?.matches&&(tick&16);
    const row=flash&&r.belly<1?3:flash&&hp*4<=max?2:s.girl?4:0;
    function tile(id,x){g.drawImage(hud,(id-0x278)*8,row*8,8,8,x,0,8,8);}
    function digits(n,end){
      for(const digit of String(Math.min(999,Math.max(0,n|0))).split("").reverse()){
        tile((row===2||row===3?0x2bf:0x288)+Number(digit),end);end-=8;
      }
    }
    if(!RescueData.zones[r.zone].up)tile(0x2be,8);
    const end=r.depth<10?16:24;
    digits(r.depth,end);tile(0x2b8,end+8);
    tile(0x2b9,40);tile(0x2ba,48);
    if(level===100){tile(0x294,56);tile(0x295,64);}else digits(level,64);
    tile(0x2bb,72);tile(0x2bc,80);digits(hp,104);tile(0x2bd,112);digits(max,136);
    const width=Math.min(max,96),fill=Math.floor(Math.max(0,Math.min(hp,max))*width/max);
    g.fillStyle="#f8f8f8";g.fillRect(144,1,width,6);
    g.fillStyle="#f88058";g.fillRect(144,2,width,4);
    g.fillStyle="#58f858";g.fillRect(144,2,fill,4);
  }
  return {arrow,number,teamShadow,weather,weatherEffect,preload,register,anchor,background,screen,status,line,clock,hz,reduced};
})();
