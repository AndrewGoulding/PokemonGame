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
  const driverName=(player,id)=>id===8?player.name:drivers[id][0];
  async function garage(player){
    const [sheet]=await Promise.all([kartImage("drivers.png"),RacePortraits.ready]);
    const model=KartModel.create(RacePortraits.rider(player));
    function kart(g,id,lean,boost,frame,front=false,spin=0,suspended=false){
      g.save();
      if(!suspended){g.fillStyle="#26203480";g.beginPath();g.ellipse(0,0,19,4,0,0,7);g.fill();}
      if(lean<0&&id<8)g.scale(-1,1);
      if(id<8){
        const pose=spin?Math.round(24*Math.acos(Math.cos(spin))/Math.PI):
          front?24:lean?Math.ceil(Math.abs(lean)*2):0;
        g.drawImage(sheet,pose*64,id*64,64,64,-32,-52,64,64);
      }else{
        const angle=spin||((front?Math.PI:0)-lean*Math.PI/8);
        g.drawImage(model(angle),-32,-52);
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
      text(g,driverName(player,id),176,96,10,"center");
      surface.px.set(g.getImageData(0,0,c.width,c.height).data);
    }
    return {kart,preview,sheet};
  }
  // AMKE OBJ positions relative to the kart's ground line. Keep the
  // checkpoint simulation independent of screen height and frame rate.
  function rescuePose(r){
    const a=r.rescue;
    if(!a){
      if(!r.released)return null;
      const age=r.frames-r.released.frame;
      if(age>23)return null;
      const t=Math.max(0,age-2);
      return {lift:0,cloud:age<=20?72-Math.floor(t*t/4):null,departure:age};
    }
    const {age,gap,tile,start}=a;
    if(gap){
      // The kart drops for 15 ticks, disappears, then re-enters from
      // above. The camera only follows part of the 48-unit descent.
      if(age<17)return {lift:-Math.round(2.5*Math.max(0,age-2)),falling:true};
      if(!a.lower)return {hidden:true};
      const altitude=r.air/128,lift=altitude+Math.max(0,altitude-22);
      return {lift,cloud:72-lift,hidden:altitude>81};
    }
    const water=tile===0x22,lava=tile===0x24;
    const lift=Math.max(0,Math.ceil(r.air/128)-1);
    const hidden=(water||lava)&&age>=2&&age<start-28;
    let cloud=72-lift;
    if(water&&age<147){
      // Long water pickup: pause above the splash before lowering the hook.
      const remaining=Math.max(0,126-age);
      cloud=33-Math.round(remaining*remaining/25);
    }else if(!a.lower&&age<start-39)cloud=72-2*(start-39-age);
    return {lift,hidden,cloud,waiting:age<start-28,lava,
      splash:hidden&&age<29?Math.floor((age-2)/9):null,
      drip:!hidden&&age>=start-28&&(water||lava)};
  }
  function pickup(g,r,pose,sheet){
    const {cloud,waiting,splash,lava,drip}=pose;
    if(splash!=null)g.drawImage(sheet,splash*16,lava?48:32,16,16,105,122,32,32);
    if(cloud!=null&&cloud>-32){
      g.drawImage(sheet,waiting?32:0,0,32,32,112,cloud,32,32);
      const end=cloud+41+(waiting?Math.min(26,Math.max(0,r.rescue.age-125)):0);
      rect(g,120,cloud-11,1,end-cloud+1,"#fff");
      g.save();g.translate(117,end+5);g.scale(1,-1);
      g.drawImage(sheet,96,0,8,16,0,0,8,16);g.restore();
    }
    if(drip){
      const t=r.rescue.age%12;
      g.drawImage(sheet,lava?72:64,32,8,8,116+(r.rescue.age%24<12?4:-4),
        Math.round(137-pose.lift+t*t/5),8,8);
    }
  }
  function lostCoins(g,departure,coins,sheet){
    for(let i=0;i<coins;i++){
      const t=departure-4-2*i;
      if(t<0||t>17)continue;
      const w=t<2||t>=13?16:8,x=w===16?80:t>=6&&t<9?104:96;
      g.drawImage(sheet,x,32,w,16,120-w/2,130-2*t-Math.floor(t*(t-1)/4),w,16);
    }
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
      for(const c of r.money)if(!c.taken)project(c,()=>{
        rect(g,-5,-14,10,13,"#a45d13");rect(g,-4,-14,8,11,"#ffd528");rect(g,-2,-13,2,8,white);
      });
      for(const shot of r.shots)project(shot,()=>{
        if(shot.z)g.translate(0,-shot.z/128);
        const phase=Math.floor((shot.age||0)/8)%6;
        const tile=shot.kind===5?18:6*(shot.kind>>1)+phase;
        g.drawImage(textures.drivers,tile*16,512,16,16,-8,shot.kind===4&&phase%5?-14:-13,16,16);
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
          if(b.rescue){
            const pose=rescuePose(b);
            g.save();g.translate(-120,-145);
            pickup(g,b,pose,textures.rescue);
            g.restore();
            if(pose.hidden)return;
            g.translate(0,-pose.lift);
            kart(g,b.id,0,0,frame,Math.cos(b.angle-yaw)<0,0,true);
            return;
          }
          if(b.swimming){
            g.beginPath();g.rect(-42,-80,84,80);g.clip();
            g.translate(0,10);
          }
          effects(b);
          const route=t.lines[b.line],ahead=route.at(b.d*route.length/t.length+10);
          const turn=Math.sin(ahead.angle-b.angle);
          const spin=b.crash?b.angle-yaw+b.crashAngle*Math.PI/32768:0;
          kart(g,b.id,spin?Math.sin(spin):Math.abs(turn)>.08?Math.sign(turn)*.5:0,
            b.boost,frame,Math.cos(b.angle-yaw)<0,spin);
        });
      }
      if(wrap(8-r.d,t.length)<98){
        project({x:t.at(0).x,y:t.raw.finish},()=>{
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
        if(k.crushed)g.scale(1.15,.35);
        else if(k.caught&&k.hit<58)g.globalAlpha=0;
        else if(k.hit&&!k.crash)g.rotate(.24*Math.sin(k.hit*.55));
        if(k.air)g.translate(0,-Math.min(42,k.air/128));
      }
      const spin=(r.crashAngle||r.spinAngle||0)*Math.PI/32768;
      const lean=spin?Math.sin(spin):+!!keys.right-+!!keys.left;
      const pose=rescuePose(r);
      // The hook passes behind the driver. Coins pass in front on release.
      if(pose)pickup(g,r,pose,textures.rescue);
      if(!pose?.hidden){
        g.save();
        if(r.rescue&&!pose.falling&&pose.lift<46){
          g.fillStyle="#211931a8";g.beginPath();g.ellipse(120,145,16,3,0,0,7);g.fill();
        }
        g.translate(120,145-(pose?.lift||0));
        if(!r.rescue)effects(r);
        else if(pose.lava&&!pose.waiting)g.filter="brightness(38%)";
        kart(g,r.driver,r.rescue?0:lean,r.boost,frame,Math.cos(spin)<0,spin,!!r.rescue);
        g.restore();
      }
      if(pose?.departure!=null)lostCoins(g,pose.departure,r.released.coins,textures.rescue);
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
          g.drawImage(textures.drivers,(item>>1)*96,512,16,16,8,8,24,24);
        }else if(item===5){
          g.drawImage(textures.drivers,288,512,16,16,8,8,24,24);
        }else if(item===7){
          rect(g,15,20,10,8,"#ffdd99");rect(g,11,14,18,8,"#f53136");rect(g,14,11,12,4,"#f53136");
          for(const x of [12,18,24])rect(g,x,15,4,5,white);
          for(const x of [17,21])rect(g,x,23,1,3,ink);
        }else text(g,({10:"★",11:"👻",12:"ϟ"})[item]||"?",20,27,18,"center","#ffdf45");
        if(!r.wait&&r.uses>1)text(g,"×"+r.uses,32,34,10,"right");
        const label=Kart.names[item]?.replace(/^3 /,"").toUpperCase();
        if(label)letters(label,38,25);
      }
      if(r.charge>0){
        rect(g,103,174,34,5,ink);rect(g,103,174,Math.floor(34*r.charge),5,r.charged?"#ffca32":"#56dffa");
      }
      if(paused&&!r.trial){
        rect(g,47,105,146,16,"#161730e8");
        text(g,"Cup coins +"+(Math.min(r.priorCoins+r.coins,r.walletSpace)),120,117,10,"center","#ffe456");
      }
      if(wait>0||r.clock<.7||paused){
        rect(g,47,65,146,39,"#161730e8");
        text(g,confirming?(r.trial?"Quit trial?":"Quit cup?"):paused?"PAUSED":wait>0?t.name:"GO!",120,81,13,"center","#ffe456");
        text(g,confirming?"A Yes     B No":paused?"START resume  B quit":wait>0?String(Math.ceil(wait)):r.rocket?"Rocket start!":r.burnout?"Overheated!":"Hold A",120,97,10,"center");
      }
    };
  }
  // Advance to each input boundary before changing the held buttons.
  // A slow display may need several simulation steps between draws.
  function raceClock(r,sfx,start){
    const keys={},bind={arrowleft:"left",arrowright:"right",arrowup:"use",c:"throwForward",arrowdown:"brake",z:"a",x:"b",
      r:"reset",select:"reset",backspace:"reset",a:"left",d:"right",w:"use",s:"brake",start:"pause",enter:"pause",m:"pause",escape:"pause"};
    let paused=false,confirming=false,quit=false,count=Kart.gridFrames;
    let last=start,acc=0;
    function advance(now){
      if(now<=last||quit||r.done)return;
      const dt=Math.min(.1,(now-last)/1000);
      last=now;
      if(paused)return;
      acc+=dt;
      const boost=r.boost,item=r.item,lap=r.lap;
      while(!r.done&&acc>=1/Kart.hz){
        if(count>0){
          Kart.countdown(r,keys);
          if(--count%60===0)sfx(count?"se_select":"se_pin");
        }else Kart.tick(r,keys);
        acc-=1/Kart.hz;
        keys.use=keys.reset=false;
      }
      if(r.boost>boost)sfx("se_warp_in");
      if((r.item!==null&&item===null)||r.lap!==lap)sfx("se_select");
    }
    function key(e){
      const action=bind[e.key.toLowerCase()];
      e.stopImmediatePropagation();e.preventDefault();
      if(!action||e.repeat)return;
      advance(e.timeStamp);
      const down=e.type==="keydown";
      // A short tap may start and end between two simulation ticks.
      // Consume one-shot actions on the tick, not on key release.
      if(action==="use")keys.holdItem=down&&!paused;
      if(!down){
        if(action!=="use"&&action!=="reset")keys[action]=false;
        return;
      }
      if(confirming){
        if(action==="a")quit=true;
        if(action==="b"||action==="pause")confirming=false;
      }else if(action==="pause"){
        paused=!paused;
        keys.use=keys.reset=false;
      }
      else if(paused && action==="b")confirming=true;
      else if(!paused)keys[action]=true;
    }
    function blur(e){
      advance(e.timeStamp);
      paused=true;
      for(const k in keys)keys[k]=false;
    }
    return {advance,key,blur,get quit(){return quit;},render(draw){draw(count/60,paused,keys,confirming);}};
  }
  async function race(canvas,r,sfx,kart,textures){
    const draw=renderer(canvas,r,textures,kart);
    const clock=raceClock(r,sfx,performance.now());
    const {key,blur}=clock;
    canvas.classList.remove("hidden");canvas.dataset.kart=r.track.id;
    window.addEventListener("keydown",key,true);window.addEventListener("keyup",key,true);
    window.addEventListener("blur",blur);
    try {
      while(!clock.quit&&!r.done){
        clock.advance(await new Promise(requestAnimationFrame));
        clock.render(draw);
      }
      return r.done;
    } finally {
      window.removeEventListener("keydown",key,true);window.removeEventListener("keyup",key,true);
      window.removeEventListener("blur",blur);
      canvas.getContext("2d").resetTransform();
      canvas.classList.add("hidden");delete canvas.dataset.kart;
    }
  }
  // The order in Kart.cups is also the save key order. Crown predates
  // the cartridge cups and retains the unsuffixed wins and score keys.
  function cupMenu(art,surface,cup,course){
    const c=surface.canvas(),g=c.getContext("2d");
    const series=Math.floor(cup/5),slot=cup%5,crown=series===2;
    const {indices}=Kart.cups[cup];
    const color=["#67dc82","#ff9769","#f9dd57","#71ccff","#eb84f1"][crown?2:slot];
    g.imageSmoothingEnabled=false;
    rect(g,0,0,240,192,color);
    for(let y=0;y<192;y+=32)for(let x=0;x<240;x+=64)
      g.drawImage(art,192,384,64,32,x,y,64,32);
    g.drawImage(art,160,course==null?0:16,160,16,4,6,160,16);
    for(let j=0;j<2;j++)for(let i=0;i<12;i++)
      if((i+j)%2)rect(g,168+i*6,8+j*6,6,6,"#ffffffac");

    // Follow the diagonal selector, keeping the highlighted name
    // on the inside of the screen even for Star and Special.
    if(crown){
      rect(g,9,77,107,33,ink);
      text(g,"CROWN CUP",62,98,14,"center","#ffdf41");
    }else{
      for(let i=0;i<5;i++){
        const x=[18,31,43,83,99][i],y=45+i*23;
        if(i===slot){
          g.fillStyle=ink;g.beginPath();g.arc(x,y,17,0,Math.PI*2);g.fill();
          g.drawImage(art,i*32,0,32,32,x-16,y-16,32,32);
          g.drawImage(art,i*64,32,64,16,i<3?x+18:x-82,y-8,64,16);
        }else g.drawImage(art,i*32,0,32,32,x-12,y-12,24,24);
      }
    }
    rect(g,4,154,117,16,ink);
    text(g,["< Super Circuit >","< SNES Extra >","< Bonus >"][series],62,166,10,"center",white);

    rect(g,126,28,112,142,ink);
    rect(g,128,30,108,138,"#ffffffb0");
    const id=Number(routes[indices[course??0]][1]);
    if(id>=24){
      const n=id-24;
      g.drawImage(art,n%4*80,64+Math.floor(n/4)*64,80,64,142,34,80,64);
    }else{
      // Extra tracks share their lightweight route guides with the HUD.
      const line=routes[indices[course??0]][2];
      rect(g,142,34,80,64,ink);
      g.save();g.translate(153,37);g.scale(58/256,58/256);
      g.beginPath();
      for(const [x,y] of line)g.lineTo(x,y);
      g.closePath();g.lineJoin="round";g.lineWidth=9;g.strokeStyle="#84e4f9";g.stroke();
      rect(g,line[0][0]-8,line[0][1]-8,16,16,"#ffcd33");
      g.restore();
    }
    indices.forEach((index,i)=>{
      const id=Number(routes[index][1]),y=101+i*16;
      if(course===i)rect(g,129,y,106,16,ink);
      g.drawImage(art,id<20?96:0,384+16*(id<20?id:id-24),96,16,134,y,96,16);
    });
    rect(g,0,175,240,17,ink);
    text(g,course==null?"↑↓ Cup   ←→ Series":"↑↓ Course",6,187,9,"left",white);
    text(g,"A OK  B Back",234,187,9,"right","#ffdf41");
    surface.px.set(g.getImageData(0,0,c.width,c.height).data);
  }
  async function event(name,player,{say,choose,confirm,warp,sfx,canvas}){
    const flags=player.flags;
    const best=i=>flags["kartTime"+i];
    const record=i=>best(i)?time(best(i)):"--:--.--";
    if(name==="Gate" || name==="Exit"){
      const leaving=name==="Exit";
      if(!await confirm(leaving?"Return to the World 1 map?":"Enter the Mushroom Kingdom?")) return;
      const target=await KingdomScreen.open(canvas,player,leaving,sfx);
      if(target==="kart") await warp(Kart.spawn);
      else if(leaving) await warp({...TIME_MACHINE.hub,x:11,y:15,facing:"up"});
      return;
    }
    const trial=name==="Trial";
    if(name!=="Records"){
      const choice=await choose((trial?"Time Trial":"Grand Prix")+"   Coins "+player.realms.kingdomCoins,0,0,["Race","How to drive","Leave"]);
      if(choice===1)return say(["Hold A to accelerate. Steer left and right. Down brakes. Select or R recovers.",
        "For a rocket start, hold A about a third of a second before GO. Too early can overheat the engine.",
        "Hold B through a fast turn. When the meter turns gold, center the steering. Keep holding B to straighten faster for a boost.",
        "Press Up to stop the roulette, then Up again to use the item. Trials start with three mushrooms. Coins raise top speed.",
        "Three laps per race. The top four earn 9, 6, 3 or 1 points. START pauses, then B asks to quit.",
        "Keep the Coins shown at each finish. Quitting adds the current balance to previous finishes."]);
      if(choice!==0)return;
    }
    let art;
    try{art=await kartImage("cups.png");}
    catch(error){
      console.error(error);
      return say("Could not load the cup artwork. Check the kart files and try again.");
    }
    let cup=0,pick=0;
    for(;;){
      cup=await choose(null,0,0,Kart.cups.map(c=>c.name+" Cup"),{
        fullHeight:true,cursor:cup,
        navigate:(row,key)=>{
          if(key==="up"||key==="down")return wrap(row+(key==="up"?-1:1),Kart.cups.length);
          const page=wrap(Math.floor(row/5)+(key==="left"?-1:1),3);
          return page===2?10:page*5+row%5;
        },
        render:(surface,row)=>cupMenu(art,surface,row)
      });
      if(cup<0)return;
      if(!trial)break;
      pick=await choose(null,0,0,Kart.cups[cup].indices.map(i=>routes[i][0]),{
        fullHeight:true,horizontal:true,render:(surface,row)=>cupMenu(art,surface,cup,row)
      });
      if(pick>=0)break;
    }
    const {name:title,indices}=Kart.cups[cup];
    const suffix=cup===10?"":String(cup+1);
    const wins="kartWins"+suffix,high="kartScore"+suffix;
    if(name==="Records")return say([title+" Cup wins: "+(flags[wins]||0)+"\nBest score: "+(flags[high]||0)+"/36",
      ...indices.map(i=>routes[i][0]+"\nTime Trial: "+record(i))]);
    const engine=trial?Kart.trialEngine:await choose("Engine class",0,0,["50cc","100cc","150cc"]);
    if(engine<0)return;
    let garageArt;
    try{garageArt=await garage(player);}
    catch(error){
      console.error(error);
      return say("Could not load the driver artwork. Check the kart files and try again.");
    }
    const {kart,preview}=garageArt;
    const roster=[8,0,1,2,3,4,5,6,7];
    const row=await choose("Choose your driver",0,0,roster.map(id=>driverName(player,id)),{
      shown:6,horizontal:true,under:(surface,i)=>preview(surface,roster[i])
    });
    if(row<0)return;
    const driver=roster[row];
    await say("Hold A for gas. Steer with Left and Right. B hops / drifts. Down brakes. Hold Up to trail an item and release to use. Hold Down to fire back or C to throw a banana forward. R recovers. START pauses.");
    const score=drivers.map(()=>0);
    let priorCoins=0,lastRace;
    for(const i of trial?[indices[pick]]:indices){
      Screen.say("");Screen.clearMenu();
      const r=Kart.start(i,driver,trial,engine,undefined,score,trial?0:indices.indexOf(i));
      let textures;
      try{textures=await texture(r.track);[textures.hud,textures.rescue]=await Promise.all([kartImage("hud.png"),kartImage("rescue.png")]);}
      catch(error){
        console.error(error);
        if(lastRace)Kart.collect(lastRace,player.realms);
        return say("Could not load "+r.track.name+". Check the kart files and try again.");
      }
      r.priorCoins=priorCoins;
      r.walletSpace=Player.MAX_REALM_BALANCE-player.realms.kingdomCoins;
      textures.drivers=garageArt.sheet;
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
      const order=Kart.standings(r);
      order.forEach(({id},place)=>score[id]+=Kart.points[place]);
      const podium=order.map(b=>b.id).sort((a,b)=>score[b]-score[a]);
      await say([r.track.name+" • Place "+r.rank+"/8\n"+time(r.clock)+"   Coins +"+r.coins,
        "Cup leader: "+driverName(player,podium[0])+" "+score[podium[0]]+" pts\nYour score: "+score[driver]+" pts"]);
    }
    const banked=Kart.collect(lastRace,player.realms);
    const won=score[driver]===Math.max(...score);
    if(won)flags[wins]=(flags[wins]||0)+1;
    flags[high]=Math.max(flags[high]||0,score[driver]);
    const result=won?"You won the "+title+" Cup!":"Cup complete! You scored "+score[driver]+" points.";
    await say(result+"\nCup coins +"+banked);
  }
  return {gate,event,raceClock,rescuePose};
})();
