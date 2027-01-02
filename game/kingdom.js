// Native 60 Hz platform simulation. Positions are measured from the left
// edge of an actor's feet, in the 16px tile grid below the status bar.
window.Kingdom=(()=>{
  "use strict";
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const tile=v=>Math.floor(v/16);
  const overlap=(a,b)=>a.x<b.x+b.w && a.x+a.w>b.x && a.y>b.y-b.h && a.y-a.h<b.y;
  function body(kind,x,y,w=14,h=15) {
    return {kind,x,y,w,h,vx:0,vy:0,ground:false,age:0,homeX:x,homeY:y};
  }
  function start(stage,world=1,sound=()=>{}) {
    if(![stage,world].every(n=>Number.isInteger(n)&&n>=1&&n<=4)) throw RangeError("Unknown stage");
    const held=new Set(), pressed=new Set(), index=(world-1)*4+stage-1;
    const p=body("player",40,0,12);
    const state={world,stage,p,lives:3,coins:0,score:0,time:0,tick:0,camera:0,phase:"play",delay:0};
    let checkpoint=0, returnX=0, savedMain;
    function actor(kind,x,y,w,h) {
      const a=body(kind,x,y,w,h);
      state.actors.push(a);
      return a;
    }
    function populate() {
      for(const [col,row,id] of state.level.actors) {
        const x=col*16,y=row*16;
        if(id>=36 && id<=44) {
          const a=actor("lift",x,y,world>=4?40:48,8);
          a.type=id;
          if(id===36) {
            const other=state.actors.find(b=>b.type===36&&!b.partner&&b!==a);
            if(other) {a.partner=other;other.partner=a;}
          }
        } else if(id>=27 && id<=31) {
          const a=actor("bar",x+8,y-8);
          a.speed=[.028,.048,-.028,-.048,.028][id-27];
          a.length=id===31?12:6;
        } else if(id===45) actor("boss",x,y,30,30).hp=5;
        else if(id===12) actor("lava",x,212);
        else if(id===17) actor("cloud",x,32,22,22);
        else if(id===7) actor("squid",x,y,16,22);
        else if(id===5) actor("hammer",x,y,14,23);
        else if(id===15) actor("wings",x,y,14,22).red=true;
        else if(id===14) actor("hopper",x,y,14,22);
        else if(id===21) actor("flameSource",x,0);
        else if(id===6 || id<=3 || (id>=55 && id<=62)) {
          const group=id>=55, count=group?2+((id-55)%2):1;
          const kind=id===6 || (group&&id<59)?"goomba":"turtle";
          for(let i=0;i<count;i++) {
            const a=actor(kind,x+24*i,group?([57,58,61,62].includes(id)?112:176):y,14,kind==="goomba"?15:22);
            a.red=id===3;
            if(id===2) a.beetle=true;
          }
        }
      }
      if(world>1 && !state.water && !state.castle && state.room==="main") {
        for(let i=0;i<state.columns;i++) for(let j=0;j<13;j++)
          if([16,18].includes(block(i,j))) actor("plant",16*i+9,j*16,14,22);
      }
    }
    function enter(room,x) {
      const level=room==="bonus"?KINGDOM_DATA.bonus:KINGDOM_DATA.levels[room==="exit"?0:index];
      const water=room==="main" && index===5, castle=stage===4;
      Object.assign(state,{room,level,water,castle,columns:level.cells.length/13,
        cells:level.cells.slice(),actors:[],shots:[],bumps:[],pops:[],coinTimers:new Map(),left:room==="exit"?176*16:0});
      Object.assign(p,{x,y:castle?80:water?80:32,vx:0,vy:0,ground:false,ride:null});
      if(!water && !castle) {
        while(p.y<176 && !solid(block(tile(x+6),tile(p.y)))) p.y+=16;
      }
      if(room==="main" && savedMain) {
        Object.assign(state,savedMain);
        savedMain=null;
        const pipe=tile(x);
        p.y=16*state.cells.slice(pipe*13,pipe*13+13).findIndex(v=>(v&255)===18);
        p.safe=75;
      } else if(room!=="exit") populate();
      follow();
    }
    function follow() {
      state.camera=clamp(Math.round(p.x-110),state.left,state.columns*16-256);
    }
    function block(x,y) {
      if(y<0 || y>=13) return 0;
      return state.cells[x*13+y]&255;
    }
    function solid(id) {
      return id!==0 && ![36,37,95,96,194,195,197].includes(id);
    }
    function coin() {
      state.score+=200;
      if(++state.coins===100) {state.coins=0;state.lives++;}
      sound("se_pin");
    }
    function popCoin(x,y) {
      coin();
      state.pops.push({x:x*16+4,y:y*16,age:0});
    }
    function hit(x,y,id) {
      const i=x*13+y;
      const brick=id===81 || id===82;
      if(!brick && !(id>=85 && id<=96) && id!==192 && id!==193) return;
      if(state.bumps.some(b=>b.i===i)) return;
      // A coin resting on the block is separate from anything inside it.
      if([194,195].includes(block(x,y-1))) {
        state.cells[i-1]=0;
        popCoin(x,y-1);
      }
      for(const a of state.actors)
        if(a.ground && Math.abs(a.y-y*16)<2 && Math.abs(a.x-x*16)<15) a.dead=true;
      if(brick && p.power) {
        state.cells[i]=0;
        state.score+=50;
        return;
      }
      state.bumps.push({i,age:0});
      if(brick) return;
      // A multi-coin brick stays live until the first strike after its timer.
      if(id===88 || id===93) {
        if(!state.coinTimers.has(i)) state.coinTimers.set(i,state.tick+230);
        if(state.tick<state.coinTimers.get(i)) return popCoin(x,y);
        state.coinTimers.delete(i);
      }
      state.cells[i]=state.level.used*256+196;
      let kind;
      if([193,85,90].includes(id)) kind=p.power?"flower":"mushroom";
      else if([96,89,94].includes(id)) kind="life";
      else if([87,92].includes(id)) kind="star";
      if(!kind) return popCoin(x,y);
      // Keep the item fixed to its block until it clears the top surface.
      const item=actor(kind,x*16+1,y*16);
      item.emerging=64;
      item.vx=kind==="flower"?0:1;
    }
    // Resolve each axis separately, including head bumps and one-way lifts.
    function move(a) {
      const player=a===p;
      const oldX=a.x, oldY=a.y;
      a.x+=a.vx;
      const col=tile(a.x+(a.vx>0?a.w-.001:0));
      for(let r=tile(a.y-a.h+.1);r<=tile(a.y-.1);r++) if(solid(block(col,r))) {
        a.x=oldX;
        a.vx=player?0:-a.vx;
        break;
      }
      a.ground=false;a.ride=null;
      a.y+=a.vy;
      const row=tile(a.y+(a.vy<0?-a.h:0));
      // A head strike targets the block above the center of the player.
      const head=player && a.vy<0;
      const first=tile(a.x+.5),last=tile(a.x+a.w-.5);
      const rightFirst=head && tile(a.x+a.w/2)===last;
      for(let j=0;j<=last-first;j++) {
        const c=rightFirst?last-j:first+j;
        const id=block(c,row);
        if(!solid(id) && !(player && a.vy<0 && (id===95 || id===96))) continue;
        if(a.vy>=0) {
          a.y=row*16;a.ground=true;
          if(player && id===103) a.vy=-9;
          else a.vy=0;
        } else {
          a.y=(row+1)*16+a.h;a.vy=0;
          if(player) hit(c,row,id);
        }
        break;
      }
      if(player && a.vy>=0) for(const lift of state.actors) {
        if(lift.kind!=="lift" || a.x+a.w<=lift.x || a.x>=lift.x+lift.w) continue;
        if(oldY<=lift.y+2 && a.y>=lift.y) {
          a.ground=true;a.ride=lift;a.y=lift.y;a.vy=0;
        }
      }
    }
    function lose() {
      if(state.phase!=="play") return;
      state.phase="death";state.delay=65;p.vy=-5;
    }
    function hurt() {
      if(p.safe || p.star || state.phase!=="play") return;
      if(!p.power) return lose();
      p.power=0;p.h=15;p.safe=100;
    }
    function fire(a,vx,vy,kind="flame") {
      const shot=body(kind,a.x,a.y-a.h/2,8,8);
      shot.vx=vx;shot.vy=vy;
      state.shots.push(shot);
    }
    function touch(a) {
      if(!overlap(p,a) || a.dead || a.cooldown) return;
      if(["mushroom","flower","life","star"].includes(a.kind)) {
        if(a.kind==="star") p.star=550;
        else if(a.kind==="life") state.lives++;
        else p.power=a.kind==="flower"?2:1;
        a.dead=true;state.score+=1000;sound("se_pin");
      } else if(p.star) {a.dead=true;state.score+=200;}
      else if(a.kind==="shell" && !a.vx) {
        a.vx=p.x<a.x?4:-4;a.cooldown=12;
      } else if(p.vy>0 && p.y-p.vy<=a.y-a.h+6 &&
          ["goomba","turtle","shell","wings","hopper","hammer","cloud"].includes(a.kind)) {
        p.vy=-4;state.score+=100;
        if(a.kind==="wings" || a.kind==="hopper") a.kind="turtle";
        else if(a.kind==="turtle" || a.kind==="shell") {
          a.kind="shell";a.h=13;a.vx=0;a.cooldown=10;
        } else a.dead=true;
      } else hurt();
    }
    function updateActor(a) {
      if(a.dead || a.x>state.camera+280 || a.x<state.camera-96) return;
      const t=a.age++, kind=a.kind;
      if(a.emerging) {
        a.emerging--;
        return;
      }
      if(a.cooldown) a.cooldown--;
      if(kind==="lift") {
        const oldX=a.x,oldY=a.y;
        if(a.type===40) a.x=a.homeX+Math.sin(t/48)*42;
        else if(a.type===38 || a.type===39 || a.type>=43) {
          a.y+=a.type===38||a.type===43?-.8:.8;
          if(a.y>222) a.y=-6;
          if(a.y< -6) a.y=222;
        } else if(a.type===41 || a.partner) {
          if(p.ride===a) a.vy=Math.min(2,a.vy+.06);
          else a.vy*=.95;
          a.y+=a.vy-(a.partner?.vy||0);
        } else a.y=a.homeY+48*Math.sin(t/47);
        if(p.ride===a && Math.abs(a.y-oldY)<4) {p.x+=a.x-oldX;p.y+=a.y-oldY;}
        return;
      }
      if(kind==="bar") {
        a.angle=a.speed*t;
        for(let i=1;i<=a.length;i++) {
          const x=a.x+8*i*Math.cos(a.angle),y=a.y+8*i*Math.sin(a.angle);
          if(overlap(p,{x:x-3,y:y+3,w:6,h:6})) hurt();
        }
        return;
      }
      if(kind==="flameSource") {
        if(t%170===60) fire({x:state.camera+256,y:90+t%50,h:0},-1.6,0);
        return;
      }
      if(kind==="plant") {
        a.h=Math.max(0,Math.min(22,35-36*Math.cos(t/35)));
        if(Math.abs(p.x-a.x)<22 && a.h<3) a.age=0;
        if(a.h<3) return;
      } else if(kind==="boss") {
        a.x=a.homeX-32*Math.sin(t/52);
        a.y=a.homeY-Math.max(0,Math.sin(t/22)*48);
        if(t%115===30) fire(a,-1.8,0);
      } else if(kind==="lava" || kind==="fish") {
        a.vy+=.16;a.y+=a.vy;a.x+=a.vx;
        if(a.y>222) {
          if(kind==="fish") a.dead=true;
          else a.vy=-6.3;
        }
      } else if(kind==="cloud") {
        a.x=clamp(p.x+Math.sin(t/38)*85,state.camera,state.camera+230);
        if(t%144===80) actor("spiny",a.x,42).vy=-2;
      } else if(kind==="squid" || kind==="wings") {
        a.y=a.homeY+Math.sin(t/35)*38;
        if(kind==="squid") {a.x-=.38;a.y=clamp(a.y,32,170);}
      } else {
        if(!t && !a.vx && kind!=="flower") a.vx=kind==="goomba"?-.58:-.78;
        if(a.ground && (kind==="hopper" || kind==="star")) a.vy=-4.3;
        if(kind==="hammer") {
          a.vx=Math.cos(t/32)*.5;
          if(t%65===30) fire(a,p.x<a.x?-1.6:1.6,-4,"hammer");
        }
        if(a.red && a.ground && !solid(block(tile(a.x+(a.vx>0?a.w+1:-1)),tile(a.y)))) a.vx*=-1;
        a.vy=Math.min(5,a.vy+.22);
        move(a);
        if(a.y>224) a.dead=true;
        if(kind==="shell" && a.vx) for(const b of state.actors) {
          if(b!==a && ["goomba","turtle","spiny","hammer"].includes(b.kind) && overlap(a,b)) b.dead=true;
        }
      }
      touch(a);
    }
    function updateShot(a) {
      a.age++;
      if(a.kind==="fire") {
        a.vy=Math.min(4,a.vy+.28);
        const dx=a.vx;
        move(a);
        if(a.vx!==dx) a.dead=true;
        if(a.ground) a.vy=-2.7;
        for(const b of state.actors) {
          if(b.dead || !overlap(a,b) || !["goomba","turtle","spiny","hammer","plant","wings","hopper","fish","squid","boss","cloud"].includes(b.kind)) continue;
          if(b.kind!=="boss" || --b.hp<=0) {b.dead=true;state.score+=200;}
          a.dead=true;break;
        }
      } else {
        if(a.kind==="hammer") a.vy+=.14;
        a.x+=a.vx;a.y+=a.vy;
        if(overlap(p,a)) hurt();
      }
      if(a.y>225 || Math.abs(a.x-state.camera-128)>155) a.dead=true;
    }
    function controls() {
      const dir=Number(held.has("right"))-Number(held.has("left"));
      const run=held.has("run"), water=state.water;
      if(p.star) p.star--;
      if(p.safe) p.safe--;
      if(p.power) {
        const crouch=held.has("down") && p.ground;
        if(crouch) p.h=15;
        else if(p.h===15 && ![p.x,p.x+p.w-1].some(x=>solid(block(tile(x),tile(p.y-30))))) p.h=30;
      }
      if(dir) p.face=dir;
      const speed=water?1.55:run?2.65:1.65;
      const accel=dir ? (Math.sign(p.vx)===-dir ? .24 : .12) : (p.ground ? .19 : .07);
      p.vx+=clamp(dir*speed-p.vx,-accel,accel);
      if(pressed.has("jump") && (water || p.ground || p.grace)) {
        p.vy=water?-2.6:Math.abs(p.vx)>2?-6.1:-5.8;
        p.ground=false;p.grace=0;p.ride=null;
      }
      if(pressed.has("run") && p.power===2 && state.shots.filter(a=>a.kind==="fire").length<2)
        fire(p,4*p.face,1,"fire");
      if(p.ground) p.grace=5;
      else if(p.grace) p.grace--;
      const gravity=water ? .09 : (p.vy<0 && held.has("jump") ? .2 : .38);
      p.vy=Math.min(water?1.7:5,p.vy+gravity);
      move(p);
      p.x=clamp(p.x,state.left,state.columns*16-p.w);
      if(water && p.y<24) {p.y=24;p.vy=0;}
      if(p.y>222) {lose();return;}
      for(let x=tile(p.x);x<=tile(p.x+p.w);x++) for(let y=tile(p.y-p.h);y<=tile(p.y);y++)
        if([194,195].includes(block(x,y))) {state.cells[x*13+y]=0;coin();}
      const col=tile(p.x+6), row=tile(p.y);
      // The two wrong corridors in 4-4 loop back to their junctions.
      if(index===15 && ((col===64 && p.y>80) || (col===128 && p.y<144))) {
        const first=col===64;
        Object.assign(p,{x:(first?3:81)*16,y:first?96:176,vx:0,vy:0,ride:null});
        return;
      }
      if(state.room==="main" && p.ground && held.has("down") && [16,17].includes(block(col,row))) {
        const exit=[163,109,0,0,126,0,0,0,103,0,0,0,163,131][index];
        if(exit) {
          returnX=exit*16+8;
          savedMain={cells:state.cells,actors:state.actors,coinTimers:state.coinTimers};
          enter("bonus",32);
          return;
        }
      }
      if(state.room==="main" && !state.castle && !water && p.ground && col>state.columns/2 && !checkpoint)
        checkpoint=Math.round(p.x);
      const goal=state.level.goal*16;
      if(state.room==="bonus" || (stage===2 && world!==3 && state.room==="main")) {
        const y=state.level.cells.slice(state.level.goal*13,state.level.goal*13+13)
          .findIndex(v=>[28,107].includes(v&255))*16;
        if(held.has("right") && p.x+p.w>=goal-4 && p.y>y && p.y<=y+33) {
          if(state.room==="bonus") enter("main",returnX);
          else enter("exit",179*16+8);
        }
      } else if(p.x+p.w>=goal && (!state.castle || p.y<=114)) {
        state.phase="clear";state.delay=70;state.score+=1000;
      }
    }
    function retry() {
      Object.assign(p,{power:0,h:15,star:0,safe:0,face:1,grace:0});
      savedMain=null;
      state.time=(stage===4 || stage===3?300:400)*24;
      state.phase="play";
      enter("main",checkpoint || 40);
    }
    function step() {
      state.tick++;
      if(state.phase==="death") {
        p.vy+=.23;p.y+=p.vy;
        if(--state.delay===0) {
          if(--state.lives===0) return "Game over";
          retry();
        }
      } else if(state.phase==="clear") {
        if(!state.castle) {
          if(p.y<160) p.y=Math.min(160,p.y+4);
          else {p.x+=1.4;p.y=176;}
        } else if(state.delay%3===0) {
          const x=state.level.goal-Math.floor((70-state.delay)/3);
          if(block(x,8)===137) state.cells[x*13+8]=0;
          for(const a of state.actors) if(a.kind==="boss") a.y+=7;
        }
        if(--state.delay===0) return "Stage clear!";
      } else {
        for(const a of state.actors) if(a.kind==="lift") updateActor(a);
        controls();
        follow();
        if(state.phase==="play") {
          if(index===6 && p.x>320 && p.x<3100 && state.tick%64===0) {
            const fish=actor("fish",p.x+90,210);
            fish.vx=-.75;fish.vy=-7.6;
          }
          for(const a of state.actors) if(a.kind!=="lift") updateActor(a);
          for(const a of state.shots) updateShot(a);
          state.shots=state.shots.filter(a=>!a.dead);
          state.actors=state.actors.filter(a=>!a.dead);
          state.pops=state.pops.filter(c=>++c.age<32);
          state.bumps=state.bumps.filter(b=>++b.age<12);
          if(--state.time<=0) lose();
        }
      }
      pressed.clear();
      return null;
    }
    retry();
    return {state,step,button(key,down) {
      if(down) {if(!held.has(key)) pressed.add(key);held.add(key);}
      else held.delete(key);
    }};
  }
  return {start};
})();
