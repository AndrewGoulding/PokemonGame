window.RescueScreen=(()=>{
  "use strict";
  const {town,woods,spawn,cast,stalls}=Rescue;
  const owns=map=>map===town||map===woods;
  const sprites=new Image(),forest=new Image();
  sprites.src="assets/world/rescue/cast.png";
  forest.src="assets/world/rescue/forest.png";
  const starters=new Image(),portraits=new Image();
  starters.src="assets/world/rescue/starters.png";
  portraits.src="assets/world/rescue/portraits.png";
  function hero(g,s,x,y,dir,moving){
    if(!starters.naturalWidth)return;
    const frame=({down:0,left:3,right:3,up:6})[dir]+(moving?Math.floor(performance.now()/110)%3:0);
    g.save();g.translate(x+8,y+8);
    if(dir==="right")g.scale(-1,1);
    g.fillStyle="#44302b50";g.fillRect(-6,4,12,3);
    g.drawImage(starters,frame*32,RescueQuiz.names.indexOf(RescueQuiz.hero(s))*32,32,32,-16,-21,32,32);
    g.restore();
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
  async function quiz(s,choose){
    const answers=[],questions=RescueQuiz.sample();
    for(const [text,...options] of questions){
      const answer=await choose((answers.length+1)+"/8  "+text,0,0,options.map(a=>a[0]));
      if(answer<0)return false;
      answers.push(options[answer]);
    }
    const gender=await choose("Are you a boy or a girl?",0,0,["Boy","Girl"]);
    if(gender<0)return false;
    const {nature,name}=RescueQuiz.result(answers,gender);
    for(;;){
      const answer=await choose("You seem to be the "+nature+" type!\nYour match is "+name+".",0,0,
        ["Keep "+name,"Pick another"],{under:surface=>preview(name,surface)});
      if(answer<0)return false;
      if(answer===0){s.hero=name;return true;}
      const names=RescueQuiz.names;
      const index=await choose("Choose your playable Pokémon.",0,0,names,
        {shown:6,under:(surface,cursor)=>preview(names[cursor],surface)});
      if(index>=0){s.hero=names[index];return true;}
    }
  }
  function actor(g,name,x,y,dir="down",moving=false){
    if(!sprites.naturalWidth)return;
    const frame=({down:0,left:6,right:6,up:11})[dir]+(dir==="up"?0:moving?Math.floor(performance.now()/110)%3:0);
    g.save();g.translate(x+8,y+8);
    if(dir==="right")g.scale(-1,1);
    g.fillStyle="#44302b50";g.fillRect(-6,4,12,3);
    // The smaller sheets pack two poses per 32-pixel column.
    const narrow=name==="Caterpie"||name==="Pidgey";
    const w=narrow?16:32;
    const [cx,feet]=({Bulbasaur:[12,22],Butterfree:[12,25],Kecleon:[12,20],
      Wigglytuff:[12,22],Gulpin:[12,21],Makuhita:[12,23],Sunkern:[12,21],
      Wurmple:[8,23],Pelipper:[16,23]})[name] || (narrow?[8,20]:[16,28]);
    g.drawImage(sprites,frame*w,cast.indexOf(name)*32,w,32,-cx,6-feet,w,32);
    g.restore();
  }
  function draw(g,map,x,y,p){
    if(map===town){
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
    const f=Rescue.floor,run=p.realms.rescue.run;
    if(!f||!run)return;
    g.save();g.imageSmoothingEnabled=false;
    const left=Math.floor(-x/16),top=Math.floor(-y/16);
    for(let j=top;j<=top+12;j++)for(let i=left;i<=left+15;i++){
      const k=j*56+i,t=i<0||i>=56?0:f.tiles[k]||0;
      const a=x+i*16,b=y+j*16;
      const hash=(Math.imul(k,2654435761)^run.seed)>>>0;
      const n=t===3?89:t===0?[2,3,4,20,21,22][hash%6]:t===2?1:[40,41,55,56,57][hash%5];
      if(forest.naturalWidth)g.drawImage(forest,n%20*24,Math.floor(n/20)*24,24,24,a,b,16,16);
      else {g.fillStyle=t===1||t===2?"#edd29e":"#1c6045";g.fillRect(a,b,16,16);}
      if(!t){g.fillStyle="#003b2945";g.fillRect(a,b,16,16);}
      if(t===1||t===2){
        if(!f.tiles[k-56]){g.fillStyle="#43213159";g.fillRect(a,b,16,3);}
        if(t===2){g.fillStyle="#d9ae73";g.fillRect(a+hash%12,b+9,3,1);}
      }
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
    if(run.depth===3)actor(g,"Caterpie",a,b);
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
    g.fillText("B"+r.depth+"F  HP "+r.hp+"/"+RescueQuiz.stats(s)[0]+"   "+s.money+"P   Oran "+s.berries,6,5);
    f.tiles.forEach((t,k)=>{
      if(t!==1&&t!==2)return;
      g.fillStyle=k===f.goal?"#ffde47":"#93bfbd";
      g.fillRect(181+k%56,4+Math.floor(k/56),1,1);
    });
    g.fillStyle="#ffdc4a";g.fillRect(180+f.goal%56,3+Math.floor(f.goal/56),3,3);
    g.fillStyle="#fd5281";g.fillRect(180+p.location.x,3+p.location.y,3,3);
    g.restore();
  }

  async function event(p,name,{say,confirm,warp,choose}){
    const s=p.realms.rescue,r=s.run;
    const [maxHP,,moveName]=RescueQuiz.stats(s);
    async function leave(){
      delete s.run;
      await warp(spawn);
    }
    async function store(key,stored,unit){
      const choice=await choose("Carrying "+s[key]+" "+unit+". Stored "+s[stored]+".",0,0,["Store all","Take all","Cancel"]);
      if(choice!==0&&choice!==1)return;
      const [from,to]=choice===0?[key,stored]:[stored,key];
      s[to]+=s[from];s[from]=0;
      await say("Carrying "+s[key]+" "+unit+". Stored "+s[stored]+".");
    }
    switch(name){
      case "Butterfree":
        if(!s.rescues)await say(["Butterfree: My Caterpie fell into a cavern!","He's too young to crawl out by himself!"]);
        if(!await confirm("Enter Tiny Woods to rescue Caterpie?"))return;
        if(!s.rescues)await say(["Follow the yellow mark to the stairs. You're the pink dot.","Step onto berries to collect them. Use START to heal or leave."]);
        return warp(Rescue.begin(s));
      case "Pelipper":return say(["Pelipper: Welcome to Pokémon Square! Head north for Tiny Woods or south for the hub.","Rescues completed: "+s.rescues+"."]);
      case "Kecleon":
        if(!await confirm("Buy an Oran Berry for 25P? You have "+s.money+"P."))return;
        if(s.money<25)return say("Kecleon: Look for coins in Tiny Woods!");
        s.money-=25;s.berries++;return say("Kecleon: One Oran Berry for you!");
      case "Kangaskhan":return store("berries","stored","Oran Berries");
      case "Persian":return store("money","bank","Poké");
      case "Wigglytuff":return say(["Wigglytuff: Friends are treasures! You've made "+s.rescues+" rescues.","Check in with Butterfree at the north gate to start a rescue."]);
      case "Gulpin":
        if(s.link)return say("Gulpin: Your linked attack is ready for the next battle!");
        if(!await confirm("Link two attacks for 25P? Skip the next counterattack."))return;
        if(s.money<25)return say("Gulpin: Come back with 25P.");
        s.money-=25;s.link=1;return say("Gulpin: Your next attack is linked!");
      case "Makuhita":
        if(s.training>=2)return say("Makuhita: You've mastered both lessons!");
        if(!await confirm("Train for 50P to take 1 less damage per hit?"))return;
        if(s.money<50)return say("Makuhita: You'll need 50P to train.");
        s.money-=50;s.training++;return say("Makuhita: Your guard improved!");
      case "leave":
        if(await confirm("Leave Tiny Woods and end this run?"))return leave();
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
      case "goal":
        if(r.depth===3){
          s.rescues++;s.money+=100;
          await say("Caterpie: Mommy...!");
          await leave();
          return say(["Butterfree: My baby's safe! Thank you!","Rescue complete! You received 100 Poké."]);
        }
        r.depth++;r.taken=[];
        return warp(Rescue.install(r));
      default:{
        const stats=Rescue.stats[name];
        if(!stats)return;
        const before=r.hp;
        let hp=stats[0];
        while(hp>0&&r.hp>0){
          const moves=["Tackle"];
          if(r.pp)moves.push(moveName+" "+r.pp);
          const move=await choose(name+" HP "+hp+"   Your HP "+r.hp,0,0,moves);
          hp=Rescue.strike(s,name,hp,move===1);
        }
        const damage=before-r.hp;
        if(!r.hp){
          s.money=Math.floor(s.money/2);
          await say("You fainted and lost half your carried Poké. Your savings are safe.");
          return leave();
        }
        s.money+=10;
        return say("Defeated "+name+"! Lost "+damage+" HP and earned 10 Poké.");
      }
    }
  }
  return {owns,draw,hero,quiz,hud,event};
})();
