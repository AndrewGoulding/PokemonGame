(()=>{
  "use strict";
  const F=KamurochoNight.factories;
  for(const id of ["road","moto"])F[id]=({g,hud,held,box,line,dot,text,finish,clamp,mint,gold,red,ink,white})=>{
    const bike=id==="moto",traffic=Array.from({length:36},(_,i)=>({at:160+i*95,lane:[-.55,.55,0,.55,-.55][i%5]}));
    let x=0,speed=0,distance=0,clock=36,hits=0,passed=0,lean=0;
    const curve=d=>Math.sin(d/220)+.4*Math.sin(d/86);
    const center=z=>160+curve(distance+300*(1-z))*75*(1-z)-x*z;
    function tick(dt){
      const dir=Number(held.has("right"))-Number(held.has("left"));
      lean=bike?lean+(dir-lean)*dt*6:dir;
      x=clamp(x+dt*(lean*185-curve(distance)*speed*(bike?.91:.48)),-126,126);
      const limit=bike?147:130;
      speed=clamp(speed+dt*(held.has("down")?-150:held.has("a")?70:-24),0,Math.abs(x)>102?42:limit);
      distance+=speed*dt;clock-=dt;
      for(const car of traffic){
        if(car.done)continue;
        car.at+=dt*(bike?39:25);
        if(car.at<=distance){
          car.done=true;
          if(Math.abs(x-car.lane*100)<(bike?19:31)){hits++;speed*=.33;}
          else passed++;
        }
      }
      if(clock<=0||distance>=3200)finish(distance>=3200?"Finish line!":"Time expired",distance+passed*120+clock*10,0);
    }
    function vehicle(x,y,z,c,tilt){
      const w=z*(bike?10:29);
      box(x-w/2,y-z*14,w,z*14,ink);
      box(x-w/2+1,y-z*13,w-2,z*9,c);
      if(bike){
        dot(x+tilt*7*z,y-17*z,6*z,white);
        line(x,y-5*z,x+tilt*7*z,y-15*z,c,6*z);
      }else{
        box(x-w*.32,y-18*z,w*.64,z*6,ink);
        for(const k of [-1,1])box(x+k*w*.35-2*z,y-10*z,4*z,3*z,gold);
      }
    }
    function draw(){
      hud(Math.ceil(clock)+"s    "+Math.floor(speed)+" km/h    "+passed+" passed","Hold A Accelerate    ← → Steer    ↓ Brake    B Exit");
      box(0,22,320,64,bike?"#342059":"#fc8975");dot(250,56,22,gold);
      for(let i=0;i<45;i++){
        const x=i*8-Math.floor(distance/30)%8,h=8+Math.sin(i*7)*8+(i%5)*5;
        box(x,82-h,9,h,bike?"#211736":"#925169");
        if(bike)box(x+2,85-h,3,2,mint);
      }
      for(let i=0;i<112;i++){
        const z=i/112,w=7+144*z,c=center(z),stripe=Math.floor((distance+180/(z+.1))/28)%2;
        box(0,81+i,320,1,bike?"#21495b":"#3a9a91");
        box(c-w-5,81+i,w*2+10,1,stripe?red:white);
        box(c-w,81+i,w*2,1,stripe?"#3c405c":"#414660");
        if(stripe)for(const d of [-1,1])box(c+d*w*.32,81+i,3*z,1,white);
      }
      for(const car of traffic.slice().reverse()){
        const gap=car.at-distance;
        if(car.done||gap>500)continue;
        const z=1/(1+gap/75);
        vehicle(center(z)+car.lane*100*z,81+93*z,z,red,0);
      }
      vehicle(160-x*.17,174,1,mint,lean);
      box(8,27,122,17,ink);text(Math.max(0,Math.ceil(3200-distance))+" m  •  "+hits+" hits",69,39,gold);
    }
    return {draw,tick};
  };

  for(const id of ["wings","flight"])F[id]=({hud,held,box,dot,line,text,finish,clamp,roll,mint,gold,red,ink,white})=>{
    const side=id==="wings",foes=[],shots=[],loot=[],stars=Array.from({length:60},()=>[roll(320),roll(168)]);
    let x=side?36:160,y=112,lives=4,score=0,inv=0,next=.2,fire=0,age=0,level=1,nests=0,gates=0;
    const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<r;
    function hurt(){
      if(inv>0)return;
      inv=1.5;
      if(--lives<=0)finish("Hull breached",score);
    }
    function tick(dt){
      age+=dt;next-=dt;fire-=dt;inv-=dt;
      x=clamp(x+(held.has("right")-held.has("left"))*dt*139,9,side?195:311);
      y=clamp(y+(held.has("down")-held.has("up"))*dt*139,36,180);
      if(held.has("a")&&fire<=0){
        shots.push({x,y,dy:0});
        if(level>=3)shots.push({x,y,dy:32},{x,y,dy:-32});
        fire=level>=2?.13:.22;
      }
      if(next<=0){
        next=side?.9:.72;
        foes.push({x:side?330:roll(260)+30,y:40+roll(125),z:0,hp:1});
      }
      if(side&&age>1+nests*6&&nests<6){
        foes.push({x:330,y:55+roll(105),z:0,hp:7,nest:true});nests++;
      }
      if(!side&&age>1+gates*4){
        foes.push({x:60+roll(200),y:70+roll(75),z:0,gate:true});gates++;
      }
      for(const s of shots){s.x+=dt*(side?288:0);s.y+=dt*(side?s.dy:-240);}
      for(const f of foes){
        f.z+=dt*.38;
        if(side){f.x-=dt*(f.nest?42:86);f.y+=dt*25*Math.cos(age*3+f.x/35);}
        else f.y+=dt*(f.gate?0:8);
        if(f.gate){
          if(f.z>1){if(near(f,{x,y},40))score+=500;else hurt();f.done=true;}
          continue;
        }
        for(const s of shots){
          if(s.done||f.done||!near(f,s,f.nest?17:10))continue;
          s.done=true;
          if(--f.hp===0){
            f.done=true;score+=f.nest?800:100;
            if(side)loot.push({x:f.x,y:f.y});
          }
        }
        if(f.done)continue;
        if(side&&near(f,{x,y},13)){hurt();f.done=true;}
        if(side?f.x<0:f.z>1){
          if(f.nest||!side&&near(f,{x,y},26))hurt();
          f.done=true;
        }
      }
      for(const p of loot){p.x-=dt*78;if(near(p,{x,y},18)){level=Math.min(3,level+1);p.done=true;score+=50;}}
      for(const a of [shots,foes,loot])for(let i=a.length-1;i>=0;i--){
        const p=a[i];if(p.done||p.x>345||p.x<0||p.y<21)a.splice(i,1);
      }
      if(age>40)finish("Sector cleared",score);
    }
    function draw(){
      hud("HP "+lives+"   "+score+"   "+Math.ceil(40-age)+"s",side?"D-pad Fly    Hold A Fire    Collect gold for upgrades":"D-pad Fly    Hold A Fire up    Enter cyan rings");
      for(const [u,v] of stars)box((u+320-age*30%320)%320,v+22,2,1,white);
      if(!side)for(let i=-7;i<=7;i++)line(160,138,160+48*i,192,"#574080");
      for(const f of foes){
        if(f.gate){
          const r=5+35*f.z;
          for(let i=0;i<32;i++)dot(f.x+r*Math.cos(i*.196),f.y+r*Math.sin(i*.196),2,mint);
        }else{
          const r=f.nest?15:side?7:3+9*f.z;
          dot(f.x,f.y,r,red);box(f.x-r*1.4,f.y-2,2.8*r,5,"#aa508c");dot(f.x,f.y,r*.5,ink);dot(f.x,f.y,2,gold);
          if(f.nest)text(f.hp,f.x,f.y-16);
        }
      }
      for(const p of loot)dot(p.x,p.y,4,gold);
      for(const s of shots)box(s.x,s.y,side?7:2,side?2:8,white);
      if(inv<=0||Math.floor(inv*10)%2){
        box(x-10,y-2,20,5,mint);box(x-3,y-8,6,16,mint);dot(x,y,3,white);
        box(side?x-13:x-2,side?y-2:y+8,5,5,gold);
      }
      if(side)text("GUN "+level,29,36,gold,10);
    }
    return {tick,draw};
  };
})();
