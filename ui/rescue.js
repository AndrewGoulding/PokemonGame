window.RescueScreen=(()=>{
  "use strict";
  const {town,camp,woods,stalls}=Rescue,C=RescueCombat;
  const owns=map=>Rescue.places.includes(map)||map===camp||map===woods;
  function track(p){
    const {map,x,y}=p.location;
    let id=RescueSoundtrack.areas[RescueFriends.maps[map]?.mapId];
    if(map===woods&&Rescue.floor&&p.realms.rescue.run){
      id=RescueFloor.musicInfo(Rescue.floor,p.realms.rescue.run,x+56*y).songID??110;
    }else if(map===Rescue.base||map===Rescue.room)id=1;
    else if(map===Rescue.dojo)id=110;
    else if(map===camp)id=24;
    else if(map===Rescue.pond)id=16;
    return "rescue_"+(id??7);
  }
  // A file:// image can taint a canvas. Decode the bundled sheet once,
  // outside the synchronous menu renderer. The quiz also works text-only.
  async function readPortraits(){
    if(!window.RESCUE_PORTRAITS||!window.document)return null;
    try{
      const img=new Image();
      img.src=window.RESCUE_PORTRAITS;
      await img.decode();
      const canvas=document.createElement("canvas");
      canvas.width=40;canvas.height=40*RescueQuiz.names.length;
      const ctx=canvas.getContext("2d");
      ctx.drawImage(img,0,0);
      return ctx.getImageData(0,0,40,canvas.height).data;
    }catch(error){
      console.warn("Rescue Team portraits unavailable",error);
      return null;
    }
  }
  let portraitSheet;
  // Playback belongs to the current turn, never to saved dungeon state.
  let pendingHits,strike,displayHP,bossScene,pitScene,gangScene;
  const tracks=new WeakMap();
  const direction=(dx,dy)=>RescueResidents.directions.findIndex(([x,y])=>x===Math.sign(dx)&&y===Math.sign(dy));
  let focus;
  // B24E 0xF9CD8 and 0xF9E48. Use the party at the instant EXP was
  // awarded, before any recruitment or party changes later in the turn.
  function victoryLines(s,foe,{xp,recipients}){
    return [foe+" was defeated!",...recipients.map(n=>RescueStory.displayName(s,n)+" gained "+xp+" Exp. Points!")];
  }
  // Build one transcript for playback and the saved log. noteIndex marks
  // where this hit's results begin in the simulation's ordered notes.
  function battleFrames(s,report){
    const hits=report.animations||[],notes=report.notes||[];
    const frames=hits.map((hit,i)=>{
      const actor=hit.from.ally||hit.from.leader?RescueStory.displayName(s,hit.from.name):hit.from.name;
      const before=[];
      if(hit.flight){
        if(!hit.flight.continuation)before.push(actor+" threw the "+RescueItems.label(hit.flight.id)+"!");
      }else if(hit.move!=="Attack")before.push(actor+" used "+hit.move+"!");
      return {hit,before,impact:notes.slice(hit.noteIndex??0,hits[i+1]?.noteIndex??notes.length),finish:hit.reward?victoryLines(s,hit.to.name,hit.reward):[]};
    });
    return {intro:notes.slice(0,hits.length?hits[0].noteIndex??0:notes.length),frames};
  }
  // B24E Tiny Woods: a three-row translucent window, 12 pixels per line.
  // Delay each scroll independently of input so fast turns stay responsive.
  let feedback;
  const numbers=[];
  function showBattle(s,lines,hit,interval=150){
    if(!lines.length)return;
    const now=performance.now(),run=s.run;
    if(feedback?.run!==run||feedback.floor!==Rescue.floor)
      feedback={run,floor:Rescue.floor,rows:[],next:now};
    const colors=new Map(RescueFriends.party(s).map(n=>[RescueStory.displayName(s,n),"#f8f800"]));
    if(hit){
      for(const a of [hit.from,hit.to])if(a.name&&!a.ally&&!a.leader)colors.set(a.name,"#00f8f8");
      if(hit.move&&hit.move!=="Attack")colors.set(hit.flight?RescueItems.label(hit.flight.id):hit.move,"#58f858");
    }
    for(const message of lines){
      const spans=[];
      for(const [word,color] of colors){
        if(!word)continue;
        const start=message.indexOf(word);
        if(start===0||start>0&&[" used "," threw the "," missed "," effect on "," damage on "].some(v=>message.slice(0,start).endsWith(v)))
          spans.push({start,end:start+word.length,color});
      }
      let offset=0;
      for(const line of RescueOpening.wrap(message,200)){
        const start=message.indexOf(line,offset);
        offset=start+line.length;
        const at=Math.max(now,feedback.next);
        const turn=run.windActions??run.turns;
        const divider=feedback.rows.length>0&&feedback.turn!==turn;
        feedback.rows.push({line,spans,start,at,divider});
        feedback.turn=turn;
        feedback.next=at+interval;
      }
    }
    // Keep the transcript visible through a fight, including input pauses.
    feedback.until=feedback.next+3400;
  }
  function drawBattle(g,r,paint){
    const now=performance.now();
    if(feedback?.run!==r||feedback.floor!==Rescue.floor)return;
    if(feedback.until<=now){
      const {x,y}=Game.player.location;
      if(!r.board?.foes.some(({k})=>Math.abs(k%56-x)<=1&&Math.abs(Math.floor(k/56)-y)<=1))return;
    }
    const rows=feedback.rows;
    const duration=RescueVisuals.reduced?.matches?0:100;
    while(rows.length>3&&rows[3].at+duration<=now)rows.shift();
    const scroll=duration&&rows[3]?.at<=now?Math.floor((now-rows[3].at)*12/duration):0;
    const y=paint.message();
    g.save();g.beginPath();g.rect(16,y+1,208,38);g.clip();
    for(let i=0;i<Math.min(rows.length,4);i++){
      const {line,spans,start,at,divider}=rows[i];
      if(at>now)break;
      const top=y+2+12*i-scroll;
      if(divider&&top>y+2){
        g.fillStyle="#101010";g.fillRect(16,top-1,208,1);
        g.fillStyle="#f8f8f8";g.fillRect(16,top,208,1);
      }
      paint.text(line,20,top,"#f8f8f8");
      for(const span of spans){
        const left=Math.max(0,span.start-start),right=Math.min(line.length,span.end-start);
        if(right>left)paint.text(line.slice(left,right),20+RescueOpening.width(line.slice(0,left)),top,span.color);
      }
    }
    g.restore();
  }
  async function animate(report,player,staged){
    const s=player.realms.rescue,r=s.run;
    const {intro,frames}=battleFrames(s,report);
    const lines=intro.concat(frames.flatMap(f=>[...f.before,...f.impact,...f.finish]));
    if(r&&lines.length)r.messages=[...(r.messages||[]),...lines].slice(-Rescue.logLimit);
    if(!staged||player.location.map!==woods||!r)return;
    showBattle(s,intro);
    if(!frames.length)return;
    const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // The simulation has already resolved this turn. Advance the displayed
    // HP at each impact, keeping the saved run independent of playback.
    displayHP=report.animations.find(hit=>hit.to.leader)?.before;
    try{
      for(const [index,{hit,before,impact,finish}] of frames.entries()){
        pendingHits=frames.slice(index);
        const near=a=>Math.abs(a.x-player.location.x)<=5&&Math.abs(a.y-player.location.y)<=4;
        focus=player.realms.rescue.look&&[hit.from,hit.to].find(a=>a.ally&&!a.leader&&!near(a));
        if(!focus&&(hit.flight?!hit.flight.path.some(near):!near(hit.from)&&!near(hit.to)))continue;
        const {from,to}=hit;
        const dx=to.x-from.x,dy=to.y-from.y;
        const path=hit.flight?.path;
        const heading=path?direction(path[1].x-path[0].x,path[1].y-path[0].y):direction(dx,dy);
        // With motion disabled, spend the entire interval on the result.
        // Long projectiles otherwise leave only a few frames for the damage.
        const [attack]=await Promise.all([reduced||hit.passive?{impact:0,launch:0,length:0}:RescueSprites.attack(from.name,heading,hit.move),
          to.name&&RescueSprites.load(to.name)?.ready]);
        const pose={...attack};
        if(path&&!reduced){
          pose.launch=hit.flight.continuation?0:pose.launch;
          pose.impact=pose.launch+(hit.flight.arc?24:Math.min(60,6*(path.length-1)));
          pose.source=pose.projectile=undefined;
        }
        const bg=pose.background,lead=bg?.slot===0?bg.length:0;
        const duration=lead+Math.max(30,bg?.slot===1?pose.launch+bg.length:0,pose.length,pose.impact+17,
          pose.impact+Math.min(42,pose.target?.length||0),pose.launch+Math.min(42,pose.source?.length||0));
        showBattle(s,before,hit);
        let landed=false;
        strike={hit,...hit,...pose,heading,dx,dy,t:0,tick:-lead,reduced};
        await new Promise(done=>{
          const start=performance.now();
          function frame(now){
            strike.t=Math.max(0,Math.min(1,(now-start)/(reduced?290:duration*1000/RescueVisuals.hz)));
            strike.tick=strike.t*duration-lead;
            if(!landed&&strike.tick>=strike.impact){
              landed=true;
              if(/^[−+]\d+$/.test(hit.label)){
                const previous=numbers.findIndex(n=>n.x===to.x&&n.y===to.y);
                if(previous>=0)numbers.splice(previous,1);
                numbers.push({floor:Rescue.floor,at:RescueVisuals.clock(),x:to.x,y:to.y,label:hit.label.replace("−","-")});
              }
              if(to.leader)displayHP=hit.hp;
              showBattle(s,impact,hit);
            }
            if(strike.t<1)requestAnimationFrame(frame);else done();
          }
          requestAnimationFrame(frame);
        });
        showBattle(s,finish,hit);
      }
    }finally{pendingHits=null;strike=null;focus=null;displayHP=undefined;}
  }
  function fighter(g,name,x,y,state,leader=false,dir="down",moving=false,fx=state?.fx,low=false,team=false){
    if(state){
      if(state.runAway)fx={...fx,runAway:true};
      dir=state.facing??0;
      if(state.movedFrom!=null&&!state.followed){
        if(!tracks.has(state))tracks.set(state,performance.now());
        const remaining=Math.max(0,1-(performance.now()-tracks.get(state))/150);
        const dx=state.movedFrom%56-state.k%56,dy=Math.floor(state.movedFrom/56)-Math.floor(state.k/56);
        if(remaining&&Math.max(Math.abs(dx),Math.abs(dy))===1){
          x+=Math.round(dx*16*remaining);y+=Math.round(dy*16*remaining);moving=true;
        }
      }
    }

    // B24E 87704, 87D30, 88484. The cry comes from offscreen.
    const arrival=birdArrivals[tableau?.key];
    if(arrival&&name===arrival.name&&!leader){
      if(tableau.index<arrival.page)return;
      if(tableau.index===arrival.page&&tableau.tick!=null)y-=Math.max(0,arrival.height-5*tableau.tick);
      dir=0;
    }else if(arrival)dir=4;
    // All three guardian scripts call 0x85930(4) to face the team north.
    if((tableau?.key.startsWith("encounter")||tableau?.key==="retry29")&&(leader||!Rescue.floor.guardSpawns?.includes(state?.k)))dir=4;
    const latios=!team&&name==="Latios"&&RescueDirection.latiosPages[tableau?.key];
    if(latios)dir=0;
    const asleep=C.afflicted(fx,"Sleep");
    let action=asleep?5:moving?0:7,tick=RescueVisuals.clock(),loop=true;
    if(action===0&&state?.stride)tick=RescueSprites.stride(name,dir,state.stride,state.parity);
    const field=fieldScenes[tableau?.key];
    if(tableau?.key==="encounter26"){
      if(!team&&name==="Jirachi")return;
      if(team)dir=leader&&tableau.index===3&&tableau.tick>=10?lookAround(tableau.tick-10,4):4;
    }
    if(tableau?.key==="rescueMedicham"&&team)dir=4;
    if(team&&forestTimes[tableau?.key]){
      dir=4;
      const {key,index,tick}=tableau;
      if(leader&&!index&&(key==="encounter62"||key==="empty62"))dir=lookAround(tick,4);
      if(key==="encounter62"){
        y+=forestApproach(index,tick);
        if(index===1&&tick!=null){action=0;moving=true;}
      }
      if(key==="rescueSmeargle"&&index===2&&tick>=66&&tick<90){action=0;moving=true;}
    }
    if(field&&!leader&&name===field.boss){
      if(tableau.index<field.reveal)return;
      dir=0;
      if(tableau.index===field.reveal&&tableau.tick!=null&&field.drop){
        if(tableau.tick<field.delay)return;
        y-=field.drop[tableau.tick-field.delay]??0;
      }
    }else if(field)dir=4;
    if(tableau?.key==="encounter19"&&!leader&&name==="Kyogre"){
      if(tableau.index<4)return;
      dir=0;
    }
    if(tableau?.key==="encounter21"&&!leader&&name==="Deoxys"){
      if(tableau.index<2)return;
      dir=0;
    }
    if(tableau?.key==="encounter20"&&!leader&&name==="Lugia"){
      if(tableau.index<2)return;
      dir=0;
      if(tableau.index===5&&tableau.tick!=null){
        action=13;tick=tableau.tick;loop=false;
      }
    }
    if(strike){
      const {from,to,dx,dy,reduced}=strike;
      const matches=a=>leader?a.leader:!a.leader&&state?.k===a.y*56+a.x;
      if(!strike.passive&&matches(from)&&!strike.flight?.continuation){
        if(dx||dy||strike.flight)dir=strike.heading;
        if(!reduced&&strike.tick>=0){action=strike.action;tick=strike.tick;loop=false;}
      }else if(matches(to)&&!reduced&&strike.label.startsWith("−")&&strike.tick>=strike.impact){
        action=6;tick=strike.tick-strike.impact;loop=false;
      }
    }
    if(C.afflicted(fx,"Paralyzed")&&!RescueVisuals.reduced?.matches&&(RescueVisuals.clock()&2))x++;
    let shadow;
    if(team){
      const f=Rescue.floor,cell=state?.k??Game.player.location.y*56+Game.player.location.x;
      const water=[0,49,32,33,54].includes(f.theme)||
        (f.tiles[cell]>=3&&![46,48,59,70].includes(f.theme));
      shadow=water?"water":"land";
    }
    actor(g,name,x,y,dir,moving,action,tick,loop,fx,low,shadow);
    if(latios&&!tableau.index&&tableau.tick!=null){
      RescueSprites.effect(g,tableau.fx[323],x,y,tableau.tick-tableau.notice);
    }
    if(leader&&tableau?.key==="encounter62"&&!tableau.index&&tableau.tick>=87)
      RescueSprites.effect(g,tableau.fx[323],x,y,tableau.tick-87);
  }
  function impact(g,x,y){
    const {to,dx,dy,t,label,fainted,reduced,tick,impact}=strike;
    const landed=tick>=impact;
    const a=x+to.x*16+8,b=y+to.y*16+6;
    g.save();
    if(fainted&&to.name&&!to.leader){
      g.globalAlpha=landed?Math.max(0,1-(tick-impact)/17):1;
      actor(g,to.name,a-8,b-6,direction(-dx,-dy),false,landed&&!reduced?6:7,Math.max(0,tick-impact),false);g.globalAlpha=1;
    }
    if(!reduced){
      const {source,projectile,target,launch}=strike;
      RescueSprites.effect(g,source,a-8-16*dx,b-6-16*dy,tick-launch);
      if(landed&&label!=="Miss")RescueSprites.effect(g,target,a-8,b-6,tick-impact);
      if(projectile&&!landed&&tick>=launch){
        const remaining=(impact-tick)/(impact-launch);
        RescueSprites.effect(g,projectile,a-8-16*dx*remaining,b-6-16*dy*remaining,tick-launch,true);
      }
    }
    if(!landed&&strike.flight){
      const {path,arc,id}=strike.flight;
      if(!reduced&&tick>=strike.launch){
        const progress=(tick-strike.launch)/(impact-strike.launch),step=progress*(path.length-1);
        const i=Math.min(path.length-2,Math.floor(step)),p=path[i],q=path[i+1];
        const px=x+16*(p.x+(q.x-p.x)*(step-i)),py=y+16*(p.y+(q.y-p.y)*(step-i));
        const height=arc?Math.sin(progress*Math.PI)*36:0;
        if(arc){g.fillStyle="#0006";g.fillRect(Math.round(px)+4,Math.round(py)+10,8,3);}
        drawItem(g,id,Math.round(px),Math.round(py-height)-4);
      }
      g.restore();return;
    }
    if(!landed){
      if(tick<0||strike.background||reduced||strike.projectile||strike.source||Math.max(Math.abs(dx),Math.abs(dy))<=1){g.restore();return;}
      const d=16*(1-tick/impact);
      g.fillStyle="#ff962c";g.beginPath();g.arc(a-d*dx,b-d*dy,3,0,Math.PI*2);g.fill();
      g.fillStyle="#fffcd6";g.fillRect(a-d*dx-1,b-d*dy-1,3,3);
    }else{
      if(!reduced&&!strike.passive&&!strike.target&&tick-impact<7&&label.startsWith("−")){
        g.translate(a,b);g.rotate(t*2);g.fillStyle="#ffeb79";g.beginPath();
        for(let i=0;i<16;i++){g.rotate(Math.PI/8);g.lineTo(i%2?3:11,0);}
        g.fill();g.rotate(-t*2);g.translate(-a,-b);
      }
    }
    g.restore();
  }
  // Ground actors share the cutscene's AX animation clock and foot anchor.
  function groundActor(g,name,x,y,dir,move,parity){
    g.save();
    g.fillStyle="#10142865";g.beginPath();g.ellipse(x+8,y+16,8,3,0,0,2*Math.PI);g.fill();
    actor(g,name,x,y,dir,!!move,move?0:7,move?RescueSprites.stride(name,dir,move,parity):RescueVisuals.clock());
    g.restore();
  }
  function hero(g,s,x,y,dir,move,aiming,diagonal,parity){
    if(!s.run)return groundActor(g,RescueFriends.leader(s),x,y,dir,move,parity);
    const moving=!!move;
    // The field cursor is on the boss tile. Draw the combatants together
    // from the scheduler's positions in draw() until the encounter ends.
    if(bossScene?.s===s&&s.run)return;
    fighter(g,s.run?.fx?.form||RescueFriends.leader(s),x,y,null,true,s.run?RescueActions.aim(s,{facing:dir}):dir,moving,s.run?.fx,
      s.run&&(displayHP??s.run.hp)*4<=Rescue.leaderStats(s)[0],!!s.run);
    if(!s.run||moving||strike||tableau||(!aiming&&!diagonal))return;
    const m=g.getTransform(),cx=Math.round(m.a*(x+8)+m.e),cy=Math.round(m.d*(y+8)+m.f);
    g.save();g.setTransform(1,0,0,1,cx,cy);
    for(const d of aiming?[RescueActions.aim(s,{facing:dir})]:[1,3,5,7]){
      RescueVisuals.arrow(g,d,...RescueResidents.directions[d]);
    }
    g.restore();
  }
  function preview(name,s,sheet){
    const {hp,atk}=RescueProgress.stats(name,5);
    const move=RescueMoves.wild(name,5)[0],pp=RescueMoves.info.get(move).pp;
    const ink=[30,39,68],gold=[255,200,91],white=[255,252,230];
    s.fill(117,5,118,95,ink);
    s.fill(119,7,114,91,gold);
    s.fill(120,8,112,89,ink);
    if(sheet){
      const start=RescueQuiz.names.indexOf(name)*40*160;
      for(let i=0;i<40;i++){
        const row=start+i*160;
        s.px.set(sheet.subarray(row,row+160),((13+i)*240+125)*4);
      }
    }
    s.text("HP "+hp,172,16,white,ink);
    s.text("ATK "+atk,172,32,white,ink);
    s.text(name,125,55,gold,ink);
    const label=move+"  "+pp+" PP";
    s.text(label,125,73,white,ink,s.textWidth(label)>104?"small":"normal");
  }
  async function confirmName(s,value,title,say,{enterTeamName,confirm}){
    const story=RescueStory;
    for(;;){
      value=story.teamName(await enterTeamName(value,story.teamNameLimit,title));
      if(!value){await say(RescueScenes.emptyName);continue;}
      const width=Array.from(value).reduce((sum,c)=>sum+(window.RescueOpeningData?.glyphs[c]?.[0]??RescueDirection.nameWidths[c]??6),0);
      if(width>60){await say(RescueScenes.longName);continue;}
      if(await confirm(story.scene(s,"confirmName",false,[value])[0]))return value;
    }
  }
  async function quiz(s,choose,say=async()=>{},naming){
    portraitSheet??=readPortraits();
    const answers=[];
    for(const [i,q] of RescueQuiz.sample().entries()){
      const answer=await choose((i+1)+"/8  "+q.text,0,0,q.answers.map(a=>a[0]),{questionId:q.id});
      if(answer<0)return false;
      if(q.id===9&&answer===0){
        const follow=RescueQuiz.questions[55];
        const extra=await choose(follow.text,0,0,follow.answers.map(a=>a[0]),{questionId:follow.id});
        if(extra<0)return false;
        answers.push(follow.answers[extra]);
      }else answers.push(q.answers[answer]);
    }
    const gender=await choose("Are you a boy or a girl?",0,0,["Girl.","Boy."]);
    if(gender<0)return false;
    const {nature,name,description}=RescueQuiz.result(answers,1-gender);
    await say(naming?.descriptions?.[RescueQuizData.descriptions.indexOf(description)]??description);
    await naming?.reveal?.(name);
    const sheet=await portraitSheet;
    const pick=(prompt,names)=>choose(prompt,0,0,names,
      {portraits:names,shown:6,under:(surface,cursor)=>preview(names[cursor],surface,sheet)});
    for(;;){
      const answer=await choose("You seem to be the "+nature+" type!\nYour match is "+name+".",0,0,
        ["Keep "+name,"Pick another"],{portraits:[name],under:surface=>preview(name,surface,sheet)});
      if(answer<0)return false;
      const hero=answer===0?name:RescueQuiz.names[await pick("Choose your playable Pokémon.",RescueQuiz.names)];
      if(!hero)continue;
      const partners=RescueQuiz.partners(hero);
      if(naming)await say(RescueScenes.partnerChoice);
      const partner=partners[await pick("Choose your partner.",partners)];
      if(partner){
        if(naming){
          await say(RescueScenes.partnerName);
          const initial=partner===s.partner?RescueStory.partnerName(s):partner;
          const nick=await confirmName(s,initial,"PARTNER'S NICKNAME?",say,naming);
          const oldHero=s.nicknames?.[s.hero];
          if(s.nicknames){
            delete s.nicknames[s.partner];
            delete s.nicknames[s.hero];
            if(oldHero)s.nicknames[hero]=oldHero;
          }
          if(nick!==partner)(s.nicknames??={})[partner]=nick;
          await say(RescueScenes.quizEnd);
        }
        for(const n of [hero,partner])if(s.team)RescueFriends.standBy(s,n);
        const starting=!s.hero;
        Object.assign(s,{hero,partner,girl:gender===0});
        if(starting&&s.levels)RescueFriends.initialize(s);
        return true;
      }
    }
  }
  let inCave=false;
  const interior=new Image();
  interior.src="assets/world/rescue/luminous-cave.png";
  function drawCave(g,s){
    g.fillStyle="#01012e";g.fillRect(0,0,240,192);
    if(interior.naturalWidth)g.drawImage(interior,-85,-45);
    hero(g,s,112,113,"up",false);
  }
  const sheets=new Map(),biomes=new Map(),items=new Image();
  items.src="assets/world/rescue/items.png";
  const features=new Image();
  features.src="assets/world/rescue/presentation/features.png";
  // Fixed rooms 1–49 occupy the entire floor. Later IDs are local rooms.
  const fixedRoom=f=>f.params?.fixed_room_id>0&&f.params.fixed_room_id<=49;
  function feature(g,id,x,y){
    if(features.naturalWidth)g.drawImage(features,id*24,0,24,24,x,y,16,16);
  }
  function drawItem(g,id,x,y){
    const item=id||105; // The floor generator uses zero for loose Poké.
    if(items.naturalWidth)g.drawImage(items,(item%16)*16,Math.floor(item/16)*16,16,16,x+3,y+3,10.67,10.67);
  }
  // LoadDungeonTilesetAssets and the B24E eight-neighbour cell index.
  function cellIndex(f,i,j,t,hash,table){
    const type=!t?0:t>=3?1:2;
    let mask=0;
    for(const [bit,[dx,dy]] of RescueResidents.directions.entries()){
      const x=i+dx,y=j+dy;
      const other=x>=0&&x<56&&y>=0&&y<32?f.tiles[y*56+x]:0;
      if(type===0?!other:type===1?other===t:!!other)mask|=1<<bit;
    }
    const variant=hash>>>30;
    return table[(type*256+mask)*3+(variant===3?0:variant)];
  }
  function actor(g,name,x,y,dir="down",moving=false,action=moving?0:7,tick=performance.now()*.06,loop=true,fx,low,shadow){
    if(RescueSprites.draw(g,name,x,y,dir,action,tick,loop,fx,low,shadow))return;
    if(low||fx)RescueVisuals.status(g,x,y,fx,low);
  }
  // A few commemorative figures depict species outside the B24E roster.
  // Keep their static art separate from the playable party's animation path.
  function figure(g,name,x,y){
    if(RescueSprites.draw(g,name,x,y,"down",7,0))return;
    const sheet=window.DEX[name]?.id;
    if(!sheet)return;
    if(!sheets.has(sheet)){
      const img=new Image();
      img.src="assets/world/sprites/follow/"+sheet+".png";
      sheets.set(sheet,img);
    }
    const img=sheets.get(sheet),size=img.naturalHeight;
    if(size)g.drawImage(img,0,0,size,size,x+8-size/2,y+16-size,size,size);
  }
  function visitor(s){
    const entry=RescueStory.at(s,"visitor")[0];
    return RescueStory.visitorSpecies[entry?.key]||(RescueRecords.hungry(s)||RescueRecords.droppedApple(s)?"Munchlax":"Pidgey");
  }
  // The supplied Pikachu yard includes the entire forest and crossroads.
  // Other yards, including every construction stage, overlay just the garden.
  const baseImages=new Map();
  function drawBase(g,x,y,s,inside){
    const style=Rescue.baseStyle(s);
    const complete=RescueStory.has(s,"base");
    const building=s.cleared.includes(42)&&!complete;
    // Completed exteriors have individual flags and mailboxes for each hero.
    const stage=complete?"finished-":building?"build-":"";
    const yard=complete?RescueQuiz.hero(s):"yard-"+style;
    const key=stage+(inside?"room-"+style:yard);
    if(key!=="yard-4"){
      if(!baseImages.has(key)){
        const img=new Image();
        img.src="assets/world/rescue/base/"+key+".png";
        baseImages.set(key,img);
      }
      const img=baseImages.get(key);
      if(inside){
        g.fillStyle="black";g.fillRect(x-240,y-160,816,592);
        if(img.naturalWidth)g.drawImage(img,x+168-Math.floor(img.naturalWidth/2),y+264-img.naturalHeight);
        return;
      }
      if(img.naturalWidth){
        const left=x+276-Math.floor(img.naturalWidth/2),top=y+312-img.naturalHeight;
        g.drawImage(img,left,top);
        if(complete)RescueDirector.drawFlag(g,s,left,top);
      }
    }
    const spots={"Bonsly Doll":["Bonsly",176],"Lucario Statue":["Lucario",208],
      "Weavile Fig":["Weavile",336],"Mime Jr. Fig":["Mime Jr.",368]};
    for(const trophy of RescueRecords.decorations(s)){
      const [name,left]=spots[trophy];
      g.save();
      g.fillStyle="#544b43";g.fillRect(x+left-4,y+318,24,5);
      g.fillStyle="#968671";g.fillRect(x+left-3,y+318,22,4);
      g.fillStyle="#d2c3a1";g.fillRect(x+left-4,y+317,24,2);
      g.fillStyle="#f8ce62";g.fillRect(x+left+5,y+320,6,2);
      if(name==="Lucario")g.filter="grayscale(1)";
      figure(g,name,x+left,y+(name==="Lucario"?304:303));g.restore();
    }
    if(s.records.inbox.length||s.missions?.mail.length){
      const icon=s.records.inbox.length?"📰":"✉";
      RescueOpening.painter(g).text(icon,x+243,y+237,"#ffdf56");
    }
    for(const npc of Rescue.residents(s,Rescue.base))
      groundActor(g,npc.name,x+npc.x*16,y+npc.y*16,npc.dir);
  }
  const areaImages=new Map();
  function artwork(id){
    if(!areaImages.has(id)){
      const img=new Image();
      img.src=id==="map"&&window.RESCUE_MAP||id==="regions"&&window.RESCUE_REGIONS||"assets/world/rescue/friends/"+id+".png";
      areaImages.set(id,img);
    }
    return areaImages.get(id);
  }
  // Keep the focus centered until the viewport reaches a map edge.
  function camera(focus,size,view){
    return size<view?Math.floor((view-size)/2):Math.min(0,Math.max(view-size,Math.round(view/2-focus)));
  }
  // wmapspr AX tracks. The base has a red marker, dungeons yellow,
  // Friend Areas blue, and the selected destination gets a gold ring.
  async function mapArt(regions=false){
    const map=artwork(regions?"regions":"map");
    const [base,dungeon,area,selected]=await Promise.all([12,1,2,3].map(id=>RescueSprites.object("map",id)));
    await map.decode();
    const pin=(g,x,y,icon)=>RescueSprites.effect(g,icon,x-8,y-16,0);
    return {map,pin,base,dungeon,area,selected};
  }
  let departing=false,journey;
  // B24E AnimateMonPath: one second at each end and two pixels per frame.
  async function travelMap(s,zone){
    if(typeof document==="undefined"||globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
    const leader=RescueFriends.leader(s);
    const [art]=await Promise.all([mapArt(),RescueSprites.load(leader)?.ready]);
    const {map,pin,base,dungeon}=art;
    const [x,y]=RescueVerified.pins[63], [tx,ty]=RescueVerified.pins[zone];
    const frames=Math.max(1,Math.floor(Math.max(Math.abs(tx-x),Math.abs(ty-y))/2));
    const start=performance.now();
    let skip=0;
    const advance=e=>{
      const frame=(performance.now()-start)*.06;
      if(frame>=60&&frame<60+frames&&["z","x","b"," "].includes(e.key.toLowerCase()))skip=60+frames-frame;
    };
    document.addEventListener("keydown",advance);
    try{
      journey=g=>{
        const frame=Math.floor((performance.now()-start)*.06+skip);
        const t=Math.min(frames,Math.max(0,frame-60))/frames;
        const px=x+Math.trunc((tx-x)*t),py=y+Math.trunc((ty-y)*t);
        const dx=Math.max(0,Math.min(240,Math.max(px-192,Math.min(x-120,px-48))));
        // Extend the native 160-line view by 16 pixels above and below.
        const dy=Math.max(0,Math.min(128,Math.max(py-112,Math.min(y-80,py-48))-16));
        g.drawImage(map,dx,dy,240,192,0,0,240,192);
        for(const i of new Set([...s.cleared,zone,63])){
          const point=RescueVerified.pins[i];
          if(point)pin(g,point[0]-dx,point[1]-dy,i===63?base:dungeon);
        }
        const dir=frame<60?0:(Math.round(Math.atan2(tx-x,ty-y)*4/Math.PI)+8)%8;
        actor(g,leader,px-dx-8,py-dy-16,dir,true,0,frame);
        if(t===1){
          const {box,text}=RescueOpening.painter(g);
          const top=py-dy<=96?164:4;
          box(92,top,136,24);text(Rescue.zones[zone].name,160,top+6,"#fff",true);
        }
        g.fillStyle="rgba(0,0,0,"+Math.max(0,1-frame/31,(frame-120-frames)/16)+")";
        g.fillRect(0,0,240,192);
      };
      while((performance.now()-start)*.06+skip<136+frames)await new Promise(requestAnimationFrame);
    }finally{document.removeEventListener("keydown",advance);journey=null;}
  }
  function drawScene(g,map){
    if(window.RescueDirector?.draw(g,actor))return true;
    if(!departing||map===woods)return false;
    g.save();g.fillStyle="black";g.fillRect(0,0,240,192);
    if(journey)journey(g);
    g.restore();return true;
  }
  async function atlas(areas,s,regions=false){
    const {map,pin,base,dungeon,area,selected}=await mapArt(regions);
    const ink="#172339",gold="#ffdf56",white="#fff";
    return ({g,rect,box,text},index)=>{
      const a=areas[index];
      if(!a.pin){
        rect(0,0,240,192,ink);
        text(a.name,8,74,white);
        text("Up/Down   A Visit   B Back",8,170,gold);
        return;
      }
      const dx=camera(a.pin[0],map.naturalWidth,240),dy=camera(a.pin[1],map.naturalHeight,160);
      g.drawImage(map,dx,dy);
      if(!regions){
        const [x,y]=RescueVerified.pins[63];
        pin(g,x+dx,y+dy,base);
      }
      for(const place of areas){
        if(!place.pin)continue;
        const x=place.pin[0]+dx,y=place.pin[1]+dy;
        if(x<0||x>=240||y<0||y>=160)continue;
        pin(g,x,y,regions?area:dungeon);
      }
      pin(g,a.pin[0]+dx,a.pin[1]+dy,selected);
      const top=158;
      box(1,154,238,38);
      text(a.name,10,top+2,white);
      text((index+1)+" / "+areas.length,188,top+2,gold);
      text(a.region||"Up/Down   A Visit   B Back",10,top+15,gold);
      if(a.capacity!=null)text(RescueFriends.residents(s,a).length+" / "+a.capacity,184,top+15,white);
    };
  }
  function drawArea(g,a,px,py,s,me,w,h){
    const img=artwork(a.id),m=WORLD_MAPS[a.map],now=performance.now();
    const x=camera(px+4,m.width*8,w),y=camera(py+4,m.height*8,h);
    g.save();
    g.fillStyle="#101627";g.fillRect(0,0,w,h);
    if(img.naturalWidth)g.drawImage(img,x,y);
    if(Overworld.idle())Rescue.wander(a,me,now);
    const actors=[{name:RescueFriends.leader(s),x:px,y:py,dir:me.facing,moving:!!me.move}];
    for(const npc of m.signs){
      const t=npc.from?Math.max(0,1-(now-npc.from.time)/350):0;
      actors.push({name:npc.name,dir:npc.dir,moving:t>0,
        x:8*npc.x+Math.round(t?8*t*(npc.from.x-npc.x):0),
        y:8*npc.y+Math.round(t?8*t*(npc.from.y-npc.y):0)});
    }
    for(const v of actors.sort((a,b)=>a.y-b.y)){
      if(s.team.includes(v.name)){
        g.fillStyle="#ffdc4a";g.fillRect(x+v.x,y+v.y+6,8,2);
      }
      actor(g,v.name,x+v.x-4,y+v.y-8,v.dir,v.moving);
    }
    // Mark reachable exit tiles without drawing a label over the player.
    for(const k of a.exits){
      if(!a.reachable.has(k))continue;
      const ex=x+(k%m.width)*8,ey=y+Math.floor(k/m.width)*8;
      g.fillStyle="#192039de";g.fillRect(ex,ey+5,8,3);
      g.fillStyle="#ffe4a2";g.fillRect(ex+1,ey+6,6,1);
    }
    g.restore();
  }
  function draw(g,map,x,y,p,walk,aiming){
    if(map===Rescue.base||map===Rescue.room)return drawBase(g,x,y,p.realms.rescue,map===Rescue.room);
    if(map===Rescue.office||map===Rescue.pond){
      for(const npc of Rescue.residents(p.realms.rescue,map))
        groundActor(g,npc.name,x+npc.x*16,y+npc.y*16,npc.dir);
    }
    if(map===Rescue.office)return actor(g,"Pelipper",x+24*16,y+16*16);
    if(map===Rescue.dojo){
      if(RescueStory.dojoOpen(p.realms.rescue))actor(g,"Makuhita",x+17*16,y+14*16);
      else{
        const a=x+17*16,b=y+14*16;
        for(const [dx,dy,w,h,color] of [[6,5,4,11,"#573523"],[0,0,16,12,"#49291b"],[1,1,14,10,"#c98843"],
          [3,2,10,8,"#ffe6a2"],[4,4,8,1,"#875331"],[4,6,6,1,"#875331"],[4,8,7,1,"#875331"]]){
          g.fillStyle=color;g.fillRect(a+dx,b+dy,w,h);
        }
      }
      return;
    }
    if(map===Rescue.pond){
      if(RescueEvolution.unlocked(p.realms.rescue)){
        const a=x+12*16,b=y+11*16;
        for(const [w,h,color] of [[18,10,"#857044"],[14,7,"#493733"],[10,5,"#201932"]]){
          g.fillStyle=color;g.fillRect(a+10-w/2,b+14-h,w,h);
        }
        g.fillStyle="#ffef94";g.fillRect(a+9,b+6,2,2);
      }
      actor(g,"Whiscash",x+14*16,y+11*16);
      return;
    }
    if(map===town){
      for(const npc of Rescue.squarePeople(p.realms.rescue))
        groundActor(g,npc.name,x+npc.x*16,y+npc.y*16,npc.dir);
      groundActor(g,visitor(p.realms.rescue),x+35*16,y+15*16);
      for(const [tx,ty,name,,cx,cy] of stalls){
        if(!Rescue.stallOpen(p.realms.rescue,name))continue;
        const purple=name==="PurpleKecleon";
        g.save();
        if(purple)g.filter="hue-rotate(175deg)";
        actor(g,purple?"Kecleon":name,x+(cx==null?tx*16:cx-8),y+(cy==null?ty*16:cy-16));
        g.restore();
      }
      return;
    }
    const f=map===camp?Rescue.campsite:Rescue.floor,run=map===camp?{seed:21}:p.realms.rescue.run;
    if(!f||!run)return;
    g.save();g.imageSmoothingEnabled=false;
    const fixedMap=f.theme>=64&&f.theme<=75;
    const theme=fixedMap||window.RescueCells?.[f.theme]?f.theme:19;
    const table=window.RescueCells?.[theme];
    if(!biomes.has(theme)){
      const sheet=new Image();
      sheet.src="assets/world/rescue/cells/"+theme+".png";
      biomes.set(theme,sheet);
    }
    const sheet=biomes.get(theme);
    const left=Math.floor(-x/16),top=Math.floor(-y/16);
    for(let j=top;j<=top+12;j++)for(let i=left;i<=left+15;i++){
      const k=j*56+i,t=i<0||i>=56?0:f.tiles[k]||0;
      const a=x+i*16,b=y+j*16;
      const hash=(Math.imul(k,2654435761)^run.seed)>>>0;
      if(fixedMap&&sheet.naturalWidth){
        // These arenas use authored 24 x 24 cell maps instead of terrain masks.
        g.drawImage(sheet,i*24,j*24,24,24,a,b,16,16);
      }else if(table&&sheet.naturalWidth){
        const n=cellIndex(f,i,j,t,hash,table);
        g.drawImage(sheet,n%20*24,Math.floor(n/20)*24,24,24,a,b,16,16);
      }else{
        g.fillStyle=!t?"#805234":t>=3?"#398ed4":"#78b850";g.fillRect(a,b,16,16);
      }
    }
    if(map===camp){
      actor(g,"Kangaskhan",x+23*16,y+14*16);
      g.restore();return;
    }
    if(aiming&&!strike&&!tableau&&map===woods){
      const a=x+p.location.x*16,b=y+p.location.y*16;
      const [dx,dy]=RescueResidents.directions[RescueActions.aim(p.realms.rescue,p.location)];
      g.lineWidth=4/3;
      if(p.realms.rescue.grids){
        g.strokeStyle="#fff89080";
        for(let i=left;i<=left+15;i++)for(let j=top;j<=top+12;j++){
          if(f.tiles[j*56+i]===1)g.strokeRect(x+i*16+2/3,y+j*16+2/3,44/3,44/3);
        }
      }
      g.strokeStyle="#e04060bf";
      for(let i=0;i<10;i++){
        const k=(p.location.y+i*dy)*56+p.location.x+i*dx;
        if(i&&!f.tiles[k])break;
        g.strokeRect(a+i*dx*16+2/3,b+i*dy*16+2/3,44/3,44/3);
      }
    }
    if(strike)RescueVisuals.screen(g,strike);
    else if(map!==camp)RescueVisuals.weather(g,f,run.weather);
    if(f.shop){
      for(const k of f.shop.carpet){
        const a=x+k%56*16,b=y+Math.floor(k/56)*16;
        g.fillStyle="#a63341ce";g.fillRect(a,b,16,16);
        g.fillStyle="#edaa69";g.fillRect(a+7,b+6,2,4);g.fillRect(a+6,b+7,4,2);
      }
      const k=f.shop.keeper;
      if(!run.thief)actor(g,RescueFloor.keeperName,x+k%56*16,y+Math.floor(k/56)*16);
    }
    for(const [tile,id] of Object.entries(f.traps||{})){
      const k=+tile;
      if(!visibleTrap(p.realms.rescue,k,id))continue;
      const a=x+k%56*16,b=y+Math.floor(k/56)*16;
      feature(g,id-1,a,b); // Browser trap IDs are one-based.
    }
    for(const [tile,id] of Object.entries({...f.loot,...f.shop?.goods})){
      const k=+tile;if(!f.tiles[k]||run.basket?.includes(k))continue;
      let a=x+k%56*16,b=y+Math.floor(k/56)*16;
      // B24E 0x4687C. Each group leaves its origin together and lands
      // after 24 frames. The final loot tiles are already save-stable.
      const flight=wishStage?.flights?.[k];
      if(flight){
        const t=RescueVisuals.clock()-wishStage.start-flight.start;
        if(t<0)continue;
        if(t<24){
          const remaining=(23-t)/24;
          a+=((flight.center%56)-(k%56))*16*remaining;
          b+=(Math.floor(flight.center/56)-Math.floor(k/56))*16*remaining;
          b-=Math.sin(t*85*Math.PI/2048)*32;
        }
      }
      drawItem(g,id,a,b);
    }
    for(const [k,kind] of Object.entries(f.objects)){
      const a=x+k%56*16,b=y+Math.floor(k/56)*16;
      if(kind==="Berry"||kind==="Money"){
        drawItem(g,kind==="Berry"?55:105,a,b);
      }else{
        const state=run.board?.foes.find(v=>v.k===+k)??f.initial?.[k],fx=state?.fx;
        // An enemy can flee later in this same turn. Hold it on the
        // attacked square until the hit resolves, then play its step.
        const point=state?.id!=null&&pendingHits?.find(({hit})=>hit.to.id===state.id&&!hit.to.ally)?.hit.to;
        const cell=point?point.y*56+point.x:+k;
        const pose=point?{...state,k:cell}:state;
        const left=x+cell%56*16,top=y+Math.floor(cell/56)*16;
        fighter(g,fx?.form||kind,left,top,pose);
        if(run.identify&&fx?.held){g.fillStyle="#ffe18b";g.fillRect(left+11,top,4,4);}
      }
    }
    if(f.treasure&&!f.treasure.locked&&run.zone===36){
      const {k,item}=f.treasure;
      drawItem(g,solarTile(RescueEvolution.prize(p.realms.rescue,item)),x+k%56*16,y+Math.floor(k/56)*16);
    }else if(f.treasure){
      const k=f.treasure.locked?f.treasure.door:f.treasure.k,a=x+k%56*16,b=y+Math.floor(k/56)*16;
      g.fillStyle="#48221d";g.fillRect(a+1,b+3,14,11);
      g.fillStyle="#ffbf3e";g.fillRect(a+2,b+4,12,3);g.fillRect(a+2,b+8,12,5);
      g.fillStyle="#9f4727";g.fillRect(a+4,b+8,8,5);
      g.fillStyle="#fff2ad";g.fillRect(a+6,b+6,4,4);
    }
    if(pitScene===f)for(const [k,name] of f.rescuers)actor(g,name,x+k%56*16,y+Math.floor(k/56)*16);
    if(f.client!=null){
      const cx=x+f.client%56*16,cy=y+Math.floor(f.client/56)*16;
      actor(g,RescueMissions.species(RescueMissions.objective(p.realms.rescue).target),cx,cy);
      g.fillStyle="#ffdc44";g.fillRect(cx+7,cy-13,3,6);g.fillRect(cx+7,cy-5,3,2);
    }
    // 0x8ABC4 gives dungeon coordinates in 24px cells, before the camera pan.
    if(tableau?.key==="encounter29"&&!tableau.index&&tableau.tick!=null){
      RescueSprites.effect(g,tableau.fx[445],x+252/1.5-8,y+112/1.5-16,tableau.tick);
    }
    const a=x+f.goal%56*16,b=y+Math.floor(f.goal/56)*16;
    if(forestTimes[tableau?.key])forestActor(g,a,b,tableau);
    else if(tableau?.key==="rescueMedicham")wishActor(g,a,b,tableau);
    else if(tableau?.key==="encounter26"||wishStage){
      const k=f.guardSpawns?.[0]??f.goal;
      wishActor(g,x+k%56*16,y+Math.floor(k/56)*16,tableau||wishStage);
    }else if(bossScene?.f===f){
      const {hero:h,primary:t}=bossScene;
      fighter(g,h.fx.form||h.name,x+h.x*16,y+h.y*16,null,true,direction(t.x-h.x,t.y-h.y),false,h.fx,h.hp*4<=h.max,true);
      if(t.hp)fighter(g,t.fx.form||t.name,x+t.x*16,y+t.y*16,
        {k:t.y*56+t.x,facing:direction(h.x-t.x,h.y-t.y),fx:t.fx});
    }else if(f.target&&!f.guardSpawns&&run.wish==null)actor(g,f.target,a,b);
    else if(!f.autoClear&&tableau?.key!=="empty21"&&!Rescue.mirageActive(run,f)){
      feature(g,fixedRoom(f)?6:Rescue.zones[run.zone].up?23:22,a,b);
    }
    // While the hero is in transit the scheduler still has the old tile.
    // Preview an uncontested follow step and don't play it again at arrival.
    let behind=walk&&p.location.y*56+p.location.x;
    // Draw teammates over floor features, including adjacent stairs.
    for(const state of run.board?.allies||Rescue.arrival||[]){
      const {k,name}=state;
      let left=x+k%56*16,top=y+Math.floor(k/56)*16,pose=state,moving=false;
      if(behind!=null){
        const dx=behind%56-k%56,dy=Math.floor(behind/56)-Math.floor(k/56);
        if(!run.tactics?.[name]&&!C.afflicted(run.allyFx?.[name],"Sleep")&&Math.max(Math.abs(dx),Math.abs(dy))===1&&
          !run.board?.foes.some(v=>Math.max(Math.abs(v.k%56-k%56),Math.abs(Math.floor(v.k/56)-Math.floor(k/56)))<=1)){
          const t=Math.min(16,walk.t*16/walk.dist);
          left+=dx*t;top+=dy*t;moving=true;
          pose={k,facing:direction(dx,dy),stride:walk,parity:(k%56+Math.floor(k/56))&1};
          behind=k;
        }else behind=null;
      }
      const hp=run.recruitHP?.[name]??run.allyHP?.[name];
      fighter(g,run.allyFx?.[name]?.form||RescueFriends.speciesName(name),left,top,pose,false,"down",moving,run.allyFx?.[name],
        hp!=null&&hp*4<=RescueProgress.stats(name,RescueFriends.level(p.realms.rescue,name),p.realms.rescue).hp,true);
    }
    // The board already reflects the last hit. Keep combatants on their
    // tiles until their own defeat, including during asset loads and combos.
    for(const {hit} of pendingHits||[]){
      const t=hit.to;
      if(hit===strike?.hit||!hit.fainted||!t.name||t.leader)continue;
      if(t.ally?run.board?.allies.some(v=>v.name===t.name):t.id!=null&&run.board?.foes.some(v=>v.id===t.id))continue;
      fighter(g,t.name,x+t.x*16,y+t.y*16,{k:t.y*56+t.x,facing:direction(hit.from.x-t.x,hit.from.y-t.y)});
    }
    if(strike)impact(g,x,y);
    // OBJ 534 floats for 60 frames, independently of the next attack.
    // Record screen coordinates here and paint above the leader in hud().
    const transform=g.getTransform();
    for(const n of numbers){
      n.cx=Math.round(transform.a*(x+n.x*16+8)+transform.e);
      n.feet=Math.round(transform.d*(y+n.y*16+16)+transform.f);
    }
    g.restore();
  }
  // Temporary dungeon cutscenes never advance the combat scheduler or its RNG.
  let tableau,wishStage;
  // 0x808B2F4 and 0x808C9C4. Keep the cutscene actors separate from
  // the turn scheduler, including Jirachi after its defeat.
  const sleepEffect=RescueDirection.wishEffects[99][2];
  const wishTimes={
    rescueMedicham:[77,36,90,0,0,54],encounter26:[64,0,0,87,0,242,10],
    wishSleep:[30,0,0,85+sleepEffect],wishAwake:[30,160,0,10,87],wishPower:[10,40],
    wishEnd:[0,0,85+sleepEffect],wishGood:[0,10]
  };
  function lookAround(t,dir){
    if(t==null)return dir;
    const steps=t<23?-Math.min(2,1+(t>>2)):t<54?-2+Math.min(4,1+((t-23)>>2)):2-Math.min(2,1+((t-54)>>2));
    return (dir+steps+8)%8;
  }
  // B24E 808C5C0 and 808CBB0. The GBA moves 24 pixels per tile,
  // while our dungeon tiles are 16 pixels. Keep these offsets visual only.
  const forestTimes={
    encounter62:[97,96,34],empty62:[87,0],celebiJoined:[109,10,118],
    celebiRefused:[10,38,72],rescueSmeargle:[87,36,170,54],empty53:[56,0]
  };
  function forestApproach(index,tick){
    // Four 24-frame steps north. The camera travels with the leader.
    return index===0?64:index===1&&tick!=null?Math.max(0,64-Math.round(tick*2/3)):0;
  }
  function forestCamera(){
    // The Stormy Sea camera shifts 16 source pixels north of the leader
    // (0x8C16E). Dungeon cells render at 16 rather than 24 pixels.
    if(tableau?.key==="encounter19"||tableau?.key==="empty19")return 11;
    if(RescueDirection.bossPages[tableau?.key]){
      // These rooms place the boss next to the leader. Scale the ROM pan
      // to keep both sprites above the four-line dialogue box.
      return tableau.returning?Math.max(0,6*(1-tableau.tick/16)):6;
    }
    if(tableau?.key==="encounter29"){
      const {index,tick,notice,ending}=tableau,f=Rescue.floor;
      // Aim 32 source pixels below Latios. The field uses 16px cells at 1.5x.
      const shift=(Math.floor(f.start/56)-Math.floor((f.guardSpawns?.[0]??f.goal)/56))*16-32/1.5;
      const fraction=ending?1-tick/16:!index&&tick!=null?(tick-notice+26)/24:1;
      return Math.round(shift*Math.max(0,Math.min(1,fraction)));
    }
    if(!forestTimes[tableau?.key])return 0;
    const {key,index,tick}=tableau,t=tick??Infinity;
    if(key==="encounter62")return 10-forestApproach(index,tick);
    if(key==="empty53")return index?0:Math.round((56-Math.min(56,t))*2/3);
    if(key==="rescueSmeargle")return index<2?48:index===2?48-Math.round(Math.max(0,Math.min(56,t-10))*2/3):11;
    return 10;
  }
  function forestActor(g,x,y,{key,index,tick,fx,ending}){
    if(key.startsWith("empty"))return;
    const smeargle=key==="rescueSmeargle",t=tick??Infinity;
    let dir=0,action=7,start=0;
    if(smeargle){
      if(index===0)dir=lookAround(t,0);
      if(index===1)dir=(8-Math.min(4,Math.max(0,1+Math.floor((t-10)/4))))%8;
      if(index===2){
        dir=Math.max(0,4-Math.max(0,1+Math.floor((t-154)/4)));
        if(t>=122&&t<154)RescueSprites.effect(g,fx[323],x,y-16,t-122);
      }
      const approach=index<2?0:index===2?Math.max(0,Math.min(24,t-66)):24;
      y-=32-Math.round((approach+(ending?Math.min(24,t):0))*2/3);
      if(ending&&t<24)action=0;
    }else if(key==="encounter62"){
      if(index===0)return;

    }else if(key==="celebiJoined"&&index!==1&&tick!=null){
      action=13;start=index===2?10:0;
    }else if(key==="celebiRefused"){
      if(index===1&&tick!=null){
        for(const at of [0,24])if(t>=at)RescueSprites.effect(g,fx[62],x,y,t-at);
      }
      if(index===2){
        if(t>=72)return;
        const rise=Math.max(0,t-10);
        y-=rise<16?rise:16+4*(rise-16);
      }
    }
    if(!ending&&(smeargle&&index===3||key==="encounter62"&&index===2)){
      const first=10;
      if(t>=first&&t<first+20||t>=first+24&&t<first+44){action=10;start=t>=first+24?first+24:first;}
    }
    actor(g,smeargle?"Smeargle":"Celebi",x,y,dir,action===0,action,
      tick==null?RescueVisuals.clock():Math.max(0,t-start),action===7);
  }
  function wishActor(g,x,y,{key,index,tick,ending,fx}){
    const t=tick??Infinity,med=key==="rescueMedicham";
    let dir=0,action=7,effect,start=0;
    if(med){
      if(index===0)dir=lookAround(t,0);
      if(index===1)dir=(8-Math.min(4,Math.max(0,1+Math.floor((t-10)/4))))%8;
      if(index===2){
        dir=Math.max(0,4-Math.max(0,1+Math.floor((t-74)/4)));
        effect=323;start=42;
      }
      if(index===5&&ending){y+=Math.max(0,Math.min(24,t-10))/1.5;action=t>=10&&t<34?0:7;}
      else if(index===5&&(t>=10&&t<30||t>=34&&t<54)){action=10;start=t>=34?34:10;}
    }else if(key==="encounter26"){
      if(index<5)return;
      if(index===5&&t<60){
        RescueSprites.effect(g,fx[55],x,y,t);
        return;
      }
      if(index===5)y-=Math.max(0,158-2*(t-60),91-(t-60))/1.5;
      action=14;
    }else if(key==="wishAwake"){
      if(index<3)action=14;
      if(index===1&&t>=140){effect=323;start=140;}
      if(index===4&&t>=10)dir=lookAround(t-10,0);
    }else if(key==="wishPower"){
      effect=index?103:undefined;
      if(index&&!ending)RescueSprites.effect(g,fx[104],x,y,tick??RescueVisuals.clock(),true);
    }else if(key==="wishEnd"&&index===2||key==="wishSleep"&&index>=3){
      // After the ten-frame pause, turn 25 times. B24E 0x8BC50
      // hides Jirachi before effect 99 and the final narration.
      if(t>=85){
        if(tick!=null)RescueSprites.effect(g,fx[99],x,y,t-85);
        return;
      }
      dir=Math.floor(Math.max(0,t-10)/3)&7;
    }else if(key==="wishSleep")action=14;
    actor(g,med?"Medicham":"Jirachi",x,y,dir,action===0,action,tick==null?RescueVisuals.clock():Math.max(0,t-start));
    if(effect&&tick!=null&&!ending)RescueSprites.effect(g,fx[effect],x,y,t-start);
  }
  const relicTiles={part15:121,part25:119,part35:120};
  const alarmKeys=["encounter27-15","encounter27-25","encounter27-35"];
  const solarTile=item=>({Surf:226,Waterfall:230,Dive:231}[item]??item);
  const birdArrivals={
    rematch6:{name:"Zapdos",page:1,height:200,color:"255,255,128",flashes:[0,2,3,4]},
    rematch10:{name:"Moltres",page:3,height:200,color:"255,112,32",flashes:[4,5,6]},
    rematch12:{name:"Articuno",page:1,height:250,color:"128,255,255",flashes:[0,1,3,4,5]}
  };
  // B24E 0x8A528, 0x8A904 and 0x89B64 use 8.8 fixed-point heights.
  function descentFrames(speed,decay,min){
    const frames=[];
    for(let height=200*256;height>=0;speed=Math.max(min,speed-decay)){
      height-=speed;
      if(height>=0)frames.push(height>>8);
    }
    return frames;
  }
  const fieldDrop=descentFrames(3072,96,20),mewtwoDrop=descentFrames(1024,11,30);
  // Flash positions count dialogue pages, including anonymous ones.
  const fieldScenes={};
  for(const [zone,boss,first,retry,rematch] of [
    [23,"Mewtwo",[5,6],null,[4,5]],
    [34,"Entei",[0,2,3],[0,2,3],[0,2,3]],
    [37,"Raikou",[2,5,6,7],[0,2,3],[2,3]],
    [35,"Suicune",[6,7],[3,4],[4,5]],
    [60,"Ho-Oh",[7,10,11],null,[3,5,6]]
  ]){
    for(const [type,flashes] of Object.entries({encounter:first,retry,rematch})){
      if(!flashes)continue;
      const key=type+zone,pages=RescueScenes[key];
      const reveal=pages.findIndex(page=>page.startsWith(boss+":"));
      const drop=zone===23?mewtwoDrop:reveal>0&&(zone===35||zone===60)?fieldDrop:null;
      fieldScenes[key]={boss,reveal,drop,flashes,delay:zone===60||key==="encounter23"?30:0};
    }
  }
  const pauses={
    encounterMaze:{},encounter26:{6:10},wishAwake:{7:10},wishSleep:{4:10},
    empty26:{1:10},encounter23:{1:10,4:10},empty23:{1:10},empty34:{1:10},empty37:{1:10},empty35:{1:10},empty60:{1:10},
    rematch6:{4:10},rematch10:{6:10},rematch12:{0:10,5:40},encounter20:{3:10},
    empty6:{1:10},empty10:{1:10},empty12:{1:10},empty20:{1:10},empty21:{1:10},encounter21:{6:10},
    encounter29:{6:10},retry29:{4:10},empty29:{1:10},encounter19:{0:10,2:20,3:10,9:10},empty19:{1:10},musicBox:{2:60,5:10,7:10}};
  function drawTableau(g,{key,index,tick}){
    if(key==="wishPower"&&tableau.ending&&tick!=null){
      const t=tick-10;
      if(t<0)return;
      const intensity=t<21?Math.max(150,250-t*10):t<37?Math.max(200,250-(t-21)*10):Math.max(0,250-(t-37)*10);
      g.fillStyle="rgba(255,255,255,"+intensity/510+")";
      g.fillRect(0,0,240,192);
    }else if(key==="solar"){
      drawItem(g,index,112,60);
    }else if(key==="encounter29"||key==="retry29"){
      // 0x8AC50 flashes all three channels before each of the two shared lines.
      if(index>0&&!tableau.ending&&tick!=null){
        const intensity=tick<21?Math.max(150,250-tick*10):Math.max(0,250-(tick-21)*10);
        g.fillStyle="rgba(255,255,255,"+intensity/510+")";
        g.fillRect(0,0,240,192);
      }
    }else if(fieldScenes[key]){
      const field=fieldScenes[key];
      if(tick!=null&&field.flashes.includes(index)){
        const t=tick-(field.drop&&index===field.reveal?field.delay+field.drop.length:0);
        if(t<0)return;
        // Mewtwo's two pulses at 0x89BB8 alternate white, yellow, white.
        if(field.boss==="Mewtwo"&&t>=21&&t<37){
          g.fillStyle="rgba(255,255,0,"+Math.max(200,250-(t-21)*10)/510+")";
          g.fillRect(0,0,240,192);
          return;
        }
        const intensity=t<11?250-t*10:t<21?150:t<27?250-(t-21)*10:t<37?200:Math.max(0,250-(t-37)*10);
        const color=field.boss==="Entei"?(t>=21&&t<37?"255,0,0":"255,128,128"):"255,255,255";
        g.fillStyle="rgba("+color+","+intensity/510+")";
        g.fillRect(0,0,240,192);
      }
    }else if(birdArrivals[key]){
      const bird=birdArrivals[key];
      if(tick!=null&&bird.flashes.includes(index)){
        const t=index===bird.page?Math.max(0,tick-bird.height/5):tick;
        const strength=t<15?Math.max(150,250-t*10):Math.max(0,250-(t-15)*10);
        g.fillStyle="rgba("+bird.color+","+strength/510+")";
        g.fillRect(0,0,240,192);
      }
    }else if(key==="encounter20"&&index===6&&!tableau.ending){
      // 0x8C02C runs two quick white pulses before the last line.
      if(tick!=null){
        const t=tick%9;
        g.fillStyle="rgba(255,255,255,"+(t<5&&tick<14?(2-Math.abs(t-2))*0.18:0)+")";
        g.fillRect(0,0,240,192);
      }
    }else if(key==="encounter21"||key==="encounter19"||key==="encounter20"&&index!==5){
      // Deoxys (0x8C4C4) uses the same timing as Kyogre with red and yellow.
      if(tick!=null){
        const intensity=tick<11?250-tick*10:tick<21?150:tick<27?250-(tick-21)*10:
          tick<37?200:Math.max(0,250-(tick-37)*10);
        const green=tick>=21&&tick<37?intensity:0;
        const rgb=key==="encounter21"?[255,green,0]:[0,green,255];
        g.fillStyle="rgba("+rgb.join(",")+","+intensity/460+")";
        g.fillRect(0,0,240,192);
      }
    }else if(key.startsWith("part")||key==="musicBox"){
      // Draw the actual item tiles above the leader, clear of the textbox.
      const piece=(id,dx=0,dy=0)=>drawItem(g,id,112+Math.round(dx),56+Math.round(dy));
      if(key!=="musicBox")piece(relicTiles[key],0,index<2?12:0);
      else if(index>=4&&tick==null)piece(122);
      else{
        const t=(tick??0)/60;
        for(const [i,id] of Object.values(relicTiles).entries()){
          const angle=(i*2/3-.5+t*2)*Math.PI,radius=18*(1-t);
          piece(id,radius*Math.cos(angle),radius*Math.sin(angle));
        }
      }
    }
  }
  async function dungeonScene(pages,say){
    const first=pages[0]?.key;
    const wish=RescueDirection.wishPages[first];
    if(wish&&!wishTimes[first])return say(wish);
    if(!forestTimes[first]&&!wishTimes[first]&&!alarmKeys.includes(first)&&!relicTiles[first]&&!pauses[first]&&!fieldScenes[first])return say(pages);
    const fx={};
    if(first==="encounter29"){
      await Promise.all([445,323].map(async id=>{fx[id]=await RescueSprites.object(...RescueDirection.latiosEffects[id]);}));
    }
    if(forestTimes[first]){
      for(const id of first==="celebiRefused"?[62]:["encounter62","rescueSmeargle"].includes(first)?[323]:[])
        fx[id]=await RescueSprites.object(...RescueDirection.wishEffects[id]);
    }
    if(wishTimes[first]){
      const effects=first==="rescueMedicham"?[323]:first==="encounter26"?[55]:[323,99,103,104];
      // Do not expose the live Jirachi sprite while its arrival effect loads.
      if(first==="encounter26")tableau={key:first,index:0,fx};
      try{
        await Promise.all(effects.map(async id=>{fx[id]=await RescueSprites.object(...RescueDirection.wishEffects[id]);}));
      }finally{if(first==="encounter26")tableau=undefined;}
    }
    const reduced=RescueVisuals.reduced?.matches;
    const wait=frames=>reduced?undefined:new Promise(resolve=>setTimeout(resolve,frames*1000/RescueVisuals.hz));
    async function animate(duration){
      if(reduced)return;
      const start=RescueVisuals.clock();
      await new Promise(resolve=>{
        function frame(){
          tableau.tick=RescueVisuals.clock()-start;
          if(tableau.tick<duration)requestAnimationFrame(frame);
          else resolve();
        }
        frame();
      });
      tableau.tick=null;
    }
    try{
      for(const page of pages){
        const {key,index}=page;
        tableau={key,index,fx};
        // B24E turns the party north and waits before announcing the opponents.
        if(key==="encounterMaze")await wait(10);
        if(key==="encounter29"&&!index){
          tableau.notice=RescueDirection.latiosEffects[445][2]+30+24+2;
          await animate(tableau.notice+32);
        }
        const duration=(forestTimes[key]||wishTimes[key])?.[index];
        if(duration)await animate(duration);
        const wave=key==="encounter19"&&(index===4||index>=7)||key==="encounter20"&&[2,3].includes(index)||
          key==="encounter21"&&[2,5,6].includes(index);
        const bird=birdArrivals[key];
        const descent=bird?.page===index?bird.height/5+1:0;
        const pulse=bird?.flashes.includes(index)?40:0;
        const assemble=key==="musicBox"&&index===4;
        const flash=key==="encounter29"&&index>=5||key==="retry29"&&index>=3;
        const field=fieldScenes[key];
        if(field){
          const fall=field.drop&&index===field.reveal?field.delay+field.drop.length:0;
          const duration=fall+(field.boss==="Mewtwo"&&fall?60:0)+(field.flashes.includes(index)?73:0);
          if(duration)await animate(duration);
        }else if(descent||pulse)await animate(descent+pulse);
        else if(key==="encounter20"&&index===5)await animate(43);
        else if(key==="encounter20"&&index===6)await animate(24);
        else if(wave||assemble||flash)await animate(wave?73:flash?57:60);
        if(descent&&key==="rematch6")await wait(30);
        if(wish){
          await say([wish[index]]);
        }else if(field||key==="rescueSmeargle"){
          await say([RescueDirection.fieldPages[key][index]]);
        }else if(RescueDirection.bossPages[key]){
          await say([RescueDirection.bossPages[key][index]]);
        }else if(RescueDirection.latiosPages[key]){
          await say([RescueDirection.latiosPages[key][index]]);
        }else if(alarmKeys.includes(key)||page.fieldText){
          await RescueOpening.field("dialogue",view=>view.say(page.fieldText||page.text,false,true));
        }else await say([page]);
        if(key==="rescueSmeargle"&&index===3||key==="rescueMedicham"&&index===5||key==="wishPower"&&index===1){
          tableau.ending=true;
          await animate(key==="wishPower"?83:key==="rescueMedicham"?66:56);
        }
        if(key==="encounter20"&&index===6){
          tableau.ending=true;
          await animate(73);
        }
        const pause=(alarmKeys.includes(key)||relicTiles[key])&&index===3?10:pauses[key]?.[index];
        if(pause)await wait(pause);
        if(RescueDirection.bossPages[key]&&index===6){
          tableau.returning=true;
          await animate(16);
        }
        if(key==="encounter29"&&index===6){
          tableau.ending=true;
          await animate(16);
        }
        if(field&&index===RescueScenes[key].length-1)await wait(10);
      }
    }finally{tableau=undefined;}
  }
  function hud(g,p){
    const s=p.realms.rescue,r=s.run,f=Rescue.floor;
    if(tableau)return tableau.returning?undefined:drawTableau(g,tableau);
    // Keep the battle HUD off through the wish menu, reward and receipt.
    if(wishStage)return;
    // The injured team stands directly behind the HP bar during Pit dialogue.
    if(!r||!f||pitScene===f||gangScene===f)return;
    g.save();
    if(r.fx.blind){g.fillStyle="#000";g.fillRect(0,0,240,g.canvas.height);}
    const tick=RescueVisuals.clock();
    while(numbers.length&&(numbers[0].floor!==f||tick-numbers[0].at>=60))numbers.shift();
    if(!r.fx.blind)for(const n of numbers)RescueVisuals.number(g,n.label,n.cx,n.feet,tick-n.at);
    RescueVisuals.line(g,s,displayHP??r.hp,Rescue.leaderStats(s)[0]);
    if(s.mapStyle&&!r.fx.blind&&!window.GbaMenus?.showing)drawMap(g,p,s,r,f);
    const paint=RescueOpening.painter(g),{text}=paint;
    if(r.weather||r.belly<20){
      g.fillStyle="#141c32dc";g.fillRect(2,9,150,12);g.fillStyle="#fff2b3";
      text("Belly "+r.belly+(r.weather?"  "+RescueEffects.label(r):""),6,10,"#fff2b3");
    }
    if(!RescueOpening.overlay)drawBattle(g,r,paint);
    const limit=Rescue.rules(r.zone)?.turns;
    if(limit&&limit-(r.windActions??r.turns)<=100){
      g.fillStyle="#141c32dc";g.fillRect(2,21,100,13);
      g.fillStyle="#ffcf5c";const left=limit-(r.windActions??r.turns);
      text(left+(left===1?" turn left":" turns left"),6,22,"#ffcf5c");
    }
    g.translate(0,8);
    const cue=RescueFloor.cue(f,r,p.location.y*56+p.location.x);
    const warning=cue==="kecleon_shop_thief"?"THIEF!":r.basket?.length?"Owe "+RescueFloor.price(f,r,p)+"P":
      cue==="kecleon_shop_friendly"?"Kecleon Shop":cue==="monster_house"&&r.ambush&&r.board?.foes.some(v=>f.house.tiles.includes(v.k))?"Monster House!":"";
    if(warning){
      g.fillStyle="#542032";g.fillRect(2,26,98,14);text(warning,6,27,"#ffe287");
    }
    g.restore();
  }

  // B24E zmappat selects one symbol per tile, with actors taking priority
  // over floor objects. The leader flashes separately over the terrain.
  let mapAtlas;
  function drawMap(g,p,s,r,f){
    if(!mapAtlas){
      const {mapTiles,mapColors}=RescuePresentation;
      mapAtlas=document.createElement("canvas");
      mapAtlas.width=mapTiles.length*4;mapAtlas.height=4;
      const ctx=mapAtlas.getContext("2d");
      mapTiles.forEach((pattern,i)=>{
        for(let j=0;j<16;j++){
          const color=parseInt(pattern[j],16);
          if(color){ctx.fillStyle=mapColors[color];ctx.fillRect(i*4+j%4,j>>2,1,1);}
        }
      });
    }
    const vision=(r.vision||0)|(C.gear(s)===17?3:0);
    const known=k=>(vision&4)||f.explored.has(k);
    const open=k=>f.tiles[k]===1||f.tiles[k]===2;
    const here=p.location.y*56+p.location.x,room=f.rooms[here];
    const near=k=>room&&room===f.rooms[k]||
      Math.max(Math.abs(k%56-p.location.x),Math.abs(Math.floor(k/56)-p.location.y))<=(f.params?.darkness||2);
    const markers=new Map();
    if(!f.target&&!f.autoClear&&!Rescue.mirageActive(r,f)&&known(f.goal))
      markers.set(f.goal,fixedRoom(f)?5:6);
    if(f.treasure&&!f.treasure.locked&&(known(f.treasure.k)||vision&1))markers.set(f.treasure.k,3);
    for(const key of Object.keys({...f.loot,...f.shop?.goods})){
      const k=+key;
      if(f.tiles[k]&&!r.basket?.includes(k)&&(known(k)||vision&1))markers.set(k,3);
    }
    for(const [tile,id] of Object.entries(f.traps||{})){
      const k=+tile;
      if(known(k)&&visibleTrap(s,k,id))markers.set(k,id===18?7:4);
    }
    for(const [key,kind] of Object.entries(f.objects)){
      const k=+key;
      if(kind==="Money"||kind==="Berry"){
        if(known(k)||vision&1)markers.set(k,3);
      }else if(near(k)||vision&2)markers.set(k,2);
    }
    if(f.shop&&!r.thief&&near(f.shop.keeper))markers.set(f.shop.keeper,10);
    if(f.target&&!f.guardSpawns&&known(f.goal))markers.set(f.goal,10);
    if(f.client!=null)markers.set(f.client,10);
    for(const {k} of r.board?.allies||Rescue.arrival||[])markers.set(k,10);
    const leader=bossScene?bossScene.hero.y*56+bossScene.hero.x:here;
    markers.delete(leader);
    const offset=s.mapStyle===2?0:64;
    function stamp(k,id){
      g.drawImage(mapAtlas,(offset+id)*4,0,4,4,k%56*4,Math.floor(k/56)*4,4,4);
    }
    g.save();g.translate(8,16);
    f.tiles.forEach((tile,k)=>{
      const marker=markers.get(k);
      if(marker)return stamp(k,marker);
      if(!known(k)||!open(k))return;
      const edges=(!open(k+56)?1:0)|(k%56===55||!open(k+1)?2:0)|
        (!open(k-56)?4:0)|(k%56===0||!open(k-1)?8:0);
      stamp(k,(f.explored.has(k)?16:32)+edges);
    });
    if(RescueVisuals.reduced?.matches||!(RescueVisuals.clock()&8))stamp(leader,8);
    g.restore();
  }
  function visibleTrap(s,k,id){
    const r=s.run;
    return id===18||r.fx.eyedrops||r.revealed?.includes(k)||C.gear(s)===26;
  }
  // B24E item receipt states 6–15. The newly received item stays pending
  // until a slot is available or the player confirms throwing it away.
  async function overflow(s,items,slotLabel,view){
    const reply=(key,label,old="")=>RescueDirection.receipts["reward_"+key][0]
      .replace(/#\+|#C4|#R/g,"").replace("@first",()=>old).replace("@second",()=>label);
    const B=RescueBag;
    const [replace,decline,store,trash]=RescueDirection.rewardActions;
    const menu=(prompt,choices,opts)=>view.choose(prompt,0,0,choices,opts);
    const confirm=async prompt=>await menu(prompt,["Yes","No"],{cursor:1})===0;
    let kept=true;
    for(const [id,qty] of items){
      const label=slotLabel([id,qty]);
      while(B.reward(s,id,qty)==="full"){
        const action=await menu(label+"\n"+reply("full",label),[replace,decline]);
        if(action<0)continue;
        if(action===1){
          if(!await confirm(reply("discard",label)))continue;
          kept=false;
          await view.say(reply("discarded",label));
          break;
        }
        const rows=B.slots(s);
        let cursor=0;
        select: for(;;){
          cursor=await menu("Toolbox\nMake room for "+label+".",rows.map(slotLabel),{shown:8,cursor});
          if(cursor<0)break;
          const row=rows[cursor],[old,num]=row,name=slotLabel(row);
          const canStore=B.storable(old)&&(s.storage[old]||0)+num<=B.maxStorage;
          for(;;){
            const choice=await menu(name,[store,trash,"Info"],{disabled:canStore?[]:[0]});
            if(choice<0)continue select;
            if(choice===2){
              await view.say(name+"\n"+RescueCombat.items[old].description);
              continue;
            }
            if(choice===0){
              if(!B.store(s,old,num,row))continue select;
            }else{
              if(!await confirm(reply("discard",name)))continue;
              for(let i=0;i<num;i++)RescueItems.consume(s,old,row);
            }
            await view.say(reply(choice===0?"storeSwap":"trashSwap",label,name));
            break select;
          }
        }
      }
    }
    return kept;
  }
  async function event(p,name,actions,level=1,offset){
    const {staged=false,say:readText,confirm,warp,choose,saveGame,music}=actions;
    const s=p.realms.rescue,r=s.run;
    if(p.name)Object.defineProperty(s,"playerName",{value:p.name,configurable:true});
    const say=pages=>staged&&Array.isArray(pages)&&pages.some(page=>page?.panorama||page?.beat||page?.card!=null||page?.question)
      ?RescueDirector.play(s,pages,readText,choose,actions.enterTeamName?nameTeam:null)
      :readText(staged&&Array.isArray(pages)?pages.map(v=>v?.text??v):pages);
    const joinPrompt=name=>RescueDirection.joinPrompt.replaceAll("$m0",()=>name);
    const scene=key=>RescueStory.scene(s,key,staged);
    const line=(key,trigger,id)=>RescueDialogue.line(s,key,trigger,id);
    const [maxHP]=Rescue.leaderStats(s);
    const returnToDojo={map:Rescue.dojo,x:17,y:15,facing:"up"};
    async function leave(){
      Rescue.endRun(s);
      await warp(Rescue.home(s));
    }
    async function failure(reason){
      const id=Rescue.entrance(r.zone);
      const fainted=!reason&&!r.escortFailed&&[1,2,3,4,5,7,42,15,17].includes(id)&&!s.cleared.includes(id);
      if(fainted)await say(scene(r.partnerFailed?"faintedPartner":"faintedHero"));
      const loss=Rescue.fail(s);
      if(!loss)return;
      await warp(id>=75?returnToDojo:Rescue.home(s));
      if(id>=75)return dojoTalk(5);
      await say([...(fainted?[]:[reason||(r.escortFailed?"Your escort client fainted.":r.partnerFailed?displayName(s.partner)+" fainted.":"You fainted.")]),
        "Lost "+loss.money+" Poké, "+loss.lost.length+" bag slot"+(loss.lost.length===1?"":"s")+" and "+loss.equipment.length+" held item"+(loss.equipment.length===1?"":"s")+".",
        ...(r.pending?.length?["Temporary recruits left the team."]:[])]);
      if(r.zone===0&&!s.cleared.includes(0))await say(scene("woodsDefeat"));
      const retry=story.setback(s,r.zone,staged);
      if(retry.length)await say(retry);
      else if(id<75&&(s.cleared.includes(id)||id>18&&id!==42))await homecoming("failure");
    }
    const timeout=()=>failure("A powerful wind blows your team out of the dungeon!");
    async function nextFloor(destination){
      // Avoid exposing the boss during the staircase fade before its
      // anonymous opening lines. Empty chambers use their own script.
      const summit=staged&&r.depth===Rescue.floorCount(r.zone)&&Rescue.floor.guards.length;
      // Resolve the variant once so retries and rematches use their own reveal.
      const opening=summit&&fieldScenes["encounter"+r.zone]?story.encounter(s,staged):null;
      const key=opening?.[0]?.key||(summit&&[19,20,21,26].includes(r.zone)?"encounter"+r.zone:null);
      if(key)tableau={key,index:0};
      try{await warp(destination);}
      finally{if(key)tableau=undefined;}
      if(r.zone===26&&r.depth===20&&Rescue.floor.target==="Medicham")return event(p,"goal",actions);
      const lines=opening||story.encounter(s,staged);
      if(!lines.length)return;
      if(Rescue.floor.rescuers&&["cavernPit","encounter16"].includes(lines[0].key))pitScene=Rescue.floor;
      if(r.zone===42&&Rescue.floor.teamBoss)gangScene=Rescue.floor;
      try{await dungeonScene(lines,say);}
      finally{pitScene=gangScene=undefined;}
      if((r.zone===62&&r.depth===99)||(r.zone===53&&r.depth===15))return event(p,"goal",actions);
      // The empty-room script ends the expedition after its message.
      if([6,10,12,19,20,21,23,26,29,34,35,37,60].includes(r.zone)&&r.depth===Rescue.floorCount(r.zone)&&r.revisit&&!Rescue.floor.guards.length)
        return event(p,"goal",actions);
    }
    async function firstRequest(){
      await say([...story.scene(s,"checkLetter"),...story.scene(s,"firstRequest")]);
      const [options]=RescueDirection.questions.firstRequest[9];
      while(await choose(null,0,0,options,{ignoreB:true})!==0)await say(story.scene(s,"askAgain"));
      await say(story.scene(s,"acceptFirst"));
      story.give(s,"First request");
      return depart(1);
    }
    async function depart(zone){
      if(zone===1&&story.firstMail(s))return firstRequest();
      const reason=story.lock(s,zone);
      if(reason)return say(reason);
      const jobs=J.active(s,zone);
      const d=Rescue.rules(zone);
      if(story.escort(s,zone)){
        if(jobs.some(j=>j.type===2))return say("Suspend the other escort job before taking Gengar.");
        if(F.rosterParty(s).slice(0,3).reduce((n,key)=>n+F.size(key),F.size("Gengar"))>6)
          return say("Make room for Gengar first.");
        await say("Gengar will travel with you. Keep him safe! Up to three team members can join him.");
      }
      if(jobs.some(j=>j.type===2)){
        const size=F.rosterParty(s).slice(0,d.party).reduce((n,key)=>n+F.size(key),0);
        const guest=jobs.find(j=>j.type===2);
        if(size+F.size(J.species(guest.client))>6)return say("Make room for the escort client first.");
      }
      if(d){
        const warnings=[];
        if(d.saveRequired)warnings.push("Game will be saved before entering.");
        if(F.rosterParty(s).length>d.party)warnings.push(d.party===1?"Leader only.":"First "+d.party+" team members only.");
        if(d.reset)warnings.push("Start at Lv. 1 for this trip.");
        if(!d.money&&s.money)warnings.push("You will lose all carried Poké!");
        if(!d.items)warnings.push("You will lose all bag items and the entering team's held items!");
        else if(Rescue.itemCount(s)>d.items)return say("Store items first. Only "+d.items+" bag slots are allowed.");
        if(d.saveRequired)await say("Quitting without quicksaving will count as a defeat.");
        if(warnings.length&&!await confirm(warnings.join(" ")+" Depart?"))return;
        if(d.saveRequired&&!await actions.saveRescue("departure",zone))return;
      }
      if(jobs.length)await say(jobs.map(j=>J.place(j)+" — "+J.task(j)));
      if(!staged)return enterDungeon(zone);
      // Keep an opaque backing under the approach scene until teleport
      // changes the actual field map. The old yard still renders during fades.
      departing=true;
      try{
        if(zone<63&&!story.fleeing(s)&&RescueVerified.pins[zone]){
          try{await travelMap(s,zone);}
          catch(error){console.warn("Travel map unavailable",error);}
        }
        return await enterDungeon(zone);
      }finally{departing=false;journey=null;}
    }
    async function enterDungeon(zone){
      const approach=story.approach(s,zone,staged);
      if(approach.length)await say(approach);
      if(zone>=75)await dojoTalk(4,Rescue.zones[zone].name);
      const entry=Rescue.begin(s,zone);
      return warp(entry);
    }
    const story=RescueStory,F=RescueFriends,I=RescueItems,B=RescueBag;
    const records=RescueRecords,book=RescueRecordData;
    // A single scrolling window per tab. Keep each tab's vertical offset.
    function information(tabs,cursor=0,bottom=false){
      const offsets=tabs.map(([,lines])=>bottom?Math.max(0,lines.length-8):0);
      return choose(null,0,0,tabs.map(([title])=>title),{fullHeight:true,horizontal:true,cursor,
        describe:i=>tabs[i][1].slice(offsets[i],offsets[i]+8).join("\n"),
        scroll(i,d){offsets[i]=Math.max(0,Math.min(tabs[i][1].length-8,offsets[i]+d));},
        render({g,box,text,width,panel,tab,fit,pointer,rect},i){
          const [title,lines]=tabs[i],start=offsets[i],gold="#ffdf56";
          if(r&&panel){
            const plain=["Mission objectives","Message log"].includes(title),y=plain?16:24;
            const compact=["Stats","Potential recruits"].includes(tabs[0][0]);
            const hints=tabs[0][0]===Rescue.hints[0][0];
            const w=compact?160:hints?208:224,h=compact||hints?112:128;
            if(!plain)tab(title,compact||hints?96:128,i,tabs.length);
            panel(8,y,w,h);
            if(i>0){
              g.save();g.translate(w-14,y-4);g.scale(-1,1);pointer(0,0);g.restore();
            }
            if(i+1<tabs.length)pointer(w-13,y-4);
            lines.slice(start,start+8).forEach((line,j)=>{
              const range=start+j===tabs[i][2];
              if(range)rect(20,y+4+j*12,w-24,1,"#b8c0ff");
              fit(line,21,y+8+j*12,w-26);
            });
            if(start)pointer(w-5,y+5,0,true);
            if(start+8<lines.length)pointer(w-5,y+h-16,0);
            return;
          }
          box(3,3,234,186);
          text(title,13,10,gold);
          if(tabs.length>1)text((i+1)+" / "+tabs.length,188,10);
          lines.slice(start,start+8).forEach((line,j)=>{
            g.save();g.translate(13,30+j*17);g.scale(Math.min(1,210/Math.max(1,width(line))),1);
            text(line,0,0,"#fff");g.restore();
          });
          const nav=[tabs.length>1?"Left / Right":null,lines.length>8?"Up / Down":null,"B Back"];
          text(nav.filter(Boolean).join("    "),120,169,gold,true);
        }});
    }
    async function pages(title,rows,credits=false){
      const pages=rows.map((_,i)=>title+" "+(i+1)+" / "+rows.length);
      return choose(null,0,0,pages,{fullHeight:true,horizontal:true,describe:i=>rows[i].join("\n"),render:({g,box,text,width},i)=>{
        const gold="#ffdf56";
        box(3,3,234,186);
        text(title,13,10,gold);
        text((i+1)+" / "+pages.length,184,10);
        const lines=rows[i],step=Math.min(17,Math.floor(135/lines.length));
        lines.forEach((v,j)=>{
          const w=width(v),scale=Math.min(1,214/Math.max(1,w));
          g.save();
          g.translate(credits?Math.round((240-w*scale)/2):13,30+j*step);
          g.scale(scale,1);
          text(v,0,0,credits&&!j?gold:"#fff");
          g.restore();
        });
        text("Left / Right   Page       B   Back",120,169,gold,true);

      }});
    }
    const paperRow=id=>({paper:id,title:book.news[id][0],status:s.records.read.includes(id)?"":"New",location:"",grade:""});
    async function readPaper(view,id){
      const pages=records.article(s,id,staged);
      if(staged)return view.newspaper(book.news[id][0],pages);
      await view.say(pages);
    }
    async function news(desk){
      const ids=records.issues(s);
      if(!ids.length)return say("No Pokémon News yet.");
      const view=desk||(staged?RescueOpening.toolbox():{say,choose});
      let cursor=0;
      try{
        for(;;){
          const rows=ids.map(paperRow);
          const selected=staged?await view.jobPages(book.paper.archive,rows,cursor,true):
            await view.choose(book.paper.archive,0,0,rows.map(row=>row.title),{cursor});
          if(selected<0)return;
          cursor=selected.info??selected;
          await readPaper(view,ids[cursor]);
        }
      }finally{if(!desk)view.close?.();}
    }
    async function ending(guests=[]){
      const play=id=>music?.("rescue_"+id);
      try{
        play(41);
        const shot=panorama=>staged?[{panorama}]:[];
        await say([...scene("shockWaves"),...shot("173/2"),...scene(17),...shot("173/3"),...scene("impact"),...scene("limbo"),
          ...scene("saved"),
          ...(guests.length?story.scene(s,guests.length===1?"oneSafe":"bothSafe",staged,guests):[]),
          ...scene("peace")]);
        play(42);
        await say([...scene("farewell"),...scene("spirit"),...scene("loss"),...scene("voices")]);
        await say(scene("wishBack"));
        play(44);
        await pages("Staff Credits",book.credits,true);
        play(45);
        const reunion=staged?[{silent:true,beat:RescueDirection.beats.reunion[0]}]:[];
        await say([...reunion,...shot("177/1"),...scene("epilogue")]);
      }finally{music?.(track(p));}
    }
    async function wishMorning(){
      const name=records.wishVisitor(s);
      if(!name){
        const promoted=J.rank(J.init(s).points)<6;
        await say(scene(promoted?"wishCrest":"wishMoney"));
        return say(records.surprise(s,null));
      }
      const speech=key=>story.scene(s,key,staged,[name]);
      for(const key of ["wishVisitor","wishReconsider"]){
        const lines=speech(key),prompt=lines.pop();
        await say(lines);
        if(await confirm(prompt.text??prompt)){
          await say(speech("wishAccepted"));
          await say(records.surprise(s,name));
          return nameStoryMember(name,"wishName");
        }
      }
      await say(speech("wishDeclined"));
    }
    async function morning(){
      await say(scene("postgame"));
      delete s.postgamePending;
    }
    const displayName=n=>story.displayName(s,n);
    async function nameRecruit(key){
      const [prompt,retry]=RescueScenes.recruitName;
      if(!actions.enterTeamName||!await confirm(prompt))return;
      for(;;){
        const value=await actions.enterTeamName("",story.teamNameLimit,"NICKNAME?");
        const name=story.teamName(value);
        if(name){
          ((r||s).nicknames??={})[key]=name;
          return;
        }
        await say(retry);
      }
    }
    async function nameStoryMember(name,key=name+"Name"){
      if(!actions.enterTeamName)return;
      const prompt=story.scene(s,key,false,[name])[0];
      if(!await confirm(prompt))return;
      const value=await actions.enterTeamName("",story.teamNameLimit,name.toUpperCase()+"'S NICKNAME?");
      const nick=story.teamName(value);
      if(!nick)return;
      if(name==="Smeargle")s.artistName=nick;
      else (s.nicknames??={})[name]=nick;
    }
    // Keep the camera and actor cues alive while the naming screen is open.
    async function joiningScene(lines,key,index,names){
      const at=lines.findIndex(page=>staged?page.key==key&&page.index===index:page===RescueScenes[key][index]);
      if(at<0||!actions.enterTeamName)return say(lines);
      await sequence(async()=>{
        await say(lines.slice(0,at+1));
        for(const name of names)await nameStoryMember(name,name==="Smeargle"?"artistName":name+"Name");
        if(at+1<lines.length)await say(lines.slice(at+1));
      });
    }
    async function teamFlag(){
      const artist=displayName("Smeargle");
      const speech=key=>RescueScenes[key].map((text,i)=>artist+": "+(staged?RescueDirection.groundSpeech[key][i]:text));
      if(s.flagPending)return say(speech("flagPending"));
      const [hello,question]=speech("flagOffer");
      await say(hello);
      const parts=question.split("#W");
      if(parts.length>1)await say(parts.slice(0,-1).join("#W"));
      if(await choose(parts.join(""),0,0,RescueScenes.flagOptions)!==1)return say(speech("flagKeep"));
      await say(speech("flagRequest"));
      s.flagPending=true;
    }
    async function nameTeam(){
      let value=s.teamName||"";
      await say("What is your team's name?");
      for(;;){
        value=story.teamName(await actions.enterTeamName(value,story.teamNameLimit));
        if(!value){await say("Please enter a name.");continue;}
        if(await confirm("Is the name "+value+" OK?")){
          s.teamName=value;
          return;
        }
      }
    }
    async function journal(){
      const unread=records.issues(s).filter(i=>!s.records.read.includes(i)).length;
      const options=["Adventure Log","Pokémon News"+(unread?" ("+unread+" new)":""),"Base decorations"];
      if(s.cleared.includes(17))options.push("Replay ending");
      if(actions.enterTeamName&&s.cleared.includes(0))options.push(s.teamName?"Rename team":"Name team");
      if(s.cleared.includes(17))options.push("Blue Rescue Team visitors");
      const choice=await choose(s.teamName?"Team "+s.teamName:"Rescue team records",0,0,options);
      if(options[choice]==="Blue Rescue Team visitors"){
        const names=records.visitors.filter(n=>!F.members(s).some(key=>F.speciesName(key)===n));
        if(!names.length)return say("All six visitors are on your rescue team!");
        const n=names[await choose("Choose a visitor to invite offline.",0,0,names)];
        if(!n)return;
        const area=F.home(n);
        if(!F.owned(s,area))return say("You need the "+area.name+" Friend Area to invite "+n+".");
        if(!F.available(s,n))return say(area.name+" is full. Make room for "+n+" first.");
        if(await confirm("Invite "+n+" to join at Lv. 1 in "+area.name+"?")&&records.invite(s,n)){
          await say(n+" joined your rescue team!");
          return nameRecruit(n);
        }
        return;
      }
      if(["Name team","Rename team"].includes(options[choice]))return nameTeam();
      switch(choice){
        case 0:{
          const lines=records.lines(s);
          return pages("Adventure Log",[0,8,16,24].map(i=>lines.slice(i,i+8)));
        }
        case 1:return news();
        case 2:{
          const trophies=records.decorations(s);
          return say(trophies.length?trophies:["Clear all 17 type mazes, reach Lucario Rank or check difficult jobs for rare figures."]);
        }
        case 3:return ending();
      }
    }
    async function quantity(limit,select=pick){
      if(limit===1)return 1;
      const choice=await select("How many?",["All ("+limit+")","One","Enter amount"]);
      if(!choice)return;
      if(choice!=="Enter amount")return choice==="One"?1:limit;
      let value=0;
      for(let place=10**(String(limit).length-1);place>=1;place/=10){
        const digits=Array.from({length:10},(_,i)=>i).filter(i=>value+i*place<=limit);
        const digit=await select("Up to "+limit+" • "+value+" + digit × "+place,digits,String);
        if(digit==null)return;
        value+=digit*place;
      }
      return value;
    }
    async function shop(){
      const wares=name==="PurpleKecleon",asleep=story.fleeing(s);
      const lines=RescueDirection.shopDialogue[(wares?2:0)+(asleep?1:0)];
      const view=staged?RescueOpening.toolbox(asleep?null:name):{choose,say};
      const menu=(title,items,opts)=>view.choose(title,0,0,items,opts);
      const ask=(key,price,item="")=>menu(lines[key].replace("@item",item).replace("@amount",price),["Yes","No"]);
      async function tell(key,angry=false){
        if(!asleep)view.expression?.(angry);
        await view.say(lines[key].split("#P").map(page=>page.trim()));
        view.expression?.(false);
      }
      const stock=()=>I.market(s,wares?1:0);
      // B24E remembers the last item command separately for each list.
      const commands={buy:0,sell:0};
      async function browse(sell){
        if(!sell&&!stock().length)return tell("empty");
        if(!sell&&B.count(s)>=B.size)return tell("full",true);
        await tell(sell?"sell":"buy");
        let cursor=0;
        for(;;){
          const goods=sell?null:stock();
          const rows=sell?B.slots(s):goods.map(row=>[row.id,row.quantity]);
          const prices=rows.map(row=>sell?I.salePrice(row,p):Barter.buy(p,C.items[row[0]].price)*row[1]);
          const title=sell?"Toolbox":wares?"Kecleon Wares":"Kecleon Shop";
          cursor=await menu(title,rows.map(slotLabel),{prices,money:s.money,shown:8,cursor:Math.min(cursor,rows.length-1)});
          const row=rows[cursor];
          if(!row)return;
          const label=slotLabel(row),price=prices[cursor];
          const key=sell?"sell":"buy";
          const action=await menu(label,[sell?"Sell":"Buy","Info"],{cursor:commands[key]});
          if(action>=0)commands[key]=action;
          if(action===1){
            const info=C.items[row[0]].description.replaceAll("$i0","TM").replace(/#C.|#R/g,"");
            await view.say([label+"\n"+info]);
            continue;
          }
          if(action!==0)continue;
          const error=sell?(!price?"invalid":s.money+price>B.maxMoney?"overflow":null)
            :(!s.money?"broke":s.money<price?"short":null);
          if(error)await tell(error,true);
          else if(await ask(sell?"sellOne":"buyOne",price,label)===0){
            const ok=sell?I.sellSlots(s,[row],price,p):I.purchase(s,goods[cursor].slot,p);
            if(!ok)return tell(sell?"invalid":"full",true);
            await tell(sell?"sold":"bought");
            if(!sell&&!stock().length)return tell("last");
            if(sell?(!B.count(s)||s.money>=B.maxMoney):B.count(s)>=B.size)return;
          }
          await tell(sell?"moreSell":"moreBuy");
        }
      }
      try{
        let cursor=0;
        for(let first=true;;first=false){
          cursor=await menu(lines[first?"welcome":"more"],["Buy","Sell","Sell All","Info","Cancel"],{cursor});
          if(cursor===0)await browse(false);
          else if(cursor===1||cursor===2){
            const bag=B.slots(s),rows=bag.filter(I.salePrice);
            const total=rows.reduce((sum,row)=>sum+I.salePrice(row,p),0);
            if(!bag.length)await tell("nothing",true);
            else if(!rows.length)await tell("noSale",true);
            else if(s.money+(cursor===2?total:1)>B.maxMoney)await tell("wallet",true);
            else if(cursor===1)await browse(true);
            else if(await ask("sellAll",total)===0)await tell(I.sellSlots(s,rows,total,p)?"sold":"invalid");
          }else if(cursor===3)await tell("info");
          else{await tell("bye");return;}
        }
      }finally{view.close?.();}
    }
    async function bank(){
      const asleep=story.fleeing(s),lines=RescueDirection.bankDialogue[asleep?1:0];
      const view=staged?RescueOpening.toolbox(asleep?null:53):{choose,say};
      const line=(key,n=s.bank)=>lines[key].replace("@amount",n);
      const tell=(key,n)=>view.say(line(key,n).split("#P").map(page=>page.trim()));
      let cursor=0;
      try{
        await tell("welcome");
        for(;;){
          cursor=await view.choose(line(s.bank?"menu":"emptyMenu"),0,0,
            ["Store","Take","Info","Cancel"],{cursor,account:s});
          if(cursor===2){await tell("info");continue;}
          if(cursor!==0&&cursor!==1){await tell(s.bank?"bye":"emptyBye");return;}
          const deposit=cursor===0;
          const error=deposit?(!s.money?"broke":s.bank>=B.maxSavings?"full":null)
            :(s.money>=B.maxMoney?"wallet":!s.bank?"empty":null);
          if(error){await tell(error);continue;}
          await tell(deposit?"deposit":"withdraw");
          const limit=deposit?Math.min(s.money,B.maxSavings-s.bank):Math.min(s.bank,B.maxMoney-s.money);
          const qty=staged?await view.bankAmount(s,deposit,limit):await quantity(limit);
          if(qty&&B.bank(s,deposit,qty))await tell(deposit?"deposited":"withdrawn",qty);
          else await tell("cancel");
        }
      }finally{view.close?.();}
    }
    async function storage(){
      const asleep=p.location?.map===camp;
      const lines=RescueDirection.storageDialogue[asleep?1:0];
      const view=staged?RescueOpening.toolbox(asleep?null:115,true):{choose,say};
      const line=(key,item="")=>lines[key].replace("@item",item);
      const tell=(key,item)=>view.say(line(key,item).split("#P").map(page=>page.trim()));
      const menu=(prompt,options,opts)=>view.choose(prompt,0,0,options,opts);
      const yes=async prompt=>await menu(prompt,["Yes","No"])===0;
      async function transfer(deposit){
        const have=id=>deposit?B.amount(s,id):s.storage[id]||0;
        for(;;){
          const ids=I.catalog.filter(id=>have(id)>0).sort(B.compare);
          if(!ids.length)return tell(deposit?"nothing":"empty");
          if(!deposit&&!ids.some(id=>B.fits(s,id)))return tell("full");
          const marked=new Set();
          const index=await menu(line(deposit?"store":"take"),ids.map(id=>I.label(id)+" ×"+have(id)),{ground:"storage",marked,
            storage:{deposit,names:ids.map(id=>I.label(id)),counts:ids.map(have)}});
          if(!ids[index])return;
          if(!marked.size)marked.add(index);
          const selected=[...marked].map(i=>ids[i]);
          const invalid=selected.find(id=>!B.storable(id));
          if(invalid!=null)return tell("invalid",I.label(invalid));
          // Check each stack against the space left by the preceding stacks.
          // Keep the live inventory untouched until the whole batch is confirmed.
          const trial={...s,storage:{...s.storage},bag:s.bag.map(row=>row.slice()),tms:s.tms.slice()};
          const move=deposit?B.store:B.withdraw,batch=[];
          for(const id of selected){
            let limit=Math.min(have(id),deposit?B.maxStorage-(trial.storage[id]||0):99);
            if(!deposit)while(limit&&!B.fits(trial,id,limit))limit--;
            if(!limit)return tell(deposit?"tooMany":"full");
            const qty=staged&&limit>1?await view.amount(I.label(id),limit):await quantity(limit,async(title,list,format=String)=>{
              const prompt=I.label(id)+"\n"+title.replace(" • ","  ");
              return list[await menu(prompt,list.map(format),{shown:7})];
            });
            if(!qty)return;
            if(!move(trial,id,qty))return tell(deposit?"tooMany":"full");
            batch.push([id,qty]);
          }
          const prompt=(deposit?"store":"take")+(batch.length>1?"Many":"One");
          if(!await yes(line(prompt,slotLabel(batch[0]))))return;
          for(const [id,qty] of batch)move(s,id,qty);
          await tell(deposit?"stored":"taken");
          if(!await yes(line(deposit?"moreStore":"moreTake")))return;
        }
      }
      try{
        for(let first=true;;first=false){
          const action=await menu(line(first?"welcome":"else"),["Store","Take","Info","Cancel"]);
          if(action===0||action===1)await transfer(action===0);
          else if(action===2)await tell("info");
          else{await tell("bye");return;}
        }
      }finally{view.close?.();}
    }
    async function wynautVisit(){
      if(story.has(s,"wynautVisit")||!story.at(s,"bulletin").some(e=>e.key==="Punish bad Mankey"))return;
      await say(scene("wynautVisit"));
      story.give(s,"wynautVisit");
    }
    async function homecoming(outcome){
      const pages=story.ordinary(s,outcome,staged);
      if(!pages.length)return;
      if(staged&&outcome==="success"&&saveGame){
        const morning=pages.findIndex(p=>p.key==="nextMorning");
        await say(pages.splice(0,morning<0?pages.length:morning));
        if(await choose(RescueScenes.ordinarySave[0],0,0,RescueScenes.ordinaryOptions,{cursor:1})===0){
          // Save only the remaining morning. Rewards have already settled.
          if(pages.length)s.ordinaryPending=true;
          try{await saveGame();}finally{delete s.ordinaryPending;}
        }
      }
      if(pages.length)await say(pages);
      if(staged&&s.records.paperDay===s.marketDay&&pages.some(page=>page.key==="nextMorning")&&p.location.map===Rescue.base){
        const view=RescueOpening.toolbox();
        try{await view.delivery();}
        finally{view.close();}
      }
    }
    async function resolveItems(items){
      const view=staged&&RescueOpening.toolbox();
      try{return await overflow(s,items,slotLabel,view||{say,choose});}
      finally{if(view)view.close();}
    }
    async function rewards(lines,outcome){
      let from=0,shown=0;
      // Keep each item decision in the presenting client's scene. If the
      // player declines the item, skip its receipt but still give points.
      for(const job of r.thanks||[]){
        const start=lines.indexOf(job.text,from);
        if(start<0)continue;
        for(let i=start;i<start+job.count;i++){
          const receipt=job.windows[i-start],item=receipt?.[4];
          if(staged){
            lines[i]={text:lines[i],job,receipt,key:"jobThanks",beat:["4/11",0,i===start?[["wait",30]]:[]],
              claim:item?()=>resolveItems([item]):null};
          }else if(item){
            await say(lines.slice(shown,i));
            shown=i+Number(!await resolveItems([item]));
          }
        }
        from=start+job.count;
      }
      if(lines?.length>shown)await say(lines.slice(shown));
      if(r.overflow?.length)await resolveItems(r.overflow);
      delete r.overflow;
      if(!s.run){
        if(outcome)await homecoming(outcome);
        await wynautVisit();
      }
    }
    async function dungeonBag(rows,extra){
      const f=Rescue.floor,k=p.location.y*56+p.location.x,ground=RescueFloor.ground(f,k);
      const members=F.party(s).filter(n=>n!==r.escort&&!r.pending?.includes(n));
      const entry=slot=>{
        const [id,qty,sticky]=slot;
        return {slot,id,qty,sticky,name:(r.setItem===id&&!sticky?"* ":"")+I.label(id)};
      };
      const pages=[];
      for(let i=0;i<rows.length;i+=10){
        pages.push({title:i?"Team Toolbox B":"Team Toolbox A",toolbox:true,rows:rows.slice(i,i+10).map(slot=>{
          const row=entry(slot),id=row.id;
          const actions=C.projectiles.includes(id)?["Throw",r.setItem===id?"Deselect":"Set"]:
            [54,118,124].includes(id)||I.hms.includes(id)?[]:[I.verb(id)];
          actions.push("Give");
          if(ground!==false)actions.push(ground?"Swap":"Place");
          actions.push("Throw","Info");
          return {...row,actions:[...new Set(actions)],disabled:row.sticky?actions.filter(a=>a!=="Info"):[],
            hint:"Belly "+r.belly+"/"+r.maxBelly};
        })});
      }
      const bagPages=pages.slice();
      const useActions=id=>C.items[id].category===9?["Use"]:id===55||C.foodIDs.includes(id)&&id<86||
        I.additional.includes(id)&&[2,3].includes(C.items[id].category)?[I.verb(id)]:[];
      if(ground)pages.push({title:"Ground",rows:[{...entry([ground,r.dropQty?.[k]||1,f.sticky?.includes(k)]),
        ground:true,actions:["Pick Up",...(rows.length?["Swap"]:[]),...useActions(ground),"Throw","Info"],
        disabled:[...(!B.fits(s,ground,r.dropQty?.[k]||1,!!f.sticky?.includes(k))?["Pick Up"]:[]),
          ...(f.sticky?.includes(k)?[...useActions(ground),"Throw"]:[])]}]});
      for(const n of members){
        const id=B.held(s,n);
        if(id)pages.push({title:displayName(n)+"'s item",rows:[{...entry([id,B.heldQty(s,n),r.stickyHeld?.includes(n)]),
          owner:n,hint:"Held item",actions:["Take",...(rows.length?["Swap"]:[]),...(n===F.leader(s)?[...useActions(id),"Throw"]:[]),"Info"],
          disabled:r.stickyHeld?.includes(n)?["Take","Swap",...useActions(id),"Throw"]:[]}]});
      }
      if(!pages.length&&!r.pending?.length)return say("There are no items.");
      pages.push({title:"Other",rows:extra.map(name=>({name}))});
      const view=RescueOpening.toolbox(null,true);
      try{
        for(;;){
          const selected=await view.dungeonItems(pages,drawItem,offset?.ground?pages.findIndex(p=>p.title==="Ground"):0,!!offset?.ground);
          if(!selected)return;
          let {row,action}=selected;
          if(action==="Sort"){
            B.sort(s);
            return {sorted:true};
          }
          if(!action)return row.name;
          const {id,owner}=row;
          if(action==="Set"||action==="Deselect"){
            if(action==="Set")r.setItem=id;
            else delete r.setItem;
            return;
          }
          if((owner||row.ground)&&useActions(id).includes(action)){
            if(action==="Use")return {orb:id,source:row};
            if(!C.foodEffect(s,id))continue;
            if(owner)B.remove(s,owner);
            else RescueFloor.consumeOne(r,f,k);
            return {command:"item"};
          }
          if(action==="Throw")return {command:"throw",id,source:row};
          if(action==="Swap"&&(owner||row.ground)){
            const swap=await view.dungeonItems(bagPages.map(page=>({title:"Which?",rows:page.rows.map(v=>({...v,actions:null}))})),drawItem);
            if(!swap)continue;
            row=swap.row;
            if(row.sticky){await view.say("This item is sticky.");continue;}
          }
          let member=owner;
          if(action==="Give"){
            const i=await view.choose("Give to whom?",0,0,members.map(n=>displayName(n)+(B.held(s,n)?"  "+I.label(B.held(s,n)):"")),{dungeon:true,w:208});
            if(i<0)continue;
            member=members[i];
            if(B.held(s,member)&&await view.choose("Swap held items?",0,0,["Yes","No"])!==0)continue;
          }
          if(action==="Equip")member=F.leader(s);
          if(member){
            if(r.stickyHeld?.includes(member)){await view.say("That held item is sticky.");continue;}
            const ok=action==="Take"?B.take(s,member):B.give(s,member,row.id,row.slot,true);
            if(!ok){await view.say(action==="Take"?"Your bag is full.":"Can't give that item.");continue;}
            Rescue.updateTerrain(s);
          }else if(["Place","Swap","Pick Up"].includes(action)){
            if(!RescueFloor.exchange(s,f,k,action==="Pick Up"?null:row.slot)){
              await view.say("Your bag is full.");continue;
            }
          }else return row.slot;
          return {command:"item"};
        }
      }finally{view.close();}
    }
    async function manage(){
      const action=await pick("Manage bag",r&&staged?["Trash","Sort"]:["Give","Take","Trash","Info","Sort"]);
      if(!action)return;
      if(action==="Sort"){B.sort(s);return say("Sorted the bag.");}
      const members=F.party(s).filter(n=>n!==r?.escort&&!r?.pending?.includes(n));
      if(action==="Take"){
        const held=members.filter(n=>B.held(s,n));
        if(!held.length)return say("Nobody is holding an item.");
        const n=await pick("Take from whom?",held,n=>displayName(n)+" • "+I.label(B.held(s,n)));
        if(n&&r?.stickyHeld?.includes(n))return say("That held item is sticky. Use a Cleanse Orb first.");
        if(n&&!B.take(s,n))return say("Your bag is full.");
        if(n&&r)Rescue.updateTerrain(s);
        return;
      }
      const rows=B.slots(s);
      if(!rows.length)return say("Your bag is empty.");
      const row=await pick(action,rows,slotLabel);
      if(!row)return;
      const [id,qty]=row;
      if(action==="Info")return say(I.label(id)+" — "+C.items[id].description);
      if(action==="Give"){
        const n=await pick("Give to whom?",members,n=>displayName(n)+(B.held(s,n)?" • "+I.label(B.held(s,n)):""));
        if(n&&!B.give(s,n,id,row))return say("Take any held item first and check for sticky items.");
        if(n&&r)Rescue.updateTerrain(s);
      }else if(await confirm("Discard "+slotLabel(row)+"?")){
        for(let i=0;i<qty;i++)I.consume(s,id,row);
      }
    }
    const slotLabel=([id,qty,stuck])=>I.label(id)+(qty>1?" ×"+qty:"")+(stuck?" (sticky)":"");
    const M=RescueMoves,J=RescueMissions;
    async function locals(keys,place){
      if(!keys.length)return;
      if(keys.length===1){
        await say(scene(keys[0]));
        story.heard(s,keys[0]);
        return;
      }
      return townsfolk(keys.map(k=>[RescueScenes[k][0].split(":")[0],k]),place);
    }
    async function townsfolk(entries,place="Pokémon Square"){
      const counts=new Map();
      const labels=entries.map(([name])=>{
        const n=(counts.get(name)||0)+1;
        counts.set(name,n);
        return n===1?name:name+" ("+n+")";
      });
      const index=await choose(place+" • Talk to whom?",0,0,labels,{shown:6});
      if(!entries[index])return false;
      await say(scene(entries[index][1]));
      story.heard(s,entries[index][1]);
      return true;
    }
    async function pick(title,list,format=displayName){
      if(!list.length)return;
      return list[await choose(title,0,0,list.map(format),{shown:6})];
    }
    async function replace(n,m,shop=false){
      const list=M.known(s,n);
      if(list.length<4)return;
      const options=list.map((v,i)=>({i,v})).filter(({v})=>shop||!M.hm.has(v));
      return (await pick(displayName(n)+" wants to learn "+m+". Replace a move or press B to skip.",options,o=>o.v))?.i;
    }
    const fieldList=(title,items,options={})=>choose(title,0,0,items,{dungeon:true,...options});
    async function dungeonMoves(member=F.leader(s)){
      const team=F.party(s).filter(n=>n!==r.escort&&r.allyHP?.[n]!==0);
      let page=Math.max(0,team.indexOf(member)),cursor=0;
      for(;;){
        const n=team[page],leader=n===F.leader(s),groups=M.groups(s,n),items=groups.flat();
        if(!items.length)return say("There are no moves.");
        const moves=items.map(m=>({
          active:leader?r.setMoves?.[n]===m:!r.disabled?.[n]?.includes(m),
          linked:!groups.some(g=>g[0]===m),pp:M.pp(s,n,m)+"/"+M.info.get(m).pp
        }));
        const actions=moves.map(row=>leader?["Use",row.active?"Deselect":"Set","Info"]:["Switch","Info"]);
        const unavailable=items.map(m=>leader&&!r.fx.charging&&
          !groups.find(g=>g.includes(m)).some(v=>M.pp(s,n,v)>0&&C.allowed(r.fx,v))?["Use"]:[]);
        const selected=await fieldList(displayName(n)+"'s moves",items,{cursor,moves,actions,unavailable,multiple:team.length>1});
        if(selected===-1)return;
        if(selected.page){page=(page+team.length+selected.page)%team.length;cursor=0;continue;}
        cursor=selected.cursor;
        const m=items[cursor],group=groups.findIndex(g=>g[0]===m);
        if(selected.delta){
          const to=(group+groups.length+selected.delta)%groups.length;
          groups.splice(to,0,...groups.splice(group,1));
          (RescueIQ.record(s,n).moves??={})[n]=groups.flat();
          cursor=groups.flat().indexOf(m);
        }else if(selected.action==="Use")return floorAction("move",m);
        else if(selected.action==="Info"){
          await information(groups[group].map(move=>{
            const data=RescueAI.moves.get(move);
            const range=["Foe in front","Foe in front","Around user","Room","Two tiles","Straight line","Floor","User"][(data.target>>4)&7];
            const lines=RescueOpening.wrap(data.description.replace(/#C.|#R/g,""),195);
            while(lines.length<5)lines.push("");
            return [move,[...lines,"Range          "+range,"Type             "+data.type],lines.length];
          }));
        }else if(leader){
          RescueActions.set(s,moves[cursor].active?null:m);
        }else{
          const disabled=new Set(r.disabled?.[n]);
          for(const move of groups[group])moves[cursor].active?disabled.add(move):disabled.delete(move);
          (r.disabled??={})[n]=[...disabled];
        }
      }
    }
    async function switchList(title,ids,label,active,description,toggle){
      let cursor=0;
      while(ids.length){
        const result=await fieldList(title,ids.map(label),{cursor,shown:8,minHeight:112,
          marks:ids.map(active),actions:ids.map(()=>["Switch","Info"])});
        if(result===-1)return;
        cursor=result.cursor;
        const id=ids[cursor];
        if(result.action==="Info")await information([[label(id),RescueOpening.wrap(description(id),194)]]);
        else toggle(id);
      }
    }
    async function dungeonTeam(){
      const leader=F.leader(s),members=F.party(s).filter(n=>n!==r.escort&&r.allyHP?.[n]!==0);
      const hp=n=>n===leader?r.hp:r.recruitHP?.[n]??r.allyHP?.[n]??stats(n).hp;
      const stats=n=>RescueProgress.stats(n,F.level(s,n),s);
      const team=members.map(n=>hp(n)*4<=stats(n).hp?"#f88058":"#f8f800");
      const actions=members.map(n=>n===leader?["Summary","Moves","Check IQ"]:
        ["Summary","Moves","Talk","Check IQ","Tactics",...(r.pending?.includes(n)?["Farewell"]:[]),
          ...(RescueActions.candidates(s).includes(n)?["Leader"]:[])]);
      let cursor=0;
      for(;;){
        const reply=await fieldList("Team",members.map(displayName),{cursor,team,actions});
        if(reply===-1)return;
        cursor=reply.cursor;
        const n=members[cursor],v=stats(n),ratio=hp(n)/v.hp,id=B.held(s,n);
        switch(reply.action){
          case "Summary":{
            const fx=(n===leader?r.fx:r.allyFx?.[n])||{};
            const status=C.statuses(fx),abilities=fx.abilities||(fx.trace?[fx.trace]:v.abilities);
            const features=["Type:   "+(fx.types||v.types).join(" / "),"Special Abilities"];
            for(const ability of abilities){
              const description=RescueCombatData.abilityHooks[RescueCombatData.abilities.indexOf(ability)]?.description;
              features.push(...RescueOpening.wrap(ability+(description?": "+description:""),190));
            }
            const [exp,next]=RescueProgress.summary(s,n).split("   ");
            await information([["Stats",["Level       "+F.level(s,n),exp.replace("EXP ","Exp. Pts.      "),next.replace("Next ","To next level:   "),
              "HP             "+hp(n)+"/"+v.hp,"Attack / Defense       "+v.atk+" / "+v.def,
              "Sp. Atk. / Sp. Def.    "+v.spAtk+" / "+v.spDef,"Item:   "+(id?I.label(id):"None"),
              "IQ:   "+"*".repeat(M.stars(RescueIQ.points(s,n)))]],
              ["Status",status.length?status:["No status problems."]],
              ["Features",features],
              ["Info",["Species:   "+F.speciesName(n),"Friend Area:", "    "+(F.home(n)?.name||"???"),
                "Size:   "+"*".repeat(F.size(n)),...RescueOpening.wrap(line(n,"summary_screen_quip")||"",190)]]]);
            break;
          }
          case "Moves":return dungeonMoves(n);
          case "Talk":return say(displayName(n)+": "+line(n,ratio<=.25?"dungeon_hp_low":ratio<=.5?"dungeon_hp_half":"dungeon_hp_high"));
          case "Check IQ":await skills(n);break;
          case "Farewell":{
            const who=displayName(n);
            if(!await confirm("Say farewell to "+who+" and dismiss it from the team?"))break;
            if(!F.dismiss(s,n))return say("This team member is protected.");
            if(r.board)r.board.allies=r.board.allies.filter(a=>a.name!==n);
            return say(who+" left the team.");
          }
          case "Tactics":{
            const list=RescueAI.tactics;
            const ids=[...list.keys()].filter(i=>RescuePresentation.tacticLevels[i]<=F.level(s,leader));
            await switchList("Tactics",ids,i=>list[i].name,i=>(r.tactics?.[n]??0)===i,
              i=>list[i].description,i=>{(r.tactics??={})[n]=i;});
            break;
          }
          case "Leader":{
            const to=RescueActions.change(s,p.location,n);
            return to?warp(to):say("That teammate can't take the lead.");
          }
        }
      }
    }
    async function floorAction(action,move,source){
      const asleep=C.afflicted(r.fx,"Sleep");
      const report=RescueActions.act(s,p.location,action,move,source);
      if(report.error)return say(report.error);
      if(asleep&&action==="wait")report.notes.push(displayName(F.leader(s))+(C.afflicted(r.fx,"Sleep")?" is asleep!":" woke up!"));
      else if(action==="wait"&&!report.notes.length&&!report.animations?.length)report.notes.push("Waited");
      await animate(report,p,staged);
      if(report.to)await warp({...p.location,...report.to});
      if(report.talk){
        const key=report.talk,hp=r.recruitHP?.[key]??r.allyHP?.[key],max=RescueProgress.stats(key,F.level(s,key),s).hp;
        const fraction=(hp??max)/max;
        const mood=line(key,fraction<=0.25?"dungeon_hp_low":fraction<=0.5?"dungeon_hp_half":"dungeon_hp_high");
        return say(displayName(key)+" • HP "+(hp??max)+"/"+max+"\n"+mood);
      }
      if(report.timeout)return timeout();
      if(!r.hp)return failure();
      return reportActions(report);
    }
    function announce(message){
      log([message]);
      return say(message);
    }
    async function usedItem(message){
      await announce(message);
      if(r)return floorAction("item");
    }
    async function inviteCelebi(){
      const menu=async key=>{
        const [prompt,...options]=story.scene(s,key);
        return choose(prompt,0,0,options,{ignoreB:true});
      };
      if(staged)tableau={key:"encounter62",index:2};
      try{
        while(await menu("celebiOffer")!==0){
          if(await menu("celebiConfirm")===1)return await dungeonScene(scene("celebiRefused"),say);
        }
        await dungeonScene(scene("celebiJoined"),say);
      }finally{tableau=undefined;}
      r.celebiAccepted=true;
    }
    async function offerWish(foe){
      if(r.wish==null&&foe==="Jirachi"&&!r.pending?.includes(foe)&&!story.has(s,foe)){
        const play=key=>dungeonScene(scene(key),say);
        wishStage={key:"waiting",index:0};
        try{
          if(!records.hasStone(s))return await play("wishSleep");
          await play("wishAwake");
          for(;;){
            const i=await choose(RescueScenes.wishPrompt[0],0,0,RescueRecordData.wishes,{ignoreB:true});
            const result=records.wish(s,Rescue.floor,i);
            if(result?.retry){await play("wishRetry");continue;}
            if(!result)break;
            if(staged&&result.frames){
              wishStage.flights=result.flights;
              wishStage.start=Infinity;
            }
            await play("wish"+i);
            await play("wishPower");
            if(staged&&result.frames){
              wishStage.start=RescueVisuals.clock();
              if(!RescueVisuals.reduced?.matches)
                await new Promise(resolve=>setTimeout(resolve,result.frames*1000/RescueVisuals.hz));
              delete wishStage.flights;
            }
            const extra=["wishArea","wishStrength","wishGood"][i-2];
            if(extra)await play(extra);
            if(i===2)await say(RescueStory.scene(s,"wishReceipt",staged,[result.area]));
            await play("wishEnd");
            wishStage=undefined;
            if(result.count)await say(result.message);
            break;
          }
        }finally{wishStage=undefined;}
      }
    }
    async function returnWithMew(){
      // B24E 0806FCDC sets the dungeon exit flag and reason 3 on acceptance.
      Rescue.finishEarly(s);
      await warp(Rescue.home(s));
      await rewards(r.receipt);
      return true;
    }
    // B24E 0806938A checks species 417 through 419, excluding the real boss.
    async function revealStairs(name){
      if(r.zone===21&&name.startsWith("Deoxys ")&&!Rescue.mirageActive(r,Rescue.floor))
        await say("Deoxys was a mirage!\nA set of stairs appeared!");
    }
    function log(lines){
      if(!r||!lines?.length)return;
      r.messages=[...(r.messages||[]),...lines].slice(-Rescue.logLimit);
    }
    // Let the last line scroll into view before a forced dialogue or map
    // transition. Ordinary field turns never wait for a confirmation.
    async function beforeDialogue(){
      if(!staged||feedback?.run!==r||feedback.floor!==Rescue.floor)return;
      const delay=feedback.next+650-performance.now();
      if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
    }
    async function reportActions(report){
      const assembly=story.assemble(s,staged);
      if(assembly)await dungeonScene(assembly,say);
      // The last hit can come from a partner while the leader is walking.
      for(const foe of report.defeated||[]){
        J.seen(s,foe.name);
        await revealStairs(foe.name);
        if(r.hp&&F.offer(s,foe.name,foe)){
          await beforeDialogue();
          if(!await confirm(joinPrompt(foe.name)))continue;
          const key=F.accept(s,foe.name,foe.level,M.enemy(Rescue.floor,foe.name,foe.level));
          if(key){
            if(r.levels[key]===foe.level)(r.movePP??={})[key]=foe.pp;
            await nameRecruit(key);
            await announce(displayName(key)+" joined the team!");
            if(key==="Mew"&&r.zone===27)return returnWithMew();
          }
        }
      }

      if(report.wind){
        const line="The wind is getting stronger! "+report.wind+" actions left.";
        log([line]);await say(line);
      }
      if(report.dismissed)window.Overworld?.follower.refresh();
      await lessons(report.prompts,report.levelUps);
      const f=Rescue.floor;
      if(r.hp&&s.run===r&&f.teamBoss&&f.guardSpawns.every(id=>r.taken.includes(id))){
        await beforeDialogue();
        await event(p,"goal",actions);
        return true;
      }
      if(r.hp&&s.run===r&&f.soloBoss&&r.taken.includes(f.guardSpawns[0])){
        if(staged)await beforeDialogue();
        else await say("Defeated "+f.guards[0][0]+"!");
        await offerWish(f.guards[0][0]);
        if(r.wishDrops&&Object.keys(r.wishDrops).length){
          delete f.autoClear;delete f.soloBoss; // Show the warp and allow collection before leaving.
          return true;
        }
        await event(p,"goal",actions);
        return true;
      }
    }
    async function lessons(prompts,levelUps=[]){
      for(const {name,lv,gains} of levelUps){
        await beforeDialogue();
        const who=displayName(name),title=who+" grew to Level "+lv+"!";
        const stats=gains.map(g=>who+"'s "+g);
        log([title,...stats]);
        const reply=line(name,"dungeon_level_up");
        if(staged&&r&&p.location.map===woods&&!tableau){
          showBattle(s,[title,reply,...stats],null,480);
          await beforeDialogue();
        }else await say([title+"\n"+reply,...stats]);
      }
      for(const [n,m] of prompts){
        if(M.known(s,n).includes(m))continue;
        const slot=await replace(n,m);
        if(M.learn(s,n,m,slot))await say(displayName(n)+" learned "+m+"!");
      }
    }
    async function gulpin(){
      const asleep=story.fleeing(s),lines=RescueDirection.linkDialogue[asleep?1:0];
      const view=staged?RescueOpening.toolbox(asleep?null:"Gulpin"):{choose,say};
      const leader=F.leader(s),party=F.party(s);
      let n=leader,fee=false,member=0;
      const menu=(title,items,opts)=>view.choose(title,0,0,items,opts);
      const line=(key,old="",next="")=>lines[key].replaceAll("@leader",displayName(leader))
        .replaceAll("@name",displayName(n)).replaceAll("@old",old).replaceAll("@new",next);
      const tell=(...args)=>view.say(line(...args).split("#P").map(v=>v.trim()));
      const confirmMove=async(...args)=>await menu(line(...args),["Yes","No"],{cursor:1})===0;
      const active=m=>n===leader?s.setMoves?.[n]===m:!s.disabled?.[n]?.includes(m);
      async function info(group){
        await view.say(group.map(m=>{
          const move=RescueCombatData.moves[RescueLearnsets.moves.findIndex(([name])=>name===m)];
          return m+"   PP "+M.pp(s,n,m)+"/"+M.info.get(m).pp+"\n"+move.type+" / "+move.category+"\n"+move.description.replace(/#C.|#R/g,"");
        }));
      }
      async function moves(){
        let cursor=0;
        for(;;){
          const groups=M.groups(s,n),list=groups.flat();
          const rows=list.map(m=>({linked:!groups.some(g=>g[0]===m),active:active(m),
            pp:"PP "+M.pp(s,n,m)+"/"+M.info.get(m).pp}));
          cursor=Math.min(cursor,list.length-1);
          while(cursor>0&&rows[cursor].linked)cursor--;
          const selected=await menu(displayName(n),list,{cursor,rows,fee});
          if(selected===-1||selected==null)return;
          cursor=selected.cursor??selected;
          const m=list[cursor],i=groups.findIndex(g=>g.includes(m)),chain=groups[i];
          const tail=chain.slice(chain.indexOf(m));
          if(selected.delta){
            const target=i+selected.delta;
            if(!groups[target])continue;
            [groups[i],groups[target]]=[groups[target],groups[i]];
            (s.moves??={})[n]=groups.flat();cursor=s.moves[n].indexOf(m);continue;
          }
          const commands=[active(m)?"Deselect":"Set","Link","Delink","Forget","Info"];
          let action=selected.action??commands[await menu(m,commands)];
          if(action==="Toggle")action=commands[0];
          if(action==="Switch"){
            const next=groups[i+1];
            action=s.money>=150&&next&&!next.some(C.charging)?"Link":"Delink";
          }
          if(action==="Info")await info(tail);
          if(action==="Set"||action==="Deselect")M.configure(s,n,chain[0],action==="Set");
          if(action==="Link"){
            if(s.money<150){await tell("broke");continue;}
            const next=groups[i+1];
            if(!next||!M.link(s,n,chain.concat(next))){await tell("invalid");continue;}
            fee=true;
            (s.moves??={})[n]=list;
            if(n===leader&&next.includes(s.setMoves?.[n]))M.configure(s,n,chain[0],true);
            if(n!==leader)M.configure(s,n,chain[0],active(chain[0]));
          }
          if(action==="Delink"){
            if(tail.length<2){await tell("separate");continue;}
            for(const move of tail.slice(1))M.unlink(s,n,move);
          }
          if(action==="Forget"){
            if(groups.length===1){await tell("last");continue;}
            if(await confirmMove(tail.length>1?"forgetGroup":"forget",m)){
              M.forgetGroup(s,n,tail);
              await tell(tail.length>1?"forgotGroup":"forgot",m);
            }
          }
        }
      }
      async function remember(){
        if(F.speciesName(n)==="Deoxys")return tell("special");
        const options=M.relearnable(s,n);
        if(!options.length)return tell("none");
        await tell("recall");
        let cursor=0;
        for(;;){
          cursor=await menu("Remember",options,{cursor,shown:7});
          const next=options[cursor];
          if(!next)return;
          const action=await menu(next,["Remember","Info"]);
          if(action===1){await info([next]);continue;}
          if(action!==0)continue;
          if(M.known(s,n).length<4){
            if(M.learn(s,n,next))await tell("remembered","",next);
            return;
          }
          // Show the new move as a fifth, inspectable slot until a
          // complete existing sequence is confirmed for replacement.
          const groups=M.groups(s,n),list=[...groups.map(g=>g[0]),next];
          let slot=0;
          for(;;){
            slot=await menu(RescueDirection.linkFull,list,{cursor:slot});
            const old=list[slot];
            if(!old)break;
            const chain=groups[slot];
            const choice=await menu(old,["Forget","Info"],chain?{}:{disabled:[0],cursor:1});
            if(choice===1){await info(chain||[next]);continue;}
            if(choice!==0||!chain)continue;
            if(!await confirmMove(chain.length>1?"replaceGroup":"replace",old,next))continue;
            if(M.forgetGroup(s,n,chain,next))await tell(chain.length>1?"replacedGroup":"replaced",old,next);
            return;
          }
        }
      }
      async function members(){
        await tell("who");
        for(;;){
          const index=await menu(s.teamName||"Rescue Team",party.map(displayName),{cursor:member});
          if(!party[index])return;
          member=index;n=party[index];
          const action=await menu(displayName(n),["Moves","Summary","Check IQ","Remember"]);
          if(action===0)await moves();
          if(action===1){
            const lv=RescueProgress.level(s,n),v=RescueProgress.stats(n,lv,s);
            await view.say([displayName(n)+"   Lv. "+lv+"   HP "+v.hp+"\nAtk "+v.atk+"   Def "+v.def+
              "\nSp. Atk "+v.spAtk+"   Sp. Def "+v.spDef+"\n"+RescueProgress.summary(s,n)]);
          }
          if(action===2)await skills(n,view);
          if(action===3)await remember();
        }
      }
      try{
        for(let first=true;;first=false){
          const action=await menu(line(first?"welcome":"more"),["Proceed","Info","Cancel"],{cash:s.money});
          if(action===1){
            const key=["setting","linking","remembering"][await menu(line("help"),["Setting moves","Linking moves","Remembering moves"])];
            if(key)await tell(key);
          }else if(action===0){
            do{await members();}while(await menu(line("again"),["Yes","No"])===0);
            break;
          }else break;
        }
        await tell("bye");
      }finally{
        if(fee)s.money-=150;
        view.close?.();
      }
    }
    async function linkMenu(n){
      const list=M.known(s,n),group=[];
      const mode=await pick("Choose a move group for "+displayName(n)+".",["Link","Delink"]);
      if(!mode)return;
      if(mode==="Delink"){
        const chain=await pick("Which link?",M.links(s,n),g=>g[0]+" +"+(g.length-1));
        if(!chain)return;
        for(const m of chain)M.unlink(s,n,m);
      }else{
        while(group.length<4){
          const remaining=list.filter(m=>!group.includes(m)&&M.pp(s,n,m)>0);
          if(!remaining.length)break;
          if(group.length>=2)remaining.push("Finish");
          const next=await pick("Select move "+(group.length+1)+" in the chain.",remaining);
          if(!next)return;
          if(next==="Finish")break;
          group.push(next);
        }
        if(group.length<2)return say("Two moves with PP left are needed.");
        if(!M.link(s,n,group))return;
      }
      I.consume(s,232);
      await say(displayName(n)+"'s links were updated.");
    }
    async function skills(n,view){
      const message=view?.say||say;
      const ask=view?async q=>await view.choose(q,0,0,["Yes","No"])===0:confirm;
      const select=view?async(q,list,format)=>list[await view.choose(q,0,0,list.map(format),{shown:7})]:pick;
      const Q=RescueIQ,iq=Q.points(s,n);
      const ids=staged&&r?Q.ids.filter(i=>Q.unlocked(s,n,i)):Q.ids;
      if(!ids.length)return message("No IQ skills available.");
      if(staged&&r)return switchList("IQ Skills",ids,i=>RescueLearnsets.skills[i],i=>Q.has(s,n,i),
        i=>RescueIQData.skills[i].description,i=>{
          M.toggle(s,n,i);
          if(n===F.leader(s)&&[12,13,20].includes(i))Rescue.updateTerrain(s);
        });
      const id=await select(displayName(n)+"   IQ "+iq+"   "+M.stars(iq)+" stars",ids,i=>{
        const status=Q.unlocked(s,n,i)?(Q.has(s,n,i)?"On":"Off"):RescueIQData.skills[i].points;
        return status+" "+RescueLearnsets.skills[i];
      });
      if(!id)return;
      const skill=RescueIQData.skills[id],label=RescueLearnsets.skills[id];
      await message(label+"\n"+skill.description);
      if(!Q.unlocked(s,n,id))return message("Unlocks at "+skill.points+" IQ. "+(skill.points-iq)+" more needed.");
      if(await ask("Turn "+label+(Q.has(s,n,id)?" off?":" on?"))){
        M.toggle(s,n,id);
        if(r&&n===F.leader(s)&&[12,13,20].includes(id))Rescue.updateTerrain(s);
      }
    }
    async function feed(n,id,area){
      const result=RescueIQ.feed(s,n,id,area);
      if(!result)return say("That Gummi cannot be used here.");
      const messages=[displayName(n)+" ate a "+C.items[id].name+"!\nIQ +"+result.gain+"   "+result.after+" IQ   "+M.stars(result.after)+" stars"];
      if(area)messages.unshift(displayName(n)+": "+line(n,"give_gummi",id));
      if(result.boosted.length)messages.push(result.boosted.map(k=>({atk:"Atk",def:"Def",spAtk:"Sp. Atk",spDef:"Sp. Def"})[k]+" +1").join("  "));
      for(const i of result.learned)messages.push(displayName(n)+" learned "+RescueLearnsets.skills[i]+"!");
      return say(messages);
    }
    async function tools(action,item){
      const n=await pick("Which team member?",F.party(s).filter(n=>n!==r?.escort));
      if(!n)return;
      if(action==="IQ skills")return skills(n);
      if(action==="Link Box")return linkMenu(n);
      if(action==="TM / HM"){
        const list=M.machines.filter(m=>(!item||m.id===C.items[item].move)&&M.owned(s,m)&&M.compatible(n,m)&&!M.known(s,n).includes(m.name));
        if(!list.length)return say("No compatible new moves in the bag.");
        const m=await pick("Teach which move?",list,m=>(m.hm?"HM ":"TM ")+m.name);
        if(!m||!await confirm("Teach "+m.name+" to "+displayName(n)+"?"+(m.hm?"":" This uses one TM.")))return;
        if(M.teach(s,n,m.id,await replace(n,m.name)))await say(displayName(n)+" learned "+m.name+"!");
        return;
      }
      return say([displayName(n)+": "+line(n,"summary_screen_quip"),...M.known(s,n).map(m=>{
        const id=RescueLearnsets.moves.findIndex(([name])=>name===m);
        const move=RescueCombatData.moves[id];
        return m+"   PP "+M.pp(s,n,m)+"/"+M.info.get(m).pp+"\n"+move.type+" / "+move.category+"\n"+move.description;
      })]);
    }
    const sequence=run=>staged?RescueDirector.sequence(s,run):run();
    async function trial(){
      await say([...scene("dais"),...scene("trial")]);
      let label=2;
      while(label!==undefined){
        const node=RescueDirection.trial[label];
        if(RescueScenes[node.key])await say(scene(node.key));
        if(node.choices){
          await say("Judge: "+(staged&&node.speech||node.prompt));
          const reply=await choose(null,0,0,node.choices.map(([text])=>text),{ignoreB:true});
          label=node.choices[reply][1];
        }else label=node.jump;
      }
    }
    async function read(entry){
      if(entry.key==="Punish bad Mankey")await wynautVisit();
      if(entry.key==="Lombre"){
        const response=await say(entry.lines);
        if(staged){
          if(response!=="seaStory")return;
        }else{
          const [options,branches]=RescueDirection.questions.Lombre[2];
          const answer=branches[await choose(null,0,0,options,{ignoreB:true})];
          await say(scene(answer));
          if(answer!=="seaStory")return;
        }
      }else if(entry.key==="friends"){
        await joiningScene(entry.lines,"friends",34,["Magnemite"]);
      }else if(entry.key==="Gardevoir"||entry.key==="Smeargle joined"){
        return sequence(inviteVisitor);
      }else if(entry.key==="Freeze rumor"){
        const who=await choose("Talk to whom?",0,0,["Medicham","Ekans"]);
        if(who<0)return;
        await say(who===1?scene("Ninetales rumor"):entry.lines);
      }else await say(entry.lines);
      story.advance(s,entry.key);
      if(entry.key==="Fugitives"){
        await warp(Rescue.home(s));
        await say(displayName(s.partner)+": Take the north trail or use START > Dungeons. The south trail leads to the hub.");
      }
      async function inviteVisitor(){
        const artist=entry.key==="Smeargle joined",name=artist?"Smeargle":"Gardevoir";
        const waiting=artist||story.has(s,"Gardevoir waiting"),area=F.home(name);
        const retry=key=>artist?"smeargle"+key[0].toUpperCase()+key.slice(1):key;
        if(waiting&&staged)await say([{...scene(retry("roomPrompt"))[0],silent:true}]);
        if(!waiting)await say(scene("invitation"));
        const prompt=scene(waiting?retry("roomPrompt"):"joinPrompt")[0];
        if(!await confirm(staged?prompt.speech||prompt.text:prompt))return say(scene(waiting?retry("stillFull"):"declined"));
        if(F.members(s).filter(n=>F.home(n)===area).length>=area.capacity){
          story.give(s,name+" waiting");
          return say(scene(waiting?retry("noRoom"):"areaFull"));
        }
        await say(waiting?scene(retry("roomReady")):entry.lines);
        await nameStoryMember(name,artist?"artistRetryName":waiting?"GardevoirRetryName":"GardevoirName");
        story.advance(s,entry.key);
      }
    }
    async function areas(){
      if(!story.has(s,"friends")){
        const welcome=story.events(s,staged).find(e=>e.key==="friends");
        return welcome?read(welcome):say("Wigglytuff: Come see me after rescuing Diglett at Mt. Steel!");
      }
      const asleep=story.fleeing(s),lines=RescueDirection.clubDialogue[asleep?1:0];
      const view=staged?RescueOpening.toolbox(asleep?null:40):{choose,say};
      const menu=(prompt,items,opts)=>view.choose(prompt,0,0,items,opts);
      const line=(key,a,n)=>lines[key].replaceAll("@area",a?.name).replaceAll("@price",a?.price).replaceAll("@species",n);
      const tell=(key,a,n)=>view.say(line(key,a,n).split("#P").map(page=>page.trim()));
      const post=s.cleared.includes(17);
      const stock=()=>F.areas.filter(a=>(a.method==="S"||post&&a.method==="P")&&!F.owned(s,a));
      const team=new Set(F.members(s).map(F.speciesName));
      const seen=new Set([...team,...J.init(s).seen.map(J.species)]);
      const dex=n=>n.startsWith("Unown ")?201:({"Nidoran♀":29,"Nidoran♂":32,Deoxys:386}[n]||Player.dexNumber(n));
      let alpha=false,checkCursor=0,buyCursor=0,command=0;
      async function check(){
        const names=F.species.filter(n=>seen.has(n));
        if(!names.length)return;
        await tell("check");
        for(;;){
          names.sort(alpha?(a,b)=>a.localeCompare(b):(a,b)=>dex(a)-dex(b));
          const selected=await menu("Pokémon",names,{
            club:true,cursor:checkCursor,sortName:alpha?"A-Z":"No.",
            numbers:names.map(n=>String(dex(n))),
            states:names.map(n=>team.has(n)?2:F.owned(s,F.home(n))?1:0)
          });
          if(selected?.sort!=null){alpha=!alpha;checkCursor=selected.sort;continue;}
          const n=names[selected];
          if(!n)return;
          checkCursor=selected;
          const a=F.home(n);
          await tell("home",a,n);
          if(F.owned(s,a))await tell("owned",a);
          else if(a.method==="P"&&!post)await tell("later",a);
          else if(a.method==="R"||a.method==="A")await tell(a.method==="R"?"mission":"legendary",a);
          await tell("another");
        }
      }
      async function buy(){
        let list=stock();
        if(!list.length){await tell("unavailable");return true;}
        await tell("buy");
        for(;;){
          const selected=await menu("Friend Areas",list.map(a=>a.name),{
            club:true,prices:list.map(a=>a.price),money:s.money,cursor:Math.min(buyCursor,list.length-1)
          });
          const index=selected?.info??selected,a=list[index];
          if(!a)return false;
          buyCursor=index;
          if(selected?.info==null){
            const action=await menu(a.name,["Buy","Info"],{cursor:command});
            if(action!==0&&action!==1)continue;
            command=action;
          }
          if(selected?.info!=null||command===1){
            const description=RescueDirection.clubAreas[a.name].description;
            const residents=F.species.filter(n=>F.home(n)===a).map(n=>({name:seen.has(n)?n:"???",recruited:team.has(n)}));
            if(staged)await view.clubInfo(a.name,description,residents);
            else await say([description,...residents.map(v=>v.name)]);
            continue;
          }
          if(s.money<a.price){await tell(s.money?"short":"broke");continue;}
          if(await menu(line("quote",a),["Yes","No"])!==0)continue;
          s.money-=a.price;
          story.give(s,a.name);
          await tell("chant");
          await view.clubUnlock?.();
          await tell("unlocked",a);
          list=stock();
          if(!list.length){await tell("empty");return true;}
          await tell("again");
        }
      }
      try{
        let cursor=0;
        for(let first=true;;first=false){
          cursor=await menu(line(first?"welcome":"more"),["Buy","Check","Info","Cancel"],{cursor});
          if(cursor===0){if(await buy())break;}
          else if(cursor===1)await check();
          else if(cursor===2)await tell("info");
          else break;
        }
        await tell("bye");
      }finally{view.close?.();}
    }
    async function missionDesk(source,tutorial=false){
      const m=J.refresh(s),l=RescueMissionData.letters;
      const view=staged?RescueOpening.toolbox(null,true):{say,choose};
      const menu=(title,items,opts)=>view.choose(title,0,0,items,opts);
      const yes=async prompt=>await menu(prompt,["Yes","No"],{cursor:1})===0;
      const title={list:l.list,board:l.board,mail:l.check};
      const notices=source==="board"?story.at(s,"bulletin",staged):[];
      async function browse(key){
        const group=m[key],posted=key==="board"?notices:[];
        let cursor=0;
        const papers=key==="mail"?s.records.inbox:[];
        while(group.length+posted.length+papers.length){
          const rows=posted.map(e=>({title:e.label,location:"Special mission",grade:"",status:""}));
          const ready=J.readyJobs(s);
          for(const j of group){
            const done=ready.has(j);
            const status=key==="list"?(done?"Done":j.active?"GO":""):J.accepted(s,j)?l.accepted:"";
            rows.push({...J.letter(j),status});
          }
          rows.push(...papers.map(paperRow));
          cursor=Math.min(rows.length-1,cursor);
          const selection=staged?await view.jobPages(title[key],rows,cursor):
            await menu(title[key],rows.map(row=>row.title),{cursor});
          if(selection<0)return;
          cursor=selection.info??selection;
          if(posted[cursor])return {notice:posted[cursor]};
          const j=group[cursor-posted.length],row=rows[cursor];
          if(row.paper!=null){
            const action=selection.info!=null?1:await menu(row.title,[book.paper.store,book.paper.read],{cursor:1});
            if(action===0)records.storePaper(s,row.paper);
            if(action===1)await readPaper(view,row.paper);
            continue;
          }
          const info=()=>staged?view.jobInfo(row):view.say([row.body,...J.details(j)]);
          if(selection.info!=null||r){await info();continue;}
          const prompt=row.title+"\n"+row.location+"   "+row.grade;
          if(key==="list"){
            const conflict=!j.active&&(J.conflict(group,j)||story.lock(s,j.zone));
            const items=[j.active?l.suspend:l.take,"Delete","Info"];
            if(j.active)items.push("Depart");
            const action=await menu(prompt,items,{ground:"actions",...(conflict?{disabled:[0],cursor:2}:{})});
            if(action===0&&!conflict){
              if(j.active)delete j.active;
              else j.active=true;
            }else if(action===1&&await yes("Delete this job?"))group.splice(cursor,1);
            else if(action===2)await info();
            else if(action===3&&j.active)return {zone:j.zone};
          }else{
            const blocked=!!row.status||m.list.length>=8;
            const items=["Accept","Info"];
            if(key==="mail")items.push("Delete");
            const action=await menu(m.list.length>=8?l.full:prompt,items,{ground:"actions",...(blocked?{disabled:[0],cursor:1}:{})});
            if(action===0&&!blocked){
              if(!J.accept(s,j))await view.say(l.full);
              if(tutorial)return;
            }else if(action===1)await info();
            else if(action===2&&key==="mail"&&await yes("Discard this letter?"))group.splice(cursor,1);
          }
        }
      }
      try{
        if(source==="list"){
          if(!m.list.length)return await view.say([J.summary(s),"No accepted jobs. Visit the bulletin board or your mailbox."]);
          return await browse(source);
        }
        let cursor=0;
        for(;;){
          const items=[title[source],l.list];
          const mailbox=source==="mail",disabled=[];
          if(mailbox){
            items.push(l.news);
            if(!records.issues(s).length)disabled.push(2);
          }
          if(!m[source].length&&!notices.length&&!(mailbox&&s.records.inbox.length))disabled.push(0);
          if(!m.list.length||tutorial)disabled.push(1);
          if(disabled.includes(cursor))cursor=items.findIndex((_,i)=>!disabled.includes(i));
          if(cursor<0)return await view.say("No new mail.");
          const heading=mailbox?book.paper.mailbox+"   "+(s.records.inbox.length+m.mail.length)+"/4":J.summary(s);
          cursor=await menu(heading,items,{cursor,disabled,ground:mailbox?null:"board"});
          if(cursor<0)return;
          if(cursor===2){await news(view);continue;}
          const result=await browse(cursor===0?source:"list");
          if(result||tutorial)return result;
        }
      }finally{view.close?.();}
    }
    async function jobList(){
      const result=await missionDesk("list");
      if(result?.zone!=null)return depart(result.zone);
    }
    async function board(source="board",tutorial=false){
      if(source==="board"&&!s.cleared.includes(1))return say("Rescue the Magnemite in Thunderwave Cave first!");
      // Existing saves can still depart on their previously accepted request.
      if(s.request){
        const i=await choose("Rescue • "+Rescue.zones[s.request.zone].name+" 2F",0,0,["Depart","Cancel job","Back"]);
        if(i===0)return depart(s.request.zone);
        if(i===1&&await confirm("Cancel your previous request?"))delete s.request;
        return;
      }
      const result=await missionDesk(source,tutorial);
      if(result?.zone!=null)return depart(result.zone);
      const e=result?.notice;
      if(e&&(e.key==="Gengar missing"||await confirm("Accept "+e.label+"?")))await read(e);
    }
    async function mail(){

      if(!s.cleared.includes(1))return say("Pelipper: Check the board on the left for rescue work after Thunderwave Cave!");
      const ids=Rescue.groups.find(([title])=>title==="Wonder Mail")[1].filter(id=>!story.has(s,"mail"+id));
      if(!ids.length)return say("Pelipper: No new mail. Look for jobs on the board to the left!");
      const id=ids[await choose("Pelipper: Open a Wonder Mail invitation.",0,0,ids.map(id=>Rescue.zones[id].name))];
      if(!id)return;
      story.give(s,"mail"+id);
      return say("Wonder Mail received! You can now explore "+Rescue.zones[id].name+".");
    }
    async function discovery(){
      if(!s.cleared.includes(17)||RescueEvolution.unlocked(s))return;
      await say(scene("evolution"));
      story.give(s,"Luminous Cave");
    }
    async function formation(){
      if(!RescueEvolution.unlocked(s)||F.flexible(s)||s.run)return;
      await say(scene("formation"));
      F.unlockTeam(s);
    }
    async function townTeam(){
      await formation();
      const group=F.rosterParty(s),view=RescueOpening.toolbox(null,true);
      const held=n=>B.held(s,n)?I.label(B.held(s,n)):"Nothing";
      let cursor=0;
      try{
        for(;;){
          cursor=await view.choose(s.teamName||"Team",0,0,group.map(displayName),{
            ground:"team",cursor,w:136,colors:group.map(n=>n===F.leader(s)?"#00f8f8":"#f8f800")});
          const n=group[cursor];
          if(!n)return;
          const rows=B.slots(s),actions=["Give","Take","Summary","Moves","Check IQ"],disabled=[];
          if(!rows.length||B.held(s,n))disabled.push(0);
          if(!B.held(s,n))disabled.push(1);
          if(F.flexible(s)&&!F.maps[p.location.map]){
            if(n===F.leader(s))actions.push("Stand by all");
            else actions.push("Make Leader","Stand By");
          }
          const action=actions[await view.choose(displayName(n),0,0,actions,{ground:"actions",disabled,
            cursor:actions.findIndex((_,i)=>!disabled.includes(i)),footer:()=>"Item: "+held(n)})];
          if(action==="Give"){
            const row=rows[await view.choose("Team Toolbox",0,0,rows.map(slotLabel),{ground:"items",green:true})];
            if(row&&!B.give(s,n,row[0],row))await view.say("That item can't be given.");
          }else if(action==="Take"){
            if(!B.take(s,n))await view.say("Your bag is full.");
          }else if(action==="Summary"){
            const stats=RescueProgress.stats(n,F.level(s,n),s);
            await information([["Summary",[displayName(n),"Level "+F.level(s,n),"HP "+stats.hp,
              "Attack "+stats.atk+"   Defense "+stats.def,"Sp. Atk "+stats.spAtk+"   Sp. Def "+stats.spDef,
              "IQ "+RescueIQ.points(s,n),"Item: "+held(n),F.home(n)?.name||""]],["Evolution",evolutionInfo(n)]]);
          }else if(action==="Check IQ")await skills(n,view);
          else if(action==="Moves"){
            const groups=M.groups(s,n),leader=n===F.leader(s);
            const active=m=>leader?s.setMoves?.[n]===m:!s.disabled?.[n]?.includes(m);
            const group=groups[await view.choose(displayName(n),0,0,groups.map(([m])=>(active(m)?"* ":"")+m+"  "+M.pp(s,n,m)+" PP"),{ground:"moves",w:184})];
            if(!group)continue;
            const m=group[0],command=await view.choose(m,0,0,[active(m)?"Deselect":leader?"Set":"Enable","Info"],{ground:"actions"});
            if(command===0)M.configure(s,n,m,!active(m));
            if(command===1)await view.say(group.map(m=>m+"\n"+RescueCombatData.moves[RescueLearnsets.moves.findIndex(([name])=>name===m)].description));
          }else if(action){
            if(action==="Stand by all"){
              if(!await confirm("Send everyone except "+displayName(n)+" home?"))continue;
              for(const member of group.slice(1))F.standBy(s,member);
            }else if(action==="Make Leader")F.makeLeader(s,n);
            else F.standBy(s,n);
            window.Overworld?.follower.refresh();
            return;
          }
        }
      }finally{view.close();}
    }
    async function townItems(){
      const view=RescueOpening.toolbox(null,true);
      let cursor=0;
      try{
        for(;;){
          const rows=B.slots(s);
          if(!rows.length)return await view.say("The Team Toolbox is empty.");
          cursor=await view.choose("Team Toolbox",0,0,rows.map(slotLabel),{ground:"items",green:true,cursor:Math.min(cursor,rows.length-1)});
          const row=rows[cursor];
          if(!row)return;
          const [id,qty]=row;
          const actions=["Trash","Info","Sort"];
          if(I.machines.includes(id)||I.hms.includes(id)||id===74||id>=86&&id<=102||C.gearIDs.includes(id)||I.additional.includes(id)&&C.items[id]?.category===4)actions.unshift("Use");
          const action=actions[await view.choose(slotLabel(row),0,0,actions,{ground:"actions"})];
          if(action==="Use")return row;
          if(action==="Trash"&&await confirm("Discard "+slotLabel(row)+"?"))for(let i=0;i<qty;i++)I.consume(s,id,row);
          if(action==="Sort")B.sort(s);
          if(action==="Info")await view.say(slotLabel(row)+"\n"+C.items[id].description.replace(/#C.|#R/g,""));
        }
      }finally{view.close();}
    }
    async function teamMenu(){
      await formation();
      if(!F.flexible(s))return say("Visit Whiscash Pond to learn about evolution.");
      const group=F.rosterParty(s);
      const member=await pick((s.teamName?"Team "+s.teamName:"Rescue team")+" • "+group.length+"/4",group,n=>(n===F.leader(s)?"★ ":"")+displayName(n)+" Lv."+F.level(s,n));
      if(!member)return;
      const leader=member===F.leader(s);
      const action=await pick(displayName(member),leader?["Check","Stand by all others"]:["Check","Make Leader","Stand By"]);
      if(action==="Check"){
        const stats=RescueProgress.stats(member,F.level(s,member),s);
        const routes=RescueEvolution.requirements(s,member);
        const status=!routes.length?"No further evolution":routes.some(row=>!row.reason)?"Evolution possible":"Cannot evolve yet";
        return say([displayName(member)+" • "+F.home(member).name+"\n"+RescueProgress.summary(s,member),
          "HP "+stats.hp+"   Atk "+stats.atk+"   Def "+stats.def+"\nIQ "+RescueIQ.points(s,member)+" • "+status,M.known(s,member).join(" / "),...evolutionInfo(member)]);
      }
      if(action==="Stand by all others"&&await confirm("Send everyone except "+displayName(member)+" home?")){
        for(const n of group.slice(1))F.standBy(s,n);
      }else if(action==="Make Leader")F.makeLeader(s,member);
      else if(action==="Stand By")F.standBy(s,member);
      window.Overworld?.follower.refresh();
    }
    function evolutionInfo(member){
      return RescueEvolution.requirements(s,member).map(({target,needs,reason})=>
        target+" • "+needs.join(", ")+"\n"+(reason||"Requirements met."));
    }
    async function cave(){
      if(!s.cleared.includes(17))return say("The rock is solid.");
      await discovery();
      const E=RescueEvolution;
      if(!E.solo(s))return say([...RescueDirection.caveDialogue.alone,"Use START → Team to send your teammates home."]);
      const n=F.leader(s);
      if(!await confirm("Enter Luminous Cave alone as "+displayName(n)+"?"))return;
      inCave=true;
      try{return await seekEvolution(n);}
      finally{inCave=false;}
    }
    async function seekEvolution(n){
      const voice=RescueDirection.caveDialogue;
      await say(voice.intro.slice(0,-1));
      let prompt=voice.intro.at(-1);
      for(;;){
        const action=await pick(prompt,["Evolve","Information","Leave"]);
        if(action==="Evolve")break;
        if(action!=="Information")return say(voice.leave);
        await say([...voice.info,...evolutionInfo(n),"Offered items are lost on success. EXP returns to the start of your current level."]);
        prompt=voice.repeat[0];
      }
      if(!RescueEvolution.options(n).length)return say(voice.final);
      const items=[];
      for(let i=0;i<2;i++){
        const bag=I.catalog.filter(id=>RescueEvolution.available(s,id)>items.filter(k=>k===id).length);
        if(!bag.length||!await confirm(i?voice.another[0]:voice.offer[0]))break;
        const id=await pick("Which item?",bag,I.label);
        if(id===undefined)return;
        items.push(id);
      }
      if(!await confirm("Evolve "+displayName(n)+"?"+(items.length?"\nThis will consume "+items.map(I.label).join(" and ")+".":"")))return;
      const before=displayName(n);
      const result=RescueEvolution.evolve(s,items);
      if(result.error)return say(result.error);
      window.Overworld?.follower.refresh();
      const target=F.speciesName(result.target);
      const lines=[...voice.begin,...voice.change.map(line=>line.replaceAll("@name",()=>before)),
        voice.evolved[0].replace("@species",F.speciesName(n)).replace("@target",target),
        displayName(result.target)+" now lives in "+F.home(target).name+"."];
      if(result.shed)lines.push(result.shed+" also joined the rescue team!");
      return say(lines);
    }
    function dojoView(portrait=true){
      return staged?RescueOpening.toolbox(portrait&&!story.fleeing(s)?321:null):{say,choose};
    }
    function dojoText(index,maze){
      return RescueDirection.dojoDialogue[index+(story.fleeing(s)?10:0)].replace("@maze",maze);
    }
    function dojoPages(index,maze){
      return staged?dojoText(index,maze).split("#P").map(page=>page.trim()):story.dojoSpeech(s,index,maze);
    }
    async function dojoTalk(index,maze){
      const view=dojoView();
      try{
        await view.say(dojoPages(index,maze));
      }finally{view.close?.();}
    }
    async function dojoResult(success){
      const prize=records.dojo(s);
      if(!prize&&!success)return false;
      if(prize?.doll||success)await dojoTalk(prize?.doll?7:6);
      if(prize){
        const view=dojoView(false);
        const leader=displayName(F.leader(s));
        const receipt=key=>RescueDirection.receipts["reward_"+key][0].replace(/#\+|#C.|#R/g,"")
          .replace("@first",()=>leader).replace("@second",I.label(73));
        try{
          if(prize.doll)await view.say(RescueDirection.dojoDoll.replace("@leader",()=>leader));
          if(prize.dest!=="full")await view.say(receipt(prize.doll?"extraItem":F.party(s).length>1?"itemTeam":"itemSolo"));
          if(prize.dest==="storage")await view.say(receipt("stored"));
          if(prize.dest==="full")await overflow(s,[[73,1]],slotLabel,view);
        }finally{view.close?.();}
        if(prize.doll)await dojoTalk(8);
      }
      return true;
    }
    async function dojoMenu(){
      const ids=Rescue.groups.at(-1)[1].filter(id=>!story.lock(s,id));
      let prompt=dojoText(0),cursor=0,zone;
      const view=dojoView();
      try{
        if(prompt.includes("#W"))await view.say(prompt.split("#W")[0]);
        for(;;){
          cursor=await view.choose(prompt.replaceAll("#W",""),0,0,["Go Train","Info","Cancel"],{cursor});
          if(cursor!==0&&cursor!==1)break;
          prompt=dojoText(1);
          if(cursor===1){
            await view.say(dojoPages(9));
            continue;
          }
          if(!ids.length){await view.say(story.objective(s));continue;}
          await view.say(dojoText(3));
          const index=await view.choose("Courses",0,0,ids.map(id=>Rescue.zones[id].name),
            {cursor:0,courses:ids.map(id=>s.cleared.includes(id))});
          if(index>=0){zone=ids[index];break;}
        }
      }finally{view.close?.();}
      if(zone==null)return dojoTalk(2);
      await formation();
      return depart(zone);
    }
    async function destination(){
      await formation();
      const {zones,groups}=Rescue;
      if(staged&&story.fleeing(s)){
        const main=story.campRoute(s),key="camp"+main;
        const answer=await say(scene(key));
        if(answer===key+"Go")return depart(main);
        if(answer===key+"Side")return depart(main<11?47:48);
        return;
      }
      for(;;){
        const fleeing=story.fleeing(s);
        const routes=fleeing?[8,47,9,48,11,13]:groups.slice(0,-1).flatMap(g=>g[1]);
        const ids=[...new Set(routes)].filter(i=>
          !story.lock(s,i)&&(!fleeing||!s.cleared.includes(i)||i===47||i===48));
        const title=fleeing?story.objective(s):"Destinations";
        const names=ids.map(i=>(story.lock(s,i)?"- ":"")+zones[i].name+(s.request?.zone===i||J.active(s,i).length?" [Job]":s.cleared.includes(i)?" *":""));
        const options={shown:6};
        if(!ids.length)return say(story.objective(s));
        if(typeof document!=="undefined"&&typeof Image.prototype.decode==="function"){
          const places=ids.map((id,i)=>({name:names[i],pin:RescueVerified.pins[id]||null}));
          try{
            options.render=await atlas(places,s);
            options.fullHeight=true;
          }catch(error){console.warn("Destination map unavailable",error);}
        }
        const index=await choose(options.render?null:title+"   - Locked   * Cleared",0,0,names,options);
        if(index<0)return;
        const id=ids[index];
        const reason=story.lock(s,id);
        if(reason)return say(reason);
        if(s.request?.zone===id||J.active(s,id).length){
          if(await confirm("Depart for the rescue job in "+zones[id].name+"?"))return depart(id);
          return;
        }
        const count=Rescue.floorCount(id);
        if(await confirm("Enter "+zones[id].name+"?\n"+count+" floors."))return depart(id);
      }
    }
    async function fight(foe,level,boss=false){
      J.seen(s,foe);
      const exp=RescueProgress.encounter(s,foe,level);
      const leader=F.leader(s),enemy=M.enemy(Rescue.floor,foe,level);
      const state=offset?.state;
      const enemyPP=M.enemyPP(Rescue.floor,foe,level,state?.pp);
      const opponent=C.unit(foe,level,undefined,C.restore(state?.fx));
      if(state?.hp>0){
        opponent.hp=Math.min(opponent.hp,state.hp);
      }
      const ctx=offset&&p.location?.map===Rescue.woods&&Rescue.floor?
        RescueAI.scene(s,Rescue.floor,p.location,opponent,enemyPP,offset):undefined;
      if(name==="goal"&&boss&&ctx)bossScene=ctx;
      let indirect=false,attacker=leader;
      while(opponent.hp>0&&r.hp>0){
        const attacks=M.known(s,leader).filter(m=>C.allowed(r.fx,m)&&M.pp(s,leader,m)>0&&!M.links(s,leader).some(g=>g.slice(1).includes(m)));
        const moves=attacks.map(m=>{
          const chain=M.links(s,leader).find(g=>g[0]===m);
          return m+(chain?" +"+(chain.length-1):"")+"  "+M.pp(s,leader,m)+"/"+M.info.get(m).pp;
        });
        moves.push(C.allowed(r.fx,null)?"Regular attack":"Wait");
        if(s.berries&&!B.blocked(s,55)&&r.hp<maxHP)moves.push("Oran Berry");
        const supplies=[...C.foodIDs,...C.projectiles,72,...I.additional.filter(i=>[2,3].includes(C.items[i].category))].filter(i=>s[C.key(i)]&&!B.blocked(s,i));
        if(supplies.length)moves.push("Items");
        const release=r.fx.charging;
        const move=release?0:await choose(displayName(leader)+"'s moves",0,0,moves,{battle:true});
        if(move<0)continue;
        let item;
        if(!release&&moves[move]==="Items"){
          item=await pick("Choose an item.",supplies,i=>(C.projectiles.includes(i)?"Throw ":"")+C.items[i].name+" x"+s[C.key(i)]);
          if(!item)continue;
        }
        if(!r.hp)break;
        if(!release&&moves[move]==="Oran Berry"){
          item=55;
        }
        if(item){
          if(C.projectiles.includes(item)||item===72){
            if(!C.throwItem(s,item,opponent,offset?.dx??1,offset?.dy??0))await say("No clear shot.");
          }else if(item>=86&&item<=102)await feed(leader,item);
          else if(I.additional.includes(item))RescueEffects.use(p,item);
          else C.eat(s,item);
        }
        const skip=item||C.blocked({fx:r.fx},RescueRng.stream(r))||!release&&moves[move]==="Wait";
        const chain=skip?null:release?[release]:moves[move]==="Regular attack"?[]:M.use(s,leader,attacks[move]);
        const counter=C.round(s,opponent,chain,enemyPP,exp,RescueRng.stream(r),ctx);
        await animate(counter,p,staged);
        if(counter.timeout){await timeout();return false;}
        await lessons(counter.prompts,counter.levelUps);
        if(counter.finisher)attacker=counter.finisher;
        indirect=!!counter.indirect;
        if(counter.dismissed)window.Overworld?.follower.refresh();
      }
      if(!r.hp){
        await failure();
        return false;
      }
      const prompts=[],levelUps=[];
      const award=exp.finish(indirect?"environment":"party",prompts,levelUps);
      const results=victoryLines(s,foe,award);
      log(results);
      if(staged){
        showBattle(s,results,{from:{name:leader,leader:true},to:{name:foe}});
        await beforeDialogue();
      }
      // Encounters start when stepping into the adjacent enemy's cell.
      const hit={boss,status:indirect,attacker,...offset};
      if(F.offer(s,foe,hit)&&await confirm(joinPrompt(foe))){
        const key=F.accept(s,foe,level,enemy);
        if(key){
          const joinedLevel=r.levels[key];
          if(joinedLevel===level)(r.movePP??={})[key]=enemyPP;
          window.Overworld?.follower.refresh();
          await nameRecruit(key);
          if(key==="Mew"&&r.zone===27){
            await announce(displayName(key)+" joined the team!");
            return returnWithMew();
          }
          await say(displayName(key)+" joined at Lv. "+joinedLevel+"! Reach a checkpoint, clear the dungeon or use an Escape Orb to keep this recruit.");
        }
      }
      await revealStairs(foe);
      if(boss)await offerWish(foe);
      await lessons(prompts,levelUps);
      return true;
    }
    if(offset?.report){await animate(offset.report,p,staged);if(await reportActions(offset.report))return;}
    if(offset?.theft)await say("Kecleon: THIEF! Guard the stairs!");
    if(name.startsWith("resident:")){
      const friend=name.slice(9),a=F.maps[p.location.map];
      const npc=WORLD_MAPS[a.map].signs.find(v=>v.name===friend);
      if(!npc)return;
      npc.dir=World.OPPOSITE[p.location.facing];
      npc.state="INTERACT";
      delete npc.from;
      try{
        await interact();
      }finally{Rescue.idleResident(npc);}
      return;
      async function interact(){
        const active=s.team.includes(friend);
        const fits=F.fits(s,friend);
        const choices=active?["Stand By"]:fits?["Join Team"]:[];
        if(friend==="Smeargle"&&story.has(s,"base")&&!story.has(s,"Smeargle waiting")&&
          (s.cleared.includes(53)||story.has(s,"Smeargle rescued")))choices.push("Team Flag");
        choices.push("Check","IQ skills");
        if(RescueEvolution.unlocked(s)&&RescueEvolution.options(friend).length)choices.push("Evolution");
        const treats=C.foodIDs.filter(i=>i>=86&&i<=102&&s[C.key(i)]);
        if(treats.length)choices.push("Give Gummi");
        if(active&&F.flexible(s))choices.push("Make Leader");
        if(B.held(s,friend))choices.push("Take Item","Swap Item");
        else choices.push("Give Item");
        if(F.canRelease(s,friend))choices.push("Say Farewell");
        const display=displayName(friend);
        const areaText=(key,item="",old="")=>story.scene(s,"area_"+key,false,[item||display,old]);
        const mood=friend==="Smeargle"&&choices.includes("Team Flag")?
          RescueScenes[s.flagPending?"flagPending":"flagOffer"][0]:RescueScenes.areaMoods[npc.mood]||RescueScenes.areaHello[0];
        const action=choices[await choose(display+": "+mood+(active||fits?"":"\nThe team is full."),0,0,choices,{shown:6})];
        switch(action){
          case "Team Flag":return teamFlag();
          case "Stand By":
            F.standBy(s,friend);
            await say(areaText("standby"));
            break;
          case "Evolution":return say(evolutionInfo(friend));
          case "IQ skills":return skills(friend);
          case "Give Gummi":{
            const id=await pick("Give "+display+" a Gummi?",treats,i=>C.items[i].name+" x"+s[C.key(i)]);
            if(id)return feed(friend,id,a);
            return;
          }
          case "Join Team":
            if(!await confirm(display+": "+line(friend,"add_to_team_confirm")+"\nAdd "+display+" to the team?"))return;
            if(F.join(s,friend))await say(areaText("join"));
            break;
          case "Make Leader":
            if(await confirm(display+": "+line(friend,"make_leader")+"\nMake "+display+" the team leader?")){
              if(F.makeLeader(s,friend))await say(areaText("lead"));
              Rescue.visit(s,a,p.location);
              window.Overworld?.follower.refresh();
            }
            break;

          case "Check":{
            const profile=RescueProgress.stats(friend,F.level(s,friend),s);
            return say([
              display+" Lv. "+F.level(s,friend)+"   Size "+F.size(friend)+"/6\n"+profile.types.join(" / "),
              "Abilities\n"+profile.abilities.join(" / "),
              ...profile.abilities.map(v=>RescueCombatData.abilityHooks[RescueCombatData.abilities.indexOf(v)]?.description).filter(Boolean),
              RescueProgress.summary(s,friend),
              "HP "+profile.hp+"   Atk "+profile.atk+"   Def "+profile.def+"\nSp. Atk "+profile.spAtk+"   Sp. Def "+profile.spDef,
              M.known(s,friend).join(" / "),
              line(friend,"summary_screen_quip")+" IQ: "+M.stars(RescueIQ.points(s,friend))+" stars ("+RescueIQ.points(s,friend)+" IQ)",
              B.held(s,friend)?"Holding "+I.label(B.held(s,friend))+".":"No held item."
            ]);
          }
          case "Swap Item":
          case "Give Item":{
            const old=B.held(s,friend);
            if(!B.count(s))return say("Your bag is empty.");
            const row=await pick("Give to "+display+"?",B.slots(s),slotLabel);
            if(!row)return;
            if(!B.give(s,friend,row[0],row,action==="Swap Item"))return say("This item cannot be given.");
            await say(areaText(old?"swap":"give",I.label(row[0]),old?I.label(old):""));
            break;
          }
          case "Take Item":{
            const old=B.held(s,friend),dest=B.take(s,friend,true);
            if(!dest)return say("There is no room in your bag or storage.");
            await say(areaText(dest==="storage"?"store":"take","",I.label(old)));
            break;
          }
          case "Say Farewell":
            if(!await confirm(display+" • "+areaText("release").join(" ")))return;
            if(F.legendary.has(friend)&&!await confirm(display+" • "+areaText("releaseRare").join(" ")))return;
            if(!F.farewell(s,friend))return say("Make room for the held item before saying farewell.");
            await say(areaText("goodbye"));
            Rescue.visit(s,a,p.location);
            break;
          default:return;
        }
        window.Overworld?.follower.refresh();
        return;
      }
    }
    if(name.startsWith("yardTalk:")){
      const key=name.slice(9);
      if(story.baseTalk(s).includes(key))await say(scene(key));
      return;
    }
    if(name.startsWith("yard:")||name==="baseMorning"){
      const key=name==="baseMorning"?story.pendingMorning(s):name.slice(5);
      if(name!=="baseMorning"&&!story.yardGuests(s).some(e=>e.key===key))return;
      const entry=story.at(s,"visitor",staged).find(e=>e.key===key);
      if(entry)await read(entry);
      return;
    }
    if(name.startsWith("neighbor:")){
      const key=name.slice(9);
      const keys=p.location.map===Rescue.office?story.officeTalk(s):story.pondLocals(s);
      if(keys.includes(key)){
        await say(scene(key));
        story.heard(s,key);
      }
      return;
    }
    if(name.startsWith("local:")){
      const key=name.slice(6);
      if(story.squareTalk(s).some(row=>row[1]===key)){
        await say(scene(key));
        story.heard(s,key);
      }
      return;
    }
    if(name.startsWith("guest:")){
      const entry=story.at(s,"visitor",staged).find(e=>e.key===name.slice(6));
      if(entry)return read(entry);
      return;
    }
    if(p.location?.map===town&&Rescue.stalls.some(row=>row[2]===name)){
      if(!Rescue.stallOpen(s,name))return;
      const welcome=story.shopGreeting(s,name);
      if(welcome){
        await say(scene(welcome));
        story.give(s,"greeted "+welcome);
      }
    }
    switch(name){
      case "ordinaryMorning":
        if(s.ordinaryPending){
          delete s.ordinaryPending;
          await homecoming("morning");
        }
        return;
      case "postgame":if(s.postgamePending)await morning();return;
      case "townHints":return information(Rescue.hints.map(([title,body])=>[title,body.split("\n")]));
      case "team":return staged&&!r?townTeam():teamMenu();
      case "cave":return cave();
      case "west":
      case "areaList":{
        const returning=name==="areaList";

        const open=story.has(s,"friends");
        const options=open?["Friend Areas","Pokémon Hub"]:["Pokémon Hub","Friend Areas"];
        const route=returning?"Friend Areas":options[await choose("West of the rescue base",0,0,options)];
        if(!route)return;
        if(route==="Pokémon Hub")return warp({map:"PokemonHub",x:13,y:5,facing:"down"});
        if(!open)return say("Visit Wigglytuff in Pokémon Square after rescuing Diglett at Mt. Steel!");
        const areas=RescueFriends.areas.filter(a=>RescueFriends.owned(s,a))
          .sort((a,b)=>a.name.localeCompare(b.name));
        const labels=areas.map(a=>a.name);
        const a=areas[await choose(null,0,0,labels,{fullHeight:true,render:await atlas(areas,s,true)})];
        if(a){
          await warp(Rescue.visit(s,a));
          if(a.name==="Legendary Island"){
            const meeting=story.at(s,"visitor",staged).find(e=>e.key===a.name);
            if(meeting)await read(meeting);
          }
          return;
        }
        if(returning)return warp(Rescue.travel(p.location));
        return;
      }
      case "intro":
        if(s.cleared.includes(0))return;
        if(!story.has(s,"awake")){
          const opening=scene("awake");
          if(!actions.enterTeamName)await say(opening);
          else await sequence(async()=>{
            // B24E 22CBA4. Rebuild the reply after confirming the name.
            const cut=staged?opening.findIndex(page=>page.index===17)+1:18;
            await say(opening.slice(0,cut));
            const name=await confirmName(s,story.heroName(s),"YOUR NAME?",say,actions);
            (s.nicknames??={})[RescueQuiz.hero(s)]=name;
            await say(scene("awake").slice(cut));
          });
          story.give(s,"awake");
        }
        return depart(0);
      case "frontDoor":return warp({map:Rescue.room,x:10,y:14,facing:"up"});
      case "bed":
        if(await confirm(RescueScenes.saveAdventure[0]))await saveGame();
        return;
      case "builder":{
        const construction=story.at(s,"builder",staged)[0];
        if(construction){
          // Legacy saves already earned both deliveries at the stairs.
          if(!story.has(s,"Chestnuts")){
            const {item,deliveries}=RescueDirection.construction;
            let reply=await say(scene("handover"));
            if(!staged){
              const [options,branches]=RescueDirection.questions.handover[2];
              reply=branches[await choose(null,0,0,options,{ignoreB:true})];
              if(reply)await say(scene(reply));
            }
            if(reply!=="giveChestnut")return;
            if(!I.consume(s,item))return;
            const count=story.has(s,"first Chestnut")?2:1;
            if(count<deliveries){
              story.give(s,"first Chestnut");
              return say(scene("progress"));
            }
          }
          return read(construction);
        }
        const visitors=story.baseTalk(s);
        if(s.cleared.includes(42)&&!story.has(s,"base"))return say(["noChestnut",...visitors].flatMap(scene));
        if(visitors.length)return locals(visitors,"Rescue Team Base");
        return say("Rescue Team Base • "+displayName(F.identity(s,RescueQuiz.hero(s)))+" and "+story.partnerName(s)+"\nRescues: "+s.rescues);
      }
      case "checkMail":return say(scene("checkMail"));
      case "mailbox":{
        if(story.firstMail(s)){
          if(p.location.x!==15)return say(scene("mailTag"));
          return firstRequest();
        }
        const letter=story.at(s,"mailbox",staged)[0];
        if(letter){
          if(staged&&letter.key==="Relic mail"){
            await say(letter.lines.slice(0,1));
            await RescueOpening.field("dialogue",view=>view.newspaper(book.news[53][0],[book.news[53][1]]));
            story.advance(s,letter.key);
          }else await read(letter);
          if(letter.key==="Relic mail")records.article(s,53);
          return;
        }
        if(J.refresh(s).mail.length||s.records.inbox.length)return board("mail");
        if(s.request)return say("Accepted rescue: "+Rescue.zones[s.request.zone].name+", floor 2. Take the south trail to depart.");
        if(records.issues(s).length||s.missions.list.length)return board("mail");
        return say("No new mail.");
      }
      case "travel":{
        if(F.maps[p.location.map])return event(p,"areaList",actions);
        const to=Rescue.travel(p.location);
        const from=p.location.map;
        await warp(to);
        if(to.map===town){
          records.enterSquare(s,from);
          // Taking the first letter straight to Thunderwave skips the Square.
          // Keep the introduction available until the Mt. Steel chapter ends.
          if(s.cleared.includes(0)&&!s.cleared.includes(2)&&!story.has(s,"squareTour")){
            await say(scene("squareTour"));
            story.give(s,"squareTour");
          }
        }
        if(to.map===Rescue.office&&s.cleared.includes(1)&&!s.cleared.includes(2)&&!story.has(s,"officeTour")){
          await sequence(async()=>{
            await say(scene("officeTour"));
            await board("board",true);
            if(!s.run)await say(scene("officeJobs"));
          });
          story.give(s,"officeTour");
        }
        if(to.map===Rescue.pond)await discovery();
        if(to.map===Rescue.base)await formation();
        return;
      }
      case "postVisitors":return locals(story.officeTalk(s),"Post Office");
      case "townsfolk":return townsfolk(story.squareTalk(s));
      case "visitor":case "Whiscash":case "pondVisitor":{
        const entry=story.at(s,name,staged)[0];
        if(name==="Whiscash"&&s.cleared.includes(17)&&!RescueEvolution.unlocked(s)){
          await discovery();
          if(!entry)return;
        }
        if(!entry&&name==="pondVisitor"){
          if(story.ekansWaiting(s))return say(scene("Ekans"));
          return locals(story.pondLocals(s),"Whiscash Pond");
        }
        const optional=entry?null:story.pondTalk(s,name);
        if(entry?.key==="Whiscash"||optional==="retell"){
          const key=optional||"legend";
          let reply;
          if(staged)reply=await say(scene(key));
          else{
            await say(scene(key));
            const [options,branches]=RescueDirection.questions[key][1];
            reply=branches[await choose(null,0,0,options,{ignoreB:true})];
            if(reply)await say(scene(reply));
          }
          if(reply!=="legendYes")return;
        }
        if(optional){
          await say(scene(optional));
          story.heard(s,optional);
          return;
        }
        if(entry)return read(entry);
        if(name==="visitor"&&records.hungry(s)){
          await say("Munchlax: "+book.hungryIntro);
          if(!await confirm("Munchlax: "+book.munch[0]))return say(records.feed(s,null));
          const food=B.slots(s).filter(row=>C.foodIDs.includes(row[0])&&!row[2]);
          if(!food.length)return say(records.feed(s));
          await say(book.feeding[0]);
          const row=await pick(book.feeding[1],food,slotLabel);
          if(row)return say(records.feed(s,row));
          return;
        }
        if(name==="visitor"&&records.droppedApple(s)){
          await say("Munchlax dropped an Apple!");
          const choice=await choose(book.apple[0],0,0,book.apple.slice(1,3));
          if(choice===0||choice===1)return say(records.apple(s,choice));
          return;
        }
        const speaker={visitor:"Pidgey",Whiscash:"Whiscash",pondVisitor:"Poliwag"}[name];
        return say(speaker+": "+story.objective(s));
      }
      case "records":return journal();
      case "jobs":return jobList();
      case "keyDoor":{
        if(!s.item123)return say("The door is locked. Bring a Key.");
        if(B.blocked(s,123))return say("The Key is sticky and cannot be used.");
        if(await confirm("Use a Key to open the lock?")&&RescueEvolution.unlock(s,Rescue.floor))return say(r.zone===36?RescueDirection.solarText[0]:"The door opened!");
        return;
      }
      case "treasure":{
        const f=Rescue.floor;
        if(!f.treasure||f.treasure.k!==p.location.y*56+p.location.x)return;
        if(r.zone!==36)return announce(RescueEvolution.collect(s,f));
        const item=RescueEvolution.prize(s,f.treasure.item);
        const message=RescueEvolution.collect(s,f);
        log([message]);
        if(!staged||f.treasure)return say(message);
        tableau={key:"solar",index:solarTile(item)};
        try{await say(message);}finally{tableau=undefined;}
        return;
      }
      case "mission":{
        const job=J.objective(s);
        if(!job||p.location.y*56+p.location.x!==Rescue.floor.client)return;
        if(!await confirm(J.task(job)+"?"))return;
        if(!J.rescue(s,Rescue.floor))return say(job.type===2?"Bring the escort client within sight.":"You need "+I.label(job.item)+".");
        await announce("Job complete! "+J.species(job.target)+" is safe.");
        if(await confirm("Leave the dungeon now?")){
          const lines=J.settle(s);
          F.settle(s);
          await leave();
          return rewards(lines,"success");
        }
        return;
      }
      case "bulletin":return board();
      case "Pelipper":return mail();
      case "dungeons":return destination();
      case "PurpleKecleon":
      case "Kecleon":return shop();
      case "Kangaskhan":return storage();
      case "Persian":return bank();
      case "Wigglytuff":return areas();
      case "Gulpin":return gulpin();
      case "Makuhita":{
        if(!story.dojoOpen(s)){
          if(!staged)return say(scene("dojoClosed"));
          return RescueOpening.field("dialogue",view=>view.say(RescueDirection.dojoNotices,false,true));
        }
        if(await dojoResult(false))return;
        return dojoMenu();
      }
      case "suspend":{
        if(!r)return;
        const view=staged?RescueOpening.toolbox(null,true):{choose};
        let option;
        try{
          option=await view.choose("Quicksave",0,0,["Quicksave","Give Up"],{dungeon:true});
        }finally{view.close?.();}
        if(option<0)return;
        if(option===0){
          if(await confirm("Your adventure to this point will be saved\nin preparation for shutting down."))
            await actions.saveRescue("quick",r.zone);
          return;
        }
      }
      // Give Up follows the normal expedition failure rules, including the Dojo exception.
      case "leave":
        if(r&&await confirm("Give up on this adventure?\nIf you do, it will be treated as a defeat."))return failure("You gave up.");
        return;
      case "ai":await animate(offset,p,staged);return reportActions(offset);
      case "tactics":{
        if(staged)return dungeonTeam();
        const team=F.party(s).slice(1).filter(n=>n!==r?.escort&&r.allyHP?.[n]!==0);
        const leader=F.leader(s);
        const n=await pick("Choose a team member.",[...team,leader],v=>displayName(v)+(v===leader?" • IQ skills":""));
        if(n===leader)return skills(n);
        if(!n)return;
        const choices=RescueAI.tactics;
        const id=await pick(displayName(n)+" • "+choices[r.tactics?.[n]??0].name,[...choices.keys(),-1,-2],i=>i===-2?"IQ skills":i<0?"Enable moves":choices[i].name);
        if(id===undefined)return;
        if(id===-2)return skills(n);
        if(id===-1){
          const disabled=(r.disabled??={})[n]??=[];
          for(;;){
            const m=await pick("Select to toggle. B to finish.",M.known(s,n),v=>(disabled.includes(v)?"Off ":"On ")+v);
            if(!m)return;
            if(disabled.includes(m))disabled.splice(disabled.indexOf(m),1);
            else disabled.push(m);
          }
        }
        if(await confirm(choices[id].description))(r.tactics??={})[n]=id;
        return;
      }
      case "messageLog":
      case "others":{
        const d=Rescue.floorRules(r),f=Rescue.floor;
        const options=["Game Options","Quicksave or Give Up","Message log","Mission objectives"];
        if(d.recruit&&story.has(s,"friends")&&!story.fleeing(s))options.push("Recruitment search");
        options.push("Hints");
        const disabled=fixedRoom(f)&&options.includes("Recruitment search")?[options.indexOf("Recruitment search")]:[];
        const history=()=>r.messages?.length?
          information([["Message log",r.messages.flatMap(line=>RescueOpening.wrap(line,207))]],0,true):
          say("No messages yet.");
        if(name==="messageLog")return history();
        let cursor=0;
        for(;;){
          cursor=await choose("Others",0,0,options,{cursor,disabled,dungeon:true});
          const title=options[cursor];
          if(!title)return;
          if(title==="Game Options")return actions.optionActions();
          if(title==="Quicksave or Give Up")return event(p,"suspend",actions);
          if(title==="Message log")await history();
          else if(title==="Mission objectives"){
            const ready=J.readyJobs(s);
            const lines=J.active(s,Rescue.entrance(r.zone)).map(j=>J.place(j)+" • "+J.task(j)+
              (ready.has(j)?" (Done)":""));
            if(!lines.length)lines.push(Rescue.mission(s));
            await information([[title,lines.flatMap(line=>RescueOpening.wrap(line,207))]]);
          }else if(title==="Recruitment search"){
            await information(F.search(s,f));
          }else{
            const tabs=Rescue.hints.map(([key,body])=>[key,body.split("\n")]);
            let hint=0;
            for(;;){
              hint=await choose(title,0,0,tabs.map(([key])=>key),{cursor:hint,dungeon:true,w:112});
              if(hint<0)break;
              await information(tabs,hint);
            }
          }
        }
      }
      case "dungeonJobs":return jobList();
      case "rules":{
        const d=Rescue.floorRules(r);
        const lines=[d.name+" "+Rescue.label(r)+"\n"+(d.turns-(r.windActions??r.turns))+" turns left",
          "Entry limits: "+r.partyLimit+" Pokémon, "+d.items+" items.\n"+(d.reset?"Start at Lv. 1. ":"")+(d.money?"Keep money.":"No starting money."),
          (d.recruit?"Recruitment enabled.":"No wild recruits.")+"\nRescue limit: "+d.rescues];
        if(d.boss)lines.push("Boss floor. Wonder Orbs and Warp Seeds cannot be used.");
        return say(lines);
      }
      case "actions":
      case "attack":
      case "setItem":
      case "setMove":
      case "wait":
      case "scan":{
        const A=RescueActions,n=F.leader(s);
        let action=name==="scan"?"attack":name,move;
        if(action==="actions"){
          if(staged)return dungeonMoves();
          const leaders=A.candidates(s);
          const choice=await pick(displayName(n)+" • "+(r.setMoves?.[n]||"No set move"),
            ["Use move","Set move","Attack","Wait","Face",...(leaders.length?["Leader"]:[]),"Controls"]);
          if(!choice)return;
          if(choice==="Controls")return say(["Arrows or WASD to move. Hold R for diagonals only. Hold Select or C to turn in place.",
            "Z attacks or checks for a trap. Y, V or L + Z uses the set move. T throws the set item. Period or X + Z waits."]);
          if(choice==="Leader"){
            const who=await pick("Switch to whom?",leaders);
            if(!who)return;
            const to=A.change(s,p.location,who);
            if(!to)return say("That teammate can't take the lead.");
            return warp(to);
          }
          if(choice==="Face"){
            const d=await pick("Face which direction?",[0,1,2,3,4,5,6,7],i=>["South","Southeast","East","Northeast","North","Northwest","West","Southwest"][i]);
            if(d!=null){r.aim=d;p.location.facing=A.facing(d);}
            return;
          }
          if(choice==="Use move"||choice==="Set move"){
            move=await pick(choice,A.options(s),m=>(m===r.setMoves?.[n]?"* ":"")+m+"   "+M.pp(s,n,m)+" PP");
            if(!move)return;
            if(choice==="Set move"){A.set(s,move);return say(move+" set. Press Y or V to use it.");}
            action="move";
          }else action=choice.toLowerCase();
        }
        return floorAction(action,move);
      }
      case "floorEvent":{
        if(offset.message)await announce(offset.message);
        if(!r.hp)return failure();
        if(offset.pit){
          if(r.depth===Rescue.zones[r.zone].floors.length)return leave();
          return nextFloor(Rescue.advance(s));
        }
        if(offset.to)return warp(offset.to);
        if(offset.shop==null)return;
        const f=Rescue.floor,k=offset.shop,id=f.shop.goods[k];
        const offer=id&&!r.basket?.includes(k);
        const options=offer?["Buy now","Carry unpaid"]: [];
        if(r.basket?.length)options.push("Pay bill","Return goods");
        if(!options.length)return say("Kecleon: Step onto an item to see its price. Pay before leaving the red carpet!");
        const action=await pick((offer?I.label(id)+" "+Barter.buy(p,C.items[id].price)+"P":"Kecleon")+"   Bill "+RescueFloor.price(f,r,p)+"P",options);
        if(!action)return;
        if(action==="Return goods"){RescueFloor.trade(s,f,k,"return");return say("Returned the goods.");}
        if(action==="Buy now"&&s.money<RescueFloor.price(f,r,p)+Barter.buy(p,C.items[id].price))return say("You need more Poké.");
        if(offer&&action!=="Pay bill"&&!RescueFloor.trade(s,f,k,"take"))return say("Your bag is full.");
        if(action==="Carry unpaid")return say("Pay at Kecleon before leaving the carpet or the shop will turn hostile.");
        return say(RescueFloor.trade(s,f,k,"pay",p)?"Kecleon: Thank you!":"You need more Poké.");
      }
      case "held":return warp({map:Rescue.woods,x:offset.x,y:offset.y,facing:p.location.facing});
      case "exhausted":return failure();
      case "timeout":return timeout();
      case "bagFull":return say("Your bag is full.");
      case "illusion":return say("Defeat the Deoxys illusion before taking the stairs!");
      case "ground":{
        const f=Rescue.floor,k=p.location.y*56+p.location.x;
        if(k===f.goal&&!f.target&&!f.autoClear&&!f.guards.length&&!Rescue.mirageActive(r,f))
          return event(p,"goal",actions);
        if(f.treasure?.k===k&&!f.treasure.locked)return event(p,"treasure",actions);
        const trap=f.traps?.[k];
        if(trap&&visibleTrap(s,k,trap)){
          const label=RescueFollowups.traps[trap][0];
          for(;;){
            const choice=await fieldList("Tile underfoot",["Trigger","Info"],{underfoot:label});
            if(choice<0)return;
            if(choice===1){
              await information([[label,RescueOpening.wrap(RescuePresentation.trapDescriptions[trap-1],196)]]);
              continue;
            }
            const result=RescueFloor.trap(p,f,k,trap);
            await event(p,"floorEvent",actions,1,result);
            if(s.run===r&&r.hp&&!result.pit)return floorAction("item");
            return;
          }
        }
        if(RescueFloor.ground(f,k))return event(p,"bag",actions,1,{ground:true});
        return say("There is nothing at your feet.");
      }
      case "bag":{
        const rows=B.slots(s);
        const list=["Manage bag",...rows,"Check moves"];
        if(M.machines.some(m=>m.hm&&M.owned(s,m)))list.push("TM / HM");
        if(r?.pending?.length)list.push("New recruits");
        let action;
        if(r&&staged){
          const extra=list.filter(v=>typeof v==="string");
          do{action=await dungeonBag(B.slots(s),extra);}while(action?.sorted);
        }else if(staged)action=await townItems();
        else action=await pick("Bag "+B.count(s)+"/20 • "+s.money+"P"+(r?" • Belly "+r.belly:""),list,
          v=>typeof v==="string"?v:slotLabel(v));
        if(!action)return;
        if(action.command)return floorAction(action.command,action.id,action.source);
        if(action==="Manage bag")return manage();
        if(action==="Check moves"||action==="TM / HM")return tools(action);
        const id=action.orb??action[0];
        if(action[2]===true)return say("This item is sticky. Use a Cleanse Orb first.");
        if(I.relics.includes(id)){
          if(!r||!await confirm("Use the "+I.label(id)+"? It will crumble."))return say(C.items[id].description);
          I.consume(s,id,action);
          return usedItem(id===122?"The Music Box played a beautiful melody,\nthen crumbled away...":"The "+I.label(id)+" crumbled away...");
        }
        if(I.machines.includes(id)||I.hms.includes(id))return tools("TM / HM",id);
        if(id===232&&r)return tools("Link Box");
        if(C.items[id]?.category===9&&id!==200){
          if(!r||Rescue.floorRules(r)?.orbs===false)return say("Orbs cannot be used on this boss floor.");
          const theft=id===192&&Rescue.floor.shop&&!r.thief&&Object.keys(Rescue.floor.shop.goods).length;
          if(theft&&!await confirm("Trawling shop goods will anger Kecleon. Continue?"))return;
          const result=I.useOrb(p,id,action.source??{slot:action});
          if(!result)return say(id===193?"None of your items are sticky.":"No suitable target in range.");
          if(result.to)await warp(result.to);
          return usedItem(theft&&r.thief?"Kecleon: THIEF! Guard the stairs!":"Used "+I.label(id)+".");
        }
        if(C.stock.includes(id)||I.additional.includes(id)){
          if(I.additional.includes(id)){
            if(C.items[id].category===4&&r?.stickyHeld?.includes(F.leader(s)))return say("That held item is sticky. Use a Cleanse Orb first.");
            const result=RescueEffects.use(p,id,action);
            if(!result)return say(I.label(id)+" — "+C.items[id].description);
            if(result.to)await warp(result.to);
            return usedItem((C.items[id].category===4?"Equipped ":"Used ")+I.label(id)+"!");
          }
          if(id===71){
            const to=I.warpSeed(p);
            if(!to)return say("You cannot warp here.");
            if(r.basket?.length&&!Rescue.floor.shop.carpet.includes(to.y*56+to.x)){
              RescueFloor.steal(p,Rescue.floor);
              await say("Kecleon: THIEF!");
            }
            await warp(to);
            return floorAction("item");
          }
          if(id===72||C.projectiles.includes(id)){
            if(!r)return say("Use this in a dungeon.");
            if(await confirm("Use "+I.label(id)+" in the direction you're facing?"))return floorAction(id===72?"eatBlast":"throw",id);
            return;
          }
          if(C.gearIDs.includes(id)){
            if(r?.stickyHeld?.includes(F.leader(s)))return say("That held item is sticky. Use a Cleanse Orb first.");
            if(!C.equip(s,id))return say("Make room for your current held item first.");
            if(r)Rescue.updateTerrain(s);
            return usedItem(C.items[id].name+(C.gear(s)===id?" equipped.":" removed."));
          }
          const gummi=id>=86&&id<=102;
          const member=gummi?await pick("Give to whom?",F.party(s).filter(n=>n!==r?.escort)):F.leader(s);
          if(!member)return;
          if(gummi){
            const area=F.maps[p.location?.map];
            const before=B.amount(s,id);
            await feed(member,id,area&&F.residents(s,area).includes(member)?area:undefined);
            if(r&&B.amount(s,id)<before)return floorAction("item");
            return;
          }
          if(!C.eat(s,id,member))return say("Use this in a dungeon.");
          return usedItem(displayName(member)+" used "+C.items[id].name+"."+" Belly "+r.belly);
        }
        if(id===200&&r){
          if(r.basket?.length)return say("Pay or return the goods first.");
          if(Rescue.floorRules(r)?.orbs===false)return say("Orbs cannot be used on this boss floor.");
          if(await confirm("Use an Escape Orb to leave with your new recruits?")){
            if(I.useOrb(p,200,action.source??{slot:action})){
              await warp(r.zone>=75?returnToDojo:Rescue.home(s));
              if(r.zone>=75)await dojoTalk(5);
              await rewards(r.receipt,r.zone>=75?null:r.receipt?.length?"success":"escape");
              return;
            }
          }
          return;
        }
        if(action==="New recruits"){
          const key=r.pending[await choose("Check a temporary recruit.",0,0,r.pending.map(n=>displayName(n)+" Lv. "+F.level(s,n)))];
          if(!key)return;
          const fraction=r.recruitHP[key]/RescueProgress.stats(key,F.level(s,key)).hp;
          const mood=line(key,fraction<=0.25?"dungeon_hp_low":fraction<=0.5?"dungeon_hp_half":"dungeon_hp_high");
          const selected=await choose(displayName(key)+"   HP "+r.recruitHP[key]+" "+mood+"\n"+RescueProgress.summary(s,key),0,0,["Back","Dismiss"]);
          if(selected===1&&await confirm("Permanently dismiss "+displayName(key)+"?")){
            if(!F.dismiss(s,key))return say("This team member is protected.");
            Overworld.follower.refresh();
            await say(displayName(key)+" left the team.");
          }
          return;
        }
        if(id===74){
          const party=F.party(s).filter(n=>n!==r?.escort);
          const member=party[await choose("Raise whose level?",0,0,party.map(n=>displayName(n)+" Lv. "+F.level(s,n)))];
          if(!member)return;
          if(F.level(s,member)===100)return say(displayName(member)+" is already at level 100.");
          if(!await confirm("Use a Joy Seed on "+displayName(member)+"?"))return;
          const prompts=[],levelUps=[];
          if(RescueProgress.joySeed(s,member,prompts,levelUps)){
            if(r)r.belly=Math.min(r.maxBelly,r.belly+5);
            await lessons(prompts,levelUps);
            if(r)return floorAction("item");
          }
          return;
        }
        if(id===58&&r){
          if(!await confirm("Eat a Reviver Seed? It will no longer revive a teammate."))return;
          I.consume(s,id,action);
          r.belly=Math.min(r.maxBelly,r.belly+5);
          return usedItem("Ate the Reviver Seed.");
        }
        if(id!==55)return say(I.label(id)+" — "+C.items[id].description);
        if(!r)return say([displayName(F.leader(s))+" Lv. "+F.level(s)+" • "+s.rescues+" rescues",RescueProgress.summary(s,F.leader(s)),"Poké: "+s.money+"   Oran Berries: "+s.berries]);
        if(!s.berries||r.hp===maxHP)return say("HP "+r.hp+"/"+maxHP+". Oran Berries: "+s.berries+".");
        if(await confirm("Eat an Oran Berry to restore HP?")){
          C.eat(s,55);return usedItem("HP restored to "+r.hp+"/"+maxHP+".");
        }
        return;
      }
      case "Money":return announce("Picked up 25 Poké!");
      case "Berry":return announce("Found an Oran Berry!");
      case "bossParty":return say("Defeat the opposing team first!");
      case "goal":{
        const {guards,target,goal,autoClear}=Rescue.floor;
        // Automatic story and boss events are not player stair actions.
        if(staged&&!autoClear&&!target&&!guards.length&&p.location.y*56+p.location.x===goal){
          for(;;){
            const choice=await fieldList("Stairs",["Proceed","Info"],{underfoot:"Stairs"});
            if(choice<0)return;
            if(!choice)break;
            await say("Stairs leading to the next floor.\nIf you are on the final floor, you will\nescape from the dungeon.");
          }
        }
        if(Rescue.floor.guardSpawns?.some(id=>!r.taken.includes(id)))return say("Defeat the opposing team first!");
        if(!Rescue.floor.guardSpawns&&r.wish==null){
          for(const [foe,lv] of guards){
            try{if(!await fight(foe,lv,true))return;}
            finally{bossScene=undefined;}
          }
          if(r.wishDrops&&Object.keys(r.wishDrops).length)return;
        }
        if(r.zone===62&&r.depth===99){
          if(!story.has(s,"Celebi"))await inviteCelebi();
        }else if(target&&target!=="Smeargle"&&target!=="Medicham"&&!guards.length&&(r.revisit||![1,4,7].includes(r.zone)))await say("You found "+target+"!");
        if(r.job&&r.depth===2){
          const lines=story.finishJob(s,r.job);
          await warp(Rescue.home(s));
          await say(lines);
          await homecoming("success");
          return wynautVisit();
        }
        const line=story.floorEvent(s,r,staged);
        if(line===null&&!await confirm("The Toolbox is full. Leave the part behind and continue?")){
          // The player can free a slot and retry pickup at the stairs.
          delete Rescue.floor.autoClear;
          delete Rescue.floor.soloBoss;
          return;
        }
        if(line)await dungeonScene(line,say);
        if(r.zone===26&&r.depth===20&&line){
          const receipt=J.settle(s);
          F.settle(s);await leave();
          const delivery=B.reward(s,54,1);
          if(delivery==="full")(r.overflow??=[]).push([54,1]);
          const reunion=scene("Wish Stone");
          if(delivery!=="full"){
            const text=delivery==="bag"?"Received the Wish Stone!":"Wish Stone sent to storage.";
            // B24E 0x1DAD48, between the handover and the explanation.
            reunion.splice(10,0,staged?{text,key:"Wish Stone",beat:["101/84",0,[]]}:text);
          }
          await say(reunion);
          await rewards(receipt);
          return;
        }
        const id=Rescue.entrance(r.zone),first=!s.cleared.includes(id);
        if(r.pending?.length&&Rescue.rules(r.zone)?.twoPart&&r.depth===Rescue.zones[r.zone].floors.length)
          await say("Checkpoint reached! Your new recruits are now permanent team members.");
        const guests=first&&id===17?F.party(s).slice(2,4).map(n=>F.identity(s,n).split(" #")[0]):[];
        // Finish the judge's questions before committing a Murky Cave clear.
        const judgment=first&&id===40&&r.depth===Rescue.floorCount(40);
        if(judgment)await sequence(trial);
        // Ordinary optional dungeons end at the last stairs. Show the
        // leader and floor before advance restores the permanent team.
        const summary=[31,32,33,38,41,43,44,45,46,56,57,58,59].includes(id)&&
          r.depth===Rescue.floorCount(id)&&!r.completed;
        if(summary){
          const leader=F.speciesName(F.leader(s));
          await say(Rescue.zones[id].name+" "+Rescue.label(r)+"\n"+leader+" "+RescueScenes.dungeonClear[0]);
        }
        const destination=Rescue.advance(s);
        if(destination)return nextFloor(destination);
        const lines=story.finish(s,id,first,r,staged);
        // Check before joining scenes consume their lines.
        const ordinary=id<75&&r.wish==null&&!r.escort&&(!first||(!lines.length&&id!==17));
        // Play the cave rescue before loading the base underneath the scene.
        const openingRescue=first&&staged&&(id===0||id===1);
        if(openingRescue)await say(lines.splice(0));
        // The verdict is at the dais. The reunion and reward are back at base.
        if(judgment)await say(lines.splice(0,RescueDirection.verdictLength));
        if(id===13&&r.escort==="Gengar #9999")await say(lines.splice(0,RescueScenes["9-Tail Crest"].length));
        await warp(id>=75?returnToDojo:Rescue.home(s));
        if(id>=75){
          await dojoResult(true);
          if(lines.length||r.receipt?.length||r.overflow?.length)await rewards([...lines,...(r.receipt||[])]);
          return;
        }
        if(first&&id===11)await joiningScene(lines.splice(0),11,53,["Absol"]);
        if(first&&id===28)await joiningScene(lines.splice(0),28,22,["Latios","Latias"]);
        if(first&&id===53&&!story.has(s,"Smeargle waiting"))
          await joiningScene(lines.splice(0),53,37,["Smeargle"]);
        if(r.wish===4){
          await say(lines.splice(0));
          await sequence(wishMorning);
        }
        if(first&&id===15&&staged){
          // The Square send-off comes between Xatu's warning and the dream.
          const warning=lines.findIndex(line=>line.key==="star");
          lines.splice(warning,0,{panorama:"173/1"});
          const dream=lines.findIndex(line=>line.key==="dream");
          await say(lines.splice(0,dream));
          const sendoff=[...RescueDirection.square[34],
            ...["local3-25-1","local3-26-0","local4-24-0","local4-24-1","local4-24-2"]
              .map(k=>[RescueScenes[k][0].split(":")[0],k])];
          while(await say(scene("skyReady"))==="skyWait"){
            while(await townsfolk(sendoff)){ /* B returns to the partner. */ }
          }
        }
        if(first&&id===17){
          await ending(guests);
          if(saveGame&&await confirm(story.scene(s,"saveAdventure")[0])){
            // Continue from the first morning, without replaying the credits.
            s.postgamePending=true;
            await saveGame();
          }
          await morning();
        }

        if(!openingRescue&&id!==0&&!summary&&!lines.length&&!r.completed&&!(first&&id===28))lines.push(Rescue.zones[id].name+" cleared!");
        return rewards([...lines,...(r.receipt||[])],ordinary?"success":null);
      }
      default:if(Rescue.stats[name])return fight(name,level,!!offset?.boss);
    }
  }
  return {forestCamera,get focus(){return focus;},get showingGang(){return !!gangScene;},drawScene,owns,track,draw,camera,drawArea,hero,groundActor,quiz,hud,event,drawCave,get inCave(){return inCave;}};
})();
