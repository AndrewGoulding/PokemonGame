window.RescueScreen=(()=>{
  "use strict";
  const {town,camp,woods,stalls}=Rescue;
  const owns=map=>map===town||map===camp||map===woods;
  const forest=new Image();
  forest.src="assets/world/rescue/forest.png";
  const portraits=new Image();
  portraits.src="assets/world/rescue/portraits.png";
  function hero(g,s,x,y,dir,moving){
    actor(g,RescueQuiz.hero(s),x,y,dir,moving);
  }
  function preview(name,s){
    const [hp,atk,move]=RescueQuiz.stats({hero:name});
    const ink=[30,39,68],gold=[255,200,91],white=[255,252,230];
    s.fill(117,5,118,95,ink);
    s.fill(119,7,114,91,gold);
    s.fill(120,8,112,89,ink);
    if(portraits.naturalWidth){
      const c=document.createElement("canvas").getContext("2d");
      c.drawImage(portraits,0,40*RescueQuiz.names.indexOf(name),40,40,0,0,40,40);
      const pixels=c.getImageData(0,0,40,40).data;
      for(let i=0;i<40;i++)s.px.set(pixels.subarray(i*160,i*160+160),((13+i)*240+125)*4);
    }
    s.text("HP "+hp,172,16,white,ink);
    s.text("ATK "+atk,172,32,white,ink);
    s.text(name,125,55,gold,ink);
    const label=move+"  15 PP";
    s.text(label,125,73,white,ink,s.textWidth(label)>104?"small":"normal");
  }
  async function quiz(s,choose,say=async()=>{}){
    const answers=[];
    for(const [i,q] of RescueQuiz.sample().entries()){
      const answer=await choose((i+1)+"/8  "+q.text,0,0,q.answers.map(a=>a[0]));
      if(answer<0)return false;
      answers.push(q.answers[answer]);
      if(q.id===9&&answer===0){
        const follow=RescueQuiz.questions[55];
        const extra=await choose(follow.text,0,0,follow.answers.map(a=>a[0]));
        if(extra<0)return false;
        answers.push(follow.answers[extra]);
      }
    }
    const gender=await choose("Are you a boy or a girl?",0,0,["Girl.","Boy."]);
    if(gender<0)return false;
    const {nature,name,description}=RescueQuiz.result(answers,1-gender);
    await say(description);
    const pick=(prompt,names)=>choose(prompt,0,0,names,
      {shown:6,under:(surface,cursor)=>preview(names[cursor],surface)});
    for(;;){
      const answer=await choose("You seem to be the "+nature+" type!\nYour match is "+name+".",0,0,
        ["Keep "+name,"Pick another"],{under:surface=>preview(name,surface)});
      if(answer<0)return false;
      const hero=answer===0?name:RescueQuiz.names[await pick("Choose your playable Pokémon.",RescueQuiz.names)];
      if(!hero)continue;
      const partners=RescueQuiz.partners(hero);
      const partner=partners[await pick("Choose your partner.",partners)];
      if(partner){Object.assign(s,{hero,partner});return true;}
    }
  }
  const terrain=new Image(),sheets=new Map();
  terrain.src="assets/world/rescue/terrain.png";
  // Atlas rows assembled from the supplied dungeon cell maps and palettes.
  const terrainIds=[1,2,3,4,5,6,7,8,9,10,11,12,13,18,19,21,23,24,25,41,42];
  const substitutes={22:9,26:13,73:19,74:19};
  function actor(g,name,x,y,dir="down",moving=false){
    const sheet=Rescue.stats[name]?.[2]??window.DEX[name].id;
    if(!sheets.has(sheet)){
      const img=new Image();
      img.src="assets/world/sprites/follow/"+sheet+".png";
      sheets.set(sheet,img);
    }
    const img=sheets.get(sheet),size=img.naturalHeight;
    if(!size){g.fillStyle="#ff714c";g.fillRect(x+4,y+4,8,8);return;}
    const frame=moving?({down:3,up:5,left:7,right:7})[dir]+Math.floor(performance.now()/140)%2:
      ({down:0,up:1,left:2,right:2})[dir];
    g.save();
    g.translate(x+8,y+16);
    if(dir==="right")g.scale(-1,1);
    g.drawImage(img,frame*size,0,size,size,-size/2,-size,size,size);
    g.restore();
  }
  function visitor(s){
    const entry=RescueStory.events(s)[0];
    const actors={Dugtrio:"Dugtrio",friends:"Wigglytuff","Team Meanies":"Gengar",Caterpie:"Caterpie",
      Whiscash:"Whiscash",Fugitives:"Gengar","Punish bad Mankey":"Wynaut",base:"Mankey","Rescue party":"Shiftry",
      Underground:"Blastoise",Smeargle:"Smeargle",Medicham:"Medicham",Lombre:"Lombre",Dive:"Whiscash",
      "Clear Wing":"Spinda",Shiftry:"Shiftry","Kecleon robbery":"Kecleon",Alakazam:"Alakazam",
      "Legendary Island":"Zapdos","Meteor report":"Blastoise","Western expedition":"Charizard",Pond:"Medicham",
      Ekans:"Ekans","Gengar missing":"Medicham",Escort:"Gengar",Farewell:"Spinda"};
    return actors[entry?.key]||"Pidgey";
  }
  function draw(g,map,x,y,p){
    if(map===town){
      actor(g,visitor(p.realms.rescue),x+35*16,y+15*16);
      for(const [tx,ty,name] of stalls)actor(g,name,x+tx*16,y+ty*16);
      g.save();
      g.font="bold 9px monospace";g.textAlign="center";g.textBaseline="middle";
      for(const [label,cx,cy,w] of [["TINY WOODS",520,201,66],["HUB",528,552,34]]){
        g.fillStyle="#573323";g.fillRect(x+cx-w/2,y+cy-7,w,15);
        g.fillStyle="#ffd588";g.fillRect(x+cx-w/2+1,y+cy-6,w-2,13);
        g.fillStyle="#573323";g.fillText(label,x+cx,y+cy+1);
      }
      g.restore();
      return;
    }
    const f=map===camp?Rescue.campsite:Rescue.floor,run=map===camp?{seed:21}:p.realms.rescue.run;
    if(!f||!run)return;
    g.save();g.imageSmoothingEnabled=false;
    const biome=terrainIds.indexOf(substitutes[f.theme]??f.theme);
    const left=Math.floor(-x/16),top=Math.floor(-y/16);
    for(let j=top;j<=top+12;j++)for(let i=left;i<=left+15;i++){
      const k=j*56+i,t=i<0||i>=56?0:f.tiles[k]||0;
      const a=x+i*16,b=y+j*16;
      const hash=(Math.imul(k,2654435761)^run.seed)>>>0;
      const n=t===3?89:t===0?[2,3,4,20,21,22][hash%6]:t===2?1:[40,41,55,56,57][hash%5];
      if(f.theme!==1&&biome>=0&&terrain.naturalWidth){
        const cell=t===3?7:t===0?hash%4:t===2?4:4+hash%3;
        g.drawImage(terrain,cell*24,biome*24,24,24,a,b,16,16);
        if(t===3){g.fillStyle="#00639170";g.fillRect(a,b,16,16);}
      }else if(forest.naturalWidth)g.drawImage(forest,n%20*24,Math.floor(n/20)*24,24,24,a,b,16,16);
      else {g.fillStyle=t===1||t===2?"#edd29e":"#1c6045";g.fillRect(a,b,16,16);}
      if(!t){g.fillStyle=f.theme===1?"#003b2945":"#10132488";g.fillRect(a,b,16,16);}
      if(t===1||t===2){
        if(!f.tiles[k-56]){g.fillStyle="#43213159";g.fillRect(a,b,16,3);}
        if(t===2){g.fillStyle="#d9ae73";g.fillRect(a+hash%12,b+9,3,1);}
      }
    }
    if(map===camp){
      actor(g,"Kangaskhan",x+23*16,y+14*16);
      g.font="bold 9px monospace";g.textAlign="center";
      for(const [label,row] of [["TRAIL",12],["HUB",20]]){
        g.fillStyle="#573323";g.fillRect(x+28*16-11,y+row*16,38,14);
        g.fillStyle="#ffd588";g.fillText(label,x+28*16+8,y+row*16+10);
      }
      g.restore();return;
    }
    for(const [k,kind] of Object.entries(f.objects)){
      const a=x+k%56*16,b=y+Math.floor(k/56)*16;
      if(kind==="Berry"||kind==="Money"){
        const berry=kind==="Berry";
        g.fillStyle="#422d33";g.fillRect(a+3,b+5,10,8);g.fillRect(a+5,b+3,6,12);
        g.fillStyle=berry?"#4957ce":"#ffbc27";g.fillRect(a+4,b+6,8,6);g.fillRect(a+6,b+4,4,10);
        g.fillStyle="#ffffb8";g.fillRect(a+6,b+6,2,3);
        if(berry){g.fillStyle="#287343";g.fillRect(a+8,b+2,5,3);}
      }else actor(g,kind,a,b);
    }
    const a=x+f.goal%56*16,b=y+Math.floor(f.goal/56)*16;
    if(f.target)actor(g,f.target,a,b);
    else {
      g.fillStyle="#362941";g.fillRect(a,b,16,16);
      g.fillStyle="#fff2c2";
      for(let i=0;i<4;i++)g.fillRect(a+2,b+2+i*3,12-i*2,2);
    }
    g.restore();
  }
  function hud(g,p){
    const s=p.realms.rescue,r=s.run,f=Rescue.floor;
    if(!r||!f)return;
    g.save();
    g.fillStyle="#141c32dc";g.fillRect(2,2,160,15);g.fillRect(179,2,60,36);
    g.fillStyle="#fff2b3";g.font="bold 9px monospace";g.textBaseline="top";g.textAlign="left";
    g.fillText(Rescue.label(r)+"  HP "+r.hp+"/"+RescueQuiz.stats(s)[0]+"   "+s.money+"P   Oran "+s.berries,6,5);
    f.tiles.forEach((t,k)=>{
      if(t!==1&&t!==2)return;
      g.fillStyle=k===f.goal?"#ffde47":"#93bfbd";
      g.fillRect(181+k%56,4+Math.floor(k/56),1,1);
    });
    g.fillStyle="#ffdc4a";g.fillRect(180+f.goal%56,3+Math.floor(f.goal/56),3,3);
    g.fillStyle="#fd5281";g.fillRect(180+p.location.x,3+p.location.y,3,3);
    g.restore();
  }

  async function event(p,name,{say,confirm,warp,choose},level=1){
    const s=p.realms.rescue,r=s.run;
    const [maxHP,,moveName]=RescueQuiz.stats(s);
    async function leave(){
      delete s.run;
      await warp(Rescue.home(s));
    }
    async function store(key,stored,unit){
      const choice=await choose("Carrying "+s[key]+" "+unit+". Stored "+s[stored]+".",0,0,["Store all","Take all","Cancel"]);
      if(choice!==0&&choice!==1)return;
      const [from,to]=choice===0?[key,stored]:[stored,key];
      s[to]+=s[from];s[from]=0;
      await say("Carrying "+s[key]+" "+unit+". Stored "+s[stored]+".");
    }
    const story=RescueStory;
    async function read(entry){
      await say(entry.lines);
      story.give(s,entry.key);
      if(entry.key==="Fugitives"){
        await warp(Rescue.home(s));
        await say(s.partner+": Take the north trail or use START > Dungeons. The south trail leads to the hub.");
      }
    }
    async function areas(){
      if(!story.has(s,"friends")){
        const welcome=story.events(s).find(e=>e.key==="friends");
        return welcome?read(welcome):say("Wigglytuff: Come see me after rescuing Diglett at Mt. Steel!");
      }
      if(!s.cleared.includes(17))return say("Wigglytuff: Look for Friend Area rewards on the job board. More areas will open after Sky Tower!");
      const names=Object.keys(story.shop).filter(n=>!story.has(s,n));
      if(!names.length)return say("All Friend Areas in stock have been purchased!");
      const area=names[await choose("Wigglytuff: Choose a Friend Area! "+s.money+"P",0,0,names,{shown:6})];
      if(!area)return;
      const price=story.shop[area];
      if(!await confirm("Buy "+area+" for "+price+"P?"))return;
      if(s.money<price)return say("You need "+(price-s.money)+" more Poké.");
      s.money-=price;story.give(s,area);
      return say("You now own "+area+"!");
    }
    async function job(){
      const rewards=story.jobs(s);
      if(!rewards.length)return say("Pelipper: Rescue the Magnemite in Thunderwave Cave first!");
      const reward=rewards[await choose("Choose a rescue job by reward.",0,0,rewards.map(k=>k==="Poké"?"500 Poké":k),{shown:5})];
      if(!reward)return;
      const zones=[0,1,2].filter(i=>s.cleared.includes(i));
      const zone=zones[Math.floor(Math.random()*zones.length)];
      if(!await confirm("Rescue a stranded Pokémon on the second floor of "+Rescue.zones[zone].name+"?"))return;
      const entry=Rescue.begin(s,zone);
      s.run.job=reward;
      return warp(entry);
    }
    async function board(){
      const events=story.events(s);
      const labels=[...events.map(e=>e.label),"Rescue jobs","Friend Areas","Dungeons"];
      if(s.cleared.includes(1))labels.push("Wonder Mail");
      const i=await choose(story.objective(s),0,0,labels,{shown:6});
      if(i<0)return;
      if(events[i])return read(events[i]);
      switch(labels[i]){
        case "Rescue jobs":return job();
        case "Friend Areas":return areas();
        case "Dungeons":return destination();
        case "Wonder Mail":{
          const ids=Rescue.groups.find(([title])=>title==="Wonder Mail")[1].filter(id=>!story.has(s,"mail"+id));
          if(!ids.length)return say("All four event letters have been opened.");
          const id=ids[await choose("Open a special dungeon invitation.",0,0,ids.map(id=>Rescue.zones[id].name))];
          if(!id)return;
          story.give(s,"mail"+id);
          return say("Wonder Mail received! You can now explore "+Rescue.zones[id].name+".");
        }
      }
    }
    async function destination(onlyDojo=false){
      const {zones,groups}=Rescue;
      for(;;){
        if(story.fleeing(s)){
          const ids=[8,47,9,48,11,13].filter(i=>!story.lock(s,i)&&(!s.cleared.includes(i)||i===47||i===48));
          const id=ids[await choose(story.objective(s),0,0,ids.map(i=>zones[i].name))];
          if(id!==undefined&&await confirm("Enter "+zones[id].name+"?"))return warp(Rescue.begin(s,id));
          return;
        }
        const group=onlyDojo?groups.at(-1):groups[await choose("Where would you like to go?",0,0,groups.map(a=>a[0]),{shown:6})];
        if(!group)return;
        const [title,ids]=group;
        const names=ids.map(i=>(story.lock(s,i)?"- ":"")+zones[i].name+(s.cleared.includes(i)?" *":""));
        const index=await choose(title+"   - Locked   * Cleared",0,0,names,{shown:6});
        if(index<0){if(onlyDojo)return;continue;}
        const id=ids[index];
        const reason=story.lock(s,id);
        if(reason)return say(reason);
        if(id===0)return event(p,"Butterfree",{say,confirm,warp,choose});
        const count=Rescue.floorCount(id);
        if(await confirm("Enter "+zones[id].name+"?\n"+count+" floors. START to heal or leave."))return warp(Rescue.begin(s,id));
      }
    }
    async function fight(foe,level,boss=false){
      const before=r.hp;
      // Scale the source base stats to the short, two-move rescue battle system.
      let hp=Math.min(Rescue.stats[foe][0],(boss?24:12)+Math.floor(level/4));
      while(hp>0&&r.hp>0){
        const moves=["Tackle"];
        if(r.pp)moves.push(moveName+" "+r.pp);
        if(s.berries&&r.hp<maxHP)moves.push("Oran Berry");
        const move=await choose(foe+" Lv."+level+" HP "+hp+"\nYour HP "+r.hp+"/"+maxHP,0,0,moves);
        if(moves[move]==="Oran Berry"){
          s.berries--;r.hp=Math.min(maxHP,r.hp+10);
        }else hp=Rescue.strike(s,foe,hp,move===1,level);
      }
      if(!r.hp){
        s.money=Math.floor(s.money/2);
        await say("You fainted and lost half your carried Poké. Your savings are safe.");
        await leave();
        return false;
      }
      s.money+=10;
      await say("Defeated "+foe+"! Earned 10 Poké.\nHP "+before+" to "+r.hp+".");
      return true;
    }
    switch(name){
      case "intro":
        if(story.has(s,"awake"))return;
        await say([s.partner+": Hey! Wake up! Are you OK?",s.partner+": You're human? But you look like a perfectly normal "+s.hero+"!",
          "Butterfree: Help! My baby's fallen into a cavern!",s.partner+": Let's go north to Butterfree. Check START > Story for our next goal."]);
        story.give(s,"awake");return;
      case "visitor":{
        const entry=story.events(s)[0];
        return entry?read(entry):say("Pidgey: "+story.objective(s));
      }
      case "story":case "Pelipper":return board();
      case "dungeons":return destination();
      case "Butterfree":
        if(story.fleeing(s))return say(story.lock(s,0));
        if(!s.rescues)await say(["Butterfree: My Caterpie fell into a cavern!","He's too young to crawl out by himself!"]);
        if(!await confirm("Enter Tiny Woods to rescue Caterpie?"))return;
        if(!s.rescues)await say(["Follow the yellow mark to the stairs. You're the pink dot.","Step onto berries to collect them. Use START to heal or leave."]);
        return warp(Rescue.begin(s));
      case "Kecleon":
        if(!await confirm("Buy an Oran Berry for 25P? You have "+s.money+"P."))return;
        if(s.money<25)return say("Kecleon: Look for coins in Tiny Woods!");
        s.money-=25;s.berries++;return say("Kecleon: One Oran Berry for you!");
      case "Kangaskhan":return store("berries","stored","Oran Berries");
      case "Persian":return store("money","bank","Poké");
      case "Wigglytuff":return areas();
      case "Gulpin":
        if(s.link)return say("Gulpin: Your linked attack is ready for the next battle!");
        if(!await confirm("Link two attacks for 25P? Skip the next counterattack."))return;
        if(s.money<25)return say("Gulpin: Come back with 25P.");
        s.money-=25;s.link=1;return say("Gulpin: Your next attack is linked!");
      case "Makuhita":{
        const option=await choose("Makuhita: Ready to train?",0,0,["Dojo mazes","Guard training","Leave"]);
        if(option===0)return destination(true);
        if(option!==1)return;
        if(s.training>=2)return say("Makuhita: You've mastered both lessons!");
        if(!await confirm("Train for 50P to take 1 less damage per hit?"))return;
        if(s.money<50)return say("Makuhita: You'll need 50P to train.");
        s.money-=50;s.training++;return say("Makuhita: Your guard improved!");
      }
      case "leave":
        if(await confirm("Leave "+Rescue.zones[r.zone].name+" and end this run?"))return leave();
        return;
      case "bag":
        if(!r)return say([RescueQuiz.hero(s)+" • "+s.rescues+" rescues","Poké: "+s.money+"   Oran Berries: "+s.berries]);
        if(!s.berries||r.hp===maxHP)return say("HP "+r.hp+"/"+maxHP+". Oran Berries: "+s.berries+".");
        if(await confirm("Eat an Oran Berry to restore 10 HP?")){
          s.berries--;r.hp=Math.min(maxHP,r.hp+10);return say("HP restored to "+r.hp+"/"+maxHP+".");
        }
        return;
      case "Money":return say("Picked up 25 Poké!");
      case "Berry":return say("Found an Oran Berry!");
      case "goal":{
        const {guards,target}=Rescue.floor;
        for(const [foe,lv] of guards)if(!await fight(foe,lv,true))return;
        if(target&&!guards.length)await say(target==="Caterpie"?"Caterpie: Mommy...!":"You found "+target+"!");
        if(r.job&&r.depth===2){
          const lines=story.finishJob(s,r.job);
          await warp(Rescue.home(s));
          return say(lines);
        }
        const line=story.floorEvent(s,r);
        if(line)await say(line);
        if(r.zone===26&&r.depth===20&&line)return leave();
        const id=Rescue.entrance(r.zone),first=!s.cleared.includes(id);
        const destination=Rescue.advance(s);
        if(destination)return warp(destination);
        const lines=story.finish(s,id,first);
        await warp(Rescue.home(s));
        return say([...lines,Rescue.zones[id].name+" cleared!\nYou received 100 Poké."]);
      }
      default:if(Rescue.stats[name])return fight(name,level);
    }
  }
  return {owns,draw,hero,quiz,hud,event};
})();
