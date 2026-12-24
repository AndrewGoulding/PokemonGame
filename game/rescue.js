// Pokémon Square and the standard floor layout from the supplied PMD generator.
window.Rescue = (() => {
  "use strict";
  const town="MysteryDungeon", woods="TinyWoods", width=56, height=32;
  const spawn={map:town,x:14,y:10,facing:"up"};
  const cast=["Bulbasaur","Butterfree","Kecleon","Persian","Kangaskhan","Wigglytuff","Gulpin","Makuhita","Caterpie","Pidgey","Sunkern","Wurmple","Exeggcute","Pelipper"];
  const stalls=[
    [7,6,"Kecleon","MARKET"],[21,6,"Persian","BANK"],
    [7,12,"Kangaskhan","STORAGE"],[21,12,"Wigglytuff","CLUB"],
    [7,18,"Gulpin","LINK"],[21,18,"Makuhita","DOJO"]
  ];
  function register(name,title,w,h) {
    const blank=()=>Array(w*h).fill(0);
    return WORLD_MAPS[name]={name,title,width:w,height:h,type:"hub",realm:"hub",
      music:WORLD_MAPS.RealmHub.music,townMapSection:"PALLET_TOWN",showName:true,
      borderWidth:2,borderHeight:2,collision:Array(w*h).fill(1),elevation:blank(),
      behavior:blank(),encounter:blank(),connections:[],warps:[],signs:[],triggers:[],hidden:[],people:[],wild:null};
  }
  const square=register(town,"Pokémon Square",29,23);
  const dungeon=register(woods,"Tiny Woods",width,height);
  dungeon.image=town; // The procedural terrain covers the base layer.
  function sign(x,y,action){
    square.collision[y*29+x]=1;
    square.signs.push({x,y,script:"RealmHub_"+action});
  }
  for(let y=5;y<=19;y++) square.collision.fill(0,y*29+3,y*29+26);
  for(const [x,y,name] of stalls){
    for(let j=y-3;j<=y;j++) square.collision.fill(1,j*29+x-2,j*29+x+3);
    for(let i=x-2;i<=x+2;i++) sign(i,y,name);
  }
  for(let x=10;x<=18;x++)for(let y=5;y<=6;y++) square.collision[y*29+x]=1;
  for(let x=13;x<=15;x++){sign(x,6,"Butterfree");sign(x,18,"PokemonHub");}
  square.collision.fill(1,19*29+13,19*29+16);
  sign(17,13,"Pelipper");

  // HP and attack from pokemon_data_fixed.json. Keep dungeon stats separate from the trainer.
  const stats={Pidgey:[10,4],Sunkern:[12,5],Wurmple:[10,4],Exeggcute:[12,6]};
  function generate(seed,depth){
    let state=(seed+Math.imul(depth,0x9e3779b9))>>>0;
    function rand(n){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return Math.floor(state/4294967296*n);
    }
    const pick=a=>a[rand(a.length)];
    const tiles=Array(width*height).fill(0), cells=[], rooms=[];
    const cols=3+rand(3),rows=2+rand(2);
    const index=(x,y)=>y*width+x;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x0=Math.floor(i*width/cols),y0=Math.floor(j*height/rows);
      const w=Math.floor((i+1)*width/cols)-x0,h=Math.floor((j+1)*height/rows)-y0;
      let x=x0+(w>>1),y=y0+(h>>1);
      if(rand(100)<78 || (i===0&&j===0) || (i===cols-1&&j===rows-1)){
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
    for(let i=0;i<Math.floor(cells.length/3);i++){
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
    }while(changed);
    let river=6+rand(width-12);
    for(let y=0;y<height;y++){
      for(let x=river;x<=river+1;x++) tiles[index(x,y)] ||= 3;
      river=Math.max(2,Math.min(width-3,river+rand(3)-1));
    }
    const first=pick(rooms),start=pick(first);
    const distance=k=>Math.abs(k%width-start%width)+Math.abs(Math.floor(k/width)-Math.floor(start/width));
    const far=rooms.filter(r=>r!==first).sort((a,b)=>distance(b[0])-distance(a[0]));
    const goal=pick(far[0]),free=rooms.flat().filter(k=>k!==goal&&distance(k)>2);
    const objects={};
    for(const kind of ["Berry","Berry","Berry","Money","Money","Money",...Array(5+depth).fill("enemy")]){
      if(!free.length)break;
      const k=free.splice(rand(free.length),1)[0];
      objects[k]=kind==="enemy"?pick(["Pidgey","Sunkern","Wurmple","Exeggcute"]):kind;
    }
    return {tiles,objects,start,goal};
  }

  function load(raw={}){
    const count=v=>Number.isSafeInteger(v)&&v>=0?Math.min(v,999999):0;
    const s={};
    if(RescueQuiz.names.includes(raw?.hero))s.hero=raw.hero;
    for(const key of ["money","bank","berries","stored","rescues","training","link"])s[key]=count(raw?.[key]);
    const r=raw?.run;
    if(r&&Number.isInteger(r.seed)&&[1,2,3].includes(r.depth)&&count(r.hp)>0)
      s.run={seed:r.seed>>>0,depth:r.depth,hp:Math.min(RescueQuiz.stats(s)[0],r.hp),pp:Math.min(15,count(r.pp)),taken:Array.isArray(r.taken)?r.taken.filter(Number.isInteger).slice(0,20):[]};
    return s;
  }
  let floor;
  function install(run){
    floor=generate(run.seed,run.depth);
    for(const k of run.taken)delete floor.objects[k];
    dungeon.title="Tiny Woods B"+run.depth+"F";
    dungeon.collision=floor.tiles.map(t=>+(t===0||t===3));
    return {map:woods,x:floor.start%width,y:Math.floor(floor.start/width),facing:"down"};
  }
  function begin(s){
    s.run={seed:crypto.getRandomValues(new Uint32Array(1))[0],depth:1,hp:RescueQuiz.stats(s)[0],pp:15,taken:[]};
    return install(s.run);
  }
  function resume(p){
    const s=p.realms.rescue,at=p.location;
    if(at.map===woods&&s.run){
      const entry=install(s.run);
      if(World.blockAt(woods,at.x,at.y).collision)p.location=entry;
    }else{
      delete s.run;
      if(at.map===woods || (at.map===town&&World.blockAt(town,at.x,at.y).collision))p.location={...spawn};
    }
  }
  // All starters share the same two move power values. A linked move
  // follows Tackle immediately, before the foe has a chance to respond.
  function strike(s,name,hp,special){
    const r=s.run;
    const power=special && r.pp>0 ? 8 : 7;
    if(power===8)r.pp--;
    let remaining=hp-power-RescueQuiz.stats(s)[1];
    if(s.link){remaining-=8+RescueQuiz.stats(s)[1];s.link=0;}
    const damage=remaining>0?Math.max(1,stats[name][1]-s.training):0;
    r.hp=Math.max(0,r.hp-damage);
    return Math.max(0,remaining);
  }
  function step(p){
    const k=p.location.y*width+p.location.x;
    if(k===floor.goal)return {type:"rescue",kind:"goal"};
    const kind=floor.objects[k];
    if(!kind)return;
    const s=p.realms.rescue;
    delete floor.objects[k];s.run.taken.push(k);
    if(kind==="Berry")s.berries++;
    else if(kind==="Money")s.money+=25;
    return {type:"rescue",kind};
  }
  return {town,woods,cast,stalls,spawn,stats,generate,begin,install,load,resume,step,strike,get floor(){return floor;}};
})();
