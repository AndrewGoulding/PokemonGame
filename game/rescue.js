// Pokémon Square and the standard floor layout from the supplied PMD generator.
window.Rescue = (() => {
  "use strict";
  // B24E 080FF774 and 080FF7EC. Red omits the eighth (touch) entry.
  // The two control descriptions use the browser's keyboard bindings.
  const hints=[
    ["Controls", "Y, V or L + Z   Use set move\nL + X   Display message log\nT   Throw set item\nI   Open Toolbox\nR + directions   Move diagonally\nSelect/C + direction   Turn in place\nPeriod   Wait one turn\nEscape   Open the dungeon menu"],
    ["Orientation", "Avoid attacks by moving diagonally.\nHold R and two directions to move\nonly diagonally.\nTo face a target without taking a\nstep, tap Select (Backspace). Tap\nagain to cycle foes. B cancels.\nHold C to turn while held."],
    ["Seeds", "Seeds can be thrown.\nThey are usually for eating, but throw\nthem at foes to get the same effect.\nIf you have any Seeds you don't want\nto eat, try throwing them at foes.\nYou can also throw them at partners.\nIf they hit, their effects will be felt."],
    ["Moves", "Normal-, Steel-, Poison-, Ground-,\nFlying-, Bug-, Rock-, Ghost-, and\nFighting-type moves are based on\nAttack and Defense. Fire-, Dark-,\nWater-, Grass-, Electric-, Ice-,\nPsychic-, and Dragon-type moves\nare based on Sp. Atk. and Sp. Def."],
    ["Range", "All moves have a range of effect.\nA move that affects a room, such as\nGrowl, reaches 2 tiles when in a\ncorridor. However, if the visibility is\nlimited to only 1 tile, the move's\nrange will be likewise restricted.\nCheck the descriptions of moves!"],
    ["Linking moves", "Moves can be linked at the Gulpin Link\nShop or by using a Link Box.\nTwo moves can be linked and used\nsimultaneously.\nIf they're used even once in defeating\na foe, you will earn more Exp. Points,\nbut your Belly will go down faster, too."],
    ["Pokémon types", "There are seventeen types of Pokémon\nand moves: Normal, Fire, Water, Grass,\nElectric, Ice, Fighting, Poison, Ground,\nFlying, Psychic, Bug, Rock, Ghost,\nDragon, Dark, and Steel. All Pokémon\nhave one or two types that determine\nthe damage they take and give."]
  ];
  const dungeonOptions=[
    ["Speed","fast",["Slow","Fast"],0],
    ["Far-off pals","look",["Self","Look"],1],
    ["Damage turn","damageTurn",["No","Yes"],1],
    ["Grids","grids",["Off","On"],1],
    ["Map","mapStyle",["Off","Clear","Shade"],1],
    ["Windows","windows",["Blue","Red","Green"],0]
  ];
  // B24E 08109994. Index by dungeon entrance, including second sections.
  const missionText={
    0:"Rescue Caterpie.",
    1:"Rescue Magnemite.",
    2:"Rescue Diglett.",
    3:"Rescue Metapod.",
    4:"Rescue Jumpluff.",
    5:"Rescue Shiftry.",
    7:"Meet Xatu.",
    8:"Fugitive",
    9:"Fugitive",
    11:"Fugitive",
    13:"Meet Ninetales.",
    15:"Rescue Alakazam.",
    17:"Seek Rayquaza's help.",
    42:"Punish bad Mankey.",
    53:"Rescue Smeargle.",
    19:"Explore seafloor.",
    20:"Meet sea guardian.",
    21:"Check mystery Pokémon.",
    34:"Mirage Pokémon 1",
    37:"Mirage Pokémon 2",
    35:"Mirage Pokémon 3",
    60:"Mirage Pokémon 4",
    23:"Meet toughest Pokémon.",
    29:"Catch thief.",
    28:"Rescue Latias.",
    27:"Investigate Relic.",
    26:"Rescue Medicham.",
    40:"Break Gardevoir's curse."
  };
  function mission(s){
    const r=s.run,id=entrance(r.zone);
    if(r.job)return "Rescue "+r.job+".";
    if(id===7&&s.story?.includes("Clear Wing")&&!s.story.includes("Red Hill"))return missionText[id];
    if(id===13&&r.escort==="Gengar #9999")return missionText[id];
    if(r.revisit||id===26&&r.medichamSaved)return "Just go!";
    return missionText[id]||"Just go!";
  }
  const logLimit=20;
  const town="MysteryDungeon", woods="TinyWoods", width=56, height=32;
  const spawn={map:town,x:32,y:20,facing:"up"};
  // Counter centre, actor and number of interactive tiles on each side.
  const stalls=[
    // B24E Square station 0x8179334. Last two fields are foot anchors in pixels.
    [18,16,"Kecleon",1,288,244],[20,16,"PurpleKecleon",0,312,244],
    [41,17,"Persian",1,660,268],[48,17,"Wigglytuff",1,780,268],
    [20,31,"Kangaskhan",1,332,492],[41,31,"Gulpin",1,660,484]
  ];
  const stallOpen=(s,name)=>name!=="Wigglytuff"||s.cleared.includes(2)||s.story.includes("friends");
  function register(name,title,w,h) {
    const blank=()=>Array(w*h).fill(0);
    return WORLD_MAPS[name]={name,title,width:w,height:h,type:"hub",realm:"hub",
      music:WORLD_MAPS.RealmHub.music,townMapSection:"PALLET_TOWN",showName:true,
      borderWidth:2,borderHeight:2,collision:Array(w*h).fill(1),elevation:blank(),
      behavior:blank(),encounter:blank(),connections:[],warps:[],signs:[],triggers:[],hidden:[],people:[],wild:null};
  }
  // Pokémon Square RTRB, 960x720 at 16 pixels per movement tile.
  // https://archives.bulbagarden.net/media/upload/3/3c/Pok%C3%A9mon_Square_RTRB.png
  const square=register(town,"Pokémon Square",60,45);
  // Between Lapis Cave and Mt. Freeze the team must camp outside the square.
  const camp="RescueCamp",clearing=register(camp,"Fugitive Camp",width,height);
  clearing.image=town;
  const base="RescueBase",room="RescueBaseRoom";
  const doorstep={map:base,x:17,y:14,facing:"down"};
  function home(s){
    if(RescueStory.fleeing(s))return {map:camp,x:28,y:16,facing:"up"};
    return s.cleared.includes(0)?doorstep:spawn;
  }
  for(let y=13;y<=19;y++)for(let x=23;x<=33;x++){
    if(Math.abs(x-28)+Math.abs(y-16)<8)clearing.collision[y*width+x]=0;
  }
  for(const [x,y,action] of [[28,12,"dungeons"],[28,20,"PokemonHub"],[23,14,"Kangaskhan"]]){
    clearing.collision[y*width+x]=1;
    clearing.signs.push({x,y,script:"RealmHub_"+action});
  }
  const campsite={theme:1,tiles:clearing.collision.map(t=>t?0:1)};
  const dungeon=register(woods,"Tiny Woods",width,height);
  dungeon.image=town; // The procedural terrain covers the base layer.
  function sign(x,y,action,map=square){
    map.collision[y*map.width+x]=1;
    map.signs.push({x,y,script:"RealmHub_"+action});
  }
  function path(left,right,top,bottom,map=square){
    for(let y=top;y<=bottom;y++)
      map.collision.fill(0,y*map.width+left,y*map.width+right+1);
  }
  path(7,52,20,20);                    // west bridge to east road
  path(13,51,19,19);
  path(16,21,17,17);path(18,19,18,18); // market
  path(22,25,17,17);
  path(28,35,16,18);path(30,34,15,15);
  path(37,50,18,18);                  // northern counters
  path(28,36,21,23);                  // mosaic
  path(25,25,21,32);path(26,27,30,31);
  path(18,24,32,32);path(18,23,33,33);
  path(24,24,30,31);                  // bank courtyard
  path(28,34,30,31);path(32,34,24,29);
  path(36,37,23,32);path(35,35,31,32);
  path(32,33,32,33);                  // southern trail
  path(38,43,32,32);path(44,47,31,31);
  path(44,45,32,32);path(47,47,30,30);
  path(31,33,8,14);
  path(32,33,34,36);
  for(const [x,y,name,radius] of stalls){
    // Feet are at pixels 288 and 312. The dividing line is pixel 300,
    // so tile 19 (centre 312) belongs to Wares, not the green shop.
    for(let dx=-radius;dx<=radius;dx++)sign(x+dx,y,name==="Kecleon"&&dx===1?"PurpleKecleon":name);
  }
  sign(35,15,"visitor");
  sign(27,22,"townsfolk");

  // Use the original foot positions where possible. P01 has an 8-pixel
  // grid, while this map uses 16-pixel steps and a narrower walking mask.
  // Put speakers alongside reachable paths without blocking a single step.
  const edges=[];
  for(let y=1;y<square.height-1;y++)for(let x=1;x<square.width-1;x++){
    const k=y*square.width+x;
    if(!square.collision[k]||square.signs.some(t=>t.x===x&&t.y===y))continue;
    const dir=[[square.width,"down"],[-square.width,"up"],[1,"right"],[-1,"left"]].find(([d])=>!square.collision[k+d]);
    if(dir)edges.push({x,y,dir:dir[1]});
  }
  let rosterKey,roster;
  function squarePeople(s){
    const locals=RescueStory.squareTalk(s),visitors=RescueStory.at(s,"visitor");
    const id=locals.map(row=>row[1]).join()+"/"+visitors.map(e=>e.key).join();
    if(id===rosterKey)return roster;
    const people=[],positions=RescueDirection.squarePositions;
    function place(name,action,[x,y]){
      let best,dist=Infinity;
      for(const tile of edges){
        const d=(tile.x*16+8-x)**2+(tile.y*16+16-y)**2;
        if(d>=dist||people.some(n=>n.x===tile.x&&n.y===tile.y))continue;
        best=tile;dist=d;
      }
      if(best)people.push({...best,name,action});
    }
    const present=new Set();
    for(const entry of visitors){
      const name=RescueStory.visitorSpecies[entry.key];
      if(!name||present.has(name))continue;
      if(entry!==visitors[0]){
        const pos=positions[entry.key]||[560,260];
        place(name,"guest:"+entry.key,pos);
      }
      present.add(name);
    }
    let host;
    for(const [i,[name,key]] of locals.entries()){
      // Topic overlays (such as Relic news) replace a resident's idle line.
      if(locals.slice(i+1).some(([n,k])=>n===name&&k.split("-")[0]!==key.split("-")[0]))continue;
      if(name==="Butterfree"||stalls.some(row=>row[2]===name)||name==="Purple Kecleon"||present.has(name))continue;
      if(!host){
        host=name;
        people.push({name,x:27,y:22,dir:"right",action:"townsfolk"});
        continue;
      }
      const group=/^square(\d+)-/.exec(key)?.[1];
      const pos=positions[group+"/"+name]||positions[key];
      if(pos)place(name,"local:"+key,pos);
    }
    rosterKey=id;
    roster=people;
    return people;
  }

  // Bulbagarden Archives, original sizes of the supplied RTRB maps.
  // /media/upload/{6/69/Pelipper_Post_Office,3/37/Makuhita_Dojo,d/dc/Whiscash_Pond}_RTRB.png
  const office="PelipperPostOffice",dojo="MakuhitaDojo",pond="WhiscashPond";
  const post=register(office,"Pelipper Post Office",45,33);
  path(7,25,19,20,post);path(11,16,17,18,post);
  path(11,16,16,16,post);path(13,19,15,15,post);
  path(8,19,21,22,post);path(13,16,23,24,post);
  path(23,26,17,18,post);path(26,28,18,19,post);
  path(27,29,15,17,post);
  sign(24,16,"Pelipper",post);
  sign(21,18,"postVisitors",post);
  for(let x=17;x<=19;x++){
    sign(x,18,"bulletin",post);
    post.collision[17*post.width+x]=1;
  }
  const gym=register(dojo,"Makuhita Dojo",40,24);
  path(22,23,5,16,gym);path(21,21,8,16,gym);
  path(11,20,15,16,gym);path(14,19,14,14,gym);
  sign(17,14,"Makuhita",gym);
  const pool=register(pond,"Whiscash Pond",28,39);
  path(13,14,19,33,pool);
  path(10,17,20,24,pool);path(11,16,19,19,pool);
  path(7,10,20,22,pool);path(17,20,20,22,pool);
  path(12,15,25,25,pool);
  // A single file across the three stepping stones opens onto the island.
  path(14,14,13,18,pool);
  path(12,15,12,12,pool);
  sign(14,11,"Whiscash",pool);
  sign(12,11,"cave",pool);
  sign(9,19,"pondVisitor",pool);
  // These bank and shoreline tiles border footpaths without occupying one.
  const shore=[[21,18],[21,21],[26,20],[19,14],[16,14],[12,15],[10,17],[11,23],[17,23]];
  const bank=[[9,19],[10,19],[16,18],[18,19],[20,19],[8,19]];
  function residents(s,map){
    if(map===town)return squarePeople(s);
    if(map===base)return yardPeople(s);
    if(map!==pond&&map!==office)return [];
    const story=RescueStory,people=[],places=map===pond?bank:shore;
    function place(name,action){
      const [x,y]=places[people.length];
      people.push({name,action,x,y,dir:map===office&&y>=20?"up":"down"});
    }
    if(map===office){
      const topics=story.officeTalk(s);
      for(const key of topics){
        const action=people.length?"neighbor:"+key:"postVisitors";
        if(key.startsWith("seaside")){
          place("Diglett",action);
          if(key!=="seaside1")place("Dugtrio","neighbor:"+key);
        }else place(RescueScenes[key][0].split(":")[0],action);
      }
    }else{
      const event=story.at(s,"pondVisitor")[0];
      if(!event&&story.ekansWaiting(s))place("Ekans","pondVisitor");
      if(event){
        place(event.key==="Pond"?"Medicham":"Ekans","pondVisitor");
        if(event.key!=="Ekans")place(event.key==="Pond"?"Ekans":"Medicham","pondVisitor");
      }
      for(const key of story.pondLocals(s)){
        const speakers=key==="local3-1-0"||key==="local3-15-1"?["Caterpie","Metapod"]:[RescueScenes[key][0].split(":")[0]];
        for(const name of speakers)place(name,"neighbor:"+key);
      }
    }
    return people;
  }
  // Supplied Team_Base_N[_interior]_RTRB maps use the numbering from
  // https://bulbapedia.bulbagarden.net/wiki/Team_Base#Gallery
  const styles=[["Bulbasaur","Chikorita","Treecko"],["Charmander","Cyndaquil","Torchic"],
    ["Squirtle","Totodile","Mudkip","Psyduck"],["Pikachu","Meowth","Eevee","Skitty"],["Machop","Cubone"]];
  const baseStyle=s=>1+styles.findIndex(group=>group.includes(RescueQuiz.hero(s)));
  const yard=register(base,"Rescue Team Base",34,32);
  const inside=register(room,"Team Room",21,17);
  inside.image=base; // The hero's room is drawn over the shared background.
  path(8,26,22,23,yard);
  path(12,25,20,21,yard);
  path(17,17,14,19,yard);
  path(16,16,16,19,yard);
  path(17,17,24,26,yard);
  path(16,16,24,25,yard);
  path(15,15,17,18,yard);
  for(const y of [22,23])sign(7,y,"west",yard);
  path(17,17,13,13,yard); // Walk into the doorway from the front step.
  sign(15,16,"mailbox",yard);
  sign(17,27,"dungeons",yard);
  // Leave the approach to the mailbox and the south trail clear.
  function yardPeople(s){
    const story=RescueStory,people=[],seen=new Set();
    const slots=[[15,19],[20,19],[14,19],[22,19],[12,19],[24,19],[13,24],[20,24]];
    function place(name,action){
      if(seen.has(name))return;
      const [x,y]=slots[people.length];
      people.push({name,x,y,dir:"down",action});
      seen.add(name);
    }
    if(story.firstMail(s)){
      // Wait beside the mailbox, leaving the path from the door clear.
      people.push({name:s.partner,x:14,y:17,dir:"right",action:"checkMail"});
      seen.add(s.partner);
    }
    for(const {key} of story.yardGuests(s))place(story.visitorSpecies[key],"yard:"+key);
    for(const key of story.baseTalk(s))place(RescueScenes[key][0].split(":")[0],"yardTalk:"+key);
    if(s.cleared.includes(42)&&!story.has(s,"base"))
      people.push({name:"Mankey",x:19,y:20,dir:"down",action:"builder"});
    return people;
  }
  path(8,12,7,12,inside);
  path(7,13,8,10,inside);
  path(9,11,13,14,inside);
  path(10,10,15,15,inside);
  for(const x of [9,10,11])sign(x,6,"bed",inside);
  const places=[town,office,dojo,pond,base,room];
  // Keep disconnected scenery in the bitmap, but spawn only in the entry component.
  function reachable(m,start){
    const queue=[start],seen=new Set(queue);
    for(const k of queue){
      for(const d of [-1,1,m.width,-m.width]){
        const v=k+d;
        if(m.collision[v]!==0||Math.abs(v%m.width-k%m.width)>1||seen.has(v))continue;
        seen.add(v);queue.push(v);
      }
    }
    return seen;
  }
  for(const a of RescueFriends.areas){
    const m=register(a.map,a.name,a.rows[0].length,a.rows.length);
    m.image=town;
    places.push(a.map);
    m.collision=Array.from(a.rows.join(""),c=>+(c==="#"));
    a.ground=m.collision.slice();
    a.exits=new Set(a.columns.map(x=>a.entry[1]*m.width+x));
    // Rub-a-Dub River's bottom row is a disconnected strip. Use the
    // closest shore in the main component with a clear step north.
    if(a.id===26)a.entry=[26,30];
    a.exit=a.entry;
    const k=a.exit[1]*m.width+a.exit[0];
    a.exits.add(k);
    a.reachable=reachable(m,k);
  }
  function idleResident(npc,now=performance.now(),random=Math.random){
    npc.state="IDLE";
    npc.next=now+1500+random()*2500;
    delete npc.from;
  }
  function face(npc,heading){
    npc.heading=heading;
    // The existing sheets have four facing animations for eight headings.
    const [dx,dy]=RescueResidents.directions[heading];
    npc.dir=dx?(dx>0?"right":"left"):(dy>0?"down":"up");
  }
  function safe(m,a,x,y,npc,players){
    const k=y*m.width+x;
    if(x<0||x>=m.width||m.collision[k]!==0||!a.reachable.has(k)||
       a.exits.has(k)||(x===a.entry[0]&&y===a.entry[1]-1)||players.some(p=>x===p.x&&y===p.y))return false;
    for(const other of m.signs){
      if(other===npc)continue;
      const gap=Math.max(2,RescueFriends.size(npc.name),RescueFriends.size(other.name));
      if(Math.max(Math.abs(x-other.x),Math.abs(y-other.y))<gap)return false;
    }
    // An occupied choke point must never trap the player or another resident.
    m.collision[k]=1;
    const open=reachable(m,players[0].y*m.width+players[0].x);
    m.collision[k]=0;
    return open.size===a.reachable.size-m.signs.length-(m.signs.includes(npc)?0:1);
  }
  function visit(s,a,at,random=Math.random){
    const m=WORLD_MAPS[a.map];
    // A team change rebuilds the collision grid without respawning bystanders.
    const previous=new Map(at?.map===a.map?m.signs.map(n=>[n.name,n]):[]);
    m.collision=a.ground.slice();m.signs.length=0;
    const spawn={map:a.map,x:a.entry[0],y:a.entry[1],facing:"up"};
    if(at&&at.x>=0&&at.x<m.width&&a.reachable.has(at.y*m.width+at.x)&&!travel(at))Object.assign(spawn,at);
    const cells=[...a.reachable];
    // Keep each resident's slot stable. Project isolated, occupied or
    // path-blocking points onto the closest safe tile in this component.
    let slot=0;
    for(const name of RescueFriends.residents(s,a)){
      const profile=RescueFriends.profile(name);
      const old=previous.get(name);
      const mood=old?.mood??Math.floor(random()*RescueScenes.areaMoods.length);
      const npc={name,mood,stationary:!profile.mobile||profile.size>=4};
      face(npc,old?.heading??(npc.stationary?0:Math.floor(Math.random()*8)));
      idleResident(npc);
      const [x,y]=a.spawns[slot++]||a.exit;
      const valid=k=>safe(m,a,k%m.width,Math.floor(k/m.width),npc,[spawn]);
      const distance=k=>(k%m.width-x)**2+(Math.floor(k/m.width)-y)**2;
      let k=old?old.y*m.width+old.x:y*m.width+x;
      if(!valid(k))k=cells.slice().sort((u,v)=>distance(u)-distance(v)||u-v).find(valid);
      if(k===undefined)continue;
      sign(k%m.width,Math.floor(k/m.width),"resident:"+name,m);
      Object.assign(m.signs.at(-1),npc,{origin:old&&old.y*m.width+old.x===k?old.origin:[k%m.width,Math.floor(k/m.width)]});
    }
    return spawn;
  }
  function wander(a,player,now,random=Math.random){
    const m=WORLD_MAPS[a.map];
    for(const npc of m.signs){
      if(npc.state==="INTERACT"||now<npc.next)continue;
      if(npc.state==="TURN"||(npc.state==="WANDER"&&!npc.steps)){
        idleResident(npc,now,random);
        continue;
      }
      if(npc.state==="IDLE"){
        const roll=random();
        if(roll>=0.9){idleResident(npc,now,random);continue;}
        face(npc,Math.floor(random()*8));
        if(roll<0.35||npc.stationary){
          npc.state="TURN";
          npc.next=now+400+random()*600;
          continue;
        }
        npc.state="WANDER";
        npc.steps=1+Math.floor(random()*3);
      }
      const [dx,dy]=RescueResidents.directions[npc.heading],x=npc.x+dx,y=npc.y+dy;
      const [ox,oy]=npc.origin;
      const blocked=(x,y)=>x<0||x>=m.width||m.collision[y*m.width+x]!==0||(x===player.x&&y===player.y);
      const k=npc.y*m.width+npc.x;
      m.collision[k]=0;
      if(Math.max(Math.abs(x-ox),Math.abs(y-oy))<=6&&
         !(dx&&dy&&(blocked(x,npc.y)||blocked(npc.x,y)))&&safe(m,a,x,y,npc,[player])){
        npc.from={x:npc.x,y:npc.y,time:now};
        npc.x=x;npc.y=y;npc.steps--;npc.next=now+350;
      }else idleResident(npc,now,random);
      m.collision[npc.y*m.width+npc.x]=1;
    }
  }
  const exits=[
    [town,7,7,20,20,base,25,22,"left"],[base,26,26,22,23,town,8,20,"right"],
    [base,17,17,13,13,room,10,14,"up"],
    [room,10,10,15,15,base,17,14,"down"],
    [town,52,52,19,20,office,8,20,"right"],[office,7,7,19,20,town,51,20,"left"],
    [town,31,33,8,8,pond,14,32,"up"],[pond,13,14,33,33,town,32,9,"down"],
    [town,32,33,36,36,dojo,22,6,"down"],[dojo,22,23,5,5,town,32,35,"up"]
  ];
  function travel({map,x,y}){
    const a=RescueFriends.maps[map];
    if(a&&a.exits.has(y*WORLD_MAPS[map].width+x))return {map:base,x:8,y:22,facing:"right"};
    const route=exits.find(([from,l,r,t,b])=>map===from&&x>=l&&x<=r&&y>=t&&y<=b);
    if(route)return {map:route[5],x:route[6],y:route[7],facing:route[8]};
  }

  const {zones,pools,species}=RescueData;
  // Continue directly into the summit, grotto or pit after the main section.
  const next=Object.fromEntries(RescueRules.dungeons.flatMap((d,id)=>d.twoPart?[[id,id+1]]:[]));
  const entrances=Object.keys(zones).map(Number).filter(id=>!Object.values(next).includes(id));
  const groups=[
    ["Main story",[...entrances.filter(id=>id<=13),42,15,17]],
    ["Side paths",[47,48]],
    ["After the story",entrances.filter(id=>id>18&&id<42)],
    ["More destinations",entrances.filter(id=>id>=53&&id<75)],
    ["Wonder Mail",[43,44,45,46]],
    ["Makuhita Dojo",entrances.filter(id=>id>=75)]
  ];
  const stats=Object.fromEntries(Object.values(species).map(([name,hp,attack,sheet])=>[name,[hp,attack,sheet]]));
  const label=r=>(zones[r.zone].up?"":"B")+r.depth+"F";
  const floorCount=id=>zones[id].floors.length+(next[id]?zones[next[id]].floors.length:0);
  function pickEnemy(pool,roll){
    let ticket=roll*pool.reduce((total,r)=>total+r[2],0);
    for(const row of pool){
      ticket-=row[2];
      if(ticket<0)return row;
    }
    return pool.at(-1);
  }
  function generate(seed,depth,zone=0,run={modern:true,mazeLayout:true,mapparam:2,sharedRng:true,enemyRng:true,romLayout:RescueLayout.available},generator={}){
    const [legacyTheme,pool,bosses=[],guest]=zones[zone].floors[depth-1];
    const enemies=zone===27&&!run.musicBox?pools[pool]?.filter(([id])=>species[id][0]!=="Mew"):pools[pool];
    const scripted=run.revisit&&[2,3,29,42].includes(zone);
    const levels={},guards=scripted?[]:bosses.map(([id,level])=>[species[id][0],level])
      .filter(([name])=>!run.recruitedLegends?.includes(name));
    // Latias appears in ground station 218/1 after the B25F stairs.
    // The Pit rescue plays on entry. Its stairs are a separate tile.
    const noGuest=[0,1,4,7,28].includes(zone)||zone===16&&depth===2||zone===26&&depth===20&&run.medichamSaved||
      zone===62&&run.recruitedLegends?.includes("Celebi")||zone===53&&run.revisit;
    const target=noGuest?undefined:guest?species[guest][0]:guards[0]?.[0];
    let state=(seed+Math.imul(depth,0x9e3779b9)+Math.imul(zone,0x85ebca6b))>>>0;
    const shared=run.sharedRng&&run.mapparam===2;
    if(shared)generator.rng=RescueRng.floorSeed(seed,(run.floorOffset||0)+depth);
    function rand(n){
      if(shared)return RescueRng.int(generator,n);
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return Math.floor(state/4294967296*n);
    }
    const pick=a=>a[rand(a.length)];
    const tiles=Array(width*height).fill(0), cells=[], rooms=[];
    const params=[1,2].includes(run.mapparam)&&(zone<75||run.mazeLayout)&&RescueFloor.params(zone,depth);
    // Legacy rows used music IDs in place of B24E tilesets.
    const theme=(params||RescueFloor.params(zone,depth))?.tileset??legacyTheme;
    const procedural=params&&zone!==21&&!params.fixed_room_id&&!guards.length;
    if(params&&shared&&run.romLayout&&RescueLayout.available){
      const result=RescueLayout.floor(generator,params,zone,depth,enemies,{theme,guards,target},run.enemyRng);
      if(result)return result;
    }
    const cols=procedural?Math.min(5,Math.max(3,Math.ceil(Math.sqrt(params.room_density*1.6)))):3+rand(3);
    const rows=procedural?Math.max(2,Math.ceil(params.room_density/cols)):2+rand(2);
    const roomChance=procedural?100*params.room_density/(cols*rows):78;
    const index=(x,y)=>y*width+x;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x0=Math.floor(i*width/cols),y0=Math.floor(j*height/rows);
      const w=Math.floor((i+1)*width/cols)-x0,h=Math.floor((j+1)*height/rows)-y0;
      let x=x0+(w>>1),y=y0+(h>>1);
      if(rand(100)<roomChance || (i===0&&j===0) || (i===cols-1&&j===rows-1)){
        const rw=4+rand(Math.min(12,w-2)-3),rh=4+rand(Math.min(9,h-2)-3);
        const left=x0+1+rand(w-rw-1),top=y0+1+rand(h-rh-1),room=[];
        for(let b=top;b<top+rh;b++)for(let a=left;a<left+rw;a++){
          tiles[index(a,b)]=1;room.push(index(a,b));
        }
        rooms.push(room);
        x=left+(rw>>1);y=top+(rh>>1);
      }
      cells.push({x,y,i,j});
    }
    function connect(a,b){
      let {x,y}=a;
      const across=()=>{while(x!==b.x){x+=Math.sign(b.x-x);tiles[index(x,y)] ||= 2;}};
      const down=()=>{while(y!==b.y){y+=Math.sign(b.y-y);tiles[index(x,y)] ||= 2;}};
      tiles[index(x,y)] ||= 2;
      if(rand(2)){across();down();}else{down();across();}
    }
    const near=a=>cells.filter(b=>Math.abs(a.i-b.i)+Math.abs(a.j-b.j)===1);
    const stack=[pick(cells)], seen=new Set(stack);
    while(stack.length){
      const a=stack.at(-1),b=pick(near(a).filter(c=>!seen.has(c)));
      if(!b){stack.pop();continue;}
      connect(a,b);seen.add(b);stack.push(b);
    }
    const links=procedural?Math.floor(cells.length*params.floor_connectivity/100)+params.extra_hallways:Math.floor(cells.length/3);
    for(let i=0;i<links;i++){
      const a=pick(cells);connect(a,pick(near(a)));
    }
    // Prune dead-end corridor anchors. Only replace solid walls with river tiles.
    let changed;
    do {
      changed=false;
      tiles.forEach((t,k)=>{
        if(t===2&&[k-1,k+1,k-width,k+width].filter(n=>tiles[n]).length<2){
          tiles[k]=0;changed=true;
        }
      });
    }while(changed&&!(procedural&&params.allow_dead_ends));
    // Preserve the previous random stream on saved floors.
    const modern=run.modern&&zone>0&&zone!==21;
    let layout="grid";
    if(modern&&guards.length)layout="beetle";
    else if(modern&&!params)layout=["giant","ring","crossroads"][rand(12)]||"grid";
    else if(procedural)layout=({2:"giant",3:"ring",4:"crossroads",8:"beetle"})[params.structure]||"grid";
    RescueFloor.template(tiles,rooms,layout,rand);
    const overlay=modern&&[9,10,15,16,34].includes(zone)?4:modern&&[17,18].includes(zone)?5:3;
    let river=6+rand(width-12);
    for(let y=0;y<height&&(!procedural||params.water_density);y++){
      for(let x=river;x<=river+1;x++) tiles[index(x,y)] ||= overlay;
      river=Math.max(2,Math.min(width-3,river+rand(3)-1));
    }
    const first=pick(rooms),start=pick(first);
    const distance=k=>Math.abs(k%width-start%width)+Math.abs(Math.floor(k/width)-Math.floor(start/width));
    const far=rooms.filter(r=>r!==first).sort((a,b)=>distance(b[0])-distance(a[0]));
    const goal=pick(far[0]||first.filter(k=>distance(k)>20)),free=rooms.flat().filter(k=>k!==goal&&distance(k)>2);
    const objects={},spawns=[];
    const density=procedural&&params.initial_enemy_density;
    const count=procedural&&enemies?.length?(density===255?1:density):enemies?(zone===0?5+depth:zone===21?1:Math.min(10,5+Math.ceil(depth/5))):0;
    const events=(procedural||modern&&!params)&&enemies?.length&&!guards.length&&(!target||zone===0);
    const supplies=events?[]:["Berry","Berry","Berry","Money","Money","Money"];
    for(const kind of [...supplies,...Array(count).fill("enemy")]){
      if(!free.length)break;
      const k=free.splice(rand(free.length),1)[0];
      if(kind==="enemy"){
        const [id,level]=pickEnemy(enemies,shared?RescueRng.word(generator)/65536:rand(4294967296)/4294967296);
        objects[k]=species[id][0];
        levels[k]=level;spawns.push(k);
      }else objects[k]=kind;
    }
    const f=RescueAI.layout({tiles,objects,start,goal,theme,guards,target,levels,spawns,layout},width,height,rooms);
    if(params){f.params=params;f.dark=params.darkness>0;}
    return events?RescueFloor.populate(f,rooms,rand,run.mapparam):f;
  }

  function leaderStats(s){
    const name=RescueFriends.speciesName(RescueFriends.leader(s));
    const {hp,atk}=RescueProgress.stats(RescueFriends.leader(s),RescueFriends.level(s),s);
    if(RescueQuiz.names.includes(name)){
      const [,,move,pp]=RescueQuiz.stats({hero:name});
      return [hp,atk,move,pp];
    }
    // Non-starter leaders still use the generic second action.
    return [hp,atk,"Linked attack",15];
  }
  // B24E 0x109D30, rows 75–95 share the same restrictions.
  for(let id=75;id<=95;id++)RescueRules.dungeons[id]={
    name:zones[id].name,recruit:false,rescues:-1,items:20,party:3,reset:false,
    money:true,twoPart:false,requires:0,turns:1000
  };
  // B24E gDungeons +10 is enterWithoutGameSave.
  for(const id of [26,27,34,35,37,58,60])RescueRules.dungeons[id].saveRequired=true;
  const rules=zone=>RescueRules.dungeons[zone];
  function floorRules(run){
    const d=rules(run.zone);
    if(!d)return;
    const boss=floor.guards.length>0;
    return {...d,boss,rescues:boss?0:Math.max(0,d.rescues),orbs:!boss,warpSeeds:!boss};
  }
  const supplies=["escapeOrbs","reviverSeeds","berries","joySeeds","linkBoxes","usedTMs",...RescueCombat.stock.map(RescueCombat.key),...RescueItems.additional.map(RescueItems.key)];
  const itemCount=s=>RescueBag.count(s);
  const tmIDs=new Set(RescueMoves.machines.filter(m=>!m.hm).map(m=>m.id));
  const validTMs=ids=>Array.isArray(ids)?ids.filter(id=>tmIDs.has(id)):[];
  function restrictions(s,raw){
    const r=s.run,d=rules(r.zone);
    RescueCombat.restoreRun(r,raw);
    r.turns=Math.max(0,raw?.turns|0);
    if(Array.isArray(raw?.messages))r.messages=raw.messages.filter(v=>typeof v==="string"&&v.length<=500).slice(-logLimit);
    if(Number.isInteger(raw?.windActions))r.windActions=Math.max(0,raw.windActions);
    if(!d)return;
    r.partyLimit=rules(entrance(r.zone)).party;
    if(s.cleared.includes(entrance(r.zone)))r.revisit=true;
    const legends=[...RescueFriends.legendary].filter(n=>s.story.includes(n)||s.recruits.includes(n)||s.departedLegends?.includes(n));
    if(legends.length)r.recruitedLegends=legends;
    if(r.zone===26&&(r.revisit||s.story.includes("Wish Stone")))r.medichamSaved=true;
    if(r.zone===27){
      if(raw?.mewSpawned===true)r.mewSpawned=true;
      // Reconstruct the original floor even if Mew joined partway through it.
      r.musicBox=raw?.musicBox??(RescueItems.carried(s,122)&&!r.recruitedLegends?.includes("Mew"));
    }
    if(d.reset){
      r.temporary={levels:{},exp:{}};
      for(const n of RescueFriends.party(s)){
        if(r.pending?.includes(n))continue;
        RescueProgress.restore(r.temporary,raw?.temporary,n);
        RescueMoves.restore(r.temporary,raw?.temporary,n,r.temporary.levels[n]||1);
      }
    }
    // Older saves may already have property set aside at departure.
    // Entry restrictions apply only once, never to newly collected items.
    const stash=r.stash={};
    if(raw){
      for(const k of ["money",...supplies]){
        const qty=Math.min(999999,raw.stash?.[k]|0);
        if(qty>0)stash[k]=qty;
      }
      if(raw.stash?.bow)stash.bow=true;
      if(raw.stash?.tms?.length)stash.tms=validTMs(raw.stash.tms);
      return;
    }
    if(!d.money)s.money=0;
    if(!d.items){
      RescueBag.clearEquipment(s);
      if(!s.bowHolder)delete s.hasBow;
      for(const k of supplies)s[k]=0;
      s.bag=[];s.tms=[];
    }
  }
  function fail(s){
    if(!s.run)return;
    const loss=s.run.zone>=75?{money:0,lost:[],equipment:[]}:RescueBag.lose(s);
    endRun(s);
    return loss;
  }
  function endRun(s){
    if(s.run?.stash?.tms)s.tms.push(...s.run.stash.tms);
    for(const k of ["money",...supplies])s[k]+=s.run?.stash?.[k]||0;
    if(s.run){
      if(s.run.zone===27)RescueStory.give(s,"Relic outing");
      s.marketDay++;RescueStory.nextDay(s);RescueItems.refreshMarket(s);
      RescueRecords.remember(s);RescueRecords.deliver(s);
    }
    delete s.run;
    RescueBag.slots(s);
    if(s.missions)RescueMissions.refresh(s);
  }
  function spendTurn(s,battle=false){
    const d=rules(s.run.zone);
    if(s.run.windActions!=null)s.run.windActions++;
    s.run.turns++;
    if(!battle){RescueCombat.turn(s);RescueEffects.advance(s.run);}
    return !!d&&(s.run.windActions??s.run.turns)>=d.turns;
  }
  function load(raw={squareVersion:1}){
    const count=v=>Number.isSafeInteger(v)&&v>=0?Math.min(v,999999):0;
    const s={tms:validTMs(raw?.tms),squareVersion:raw?.squareVersion===1?1:0};
    for(const [,key,values,initial] of dungeonOptions){
      const v=raw?.[key];
      s[key]=values.length===2?(typeof v==="boolean"?v:!!initial):
        (Number.isInteger(v)&&v>=0&&v<values.length?v:initial);
    }
    if(RescueQuiz.names.includes(raw?.hero))s.hero=raw.hero;
    if(raw?.girl===true)s.girl=true;
    const partners=RescueQuiz.partners(RescueQuiz.hero(s));
    s.partner=partners.includes(raw?.partner)?raw.partner:partners[0];
    for(const key of ["money","bank",...supplies,"marketDay","rescues","training","link"])s[key]=count(raw?.[key]);
    if(Array.isArray(raw?.usedMachines))s.usedMachines=raw.usedMachines.filter(id=>RescueItems.machines.includes(id)).slice(0,s.usedTMs);
    s.cleared=Array.isArray(raw?.cleared)?[...new Set(raw.cleared.filter(id=>entrances.includes(id)))]:[];
    RescueStory.load(s,raw);
    if(raw?.postgamePending===true&&s.cleared.includes(17))s.postgamePending=true;
    RescueItems.restoreMarket(s,raw);
    if(RescueCombat.gearIDs.includes(raw?.gear))s.gear=raw.gear;

    const r=raw?.run,zone=r?.zone??0;
    if(r&&Number.isInteger(r.seed)&&Number.isInteger(zone)&&Number.isInteger(r.depth)&&zones[zone]?.floors[r.depth-1]&&count(r.hp)>0)
      s.run={zone,seed:r.seed>>>0,depth:r.depth,hp:r.hp,pp:count(r.pp),taken:Array.isArray(r.taken)?r.taken.filter(Number.isInteger).slice(0,128):[]};
    if(s.run&&(r.job==="Marill"||RescueStory.jobs(s).includes(r.job))&&r.zone<=2&&r.depth<=2)s.run.job=r.job;
    if(s.run&&rules(zone))s.run.partyLimit=rules(entrance(zone)).party;
    RescueFriends.load(s,raw);
    if(!arguments.length)RescueFriends.initialize(s);
    RescueBag.restore(s,raw);
    RescueItems.migrate(s,raw);
    // Before item 54 was tracked, the rescue flag doubled as a permanent stone.
    // New saves retain a zero count after losing it.
    if(raw?.item54==null&&s.story.includes("Wish Stone"))RescueBag.reward(s,54,1);
    if(s.run){
      if(r.meaniesOrder===true&&zone===3&&r.depth===13)s.run.meaniesOrder=true;
      if(r.enemyRng===true)s.run.enemyRng=true;
      if(r.mazeLayout===true)s.run.mazeLayout=true;
      if(r.romLayout===true)s.run.romLayout=true;
      if(r.sharedRng===true)s.run.sharedRng=true;
      if(Number.isInteger(r.floorOffset)&&r.floorOffset>0&&r.floorOffset<1000)s.run.floorOffset=r.floorOffset;
      const rng=r.rng??r.guardSeed;
      if(Number.isInteger(rng))s.run.rng=rng>>>0;
      restrictions(s,r);
      RescueMissions.start(s,r);
      RescueAI.restore(s,r);
      RescueActions.restore(s,r);
      RescueFloor.restore(s.run,r);
      if(Array.isArray(r.explored))s.run.explored=[...new Set(r.explored.filter(i=>Number.isInteger(i)&&i>=0&&i<width*height))];
      if(Array.isArray(r.dug))s.run.dug=[...new Set(r.dug.filter(interior))];
      const [hp,,,pp]=leaderStats(s);
      s.run.hp=Math.min(hp,s.run.hp);
      s.run.pp=Math.min(pp,s.run.pp);
    }
    RescueRecords.load(s,raw?.records);
    return s;
  }
  let floor,arrival;
  const interior=k=>Number.isInteger(k)&&k>width&&k<width*(height-1)&&k%width>0&&k%width<width-1;
  function dig(s,k){
    if(!interior(k)||floor.tiles[k]!==0||floor.unbreakable?.has(k)||floor.treasure?.cells?.some(v=>v.k===k))return;
    floor.tiles[k]=2;dungeon.collision[k]=0;
    (s.run.dug??=[]).push(k);
  }
  function updateTerrain(s){
    const name=s&&RescueFriends.leader(s);
    const leader={name,skills:s?RescueIQ.active(s,name):[],fx:s?.run?.fx,gear:s?RescueCombat.gear(s):0};
    const terrain=["wall","floor","floor","water","magma","chasm"];
    dungeon.collision=floor.tiles.map((t,k)=>+((!t&&!interior(k))||!RescueAI.passes(leader,terrain[t])));
    if(floor.treasure?.locked){
      for(const {k} of floor.treasure.cells)if(!floor.tiles[k])dungeon.collision[k]=1;
      dungeon.collision[floor.treasure.door]=1;
    }
  }
  // The map remembers explored terrain independently of live enemy vision.
  // B24E dungeon_map_access reveals a room plus its edge, or a corridor square.
  function explore(r,k){
    if(!floor||r.fx.blind||!interior(k))return;
    const room=floor.rooms[k],range=floor.params?.darkness||2;
    const key=room?-room:k;
    if(floor.lastReveal===key)return;
    floor.lastReveal=key;
    let left=k%width,right=left,top=Math.floor(k/width),bottom=top;
    if(room){
      floor.rooms.forEach((id,i)=>{
        if(id!==room)return;
        left=Math.min(left,i%width);right=Math.max(right,i%width);
        top=Math.min(top,Math.floor(i/width));bottom=Math.max(bottom,Math.floor(i/width));
      });
    }
    const pad=room?1:range;
    for(let y=Math.max(0,top-pad);y<=Math.min(height-1,bottom+pad);y++){
      for(let x=Math.max(0,left-pad);x<=Math.min(width-1,right+pad);x++){
        const i=y*width+x;
        if(!floor.explored.has(i)){floor.explored.add(i);(r.explored??=[]).push(i);}
      }
    }
  }
  function install(run,s){
    // Reconstruct the layout on reload without consuming the live stream.
    const generator={};
    floor=generate(run.seed,run.depth,run.zone,run,generator);
    // B24E gDungeon + 0x37ff stays set after Mew leaves the floor.
    if(run.zone===27&&floor.spawns.some(k=>floor.objects[k]==="Mew"))run.mewSpawned=true;
    // Previously the three spawn IDs followed tile order. Keep the correct
    // HP, PP and defeated flags attached to each species on old midfight saves.
    if(run.zone===3&&floor.teamBoss&&!run.meaniesOrder){
      const old=floor.guardSpawns.slice().sort((a,b)=>a-b);
      const remap=id=>floor.guardSpawns[old.indexOf(id)]??id;
      run.taken=run.taken.map(remap);
      if(run.board)run.board.foes=run.board.foes.map(foe=>({...foe,id:remap(foe.id)}));
      run.meaniesOrder=true;
    }
    run.rng??=generator.rng??((run.seed|1)>>>0);
    if(run.job&&run.depth===2)floor.target=run.job==="Marill"?"Marill":["Pidgey","Sunkern","Wurmple"][run.seed%3];
    // A defeated Relic guardian can still have a part waiting at the stairs.
    if(run.zone===27&&floor.soloBoss&&run.taken.includes(floor.guardSpawns[0])){
      delete floor.autoClear;
      delete floor.soloBoss;
    }
    // A saved wish is already past the battle, including pre-grid saves.
    if(run.wish!=null&&floor.soloBoss){
      const id=floor.guardSpawns[0];
      // Pre-grid saves scattered prizes around Jirachi's original tile.
      if(!run.taken.includes(id))floor.goal=id;
      floor.spawns=floor.spawns.filter(k=>k!==id);
      delete floor.objects[id];delete floor.levels[id];
      delete floor.guardSpawns;delete floor.autoClear;delete floor.soloBoss;delete floor.bossHP;
    }
    for(const k of run.taken){delete floor.objects[k];delete floor.levels[k];}
    for(const k of run.dug||[])if(interior(k)&&!floor.tiles[k]&&!floor.unbreakable?.has(k))floor.tiles[k]=2;
    RescueEvolution.restoreRoom(floor,run);
    RescueFloor.install(floor,run);
    RescueEffects.terrain(floor,run);
    RescueEffects.enter(run,floor);
    RescueAI.install(run,floor);
    // Derived visibility caches are independent of the generated layout.
    Object.defineProperties(floor,{explored:{value:new Set(run.explored)},lastReveal:{writable:true}});
    if(!run.board)explore(run,floor.start);
    if(s&&run.completed)RescueMissions.placeClient(s,floor);
    dungeon.title=zones[run.zone].name+" "+label(run);
    updateTerrain(s);
    const entry={map:woods,x:floor.start%width,y:Math.floor(floor.start/width),facing:"down"};
    // Draw the formation immediately without committing a turn or a saved board.
    arrival=undefined;
    if(s&&!run.board){
      // A one-room Monster House can put the team inside on arrival.
      // Resolve it before input without collecting loot or spending a turn.
      if(floor.layout==="b24e")RescueFloor.ambush({realms:{rescue:s},location:entry},floor,floor.start);
      const {list}=RescueAI.scene(s,floor,entry);
      // Resolve weather abilities before drawing the first frame, including Kyogre’s Drizzle.
      RescueEffects.refresh(run,list);
      arrival=list.filter(a=>!a.side&&!a.leader).map(a=>({name:a.name,k:a.y*width+a.x,facing:a.facing}));
    }
    return entry;
  }
  function begin(s,zone=0,seed){
    if(rules(zone)?.items&&itemCount(s)>rules(zone).items)return;
    if(s.run)endRun(s);
    s.run={zone,modern:true,sharedRng:true,...(RescueLayout.available?{romLayout:true,enemyRng:true}:{}),mapparam:2,seed:seed??crypto.getRandomValues(new Uint32Array(1))[0],depth:1,taken:[]};
    if(zone>=75)s.run.mazeLayout=true;
    delete s.movePP;
    RescueBag.slots(s);
    restrictions(s);
    if(!s.run.temporary){
      RescueActions.restore(s,{setMoves:s.setMoves});
      for(const n of RescueFriends.party(s)){
        const blocked=s.disabled?.[n];
        if(blocked?.length)(s.run.disabled??={})[n]=RescueMoves.known(s,n).filter(m=>blocked.includes(m));
      }
    }
    const [hp,,,pp]=leaderStats(s);
    Object.assign(s.run,{hp,pp});
    RescueCombat.climate(RescueProgress.stats(RescueFriends.leader(s),1),s.run);
    if(s.request?.zone===zone)s.run.job=s.request.reward;
    else RescueMissions.start(s);
    RescueRecords.remember(s);RescueRecords.floor(s);
    return install(s.run,s);
  }
  const entrance=zone=>Number(Object.keys(next).find(k=>next[k]===zone)??zone);
  function advance(s){
    const r=s.run;
    RescueRecords.success(s);
    if(r.depth<zones[r.zone].floors.length)r.depth++;
    else if(next[r.zone]){
      RescueFriends.settle(s,true);
      r.floorOffset=(r.floorOffset||0)+r.depth;
      r.zone=next[r.zone];r.depth=1;
    }
    else {
      const id=entrance(r.zone);
      if(!s.cleared.includes(id)){
        if(id===53){
          const area=RescueFriends.home("Smeargle");
          if(RescueFriends.members(s).filter(n=>RescueFriends.home(n)===area).length>=area.capacity)
            RescueStory.give(s,"Smeargle waiting");
          else RescueRecords.join(s);
        }
        s.cleared.push(id);
        if(id===1&&!s.story.includes("friends"))RescueStory.give(s,"Magnemite waiting");
        if(id===11)RescueRecords.join(s);
      }
      RescueFriends.settle(s);
      if(r.completed)r.receipt=RescueMissions.settle(s);
      else if(id<75)s.rescues++;
      endRun(s);
      return null;
    }
    RescueRecords.floor(s);
    for(const key of ["revealed","spent","basket","ambush","thief","openRoom"])delete r[key];
    if(RescueLayout.available)r.enemyRng=r.romLayout=true;
    r.modern=true;r.mapparam=2;delete r.guardTurn;delete r.guardChecked;delete r.wildClock;delete r.spawnChecked;delete r.rng;r.sharedRng=true;delete r.drops;delete r.dropQty;
    delete r.clientTile;delete r.mewSpawned;
    delete r.explored;delete r.aim;delete r.windActions;
    r.taken=[];r.turns=0;delete r.board;delete r.phase;delete r.dug;
    delete r.identify;delete r.drained;delete r.filled;delete r.placedTraps;delete r.clearedTraps;delete r.weather;delete r.vision;delete r.allyFx;
    // Floor changes clear temporary conditions for the leader as well as allies.
    // B24E explicitly lists the next floor as a cure for poison and burns.
    r.fx={};
    RescueCombat.climate(RescueProgress.stats(RescueFriends.leader(s),1),r);
    if(r.zone===27)r.musicBox=RescueItems.carried(s,122)&&!r.recruitedLegends?.includes("Mew")&&!r.pending?.includes("Mew");
    return install(r,s);
  }
  function resume(p){
    const s=p.realms.rescue,at=p.location;
    if(at.map===woods&&s.run){
      const entry=install(s.run,s);
      if(World.blockAt(woods,at.x,at.y).collision)p.location=entry;
      explore(s.run,p.location.y*width+p.location.x);
    }else{
      endRun(s);
      if(at.map===woods)p.location={...home(s)};
      else if(places.includes(at.map)||at.map===camp){
        const a=RescueFriends.maps[at.map];
        if(a){
          const entry=visit(s,a,{x:at.x,y:at.y,facing:at.facing});
          if(!s.story.includes("friends")||!RescueFriends.owned(s,a))p.location={...home(s)};
          else p.location=entry;
          if(RescueStory.fleeing(s))p.location={...home(s)};
          s.squareVersion=1;return;
        }
        const wrongArea=(at.map===camp)!==RescueStory.fleeing(s);
        if(wrongArea||!s.squareVersion||World.blockAt(at.map,at.x,at.y).collision)p.location={...home(s)};
      }
    }
    s.squareVersion=1;
  }
  function escape(s){
    return RescueItems.useOrb({realms:{rescue:s}},200);
  }
  function finishEarly(s){
    RescueRecords.success(s);
    if(s.run.completed)s.run.receipt=RescueMissions.settle(s);
    RescueFriends.settle(s);
    endRun(s);
    return true;
  }
  function takeDamage(s,key,amount){
    const r=s.run,leader=key===RescueFriends.leader(s);
    if(!leader&&!RescueFriends.party(s).includes(key))return;
    const pending=r.pending?.includes(key);
    const hp=leader?r.hp:pending?r.recruitHP[key]:r.allyHP?.[key]??RescueProgress.stats(key,RescueFriends.level(s,key),s).hp;
    let remaining=Math.max(0,hp-amount),result;
    if(!remaining){
      const heldSeed=RescueBag.active(s,key)===58;
      if((heldSeed||s.reviverSeeds&&!RescueBag.blocked(s,58))&&RescueIQ.has(s,key,22)){
        if(heldSeed)s.held[key]=70;
        else {RescueItems.consume(s,58);RescueItems.receive(s,70);}
        remaining=RescueProgress.stats(key,RescueFriends.level(s,key),s).hp;
        if(leader){RescueCombat.cure(r.fx);r.belly=r.maxBelly;r.hunger=0;}
        else if(r.allyFx)delete r.allyFx[key];
        result="revived";
      }else if(!leader){
        if(key===r.escort){r.escortFailed=true;r.hp=0;return "failed";}
        if(key===s.partner&&!RescueFriends.flexible(s)){r.partnerFailed=true;r.hp=0;return "failed";}
        if(r.zone<75)RescueBag.remove(s,key);
        if(!pending){(r.allyHP??={})[key]=0;return "fallen";}
        RescueFriends.dismiss(s,key);
        return "lost";
      }else result="failed";
    }
    if(leader)r.hp=remaining;
    else if(pending)r.recruitHP[key]=remaining;
    else (r.allyHP??={})[key]=remaining;
    return result;
  }
  // The live board also restores the gate on a mid-floor reload.
  const mirageActive=(run,f)=>run.zone===21&&Object.values(f.objects).some(n=>n.startsWith("Deoxys "));
  function step(p,origin){
    const fx=p.realms.rescue.run.fx;
    const held=origin&&(fx.bound||fx.rooted||fx.wrapped||fx.paused||fx.truant||RescueCombat.blocked({fx},RescueRng.stream(p.realms.rescue.run)));
    const k=p.location?p.location.y*width+p.location.x:-1,s=p.realms.rescue,r=s.run;
    const kind=floor.objects[k],enemy=kind&&kind!=="Berry"&&kind!=="Money";
    let report;
    // Automatic victories leave the fallback goal tile walkable.
    const atGoal=k===floor.goal&&!(origin&&(floor.autoClear||mirageActive(r,floor)));
    if(origin&&(held||!enemy&&!atGoal)){
      report=RescueAI.walk(s,floor,held?origin:p.location,origin);
      if(report.to&&r.hp)return {type:"rescue",kind:"held",offset:{...report.to,report}};
      if(report.timeout)return {type:"rescue",kind:"timeout"};
    }else if(!origin||!enemy){
      if(spendTurn(s))return {type:"rescue",kind:"timeout"};
      if(p.location)RescueFloor.reinforce(s,floor,p.location);
    }
    if(!r.hp)return {type:"rescue",kind:"exhausted",offset:{report}};
    if(held)return {type:"rescue",kind:"held",offset:{...origin,report}};
    explore(r,k);
    const offset=origin&&{dx:p.location.x-origin.x,dy:p.location.y-origin.y};
    if(r.basket?.length&&floor.shop&&!floor.shop.carpet.includes(k)){
      RescueFloor.steal(p,floor);
      if(offset)offset.theft=true;
    }
    if(floor.treasure?.locked&&k-56===floor.treasure.door&&!enemy)return {type:"rescue",kind:"keyDoor",offset:{report}};
    if(k===floor.treasure?.k&&!floor.treasure.locked&&!enemy)return {type:"rescue",kind:"treasure",offset:{report}};
    if(k===floor.client&&!enemy)return {type:"rescue",kind:"mission",offset:{...offset,report}};
    if(atGoal){
      if(floor.guardSpawns?.some(id=>!r.taken.includes(id)))return {type:"rescue",kind:"bossParty"};
      if(mirageActive(r,floor))
        return {type:"rescue",kind:"illusion"};
      return {type:"rescue",kind:"goal",offset};
    }
    if(!kind){
      const event=RescueFloor.enter(p,floor,k,report);
      if(event){if(offset?.theft)event.offset.theft=true;return event;}
      if(offset?.theft)return {type:"rescue",kind:"floorEvent",offset:{theft:true,report}};
      if(report&&(report.animations?.length||report.xp||report.result||report.wind||floor.autoClear&&floor.guardSpawns.every(id=>r.taken.includes(id))))return {type:"rescue",kind:"ai",offset:report};
      return;
    }
    if(offset&&report)offset.report=report;
    if(kind==="Berry"&&!RescueBag.fits(s,55))
      return {type:"rescue",kind:"bagFull",offset};
    const level=floor.levels[k],state=enemy&&(r.board?.foes.find(v=>v.k===k)??(floor.initial?.[k]&&{id:k,...floor.initial[k]}));
    if(enemy&&offset&&!state)offset.state={id:k};
    if(enemy&&offset&&floor.guardSpawns?.includes(state?.id??k))offset.boss=true;
    if(state){
      if(r.board)r.board.foes=r.board.foes.filter(v=>v!==state);
      if(offset)offset.state=state;
    }
    delete floor.objects[k];delete floor.levels[k];r.taken.push(state?.id??k);
    if(kind==="Berry")RescueItems.receive(s,55);
    else if(kind==="Money")RescueBag.credit(s,25);
    return {type:"rescue",kind,level,offset};
  }
  return {mission,missionText,hints,dungeonOptions,logLimit,residents,squarePeople,town,base,room,baseStyle,office,dojo,pond,places,travel,visit,wander,idleResident,leaderStats,camp,campsite,home,woods,stalls,stallOpen,spawn,stats,zones,groups,entrance,label,floorCount,pickEnemy,advance,generate,begin,endRun,fail,escape,finishEarly,takeDamage,itemCount,spendTurn,rules,floorRules,install,dig,explore,updateTerrain,load,resume,step,mirageActive,get arrival(){return arrival;},get floor(){return floor;}};
})();
