// Scanline perspective renderer. The map stays in memory for one race only.
window.KartScreen = (() => {
  "use strict";
  const {drivers,routes,wrap,time}=Kart;
  const sky = [
    ["#3995ee","#a7ebff","#62c368","#279675"],
    ["#158ad9","#b8ffef","#84c73b","#1d986c"],
    ["#a368bc","#ffcd8d","#ec855d","#a24d67"],
    ["#232459","#ad91db","#8767bd","#524d95"]
  ];
  function rect(g,x,y,w,h,c) {
    g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function gate(g,map,x,y) {
    if(map!=="RealmHub") return;
    g.save();
    g.translate(Math.round(x)+16*Kart.gate.x+8,Math.round(y)+16*Kart.gate.y+20);
    for(const [w,h,c] of [[14,19,"#103340"],[12,18,"#44ff86"],[10,16,"#009369"],[8,14,"#91f244"]]){
      g.fillStyle=c;g.beginPath();g.ellipse(0,-9,w,h,0,0,Math.PI*2);g.fill();
    }
    for(let i=0;i<6;i++)for(let j=0;j<2;j++)rect(g,i*4-12,j*4-10,4,4,(i+j)%2?"#fff":"#252039");
    rect(g,-15,3,30,7,"#12494b");rect(g,-14,4,28,4,"#35d65f");rect(g,-11,4,5,4,"#d0ff67");
    g.restore();
  }
  async function texture(id) {
    const img=new Image();
    img.src="assets/kart/track_"+id+"_1024x1024.png";
    await img.decode();
    const layer=document.createElement("canvas");
    layer.width=layer.height=1024;
    const g=layer.getContext("2d");
    g.drawImage(img,0,0);
    const base=new Uint32Array(g.getImageData(0,0,1024,1024).data.buffer);
    // The texture at the Pipe Gardens crossing shows the lower road.
    // Lay the upper deck over the horizontal span.
    if(id==="04"){
      for(let x=512;x<668;x+=8){
        rect(g,x,664,8,80,"#704443");
        rect(g,x,666,7,76,"#d68e58");
        rect(g,x,666,2,76,"#ffe19e");
        for(const y of [664,740])rect(g,x,y,8,4,x%16?"#fff8cc":"#ef3438");
      }
      return {base,bridge:new Uint32Array(g.getImageData(0,0,1024,1024).data.buffer)};
    }
    return {base};
  }
  function text(g,s,x,y,size=10,align="left",color="#fff"){
    g.textAlign=align;
    g.font="900 "+size+"px monospace";
    g.fillStyle="#1a1835";g.fillText(s,x+1,y+1);
    g.fillStyle=color;g.fillText(s,x,y);
  }
  const ink="#201c3a", white="#fff9dd";
  function kart(g,id,lean,boost,frame){
    const c=drivers[id][1];
    const b=(x,y,w,h,color)=>rect(g,x,y,w,h,color);
    g.fillStyle="#26203480";g.beginPath();g.ellipse(0,0,22,4,0,0,7);g.fill();
    for(const i of [-1,1]){
      const x=i*15-5;
      b(x,-13,10,14,ink);b(x+1,-15,8,3,ink);
      b(x+2,-13,6,12,"#4b465d");
      for(let y=-12+(frame%3);y<0;y+=4)b(x+1,y,8,2,"#282638");
      if(boost){
        b(i*8-3,-2,6,6+frame%5,"#ff681f");
        b(i*8-2,-3,4,6,"#ffeb56");
      }
    }
    b(-15,-18,30,14,ink);b(-14,-17,28,9,c);b(-15,-9,30,3,"#969bb5");
    b(-11,-6,22,4,ink);b(-9,-5,18,2,"#4e536d");
    b(-8,-14,16,8,ink);b(-6,-12,12,1,"#b9ccdc");b(-6,-9,12,1,"#b9ccdc");
    for(const x of [-13,9]){b(x,-13,4,3,"#ffcf42");b(x,-10,4,2,"#fa3729");}
    g.save();g.translate(Math.round(lean*3),0);
    for(const [x,y,w,h,col] of [[-11,-32,22,15,ink],[-8,-35,16,20,ink],[-6,-36,12,2,ink],
      [-10,-31,20,11,c],[-7,-34,14,17,c],[-8,-28,16,9,c],[-10,-22,20,3,"#37184480"],
      [-2,-34,4,16,white],[-7,-31,4,2,"#ffffffad"],[-8,-29,2,2,white],
      [-8,-18,16,2,ink]])b(x,y,w,h,col);
    g.restore();
  }
  function renderer(canvas,r,textures){
    const g=canvas.getContext("2d");
    const ground=document.createElement("canvas");
    ground.width=240;ground.height=138;
    const floor=ground.getContext("2d"),image=floor.createImageData(240,138),pixels=new Uint32Array(image.data.buffer);
    const t=r.track,theme=sky[t.index],h=54,f=113;
    const gradient=g.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,theme[0]);gradient.addColorStop(1,theme[1]);
    const hills=Array.from({length:26},(_,i)=>[i*39,10+Math.round(13*(1+Math.sin(i*8))),i%2]);
    const props=[];
    for(let d=10;d<t.length;d+=20){
      for(const side of [-1,1])props.push({...t.at(d,side*14),d,side});
    }
    function mini(){
      rect(g,188,27,48,48,"#171433ac");
      const mark=(p,s,c)=>rect(g,190+p.x*.17-s/2,29+p.y*.17-s/2,s,s,c);
      for(let i=0;i<t.path.length;i+=3)mark(t.path[i],3,"#c5d0e9");
      mark(t.at(0),4,ink);
      r.bots.forEach(b=>mark(t.at(b.d),3,drivers[b.id][1]));
      mark(t.at(r.d),5,ink);mark(t.at(r.d),3,"#ffef40");
    }
    return (wait,paused,keys)=>{
      g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=false;
      const p=t.at(r.d,r.lane),ahead=t.at(r.d+7);
      const yaw=p.angle+.28*Math.sin(ahead.angle-p.angle);
      const cx=Math.cos(yaw),cy=Math.sin(yaw);
      const x=p.x-5.8*cx,y=p.y-5.8*cy;
      const frame=Math.floor(r.d*2);
      g.fillStyle=gradient;g.fillRect(0,0,240,h);
      for(const [u,v,i] of hills){
        const a=Math.round(wrap(u-yaw*160,1000))-40;
        for(let k=0;k<v;k+=2){
          const w=Math.round(Math.sqrt(1-(k/v)**2)*42);
          rect(g,a-w,h-k-2,w*2,2,theme[2+i]);
        }
      }
      for(let i=0;i<13;i++){
        const a=wrap(i*79-yaw*160,1000)-32,b=24+i%3*6;
        rect(g,a,b,26,4,white);rect(g,a+6,b-4,13,5,white);rect(g,a+10,b-6,6,3,white);
      }
      const tex=textures.bridge && cx>.75 && Math.abs(p.y-176)<18 ? textures.bridge : textures.base;
      let k=0;
      for(let j=0;j<138;j++){
        const depth=550/(j+4),scale=depth/f;
        let u=(x+cx*depth+120*cy*scale)*4,v=(y+cy*depth-120*cx*scale)*4;
        for(let i=0;i<240;i++,u-=cy*scale*4,v+=cx*scale*4){
          pixels[k++]=u<0||v<0||u>=1024||v>=1024?0xff48a864:tex[(v|0)*1024+(u|0)];
        }
      }
      floor.putImageData(image,0,0);
      g.drawImage(ground,0,h);
      const objects=[];
      function project(pos,draw){
        const dx=pos.x-x,dy=pos.y-y,z=dx*cx+dy*cy;
        if(z<3.9||z>107)return;
        const sx=120+f*(dy*cx-dx*cy)/z;
        if(sx<-64||sx>304)return;
        objects.push({z,sx,draw});
      }
      for(const b of props){
        if(wrap(b.d-r.d+8,t.length)>99)continue;
        project(b,()=>{
          rect(g,-2,-18,4,18,ink);rect(g,-1,-18,2,17,white);
          rect(g,-7,-25,14,12,ink);rect(g,-6,-24,12,10,"#ffcd33");
          for(let i=-3;i<=3;i++)rect(g,b.side*(Math.abs(i)-2),i-19,3,1,ink);
        });
      }
      for(const b of r.boxes){
        if(b.lap===r.lap-1 && b.d<r.d%t.length && r.d%t.length-b.d<10)continue;
        if(wrap(b.d-r.d+8,t.length)>94)continue;
        project(t.at(b.d,b.lane),()=>{
          g.translate(0,Math.sin(r.clock*6)*2);
          rect(g,-9,-21,18,18,ink);rect(g,-8,-20,16,16,"#0dc8f1");
          rect(g,-7,-19,14,3,"#7bfaff");text(g,"?",0,-7,14,"center",white);
        });
      }
      for(const b of r.bots){
        if(wrap(b.d-r.d+8,t.length)>97)continue;
        project(t.at(b.d,b.lane),()=>kart(g,b.id,0,false,frame));
      }
      if(wrap(8-r.d,t.length)<98){
        project(t.at(0),()=>{
          for(const a of [-186,178])rect(g,a,-106,8,106,ink);
          for(let i=-12;i<12;i++)for(let j=0;j<2;j++)rect(g,i*16,-118+j*14,16,14,(i+j)%2?ink:white);
        });
      }
      objects.sort((a,b)=>b.z-a.z);
      for(const o of objects){
        const s=5.8/o.z;
        g.save();g.translate(Math.round(o.sx),Math.round(h-4+550/o.z));g.scale(s,s);o.draw();g.restore();
      }
      if(r.boost)for(let i=0;i<12;i++){
        const a=wrap(frame+i*47,112);
        rect(g,i%2?16:220,67+a,2,12,white);
      }
      g.save();g.translate(120,145);kart(g,r.driver,(+!!keys.right-+!!keys.left),r.boost,frame);g.restore();
      mini();
      rect(g,4,4,232,19,"#1a1936e8");
      text(g,r.trial?"TRIAL":r.rank+["","st","nd","rd","th"][r.rank],10,18,13,"left","#ffde51");
      text(g,"LAP "+r.lap+"/3",114,17,10,"center");text(g,time(r.clock),231,17,10,"right");
      rect(g,4,167,232,21,"#191831e8");
      text(g,Math.round(r.speed*2.7)+" km/h",10,181);
      rect(g,77,175,47,5,"#565772");rect(g,77,175,Math.floor(47*r.charge),5,r.charge>=.75?"#ffca32":"#56dffa");
      text(g,r.boost?"BOOST!":r.item?"UP: BOOST":r.speed<2?"A: GAS":"B: DRIFT",230,181,10,"right",r.item||r.boost?"#ffe653":white);
      if(wait>0||r.clock<.7||paused){
        rect(g,47,65,146,39,"#161730e8");
        text(g,paused?"PAUSED":wait>0?t.name:"GO!",120,81,13,"center","#ffe456");
        text(g,paused?"START resume  B quit":wait>0?String(Math.ceil(wait)):"Hold A",120,97,10,"center");
      }
    };
  }
  async function race(canvas,r,sfx){
    const draw=renderer(canvas,r,await texture(r.track.id));
    const keys={},bind={arrowleft:"left",arrowright:"right",arrowup:"use",arrowdown:"brake",z:"a",x:"b",
      a:"left",d:"right",w:"use",s:"brake",start:"pause",enter:"pause",m:"pause",escape:"pause"};
    let paused=false,quit=false,count=3;
    function key(e){
      const action=bind[e.key.toLowerCase()];
      e.stopImmediatePropagation();e.preventDefault();
      if(!action||e.repeat)return;
      const down=e.type==="keydown";
      if(down && action==="pause")paused=!paused;
      else if(paused && down && action==="b")quit=true;
      else keys[action]=down;
    }
    const blur=()=>{paused=true;for(const k in keys)keys[k]=false;};
    canvas.classList.remove("hidden");canvas.dataset.kart=r.track.id;
    window.addEventListener("keydown",key,true);window.addEventListener("keyup",key,true);
    window.addEventListener("blur",blur);
    try {
      let last=performance.now(),acc=0;
      while(!quit&&!r.done){
        const now=await new Promise(requestAnimationFrame);
        const dt=Math.min(.1,(now-last)/1000);last=now;
        if(!paused){
          if(count>0){
            const old=Math.ceil(count);
            count-=dt;
            if(old!==Math.ceil(count))sfx(count>0?"se_select":"se_pin");
          } else {
            acc+=dt;
            const boost=r.boost,item=r.item,lap=r.lap;
            while(acc>=1/60){ Kart.tick(r,keys,1/60);acc-=1/60;keys.use=false; }
            if(r.boost>boost)sfx("se_warp_in");
            if(r.item&&!item||r.lap!==lap)sfx("se_select");
          }
        }
        draw(count,paused,keys);
      }
      return r.done;
    } finally {
      window.removeEventListener("keydown",key,true);window.removeEventListener("keyup",key,true);
      window.removeEventListener("blur",blur);
      canvas.getContext("2d").resetTransform();
      canvas.classList.add("hidden");delete canvas.dataset.kart;
    }
  }
  async function event(name,player,{say,choose,confirm,warp,sfx,canvas}){
    const flags=player.flags;
    const best=i=>flags["kartTime"+i];
    const record=i=>best(i)?time(best(i)):"--:--.--";
    if(name==="Gate"){
      if(await confirm("Enter the Mushroom Kingdom?"))await warp(Kart.spawn);
      return;
    }
    if(name==="Exit"){
      if(await confirm("Return to the Realm Hub?"))await warp({...TIME_MACHINE.hub,x:11,y:15,facing:"up"});
      return;
    }
    if(name==="Records")return say(["Crown Cup wins: "+(flags.kartWins||0)+"\nBest score: "+(flags.kartScore||0)+"/36",
      ...routes.map(([n],i)=>n+"\nTime Trial: "+record(i))]);
    const trial=name==="Trial";
    const choice=await choose(trial?"Time Trial":"Crown Cup • 4 races",0,0,["Race","How to drive","Leave"]);
    if(choice===1)return say(["Hold A to accelerate. Steer left and right. Down brakes. The kart follows the course, but turns push you wide.",
      "Hold B while steering. When the meter turns gold, release B for a boost.",
      "Pick up blue boxes. Press Up to boost in the Cup. Trial boosts are automatic.",
      "Three laps per race. The Cup awards 9, 6, 3 or 1 points. START pauses, then B quits."]);
    if(choice!==0)return;
    const first=trial?await choose("Choose a course",0,0,routes.map(t=>t[0])):0;
    if(first<0)return;
    const driver=await choose("Choose your kart",0,0,["Ruby • Balanced","Azure • Speed","Mint • Handling","Honey • Sport"]);
    if(driver<0)return;
    await say("Hold A for gas. Steer with Left and Right. B drifts, Down brakes. START pauses."+(trial?"":" Up uses a boost."));
    const score=drivers.map(()=>0);
    for(let i=first;i<routes.length;i++){
      Screen.say("");Screen.clearMenu();
      const r=Kart.start(i,driver,trial);
      if(!await race(canvas,r,sfx))return;
      if(trial){
        const won=!best(i)||r.clock<best(i);
        if(won)flags["kartTime"+i]=r.clock;
        return say([r.track.name+"  "+time(r.clock),won?"New Time Trial record!":"Best: "+record(i)]);
      }
      const order=[...r.bots,{id:driver,d:r.d}].sort((a,b)=>b.d-a.d);
      order.forEach(({id},place)=>score[id]+=[9,6,3,1][place]);
      await say([r.track.name+" • Place "+r.rank+"/4\n"+time(r.clock),
        drivers.map(([n],j)=>n+" "+score[j]).join("  ")]);
    }
    const won=score[driver]===Math.max(...score);
    if(won)flags.kartWins=(flags.kartWins||0)+1;
    flags.kartScore=Math.max(flags.kartScore||0,score[driver]);
    await say(won?"You won the Crown Cup!":"Cup complete! You scored "+score[driver]+" points.");
  }
  return {gate,event};
})();
