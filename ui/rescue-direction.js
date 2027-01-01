// Play ground-script cues in the same 240x160 viewport as the dungeon.
// Simulation is frame based. A slow render can advance several frames.
window.RescueDirector=(()=>{
  "use strict";
  const images=new Map();
  let current,continuing=false;
  // Keep the same station and cue counters across external choice menus.
  async function sequence(s,run){
    if(continuing)return run();
    continuing=true;
    try{
      const result=await run();
      await transition(s,null);
      return result;
    }finally{continuing=false;current=null;}
  }
  function background(s,id,set){
    if(id!==101&&id!==104)return "rescue/scenes/"+id;
    const style=Rescue.baseStyle(s),finished=set==="101/78"||s.story.includes("base");
    const state=finished?"finished-":s.cleared.includes(42)?"build-":"";
    const yard=finished?RescueQuiz.hero(s):"yard-"+style;
    const key=state+(id===104?"room-"+style:yard);
    return key==="yard-4"?"maps/RescueBase":"rescue/base/"+key;
  }
  function imageFor(src){
    if(src&&!images.has(src)){
      const img=new Image();
      img.src="assets/world/"+src+".png";
      images.set(src,img);
    }
    return images.get(src);
  }
  // Both the live yard and ground scenes anchor the completed patch
  // at its bottom center. Animate the cloth without moving the pole.
  function drawFlag(g,s,x,y){
    const patch=window.RescueFlags?.patches[RescueQuiz.hero(s)];
    if(!patch)return;
    const image=imageFor("rescue/base/flags");
    if(!image.naturalWidth)return;
    const [dx,dy,back,original]=patch;
    const row=s.flagKind?RescueFlags.variants[s.flagKind-1]:original;
    const frame=RescueVisuals.reduced?.matches?0:Math.floor(RescueVisuals.clock()/4)%6;
    g.drawImage(image,0,back*32,32,32,x+dx,y+dy,32,32);
    g.drawImage(image,frame*32,row*32,32,32,x+dx,y+dy,32,32);
  }
  function setup(s,set,job){
    const map=+set.split("/")[0],src=background(s,map,set);
    // Base exteriors are patches on the yard. Actors use full map coordinates.
    const yard=map===101&&src!=="maps/RescueBase"?imageFor("maps/RescueBase"):undefined;
    // Use the current expedition leader for postgame visits and escorts.
    const lead=["4/9","101/86","101/88","101/89","203/1","220/1","163/3","220/2","101/91",
      "3/6","3/8","3/9","4/7","101/84","104/3","101/6-solo","4/11","212/1","213/1","214/1","217/1","218/1","158/2","1/41","1/45"].includes(set)?
      RescueFriends.speciesName(RescueFriends.leader(s)):RescueQuiz.hero(s);
    let cast=RescueDirection.sets[set]||[];
    if(job){
      const team=RescueFriends.flexible(s)?2:1;
      const guests=job.type===1||job.type===2?5:3;
      cast=RescueDirection.jobCast.filter(([part])=>part===team||part===guests)
        .map(([,kind,dir,x,y])=>[kind===0?-1:kind===4?-2:kind===30?job.client:job.target,dir,x,y,0,{},kind]);
    }
    const actors=cast.map(([id,dir,x,y,sector,cues,kind])=>({kind,
      name:id===-1?lead:id===-2?s.partner:RescueLearnsets.species[id]?.[0],
      leader:id===-1,partner:id===-2,x,y,dir,sector,cues,next:{},pose:2,height:0,active:!sector
    }));
    // The wake-up script sets and clears sleep in one beat. Show the hero
    // asleep during the preceding fade so the partner actually wakes them.
    if(set==="178/1"||set==="178/2")actors[0].sleep=true;
    if(set==="178/2")actors[1].sleep=true;
    // The partner dozes off outside the base until the first reaction.
    if(set==="101/18"){
      // The ground script starts Pelipper airborne before cue 7 lowers it.
      actors.find(a=>a.name==="Pelipper").height=RescueRecordData.delivery.high;
      const partner=actors[1];
      partner.sleep=true;
      const [wake,...later]=partner.cues[6];
      partner.cues={...partner.cues,6:[[wake[0],["call",32],...wake.slice(1)],...later]};
    }
    if(set==="101/17"){
      // The approach, refusal and acceptance are three roles for one partner.
      // Walk in alongside the hero, then move to the dialogue mark before
      // the choice. Keep the cue edits local to this visit.
      const [,partner,refusal]=actors;
      const [look]=partner.cues[6];
      partner.cues={...partner.cues,
        approach:[[["to",partner.x,308,256,false],["turn",6,4,2]]],
        6:[look,[["to",refusal.x,refusal.y,256,false],["turn",0,4,2],["signal",5]]]
      };
    }
    // Leave room for Ho-Oh’s tail and wings when facing Spinda.
    if(set==="1/45"&&lead==="Ho-Oh")actors.find(a=>a.leader).y+=16;
    const controllers=(RescueDirection.cameras[set]||[]).map(([x,y,sector,cues])=>({
      x,y,sector,cues,next:{},dir:0,active:!sector
    }));
    return {frame:0,set,map,team:s,actors,controllers,yard,image:imageFor(src),startedAt:performance.now()};
  }
  // A release starts a handler on the same frame as the owning script.
  // Only an explicit AWAIT_CUE blocks the owner. Drain unfinished movement
  // before handing control to the text box, which pauses the scene clock.
  function* perform(stage,owner,steps){
    for(const frame of schedule(stage,owner,steps)){
      advanceEffects(stage);
      yield frame;
    }
    // Text boxes suspend the script clock. Finish non-blocking fades
    // which outlasted the other commands in this beat.
    while(stage.fade?.remaining){advanceEffects(stage);yield;}
  }
  function advanceEffects(stage){
    stage.frame++;
    const f=stage.fade,q=stage.shake;
    if(f?.remaining){
      const left=Math.floor(--f.remaining*256/f.frames);
      f.alpha=(f.reveal?left:256-left)/256;
    }
    if(q&&--q.remaining<=0){
      q.remaining=q.period;
      const offset=()=>(Math.floor(Math.random()*4)-2)*q.scale;
      q.x=offset();q.y=offset();
    }
  }
  function* schedule(stage,owner,steps){
    const pending=[],signals=new Set();
    // The reunion controller can release the next cue during a walk.
    // Finish each actor's current action before starting its next one.
    const queues=stage.set==="101/68"?new Map():null;
    function* run(actor,actions){
      const queue=actions.slice();
      queues.set(actor,queue);
      yield* motion(stage,actor,queue,signals);
      queues.delete(actor);
    }
    function launch(id,sector){
      for(const actor of [...stage.actors,...(stage.controllers||[])]){
        if(id!=="entry"&&!actor.active&&actor.sector)continue;
        if(id==="entry"&&actor.sector!==sector)continue;
        if(actor===owner||!actor.cues[id])continue;
        if((stage.set==="101/17"||stage.set==="101/72")&&id==="entry"&&actor.partner){
          // Repeated refusals replay the reaction without spawning a copy.
          for(const other of stage.actors)if(other.partner)other.active=false;
          actor.next.entry=0;
        }
        const i=actor.next[id]||0,actions=actor.cues[id][i];
        if(!actions)continue;
        actor.active=true;actor.next[id]=i+1;
        if(queues?.has(actor)){
          queues.get(actor).push(...actions);
          continue;
        }
        const task=queues?run(actor,actions):motion(stage,actor,actions,signals);
        if(!task.next().done)pending.push(task);
      }
    }
    signals.broadcast=launch;
    function tick(){
      for(let i=pending.length-1;i>=0;i--)
        if(pending[i].next().done)pending.splice(i,1);
    }
    if(stage.controllers&&!stage.started){
      stage.started=true;
      launch("entry",0);
    }
    if(stage.set==="101/17"&&owner?.leader&&!stage.arrived){
      stage.arrived=true;
      launch("approach");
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
    for(const [op,x,y,z,flag,limit] of steps){
      if(op==="resume"){stage.actors[x].next[y]=z;continue;}
      if(op==="enter"){signals.broadcast("entry",x);continue;}
      if(op==="broadcast"){signals.broadcast(x);continue;}
      if(op==="hide"){a.active=false;continue;}
      if(op==="effect"){
        a.effect=x?{id:x,start:stage.frame}:null;
        continue;
      }
      if(op==="awaitEffect"){
        const duration=RescueDirection.groundEffects[stage.set][a.effect.id][2];
        while(stage.frame-a.effect.start<duration)yield;
        a.effect=null;
        continue;
      }
      if(op==="light"){stage.light=x?{x:a.x,y:a.y,id:x,start:stage.frame}:null;continue;}
      if(op==="awaitLight"){
        const light=stage.light,duration=RescueDirection.reunionEffects[light.id][2];
        while(stage.frame-light.start<duration)yield;
        continue;
      }
      if(op==="signal"){signals.add(x);continue;}
      if(op==="wait"){for(let t=0;t<x;t++)yield;continue;}
      if(op==="fade"){
        const fade=stage.fade={frames:x,remaining:x,reveal:y,color:z,alpha:x?+y:+!y};
        if(flag)while(stage.fade===fade&&fade.remaining)yield;
        continue;
      }
      if(op==="shake"){
        stage.shake=x?{remaining:0,scale:x===1?4:y,period:x===1?4:z,x:0,y:0}:null;
        continue;
      }
      if(op==="camera"){
        const actor=x===2?stage.actors.find(v=>v.leader):a;
        if(!actor)continue;
        const target=x===1?{x:actor.x,y:actor.y}:actor;
        const from=stage.camera||stage.focus||target;
        const pos={x:from.x,y:from.y};
        stage.camera=pos;
        // B24E camera modes 1/2/3 use a speed cap, a frame count,
        // or a frame count calculated from whole-pixel distance.
        if(y===1&&z>0){
          while(pos.x!==target.x||pos.y!==target.y){
            for(const axis of ["x","y"])
              pos[axis]+=Math.max(-z/256,Math.min(z/256,target[axis]-pos[axis]));
            yield;
          }
        }else if(y>=2&&z>0){
          const length=Math.floor(Math.hypot(Math.trunc(target.x-pos.x),Math.trunc(target.y-pos.y)));
          const frames=y===2?z:Math.max(1,Math.floor(length*256/z));
          for(let left=frames;left>0;left--){
            for(const axis of ["x","y"])
              pos[axis]+=Math.trunc((target[axis]-pos[axis])*256/left)/256;
            yield;
          }
        }
        stage.camera=target;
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
      if(op==="pose"){
        // Ground lives update the action and playback rate independently.
        if(x&255)a.pose=x&255;
        if(x&0xf00)a.rate=x&0xf00;
        a.poseStart=stage.frame;
      }
      if(op==="place"||op==="offset"||op==="elevate"){
        if(op==="elevate")a.height=x;
        else if(op==="offset"){a.x+=x;a.y+=y;}
        else {a.x=x??a.x;a.y=y??a.y;}
        for(let t=0;t<(op==="elevate"?y:z);t++)yield;
      }
      if(op==="track"){
        const target=stage.actors.find(v=>v.kind===x);
        if(target)yield* motion(stage,a,[["glide",target.x,target.y,y,true]],signals);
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
      if(op==="to"||op==="walk"||op==="glide"||op==="slide"||op==="drift"){
        const absolute=op==="to"||op==="glide";
        const dx=absolute?(x??a.x)-a.x:x,dy=absolute?(y??a.y)-a.y:y;
        const fromX=a.x,fromY=a.y;
        // Speed commands clamp each axis independently in 24.8 fixed point.
        // Timed commands instead interpolate both axes over the same duration.
        const timed=op==="glide"||op==="slide"||op==="drift";
        const length=timed?Math.hypot(dx,dy):Math.max(Math.abs(dx),Math.abs(dy));
        const frames=op==="drift"||(op==="glide"&&!flag)?z:timed?Math.max(1,Math.floor(length*256/z)):Math.ceil(length*256/z);
        const keepFacing=op!=="glide"&&flag;
        a.moving=true;
        for(let t=1;t<=frames;t++){
          if(limit!=null&&t>limit+1)break;
          const step=delta=>timed?Math.trunc(delta*t*256/frames)/256:
            Math.sign(delta)*Math.min(Math.abs(delta),t*z/256);
          const nx=fromX+step(dx),ny=fromY+step(dy);
          if(!keepFacing)a.dir=direction(nx-a.x,ny-a.y,a.dir);
          a.x=nx;a.y=ny;if(limit==null||t<=limit)yield;
        }
        a.moving=false;
      }
      if(op==="height"){
        const from=a.height,n=Math.ceil(Math.abs(x-from)*256/y);
        for(let i=1;i<=n;i++){a.height=from+(x-from)*i/n;yield;}
      }
      if(op==="reaction"){
        a.mark=stage.reactions?.[x-88];
        a.markStart=stage.frame;
      }
      if(op==="endReaction"&&a.mark){
        while(a.mark&&stage.frame-a.markStart<a.mark.length)yield;
        a.mark=null;
      }
      if(op==="call"){
        if(x===53)a.sleep=true;
        else if(x===32)a.sleep=false;
        else yield* motion(stage,a,RescueDirection.functions[x],signals);
      }
    }
  }
  function animate(sequence){
    // Run the same cues to completion without drawing intermediate motion.
    if(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches){
      while(!sequence.next().done){}
      return;
    }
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
  async function transition(s,set,job){
    if(current?.set===set&&current?.job===job)return;
    // Clear the last prompt before the next shot's opening animation.
    if(set)window.Screen?.say?.("");
    const table=RescueDirection.transitions;
    const outgoing=table[current?.set];
    if(outgoing?.length>1){
      await animate(perform(current,null,outgoing.at(-1)));
    }
    if(!set){current=null;return;}
    const stage=setup(s,set,job);
    stage.job=job;
    // Start the station clock only once the new background is available.
    const [reactions]=await Promise.all([globalThis.RescueSprites?.reactions(),stage.image.decode?.(),stage.yard?.decode?.(),
      ...stage.actors.filter(a=>a.name).map(a=>globalThis.RescueSprites?.load(a.name)?.ready)]);
    // Ninetales interrupts the clash before the whiteout lifts.
    if(set==="203/3"&&!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      stage.fade={alpha:1,color:0xffffff,remaining:0,frames:90};
    // The first three lines come from the darkness before the rescue party enters.
    if(set==="218/1")stage.fade={alpha:1,color:0,remaining:0,frames:30};
    const effects=set==="101/68"?RescueDirection.reunionEffects:RescueDirection.groundEffects[set];
    if(effects&&globalThis.RescueSprites){
      stage.lights={};
      await Promise.all(Object.entries(effects).map(async ([id,[file,index]])=>{
        stage.lights[id]=await RescueSprites.object(file,index);
      }));
    }
    stage.reactions=reactions;
    stage.startedAt=performance.now();
    current=stage;
    const sections=table[set];
    if(!sections)return;
    if(set==="1/20"){
      // Two empty views across the Square precede the party entrance.
      const group=stage.actors;
      stage.actors=[];
      await animate(perform(stage,null,sections[0]));
      await animate(perform(stage,null,[["cue",3],...sections[1]]));
      stage.actors=group;
      await animate(perform(stage,null,[["cue",3],...sections[2]]));
    }else await animate(perform(stage,null,sections[0]));
  }
  // Keep the plain page in Screen for input, text speed and the live region.
  // Only interpret controls from the ROM, never from a player's team name.
  function receiptPage(s,entry){
    const [key,index,first,second]=entry.receipt;
    const template=RescueDirection.receipts[key][index];
    const team=s.teamName||RescueStory.heroName(s)+" & "+RescueStory.partnerName(s);
    const values={"@first":first,"@second":second,"@team":team};
    const colors={"#CN":"#ffdf56","#CG":"#77faff","#C5":"#75cfff","#C4":"#8cff82","#R":"#fff"};
    const centered=template.startsWith("#+"),rows=[];
    const speaker=centered?"":RescueMissions.species(entry.job.client)+": ";
    const slot=centered?-1:RescueDirection.clientFaces.indexOf(entry.job.client);
    const portrait=slot<0?null:imageFor("rescue/scenes/clients");
    const {width,painter}=RescueOpening;
    let color="#fff";
    for(const line of template.split("\n")){
      const row={runs:[],width:0};
      if(!rows.length&&speaker){
        row.runs.push([speaker,"#ffdf56"]);row.width=width(speaker);
      }
      for(const token of line.trim().split(/(#C.|#R|#\+|@first|@second|@team)/)){
        if(!token||token==="#+")continue;
        if(Object.hasOwn(colors,token)){color=colors[token];continue;}
        const value=String(Object.hasOwn(values,token)?values[token]:token);
        row.runs.push([value,color]);row.width+=width(value);
      }
      rows.push(row);
    }
    // A long custom name or a local notice can require ordinary scrolling.
    if(Array.from(entry.text).some(c=>!RescueOpeningData.glyphs[c])||rows.length>3||rows.some(row=>row.width>210)||
      rows.map(row=>row.runs.map(([v])=>v).join("")).join(" ")!==entry.text)return null;
    const textbox=document.getElementById("textbox");
    return g=>{
      const {box,text,rect}=painter(g);
      box(6,120,228,64);
      if(portrait?.naturalWidth){
        box(12,70,48,48);
        g.drawImage(portrait,(slot%8)*40,(slot>>3)*40,40,40,16,74,40,40);
      }
      let offset=textbox.textContent.length;
      let y=144-8*(rows.length-1);
      for(const row of rows){
        let x=centered?120-(row.width>>1):14;
        for(const [value,tint] of row.runs){
          if(offset>0)text(value.slice(0,offset),x,y,tint);
          offset-=value.length;x+=width(value);
        }
        offset--;y+=16;
      }
      if(textbox.classList.contains("more"))
        for(let i=0;i<4;i++)rect(218+i,174+i,7-2*i,1,"#ffdf56");
    };
  }
  async function readReceipt(draw,text){
    const textbox=document.getElementById("textbox"),opacity=textbox.style.opacity;
    current.receipt=draw;
    textbox.style.opacity="0";
    try{await Screen.readPage(text);}
    finally{
      Screen.say("");
      textbox.style.opacity=opacity;
      delete current.receipt;
    }
  }
  async function play(s,pages,say,choose,nameTeam){
    const queue=pages.slice();
    let response;
    try{
      while(queue.length){
        const entry=queue.shift();
        if(typeof entry==="string"){
          await transition(s,null);await say(entry);continue;
        }
        // The agreement can span several lines with the same voice index.
        // Ask before reading the first reaction that uses the chosen name.
        if(+entry.key===0&&entry.index===38&&nameTeam){
          await nameTeam();
          nameTeam=null;
        }
        const {beat,key,index}=entry;
        if(entry.silent)window.Screen.say("");
        if(entry.panorama){
          await transition(s,entry.panorama);
          continue;
        }
        const picture=({towerView:"172/1",spirit:"175/1",voices:"176/1",wishBack:"175/2"})[key];
        if(picture||entry.card!=null){
          if(picture)await transition(s,picture);
          else{
            await transition(s,null);
            current={actors:[],card:true};
          }
          if(entry.card)await animate(perform(current,null,[["wait",entry.card]]));
        }
        if(beat){
          const [set,owner,steps]=beat;
          await transition(s,set,entry.job);
          const a=current.actors[owner];
          if(a)a.active=true;
          // These are walk-up conversations. The player comes from the live
          // map and has no slot in the NPC station. Keep script indices intact.
          if(a&&!current.listener&&(["1/39","1/51","1/52"].includes(set)||["Medicham","Lombre","Dive","Relic rumor","Shiftry"].includes(key))){
            const name=RescueFriends.speciesName(RescueFriends.leader(s));
            const side=key==="Shiftry";
            a.dir=side?2:0;
            current.listener={name,x:a.x+(side?20:0),y:a.y+(side?0:22),dir:side?6:4,pose:2,height:0};
          }
          current.focus=a||current.actors.find(v=>v.active);
          await animate(perform(current,a,steps));
        }
        if(entry.silent)continue;
        if(entry.claim&&!await entry.claim())continue;
        const text=entry.text;
        let portrait;
        if(current){
          const speaker=current.actors.find(a=>a.name&&(!["101/17","101/72"].includes(current.set)||a.active)&&text.startsWith((a.leader&&RescueStory.heroName(s)||a.partner&&RescueStory.partnerName(s)||a.name)+": "));
          // Offscreen calls can precede the actual entrance (e.g. Butterfree).
          if(speaker&&(speaker.active||!speaker.cues.entry?.[0].length)){
            speaker.active=true;current.focus=speaker;
            const cue=RescueDirection.portraits[key]?.[index];
            if(cue)portrait={name:speaker.name,cue};
          }
        }
        const receipt=entry.receipt&&window.RescueOpening?.painter&&window.Screen?.readPage&&receiptPage(s,entry);
        if(receipt)await readReceipt(receipt,text);
        else{
          if(portrait)current.portrait=portrait;
          try{await say(entry.speech||text);}
          finally{if(current)delete current.portrait;}
        }
        const exit=RescueDirection.exits[key]?.[index];
        // These stations finish with scripted movement before the next
        // station in the same event. A second voice page has no beat.
        const nextSet=queue[0]?.beat?.[0];
        const changingStation=beat?.[0]==="101/83"||(nextSet&&["192/2","203/2"].includes(beat?.[0]));
        if(exit&&beat&&!entry.question&&nextSet!==beat[0]&&(queue[0]?.key!==key||changingStation)){
          window.Screen?.say?.("");
          await animate(perform(current,current.actors[beat[1]],exit));
        }
        if(entry.question){
          const [options,branches]=entry.question;
          // Place the choice below the builders, clear of the hero and dialogue.
          const top=key==="handover"?8:0;
          const branch=branches[await choose(null,0,top,options,{ignoreB:true,fullHeight:key==="entry4"||key==="Western expedition"})];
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
              await say(line.speech||line.text);
            }
          }
        }
      }
      if(!continuing)await transition(s,null);
      return response;
    }finally{if(!continuing)current=null;}
  }
  const poseRates={0x100:0,0x200:0.5,0x300:1,0x400:2,0x800:0};
  function draw(g,actor){
    if(!current)return false;
    const {actors,camera,focus}=current;
    const image=current.yard||current.image;
    g.save();
    g.imageSmoothingEnabled=false;
    g.fillStyle=current.card?"#080918":"#11132d";g.fillRect(0,0,240,192);
    g.beginPath();g.rect(0,0,240,160);g.clip();
    const visible=actors.filter(a=>a.active&&a.name);
    if(current.listener)visible.push(current.listener);
    const lead=focus||visible[0];
    const nearby=lead?visible.filter(a=>Math.abs(a.x-lead.x)<106&&Math.abs(a.y-lead.y)<68):[];
    const mid=axis=>nearby.length?(Math.min(...nearby.map(a=>a[axis]))+Math.max(...nearby.map(a=>a[axis])))/2:lead?.[axis]||0;
    const reduce=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const shake=reduce?null:current.shake;
    // Script camera origins use a half-pixel bias and the actor foot position.
    let x=(camera?Math.trunc(camera.x-121.5):Math.round(mid("x")-120))+(shake?.x||0);
    let y=(camera?Math.trunc(camera.y-91.5):Math.round(mid("y")-65))+(shake?.y||0);
    if(image?.naturalWidth){
      // The Team Room images are cropped around the exit. Map 104 uses
      // the full room origin, with the bed at (240,236) and exit at y=388.
      const room=current.map===104;
      const dx=room?Math.floor(image.naturalWidth/2)-240:0;
      const dy=room?image.naturalHeight-388:0;
      x=Math.min(image.naturalWidth-240,Math.max(0,x+dx));
      const delays=RescueDirection.cycles[current.map];
      const height=image.naturalHeight/(delays?.length||1);
      let frame=0;
      if(delays&&!reduce){
        const elapsed=Math.floor((performance.now()-current.startedAt)*59.7275/1000);
        let time=elapsed%delays.reduce((sum,n)=>sum+n,0);
        while(time>=delays[frame])time-=delays[frame++];
      }
      y=Math.min(height-160,Math.max(0,y+dy));
      g.drawImage(image,x,y+frame*height,240,160,0,0,240,160);
      x-=dx;y-=dy;
      if(current.yard&&current.image.naturalWidth){
        const patch=current.image;
        const left=276-Math.floor(patch.naturalWidth/2)-x,top=312-patch.naturalHeight-y;
        g.drawImage(patch,left,top);
        if(current.set==="101/78"||current.team.story.includes("base"))drawFlag(g,current.team,left,top);
      }
    }
    const seen=new Set();
    for(const a of visible.sort((a,b)=>a.y-b.y)){
      const left=Math.round(a.x-x),top=Math.round(a.y-y),key=[a.name,left,top].join();
      if(seen.has(key)||left< -24||left>264||top< -24||top>192)continue;
      seen.add(key);
      g.fillStyle="#10142865";g.beginPath();g.ellipse(left,top,8,3,0,0,2*Math.PI);g.fill();
      const feet=top-Math.round(a.height),walking=a.moving||a.pose===5;
      const code=RescuePresentation.poses[a.pose]??0x807;
      const action=a.sleep?5:a.pose<=2?(walking?0:7):code&255;
      const loop=a.sleep||a.pose<=2||!!(code&0x800);
      const elapsed=current.frame-(a.poseStart??0);
      const speed=a.sleep?1:code&0x300&&a.pose>2?0:poseRates[a.rate]??1;
      const tick=a.pose<=2&&speed===1?RescueVisuals.clock():elapsed*speed;
      const purple=a.kind===71&&a.name==="Kecleon";
      if(purple){g.save();g.filter="hue-rotate(175deg)";}
      actor(g,a.name,left-8,feet-16,a.dir,walking,action,tick,loop,a.sleep&&!a.mark?{status:"Sleep"}:undefined);
      if(purple)g.restore();
      if(a.effect)RescueSprites.effect(g,current.lights[a.effect.id],left-8,feet-16,current.frame-a.effect.start);
      if(a.mark)RescueSprites.effect(g,a.mark,left-8,feet-16,current.frame-a.markStart);
    }
    for(const controller of current.controllers||[]){
      if(!controller.effect)continue;
      const {id,start}=controller.effect;
      RescueSprites.effect(g,current.lights[id],controller.x-x-8,controller.y-y-16,
        current.frame-start,RescueDirection.groundEffects[current.set][id][3]);
    }
    const light=current.light;
    if(light){
      const loop=RescueDirection.reunionEffects[light.id][3];
      RescueSprites.effect(g,current.lights[light.id],light.x-x-8,light.y-y-16,current.frame-light.start,loop);
    }
    if(current.set==="101/83"){
      g.fillStyle="rgba(15,21,78,0.46)";
      g.fillRect(0,0,240,160);
    }
    current.receipt?.(g);
    const fade=current.fade;
    if(fade?.alpha&&!(reduce&&fade.frames<15)){
      g.globalAlpha=fade.alpha;
      g.fillStyle="#"+fade.color.toString(16).padStart(6,"0");
      g.fillRect(0,0,240,160);
    }
    g.restore();
    return true;
  }
  return {draw,drawFlag,play,sequence,setup,perform,get portrait(){return current?.portrait;},get set(){return current?.set;},get frame(){return current?.frame;},get active(){return !!current;}};
})();
