(()=>{
  "use strict";
  const F=KamurochoNight.factories,tau=Math.PI*2;
  F.darts=({g,hud,text,dot,line,box,finish,mint,red,white,gold,blue,ink})=>{
    const zones=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5],shots=[];
    let x=0,y=0,locked=false,remaining=301,base=301;
    function key(k){
      if(k!=="a")return;
      if(!locked){locked=true;return;}
      const dist=Math.hypot(x,y),sector=zones[(Math.round(Math.atan2(x,-y)*20/tau)+20)%20];
      const score=dist>67?0:dist<4?50:dist<9?25:sector*(dist>=61?2:dist>=37&&dist<=43?3:1);
      const bust=score>remaining;
      remaining=bust?base:remaining-score;
      shots.push({x,y,label:bust?"Bust":String(score)});
      if(bust)while(shots.length%3)shots.push({label:"—"});
      if(shots.length%3===0)base=remaining;
      locked=false;
      if(!remaining)finish("Checked out in "+shots.length+" darts!",400-shots.length,1200);
      else if(shots.length===15)finish("Out of darts",301-remaining);
    }
    function draw(t){
      hud("301    •    "+remaining+" left",locked?"A  Lock height & throw":"A  Lock horizontal aim       B  Leave");
      dot(98,107,84,blue);
      zones.forEach((n,i)=>{
        const a=i*tau/20-Math.PI/2;
        for(const [radius,color] of [[67,i%2?mint:red],[61,i%2?white:ink],[43,i%2?mint:red],[37,i%2?white:ink]]){
          g.beginPath();g.moveTo(98,107);g.arc(98,107,radius,a-tau/40,a+tau/40);
          g.fillStyle=color;g.fill();
        }
        text(n,98+75*Math.cos(a),110+75*Math.sin(a),white,10);
      });
      dot(98,107,9,mint);dot(98,107,4,red);
      if(!locked)x=70*Math.sin(t*2.6);
      y=70*Math.sin(t*2.2);
      line(98+x,35,98+x,179,"#66baff",2);
      if(locked)line(26,107+y,170,107+y,"#66baff",2);
      for(const d of shots.slice(-3))if(d.x!=null){dot(98+d.x,107+d.y,3,ink);dot(98+d.x,107+d.y,2,gold);}
      text(remaining,249,68,gold,32);
      for(let i=0;i<5;i++){
        const row=shots.slice(i*3,i*3+3);
        box(190,82+i*20,120,18,blue);
        text((i+1)+"     "+row.map(d=>d.label).join("   "),250,95+i*20,Math.floor(shots.length/3)===i?gold:white);
      }
    }
    return {key,draw};
  };

  F.pool=({hud,box,text,line,dot,bar,finish,clamp,gold,white,mint,red,ink})=>{
    const colors=[white,gold,"#469aff",red,"#b783fa","#ffac58","#46da82","#b84052",ink,gold];
    const balls=[],pockets=[[22,43],[160,43],[298,43],[22,167],[160,167],[298,167]];
    const add=(x,y)=>balls.push({x,y,vx:0,vy:0,n:balls.length});
    add(79,105);
    [1,2,3,2,1].forEach((n,i)=>{for(let j=0;j<n;j++)add(211+10*i,105+(j-(n-1)/2)*11.6);});
    balls[5].n=9;balls[9].n=5;
    const cue=balls[0],nine=balls[5];
    let angle=0,power=.7,moving=false,first=null,shots=18,note="Clear the table in 18 shots",target=1;
    const lowest=()=>Math.min(...balls.filter(b=>b.n&&!b.out).map(b=>b.n));
    function spot(b,x){
      for(let i=0;i<20;i++){
        b.x=x+i*6;b.y=105+(i%3-1)*14;
        if(!balls.some(o=>o!==b&&!o.out&&Math.hypot(o.x-b.x,o.y-b.y)<11))break;
      }
      b.out=false;b.vx=b.vy=0;
    }
    function step(dt){
      for(const b of balls)if(!b.out){
        b.x+=b.vx*dt;b.y+=b.vy*dt;
        if(pockets.some(([x,y])=>Math.hypot(b.x-x,b.y-y)<10)){b.out=true;continue;}
        if(b.x<27||b.x>293)b.vx*=-.9;
        if(b.y<48||b.y>162)b.vy*=-.9;
        b.x=clamp(b.x,27,293);b.y=clamp(b.y,48,162);
        const drag=Math.exp(-1.45*dt);b.vx*=drag;b.vy*=drag;
      }
      for(let i=0;i<balls.length;i++)for(const b of balls.slice(i+1)){
        const a=balls[i];if(a.out||b.out)continue;
        const d=Math.hypot(b.x-a.x,b.y-a.y)||.001;
        if(d>=11)continue;
        const x=(b.x-a.x)/d,y=(b.y-a.y)/d,v=(a.vx-b.vx)*x+(a.vy-b.vy)*y;
        if(v<=0)continue;
        if(a===cue)first??=b.n;
        a.vx-=x*v;a.vy-=y*v;b.vx+=x*v;b.vy+=y*v;
      }
    }
    function tick(dt){
      if(!moving)return;
      for(let i=0;i<10;i++)step(dt/10);
      if(balls.some(b=>!b.out&&Math.hypot(b.vx,b.vy)>4))return;
      moving=false;
      const foul=cue.out||first!==target;
      if(cue.out)spot(cue,70);
      if(nine.out){
        if(!foul)return finish("Nine ball pocketed!",900+shots*10,1800);
        spot(nine,170);
      }
      if(foul)shots=Math.max(0,shots-1);
      note=foul?"Foul • one extra shot lost":"Take your next shot";
      target=lowest();
      if(!shots)finish("Out of shots",100*balls.filter(b=>b.out).length);
    }
    function key(k,t,repeat){
      if(moving)return;
      if(k==="left"||k==="right")angle+=(k==="left"?-1:1)*(repeat?.08:.016);
      if(k==="up"||k==="down")power=clamp(power+(k==="up"?.1:-.1),.1,1);
      if(k==="a"){
        first=null;moving=true;shots--;
        cue.vx=power*560*Math.cos(angle);cue.vy=power*560*Math.sin(angle);
      }
    }
    function draw(){
      hud("Hit "+target+" first    •    "+shots+" shots","← → Aim     ↑ ↓ Power     A Shoot     B Leave");
      box(12,32,296,145,"#9e5c3e");box(21,42,278,126,"#13735d");
      for(const [x,y] of pockets)dot(x,y,8,ink);
      if(!moving)line(cue.x,cue.y,cue.x+45*Math.cos(angle),cue.y+45*Math.sin(angle),white);
      for(const b of balls)if(!b.out){
        dot(b.x,b.y,6,ink);dot(b.x,b.y,5.5,colors[b.n]);
        if(b.n)text(b.n,b.x,b.y+3,b.n===8?white:ink,8);
        if(b.n===target)dot(b.x,b.y-9,2,gold);
      }
      bar(17,181,95,power);text(moving?"Rolling…":note,208,187,mint,10,180);
    }
    return {key,tick,draw};
  };

  F.circuit=({g,held,clamp,hud,r,text,line,dot,box,list,bar,finish,delta,mint,red,gold,blue,ink,white})=>{
    const categories=Object.entries(KAMUROCHO_STOCK[1]);
    const parts=categories.map(([label,stock])=>["Stock "+label,...stock.map(a=>a[0]).filter(n=>r.streetItems?.[n])]);
    const selected=parts.map(()=>0);
    let row=0,start=false,pos=0,rival=0,boost=0,charges=3,elapsed=0,x=160,y=45,angle=0,v=0,lap=0;
    function spec(){
      let speed=0,grip=0;
      selected.forEach((n,i)=>{
        if(!n)return;
        const name=parts[i][n],rank=/Extreme|Idaten/.test(name)?4:/Ultra|Godspeed/.test(name)?3:/Hyper/.test(name)?2:1;
        if([1,3].includes(i)||/Slick|Speed/.test(name))speed+=rank;
        else grip+=rank;
      });
      return {speed,grip};
    }
    function key(k){
      if(start){
        if(k==="a"&&charges&&boost<=0&&v>5){boost=.85;charges--;}
        return;
      }
      if(k==="up"||k==="down")row=(row+delta[k]+parts.length)%parts.length;
      if(k==="left"||k==="right")selected[row]=(selected[row]+delta[k]+parts[row].length)%parts[row].length;
      if(k==="a")start=true;
    }
    // Stadium centreline with 52px turns, two 150px straights.
    const half=150+52*Math.PI,length=2*half;
    function track(d){
      d=(d+75)%length;
      const sign=d<half?1:-1;
      d%=half;
      const a=Math.max(0,(d-150)/52);
      return [160+sign*(d<150?d-75:75+52*Math.sin(a)),107-sign*52*Math.cos(a),a+(sign<0?Math.PI:0)];
    }
    function tick(dt){
      if(!start)return;
      elapsed+=dt;boost-=dt;
      const {speed,grip}=spec();
      const accel=held.has("down")?-148:held.has("up")?70:-32;
      v=clamp(v+dt*accel,0,104+speed*2);
      const steering=Number(held.has("right"))-Number(held.has("left"));
      angle+=steering*dt*(2.16+.055*grip);
      const distance=dt*v*(boost>0?1.55:1);
      const oldX=x;
      x+=distance*Math.cos(angle);y+=distance*Math.sin(angle);
      // Resolve both rails radially. The player must turn back onto the road.
      const cx=clamp(x,85,235),dx=x-cx,dy=y-107,radius=Math.hypot(dx,dy);
      const limit=clamp(radius,37,67);
      if(limit!==radius){
        x=cx+dx*limit/radius;y=107+dy*limit/radius;
        v*=Math.exp(-9*dt);boost=0;
      }
      // Signed crossings prevent reversing over the line for extra laps.
      if(y<107)lap+=Number(x>=160)-Number(oldX>=160);
      pos=lap+((Math.atan2(x-160,107-y)+tau)%tau)/tau;
      rival=elapsed*69/length;
      if(lap>=3||rival>=3)finish(lap>=3?"First place!":"Runner-up",Math.max(0,pos*1000-elapsed*10),lap>=3?1500:0);
    }
    function car(x,y,a,c,turbo){
      g.save();g.translate(x,y);g.rotate(a);
      if(turbo)box(-13,-2,8,4,gold);
      box(-6,-5,12,10,ink);box(-7,-3,14,6,c);box(-1,-3,4,6,blue);
      box(-7,-5,2,10,c);box(5,-2,2,4,white);g.restore();
    }
    function draw(){
      const {speed,grip}=spec();
      if(!start){
        hud("Speed +"+speed+"   Grip +"+grip,"↑ ↓ Part   ← → Change   A Race   B Leave");
        text("Tune with parts from the shop",160,40,mint);
        list(parts.map((a,i)=>a[selected[i]]+"   "+(selected[i]+1)+"/"+a.length),row,63);
        return;
      }
      hud("Lap "+clamp(lap+1,1,3)+"/3    "+elapsed.toFixed(1)+" s    ⚡ "+charges,"↑ Gas   ↓ Brake   ← → Steer   A Boost   B Quit");
      for(const [radius,c] of [[75,red],[72,white],[70,blue],[34,white],[32,red],[29,ink]]){
        dot(85,107,radius,c);dot(235,107,radius,c);box(85,107-radius,150,2*radius,c);
      }
      for(let d=0;d<length;d+=16){
        const [x1,y1]=track(d),[x2,y2]=track(d+7);
        line(x1,y1,x2,y2,"#8c94b2");
      }
      for(let i=0;i<9;i++)for(let j=0;j<2;j++)box(156+j*4,37+i*4,4,4,(i+j)%2?ink:white);
      car(...track(rival*length),red,false);car(x,y,angle,mint,boost>0);
      text("YOU  →",104,102,mint,12);
      text(pos>=rival?"1st":"2nd",160,108,gold,22);
      text("RIVAL",217,102,red,12);
      bar(94,118,132,v/104,boost>0?gold:mint);
    }
    return {key,tick,draw};
  };
})();
