// Play ground-script cues in the same 240x160 viewport as the dungeon.
// Simulation is frame based. A slow render can advance several frames.
window.RescueDirector=(()=>{
  "use strict";
  const images=new Map(),dirs=["down","right","right","right","up","left","left","left"];
  let current;
  function background(s,id,set){
    if(id!==101&&id!==104)return "rescue/scenes/"+id;
    const style=Rescue.baseStyle(s),finished=set==="101/78"||s.story.includes("base");
    const state=finished?"finished-":s.cleared.includes(42)?"build-":"";
    const yard=finished?RescueQuiz.hero(s):"yard-"+style;
    const key=state+(id===104?"room-"+style:yard);
    return key==="yard-4"?"maps/RescueBase":"rescue/base/"+key;
  }
  function setup(s,set){
    const map=+set.split("/")[0],src=background(s,map,set);
    if(src&&!images.has(src)){
      const img=new Image();
      img.src="assets/world/"+src+".png";
      images.set(src,img);
    }
    const actors=RescueDirection.sets[set].map(([id,dir,x,y,sector,cues,kind])=>({kind,
      name:id===-1?RescueQuiz.hero(s):id===-2?s.partner:RescueLearnsets.species[id]?.[0],
      leader:id===-1,partner:id===-2,x,y,dir,sector,cues,next:{},pose:2,height:0,active:!sector
    }));
    return {set,map,actors,image:images.get(src)};
  }
  // A release starts a handler on the same frame as the owning script.
  // Only an explicit AWAIT_CUE blocks the owner. Drain unfinished movement
  // before handing control to the text box, which pauses the scene clock.
  function* perform(stage,owner,steps){
    const pending=[],signals=new Set();
    function launch(id,sector){
      for(const actor of stage.actors){
        if(id==="entry"&&actor.sector!==sector)continue;
        if(actor===owner||!actor.cues[id])continue;
        const i=actor.next[id]||0,actions=actor.cues[id][i];
        if(!actions)continue;
        actor.active=true;actor.next[id]=i+1;
        const task=motion(stage,actor,actions,signals);
        if(!task.next().done)pending.push(task);
      }
    }
    function tick(){
      for(let i=pending.length-1;i>=0;i--)
        if(pending[i].next().done)pending.splice(i,1);
    }
    for(const step of steps){
      const [op,id]=step;
      if(op==="enter")launch("entry",id);
      else if(op==="cue")launch(id);
      else if(op==="await"){
        // A scene excerpt may begin after its sender has already run.
        while(!signals.has(id)&&pending.length){yield;tick();}
        signals.delete(id);
      }else{
        for(const frame of motion(stage,owner,[step],signals)){yield frame;tick();}
      }
    }
    while(pending.length){yield;tick();}
  }
  const rotation=[0,-1,1,-2,2,4];
  function direction(dx,dy,current){
    if(!dx&&!dy)return current;
    if(Math.abs(dx)>2*Math.abs(dy))return dx>0?2:6;
    if(Math.abs(dy)>2*Math.abs(dx))return dy>0?0:4;
    return dx>0?(dy>0?1:3):(dy>0?7:5);
  }
  function* turn(a,goal,delay,mode){
    const step=rotation[mode];
    for(let n=0;n<8;n++){
      const target=typeof goal==="function"?goal():goal;
      if(a.dir===target)return;
      const delta=(target-a.dir+8)%8;
      const amount=mode===11?Math.min(2,delta,8-delta):1;
      a.dir=(a.dir+(step||(delta<=3?amount:-amount))+8)%8;
      for(let t=0;t<delay;t++)yield;
    }
  }
  function* motion(stage,a,steps,signals){
    for(const [op,x,y,z,flag] of steps){
      if(op==="signal"){signals.add(x);continue;}
      if(op==="wait"){for(let t=0;t<x;t++)yield;continue;}
      if(op==="camera"){
        const target=x===2?stage.actors.find(v=>v.leader):a;
        if(!target)continue;
        const from=stage.camera||stage.focus||target;
        const dx=target.x-from.x,dy=target.y-from.y,distance=Math.hypot(dx,dy);
        const frames=y===2?z:y&&z>0?Math.max(1,Math.floor(distance*256/z)+(y===1?1:0)):0;
        for(let i=1;i<=frames;i++){
          stage.camera={x:from.x+dx*i/frames,y:from.y+dy*i/frames};
          yield;
        }
        stage.camera=x===1?{x:target.x,y:target.y}:target;
        continue;
      }
      if(!a)continue;
      if(op==="face"){
        if(x>=0)a.dir=x;
        for(let t=0;t<y;t++)yield;
      }
      if(op==="turn")yield* turn(a,x,y,z);
      if(op==="rotate")yield* turn(a,(a.dir+rotation[x]+8)%8,y,z);
      if(op==="look"||op==="lookAt"){
        const other=op==="lookAt"?{x:x[0],y:x[1]}:stage.actors.find(v=>
          v.kind===x||((x===0||x===33)&&v.leader)||((x===2||x===4||x===34)&&v.partner));
        if(!other)continue;
        const target=()=>direction((other.x??a.x)-a.x,(other.y??a.y)-a.y,a.dir);
        if(flag){
          a.dir=(target()+(rotation[z]||0)+8)%8;
          for(let t=0;t<y;t++)yield;
        }else yield* turn(a,target,y,z);
      }
      if(op==="pose")a.pose=x;
      if(op==="place"||op==="offset"||op==="elevate"){
        if(op==="elevate")a.height=x;
        else if(op==="offset"){a.x+=x;a.y+=y;}
        else {a.x=x??a.x;a.y=y??a.y;}
        for(let t=0;t<(op==="elevate"?y:z);t++)yield;
      }
      if(op==="stride"){
        a.dir=x;a.moving=true;
        // The script moves once more when the countdown reaches zero.
        for(let t=0;t<=y;t++){
          a.x+=[0,1,1,1,0,-1,-1,-1][x]*z/256;
          a.y+=[1,1,0,-1,-1,-1,0,1][x]*z/256;
          if(t<y)yield;
        }
        a.moving=false;
      }
      if(op==="to"||op==="walk"||op==="glide"||op==="slide"){
        const absolute=op==="to"||op==="glide";
        const dx=absolute?(x??a.x)-a.x:x,dy=absolute?(y??a.y)-a.y:y;
        const fromX=a.x,fromY=a.y;
        // Speed commands clamp each axis independently in 24.8 fixed point.
        // Timed commands instead interpolate both axes over the same duration.
        const timed=op==="glide"||op==="slide";
        const length=timed?Math.hypot(dx,dy):Math.max(Math.abs(dx),Math.abs(dy));
        const frames=op==="glide"&&!flag?z:timed?Math.max(1,Math.floor(length*256/z)):Math.ceil(length*256/z);
        const keepFacing=op!=="glide"&&flag;
        a.moving=true;
        for(let t=1;t<=frames;t++){
          const step=delta=>timed?Math.trunc(delta*t*256/frames)/256:
            Math.sign(delta)*Math.min(Math.abs(delta),t*z/256);
          const nx=fromX+step(dx),ny=fromY+step(dy);
          if(!keepFacing)a.dir=direction(nx-a.x,ny-a.y,a.dir);
          a.x=nx;a.y=ny;yield;
        }
        a.x=fromX+dx;a.y=fromY+dy;a.moving=false;
      }
      if(op==="height"){
        const from=a.height,n=Math.ceil(Math.abs(x-from)*256/y);
        for(let i=1;i<=n;i++){a.height=from+(x-from)*i/n;yield;}
      }
      if(op==="call"){
        if(x===37||x===38)yield* perform(stage,a,[["height",10,512],["wait",1],["height",0,512]]);
        if(x===53)a.sleep=true;
        if(x===32)a.sleep=false;
        if(x>=40&&x<=42){
          a.mark=["!","?","…"][x-40];
          for(let t=0;t<24;t++)yield;
          a.mark=null;
        }
      }
    }
  }
  function animate(sequence){
    return new Promise((resolve,reject)=>{
      const start=performance.now();
      let frame=0;
      function tick(now){
        try{
          const end=Math.floor((now-start)*59.7275/1000);
          while(frame<=end){
            if(sequence.next().done)return resolve();
            frame++;
          }
          requestAnimationFrame(tick);
        }catch(error){reject(error);}
      }
      tick(start);
    });
  }
  async function play(s,pages,say,choose){
    const queue=pages.slice();
    let response;
    try{
      while(queue.length){
        const entry=queue.shift();
        if(typeof entry==="string"){
          current=null;await say(entry);continue;
        }
        const {text,beat,key,index}=entry;
        if(entry.card!=null||key==="spirit"){
          current={actors:[],card:true};
          if(entry.card)await animate(perform(current,null,[["wait",entry.card]]));
        }
        if(beat){
          const [set,owner,steps]=beat;
          if(current?.set!==set)current=setup(s,set);
          const a=current.actors[owner];
          if(a)a.active=true;
          current.focus=a||current.actors.find(v=>v.active);
          await animate(perform(current,a,steps));
        }
        if(current){
          const speaker=current.actors.find(a=>a.name&&text.startsWith(a.name+": "));
          // Offscreen calls can precede the actual entrance (e.g. Butterfree).
          if(speaker&&(speaker.active||!speaker.cues.entry?.[0].length)){
            speaker.active=true;current.focus=speaker;
          }
        }
        await say(text);
        if(entry.question){
          const [options,branches]=entry.question;
          const branch=branches[await choose(null,0,0,options,{ignoreB:true})];
          response=branch;
          if(branch)queue.unshift(...RescueStory.scene(s,branch,true));
        }
        if(+key===7&&index===RescueDirection.wake){
          const answer=await choose(null,0,0,RescueDirection.wakeOptions,{ignoreB:true});
          queue.unshift(...RescueStory.scene(s,answer===0?"tickle":"attack",true));
        }
        if((key===0||key==="0")&&index===RescueDirection.invite){
          while(await choose(null,0,0,RescueDirection.options,{ignoreB:true})!==0){
            for(const line of RescueStory.scene(s,"refuse",true)){
              if(line.beat&&current)await animate(perform(current,current.actors[line.beat[1]],line.beat[2]));
              await say(line.text);
            }
          }
        }
      }
      return response;
    }finally{current=null;}
  }
  function draw(g,actor){
    if(!current)return false;
    const {actors,image,camera,focus}=current;
    g.save();
    g.imageSmoothingEnabled=false;
    g.fillStyle=current.card?"#080918":"#11132d";g.fillRect(0,0,240,160);
    const visible=actors.filter(a=>a.active&&a.name);
    const lead=focus||visible[0];
    const nearby=lead?visible.filter(a=>Math.abs(a.x-lead.x)<106&&Math.abs(a.y-lead.y)<68):[];
    const mid=axis=>nearby.length?(Math.min(...nearby.map(a=>a[axis]))+Math.max(...nearby.map(a=>a[axis])))/2:lead?.[axis]||0;
    let x=Math.round((camera?.x??mid("x"))-120),y=Math.round(camera?camera.y-80:mid("y")-65);
    if(image?.naturalWidth){
      x=Math.min(image.naturalWidth-240,Math.max(0,x));
      y=Math.min(image.naturalHeight-160,Math.max(0,y));
      g.drawImage(image,-x,-y);
    }
    const seen=new Set();
    for(const a of visible.sort((a,b)=>a.y-b.y)){
      const left=Math.round(a.x-x),top=Math.round(a.y-y),key=[a.name,left,top].join();
      if(seen.has(key)||left< -24||left>264||top< -24||top>192)continue;
      seen.add(key);
      g.fillStyle="#10142865";g.beginPath();g.ellipse(left,top,8,3,0,0,2*Math.PI);g.fill();
      actor(g,a.name,left-8,top-16-Math.round(a.height),dirs[a.dir]||"down",a.moving||a.pose===5);
      if(a.mark||a.sleep){
        g.fillStyle="#fff";g.font="bold 13px monospace";g.strokeStyle="#1b1531";g.lineWidth=3;
        const icon=a.mark||"z";
        g.strokeText(icon,left-4,top-31);g.fillText(icon,left-4,top-31);
      }
    }
    g.restore();
    return true;
  }
  return {draw,play,setup,perform,get active(){return !!current;}};
})();
