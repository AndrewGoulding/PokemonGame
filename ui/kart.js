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
  // Both the menu surface and the perspective renderer read pixels back.
  // Local files and cross-origin images cannot safely be drawn into either.
  async function kartImage(name){
    const path="assets/kart/"+name, url=new URL(path,document.baseURI);
    const img=new Image();
    if(url.protocol==="file:"||url.origin!==location.origin){
      img.src=await new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src=new URL(path+".js",location.href).href;
        script.onload=()=>{
          script.remove();
          if(script.image)resolve(script.image);
          else reject(Error("Invalid kart image: "+name));
        };
        script.onerror=()=>{script.remove();reject(Error("Missing kart image: "+name));};
        document.head.append(script);
      });
    }else img.src=url.href;
    await img.decode();
    return img;
  }
  async function texture({id,size}) {
    const img=await kartImage("track_"+id+"_"+size+"x"+size+".png");
    const layer=document.createElement("canvas");
    layer.width=layer.height=size;
    const g=layer.getContext("2d");
    g.drawImage(img,0,0);
    const base=new Uint32Array(g.getImageData(0,0,size,size).data.buffer);
    // The texture at the Mario Circuit crossing shows the lower road.
    // Lay the upper deck over the horizontal span.
    if(id==="04"){
      for(let x=512;x<668;x+=8){
        rect(g,x,664,8,80,"#704443");
        rect(g,x,666,7,76,"#d68e58");
        rect(g,x,666,2,76,"#ffe19e");
        for(const y of [664,740])rect(g,x,y,8,4,x%16?"#fff8cc":"#ef3438");
      }
      return {base,bridge:new Uint32Array(g.getImageData(0,0,size,size).data.buffer)};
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
  async function garage(player){
    const [sheet]=await Promise.all([kartImage("drivers.png"),RacePortraits.ready]);
    const rider=RacePortraits.rider(player);
    function kart(g,id,lean,boost,frame,front=false){
      g.save();
      g.fillStyle="#26203480";g.beginPath();g.ellipse(0,0,19,4,0,0,7);g.fill();
      if(lean<0&&id<8)g.scale(-1,1);
      if(id<8){
        const pose=front?3:lean?Math.ceil(Math.abs(lean)*2):0;
        g.drawImage(sheet,pose*64,id*64,64,64,-32,-52,64,64);
      }else{
        // Seat the clothed directional pose behind the engine and rear wheels.
        const {width,height,back,face,color}=rider;
        g.drawImage(front?face:back,-width/2+lean*2,-height-8,width,height);
        for(const x of [-17,10]){
          rect(g,x,-12,8,13,ink);
          for(let y=-11+frame%3;y<0;y+=3)rect(g,x+1,y,6,1,"#55506c");
        }
        rect(g,-13,-11,26,10,ink);rect(g,-12,-10,24,6,color);
        rect(g,-7,-10,14,7,ink);
        for(let y=-9;y<-3;y+=2)rect(g,-6,y,12,1,"#adbed3");
        for(const x of [-11,8])rect(g,x,-9,3,3,"#ffcf42");
      }
      if(boost)for(const x of [-8,8]){
        rect(g,x-3,-2,6,6+frame%5,"#ff681f");
        rect(g,x-2,-3,4,6,"#ffeb56");
      }
      g.restore();
    }
    function preview(surface,id){
      const c=surface.canvas(),g=c.getContext("2d");
      g.imageSmoothingEnabled=false;
      rect(g,121,9,110,96,ink);rect(g,123,11,106,92,"#28528b");
      rect(g,123,71,106,32,"#16335c");
      g.save();g.translate(176,80);g.scale(1.5,1.5);
      kart(g,id,0,false,0,true);g.restore();
      text(g,id===8?"My Racer":drivers[id][0],176,96,10,"center");
      surface.px.set(g.getImageData(0,0,c.width,c.height).data);
    }
    return {kart,preview};
  }
  function renderer(canvas,r,textures,kart){
    const g=canvas.getContext("2d");
    const ground=document.createElement("canvas");
    ground.width=240;ground.height=138;
    const floor=ground.getContext("2d"),image=floor.createImageData(240,138),pixels=new Uint32Array(image.data.buffer);
    const t=r.track,theme=sky[t.index%sky.length],h=54,f=113;
    const gradient=g.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,theme[0]);gradient.addColorStop(1,theme[1]);
    const hills=Array.from({length:26},(_,i)=>[i*39,10+Math.round(13*(1+Math.sin(i*8))),i%2]);
    function obstacle(b){
      const type=b.type;
      if(type==="tree"){
        rect(g,-3,-20,6,20,"#81472e");
        rect(g,-12,-31,24,19,"#145238");rect(g,-9,-35,18,17,"#38a945");
        rect(g,-6,-32,8,5,"#94df4b");return;
      }
      if(type==="thwomp"||type==="boulder"){
        rect(g,-10,-3,20,3,"#281c3444");
      }
      g.translate(0,-Math.round(b.height));
      if(type==="star"){
        const color=b.live?"#ff5830":b.flash?white:"#ffdc38";
        for(const x of [-1,1]){
          rect(g,x*6-2,-18,5,15,color);
          rect(g,x*9-2,-15,4,5,color);
        }
        rect(g,-4,-23,8,18,color);rect(g,-9,-16,18,9,color);
        for(const x of [-4,2])rect(g,x,-14,2,6,ink);
        return;
      }
      if(type==="plant"){
        const size=[3,7,16,12,5][b.stage]||6;
        rect(g,-3,-size,6,size,"#208943");
        rect(g,-9,-size-8,18,10,ink);rect(g,-8,-size-7,16,8,"#ee3830");
        for(const x of [-6,2])rect(g,x,-size-6,3,3,white);
        rect(g,-7,-size,14,2,white);return;
      }
      if(type==="flier"||type==="fish"){
        const flap=b.leap?Math.floor(b.leap/5)%2:b.vx>0;
        for(const x of [-15,8])rect(g,x,flap?-16:-10,7,5,white);
      }
      if(type==="boulder"){
        const hot=b.stage==="impact";
        rect(g,-7,-17,14,17,ink);rect(g,-10,-14,20,11,ink);
        rect(g,-6,-15,12,14,"#8d3c29");rect(g,-8,-12,16,8,"#cb5532");
        rect(g,-5,-14,7,3,"#ffb14c");rect(g,1,-9,6,5,"#6c322f");
        if(hot)for(const x of [-14,9])rect(g,x,-5,5,4,"#ffcb58");
        return;
      }
      if(type==="bomb"){
        if(b.blast){
          rect(g,-15,-17,30,12,"#ff5628");rect(g,-7,-25,14,25,"#ffb328");
          rect(g,-9,-16,18,10,"#fff2a7");
        }else{
          rect(g,-4,-9,8,9,ink);rect(g,-2,-8,2,3,white);rect(g,0,-12,2,3,"#ff5628");
        }
        return;
      }
      if(type==="pipe"){
        rect(g,-7,-16,14,16,"#137032");rect(g,-9,-19,18,6,"#31bf45");
        rect(g,-5,-13,3,13,"#70de45");return;
      }
      const color=({flier:"#5a61cc",walker:"#4cbd56",lava:"#ff610c",fish:"#ff6352",plant:"#c42337",
        star:"#ffd539",penguin:"#365abb",pool:"#57beed",tent:"#c56b34",thwomp:"#90849e",snowman:white,boo:white,crab:"#f34432",mouse:"#5e5c9b",
        spark:"#ffdf28",cactus:"#24a540",block:"#e75127"})[type]||"#95604f";
      if(type==="crab")for(const x of [-14,9])rect(g,x,-15,6,7,color);
      rect(g,-9,-17,18,17,ink);rect(g,-8,-16,16,15,color);
      rect(g,-7,-15,14,2,"#ffffff77");
      for(const x of [-5,1]){rect(g,x,-12,4,6,white);rect(g,x+1,-10,2,4,ink);}
      rect(g,-4,-4,8,2,ink);
    }
    function mini(){
      rect(g,188,27,48,48,"#171433ac");
      const mark=(p,s,c)=>rect(g,190+p.x*176/t.size-s/2,29+p.y*176/t.size-s/2,s,s,c);
      for(let i=0;i<t.path.length;i+=3)mark(t.path[i],3,"#c5d0e9");
      mark(t.at(0),4,ink);
      r.bots.forEach(b=>mark(b,3,drivers[b.id][1]));
      mark(r,5,ink);mark(r,3,"#ffef40");
    }
    return (wait,paused,keys,confirming)=>{
      g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=false;
      const p=r,yaw=r.angle;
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
          pixels[k++]=u<0||v<0||u>=t.size||v>=t.size?tex[0]:tex[(v|0)*t.size+(u|0)];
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
      for(const b of r.hazards)if(!b.hidden)project(b,()=>obstacle(b));
      for(const c of r.money)if(!c.cool)project(c,()=>{
        rect(g,-5,-14,10,13,"#a45d13");rect(g,-4,-14,8,11,"#ffd528");rect(g,-2,-13,2,8,white);
      });
      for(const shot of r.shots)project(shot,()=>{
        if(shot.kind===5){
          rect(g,-2,-12,4,11,"#ffda20");rect(g,-7,-5,14,4,"#ffe630");return;
        }
        rect(g,-7,-5,14,5,white);
        rect(g,-6,-11,12,8,shot.kind===4?"#4f67ff":shot.kind>=2?"#ed4030":"#21c358");
        rect(g,-3,-10,4,2,white);
      });
      for(const b of r.boxes){
        if(b.cool)continue;
        project(b,()=>{
          g.translate(0,Math.sin(r.clock*6)*2);
          rect(g,-9,-21,18,18,ink);rect(g,-8,-20,16,16,"#0dc8f1");
          rect(g,-7,-19,14,3,"#7bfaff");text(g,"?",0,-7,14,"center",white);
        });
      }
      for(const b of r.bots){
        if(b.finish||wrap(b.d-r.d+8,t.length)>97)continue;
        project(b,()=>{
          effects(b);
          const route=t.lines[b.line],ahead=route.at(b.d*route.length/t.length+10);
          const turn=Math.sin(ahead.angle-b.angle);
          kart(g,b.id,Math.abs(turn)>.08?Math.sign(turn)*.5:0,b.boost,frame,Math.cos(b.angle-yaw)<0);
        });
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
      function effects(k){
        if(k.ghost||k.invulnerable&&r.frames%8<3)g.globalAlpha=.48;
        if(k.shrink)g.scale(.6,.6);
        if(k.star&&r.frames%6<3)rect(g,-22,-5,44,6,"#ffed3b");
        if(k.hit)g.rotate(.24*Math.sin(k.hit*.55));
        if(k.air)g.translate(0,-Math.min(42,k.air/128));
      }
      g.save();g.translate(120,145);effects(r);kart(g,r.driver,(+!!keys.right-+!!keys.left),r.boost,frame);g.restore();
      mini();
      // The supplied 080c5ef0 sheet has contiguous 8x8 letter tiles at 2..27.
      function letters(label,x,y,scale=1){
        for(const ch of label){
          const tile=ch.charCodeAt(0)-63;
          if(ch!==" ")g.drawImage(textures.hud,tile%16*8,(tile>>4)*8,8,8,x,y,8*scale,8*scale);
          x+=8*scale;
        }
      }
      // Each label stores its top three tiles followed by its bottom three.
      function hudLabel(source,x){
        g.drawImage(textures.hud,source,36,24,4,x,5,24,4);
        g.drawImage(textures.hud,source+24,32,24,8,x,9,24,8);
      }
      hudLabel(32,79);
      text(g,r.lap+"/3",106,17,12,"left","#fff075");
      hudLabel(80,149);
      text(g,time(r.clock),236,17,12,"right","#fff075");
      if(!r.trial){
        text(g,String(r.rank),6,181,36,"left","#ffda32");
        letters(["","ST","ND","RD"][r.rank]||"TH",31,170);
        rect(g,8,40,9,12,"#8a4719");rect(g,9,40,7,11,"#ffce23");rect(g,11,41,2,8,white);
        text(g,"×"+r.coins,20,51,12);
      }
      const item=r.wait?KART_ROM.icons[r.spin%KART_ROM.icons.length]:r.item;
      rect(g,5,5,30,30,ink);rect(g,6,6,28,28,white);rect(g,8,8,24,24,"#292453");
      if(item!=null){
        if(item<=4){
          rect(g,11,22,18,4,white);rect(g,13,14,14,9,item===4?"#5585ff":item>=2?"#ff4231":"#35ce55");
          rect(g,16,13,8,3,white);
        }else if(item===7){
          rect(g,15,20,10,8,"#ffdd99");rect(g,11,14,18,8,"#f53136");rect(g,14,11,12,4,"#f53136");
          for(const x of [12,18,24])rect(g,x,15,4,5,white);
          for(const x of [17,21])rect(g,x,23,1,3,ink);
        }else text(g,({5:"🍌",10:"★",11:"👻",12:"ϟ"})[item]||"?",20,27,18,"center","#ffdf45");
        if(!r.wait&&r.uses>1)text(g,"×"+r.uses,32,34,10,"right");
        const label=Kart.names[item]?.replace(/^3 /,"").toUpperCase();
        if(label)letters(label,38,25);
      }
      if(r.charge>0){
        rect(g,103,174,34,5,ink);rect(g,103,174,Math.floor(34*r.charge),5,r.charge>=.75?"#ffca32":"#56dffa");
      }
      if(paused&&!r.trial){
        rect(g,47,105,146,16,"#161730e8");
        text(g,"Cup coins +"+(Math.min(r.priorCoins+r.coins,r.walletSpace)),120,117,10,"center","#ffe456");
      }
      if(wait>0||r.clock<.7||paused){
        rect(g,47,65,146,39,"#161730e8");
        text(g,confirming?(r.trial?"Quit trial?":"Quit cup?"):paused?"PAUSED":wait>0?t.name:"GO!",120,81,13,"center","#ffe456");
        text(g,confirming?"A Yes     B No":paused?"START resume  B quit":wait>0?String(Math.ceil(wait)):"Hold A",120,97,10,"center");
      }
    };
  }
  async function race(canvas,r,sfx,kart,textures){
    const draw=renderer(canvas,r,textures,kart);
    const keys={},bind={arrowleft:"left",arrowright:"right",arrowup:"use",arrowdown:"brake",z:"a",x:"b",
      r:"reset",select:"reset",backspace:"reset",a:"left",d:"right",w:"use",s:"brake",start:"pause",enter:"pause",m:"pause",escape:"pause"};
    let paused=false,confirming=false,quit=false,count=3;
    function key(e){
      const action=bind[e.key.toLowerCase()];
      e.stopImmediatePropagation();e.preventDefault();
      if(!action||e.repeat)return;
      const down=e.type==="keydown";
      if(!down){keys[action]=false;return;}
      if(confirming){
        if(action==="a")quit=true;
        if(action==="b"||action==="pause")confirming=false;
      }else if(action==="pause")paused=!paused;
      else if(paused && action==="b")confirming=true;
      else if(!paused)keys[action]=true;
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
            while(acc>=1/Kart.hz){ Kart.tick(r,keys);acc-=1/Kart.hz;keys.use=keys.reset=false; }
            if(r.boost>boost)sfx("se_warp_in");
            if((r.item!==null&&item===null)||r.lap!==lap)sfx("se_select");
          }
        }
        draw(count,paused,keys,confirming);
      }
      return r.done;
    } finally {
      window.removeEventListener("keydown",key,true);window.removeEventListener("keyup",key,true);
      window.removeEventListener("blur",blur);
      canvas.getContext("2d").resetTransform();
      canvas.classList.add("hidden");delete canvas.dataset.kart;
    }
  }
  // The same guide drives the preview, race and HUD. Keep the forty
  // full-size textures unloaded until a race starts.
  function coursePreview(surface,index,x,y,side){
    const [,id,line]=routes[index];
    const scale=(side-6)/(+id>=24?512:256);
    const c=surface.canvas(),g=c.getContext("2d");
    rect(g,x,y,side,side,ink);
    g.translate(x+3,y+3);
    g.beginPath();
    for(const [a,b] of line)g.lineTo(a*scale,b*scale);
    g.closePath();
    g.lineJoin="round";
    g.lineWidth=side>60?3:2;
    g.strokeStyle="#84e4f9";
    g.stroke();
    rect(g,line[0][0]*scale-2,line[0][1]*scale-2,4,4,"#ffcd33");
    surface.px.set(g.getImageData(0,0,c.width,c.height).data);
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
    const trial=name==="Trial";
    if(name!=="Records"){
      const choice=await choose((trial?"Time Trial":"Grand Prix")+"   Coins "+player.realms.kingdomCoins,0,0,["Race","How to drive","Leave"]);
      if(choice===1)return say(["Hold A to accelerate. Steer left and right. Down brakes. Select or R recovers.",
        "Hold B while steering. When the meter turns gold, release B for a boost.",
        "Press Up to stop the roulette, then Up again to use the item. Trials start with three mushrooms. Coins raise top speed.",
        "Three laps per race. The top four earn 9, 6, 3 or 1 points. START pauses, then B asks to quit.",
        "Keep the Coins shown at each finish. Quitting adds the current balance to previous finishes."]);
      if(choice!==0)return;
    }
    const group=await choose("Choose a series",0,0,["Super Circuit","SNES Extra","Crown Cup"]);
    if(group<0)return;
    const series=Kart.cups.slice(group*5,group*5+5);
    const cup=group===2?0:await choose("Choose a cup",0,0,series.map(c=>c.name+" Cup"),{
      under:(surface,row)=>series[row].indices.forEach((index,j)=>
        coursePreview(surface,index,128+52*(j%2),6+52*Math.floor(j/2),50))
    });
    if(cup<0)return;
    const {name:title,indices}=series[cup];
    const suffix=group===2?"":String(group*5+cup+1);
    const wins="kartWins"+suffix,high="kartScore"+suffix;
    if(name==="Records")return say([title+" Cup wins: "+(flags[wins]||0)+"\nBest score: "+(flags[high]||0)+"/36",
      ...indices.map(i=>routes[i][0]+"\nTime Trial: "+record(i))]);
    const pick=trial?await choose("Choose a course",0,0,indices.map(i=>routes[i][0]),{
      under:(surface,row)=>coursePreview(surface,indices[row],132,8,98)
    }):0;
    if(pick<0)return;
    const engine=trial?1:await choose("Engine class",0,0,["50cc","100cc","150cc"]);
    if(engine<0)return;
    let garageArt;
    try{garageArt=await garage(player);}
    catch(error){
      console.error(error);
      return say("Could not load the driver artwork. Check the kart files and try again.");
    }
    const {kart,preview}=garageArt;
    const roster=[8,0,1,2,3,4,5,6,7];
    const row=await choose("Choose your driver",0,0,roster.map(id=>drivers[id][0]),{
      shown:6,horizontal:true,under:(surface,i)=>preview(surface,roster[i])
    });
    if(row<0)return;
    const driver=roster[row];
    await say("Hold A for gas. Steer with Left and Right. B hops / drifts. Down brakes. Up uses items. R recovers. START pauses.");
    const score=drivers.map(()=>0);
    let priorCoins=0,lastRace;
    for(const i of trial?[indices[pick]]:indices){
      Screen.say("");Screen.clearMenu();
      const r=Kart.start(i,driver,trial,engine,undefined,score);
      let textures;
      try{textures=await texture(r.track);textures.hud=await kartImage("hud.png");}
      catch(error){
        console.error(error);
        if(lastRace)Kart.collect(lastRace,player.realms);
        return say("Could not load "+r.track.name+". Check the kart files and try again.");
      }
      r.priorCoins=priorCoins;
      r.walletSpace=Player.MAX_MONEY-player.realms.kingdomCoins;
      const finished=await race(canvas,r,sfx,kart,textures);
      if(!finished){
        Kart.collect(r,player.realms);
        return;
      }
      if(trial){
        const won=!best(i)||r.clock<best(i);
        if(won)flags["kartTime"+i]=r.clock;
        return say([r.track.name+"  "+time(r.clock),won?"New Time Trial record!":"Best: "+record(i)]);
      }
      lastRace=r;
      priorCoins+=r.coins;
      const order=[...r.bots,{id:driver,d:r.d}].sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.d-a.d);
      order.forEach(({id},place)=>score[id]+=Kart.points[place]);
      const podium=order.map(b=>b.id).sort((a,b)=>score[b]-score[a]);
      await say([r.track.name+" • Place "+r.rank+"/8\n"+time(r.clock)+"   Coins +"+r.coins,
        "Cup leader: "+drivers[podium[0]][0]+" "+score[podium[0]]+" pts\nYour score: "+score[driver]+" pts"]);
    }
    const banked=Kart.collect(lastRace,player.realms);
    const won=score[driver]===Math.max(...score);
    if(won)flags[wins]=(flags[wins]||0)+1;
    flags[high]=Math.max(flags[high]||0,score[driver]);
    const result=won?"You won the "+title+" Cup!":"Cup complete! You scored "+score[driver]+" points.";
    await say(result+"\nCup coins +"+banked);
  }
  return {gate,event};
})();
