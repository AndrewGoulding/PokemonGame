// Conch Street and Tide Square. Coordinates are shared with the art builder.
window.BikiniBottom = (() => {
  "use strict";
  const spawn={map:"BikiniBottom",x:11,y:11,facing:"up"};
  const gate=[20,9], exit=[11,14], beacon=[22,16], shells=[[3,13],[18,17],[33,12]];
  const shinies=[[2,9],[8,16],[15,9],[27,14],[34,18]];
  const homes=[
    {x:5,map:"BBRock",title:"Patrick's Rock",line:"Patrick: I made this sofa myself. It took a whole pile of sand."},
    {x:11,map:"BBMoai",title:"Squidward's House",line:"Squidward: Please wipe your feet. I just swept the ocean floor."},
    {x:17,map:"BBPineapple",title:"SpongeBob's Pineapple",line:"SpongeBob: Gary keeps chasing the glow pearls! Look for three pink shells and bring the pearls to the striped beacon."},
    {x:24,map:"BBKrustyKrab",title:"Krusty Krab",line:"Mr. Krabs: A Krabby Patty for the whole crew!"},
    {x:31,map:"BBTreedome",title:"Sandy's Treedome",line:"Sandy: Try sparring from your Party menu. I reckon a little practice beats a lot of guesswork!"}
  ];
  WORLD_MAPS.RealmHub.signs.push({x:gate[0],y:gate[1],script:"RealmHub_BikiniBottom"});
  function makeMap(name,title,width,height,blocked){
    const blank=()=>Array(width*height).fill(0);
    const collision=blank().map((_,i)=>+blocked(i%width,Math.floor(i/width)));
    const signs=[];
    WORLD_MAPS[name]={name,title,realm:"bikini",type:"hub",music:"em_underwater",
      fixedCamera:name!==spawn.map,width,height,collision,signs,showName:true,cycling:false,top:false,borderWidth:2,borderHeight:2,
      elevation:blank(),behavior:blank(),encounter:blank(),connections:[],warps:[],triggers:[],hidden:[],people:[],wild:null};
    return ([x,y],action,id,to)=>{
      collision[y*width+x]=1;
      signs.push({x,y,script:"BikiniBottom_"+action,id,to});
    };
  }
  const add=makeMap(spawn.map,"Bikini Bottom",37,22,(x,y)=>
    x<2||x>34||y<8||y>19||(x===22&&y>=14&&y<16));
  add(exit,"Exit");
  add(beacon,"Beacon");
  shells.forEach((pos,i)=>add(pos,"Shell",i));
  shinies.forEach((pos,i)=>add(pos,"Shiny",i));
  homes.forEach(({x,map,title},id)=>{
    add([x,7],"Door",id,{map,x:7,y:8,facing:"up"});
    const room=makeMap(map,title,15,11,(a,b)=>a<2||a>12||b<4||b>8||
      ((a<5||a>9)&&b<6));
    room([7,9],"Door",id,{map:spawn.map,x,y:8,facing:"down"});
    room([7,5],"Host",id);
    if(map==="BBPineapple")room([3,5],"Couch",id);
  });
  function collect(r,id){
    const bit=1<<id;
    if(r.shinySpots&bit)return "The stand is empty.";
    if(r.shinyObjects>Player.MAX_REALM_BALANCE-5)return "Your Shiny Objects wallet is full.";
    r.shinySpots=(r.shinySpots||0)|bit;
    r.shinyObjects+=5;
    return "You found 5 Shiny Objects!";
  }
  function meal(player){
    const r=player.realms;
    if(r.shinyObjects<5)return "You need 5 Shiny Objects.";
    const team=UltimaxParty.roster(player);
    if(!team.some(f=>f.hp<f.maxHp || (f.resource!=="Heat" && f.mp<f.maxMp)))return "Your party is already rested.";
    for(const f of team){f.hp=f.maxHp;f.mp=f.maxMp;}
    UltimaxParty.saveVitals(r,team);
    r.shinyObjects-=5;
    return "Your Ultimax party is fully rested!";
  }
  function inspect(r,sign){
    if(sign.script==="BikiniBottom_Shell"){
      const bit=1<<sign.id;
      if(r.pearls&bit)return "An empty shell. You can hear the tide.";
      r.pearls=(r.pearls||0)|bit;
      return r.pearls===7 ? "The last glow pearl! Take all three to the striped beacon." :
        "You found a glow pearl! The beacon in the southeast holds three.";
    }
    if(r.beaconLit)return "The beacon shines over Bikini Bottom. The night boats are home.";
    if(r.pearls!==7)return "The beacon is dark. Find three glow pearls in the pink shells around town.";
    r.beaconLit=true;
    return ["The pearls click into place. The beacon flickers to life!",
      "Three little horns sound in the distance. The night boats have found their way home."];
  }
  function draw(g,map,x,y,r){
    if(map==="BBPineapple" && r.bikiniStory==="search"){
      const radius=3+Math.round(2*Math.sin(performance.now()/180));
      g.save();
      g.translate(Math.round(x)+56,Math.round(y)+91);
      g.fillStyle="#ffde42";
      g.fillRect(-radius,-1,2*radius+1,3);
      g.fillRect(-1,-radius,3,2*radius+1);
      g.fillStyle="#fff";
      g.fillRect(-1,-1,3,3);
      g.restore();
    }
    if(map!=="RealmHub" && map!==spawn.map)return;
    g.save();
    g.translate(Math.round(x)+8,Math.round(y)+8);
    const oval=(a,b,w,h,c)=>{
      g.fillStyle=c;g.beginPath();g.ellipse(a,b,w,h,0,0,2*Math.PI);g.fill();
    };
    const [px,py]=(map==="RealmHub"?gate:exit).map(n=>16*n);
    oval(px,py+4,11,4,"#275072");
    for(const [w,h,c] of [[11,17,"#1c4265"],[10,16,"#ffda86"],[8,14,"#078597"],[6,12,"#29ebdb"],[4,10,"#a6fff4"]])
      oval(px,py-9,w,h,c);
    if(map===spawn.map){
      shinies.forEach(([a,b],i)=>{
        oval(a*16,b*16+4,7,4,"#725c64");
        oval(a*16,b*16+2,7,4,"#dbad66");
        oval(a*16,b*16+1,5,2,"#ffe6b6");
        if(r.shinySpots&(1<<i))return;
        const u=a*16,v=b*16-3+Math.round(Math.sin(performance.now()/240+i)*2);
        for(let j=0;j<5;j++){
          const t=j*Math.PI*2/5-Math.PI/2;
          oval(u+4*Math.cos(t),v+4*Math.sin(t),2.8,2.8,"#ec395f");
        }
        oval(u,v,3,3,"#ffb825");oval(u-1,v-1,1.7,1.7,"#fffeda");
      });
      shells.forEach(([a,b],i)=>{
        const u=a*16,v=b*16;
        oval(u,v+4,9,3,"#cc977d");
        for(let j=-2;j<=2;j++){
          oval(u+j*3,v-3+Math.abs(j)*2,4,6,"#a03969");
          oval(u+j*3,v-4+Math.abs(j)*2,3,5,"#ff87aa");
        }
        oval(u,v+3,7,3,"#ffcfbf");
        if(!(r.pearls&(1<<i))){
          oval(u,v,4,4,"#4bd3d3");oval(u,v-1,3,3,"#ffffea");
        }
      });
      if(r.beaconLit){
        const u=16*beacon[0],v=16*beacon[1]-44;
        oval(u,v,27,26,"#fff98955");oval(u,v,10,9,"#ffe46e");oval(u,v,6,6,"#fffde6");
      }
    }
    const tick=Math.floor(performance.now()/85);
    for(let i=0;i<(map==="RealmHub"?4:36);i++){
      const h=map==="RealmHub"?36:352;
      const a=(map==="RealmHub"?px-8+i*5:(i*107)%592)+Math.round(2*Math.sin(tick/6+i));
      const b=(map==="RealmHub"?py-12:344)-(tick+i*47)%h;
      oval(a,b,2,2,"#beffffaa");oval(a,b,1,1,"#43bccc");
    }
    g.restore();
  }
  // Portrait rectangles in the supplied BFBB GBA cutscene frames.
  const residents={
    spongebob:{name:"SpongeBob",types:["Water"],portrait:[28,132,60,32,42],skill:"Bubble Spin"},
    patrick:{name:"Patrick",types:["Water"],portrait:[34,134,40,32,56],skill:"Tidal Slam"},
    krabs:{name:"Mr. Krabs",types:["Water"],portrait:[38,128,39,65,67],skill:"Claw Crush"},
    sandy:{name:"Sandy",types:["Ground","Grass"],portrait:[31,72,55,29,59],skill:"Acorn Kick"}
  };
  function fighter(key,lv){
    const {name,types,skill}=residents[key];
    const hp=18+4*lv,mp=10+2*lv;
    return Ultimax.fighter({name,lv,picture:key,race:"Bikini Bottom",types:[...types],
      resource:"MP",hp,maxHp:hp,mp,maxMp:mp,str:6+2*lv,def:5+Math.floor(1.6*lv),
      int:5+lv,will:5+lv,spd:5+lv,abilities:{
        [skill]:{name:skill,kind:"phys",power:75,target:"one",element:Ultimax.elementOf(types[0]),mp:4}
      }});
  }
  return {spawn,homes,beacon,shinies,collect,meal,inspect,draw,residents,fighter};
})();
