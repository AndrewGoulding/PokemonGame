// Floor plans use nine rooms in reading order (abc / def / ghi).
// A run of letters carves a corridor. The south entrance always opens into h.
window.AlefgardInteriors=(()=>{
  "use strict";
  const rooms={},entrances={},width=33,height=27;
  const point=k=>{const i="abcdefghi".indexOf(k);return {x:6+i%3*10,y:6+Math.floor(i/3)*7};};
  const plans={
    hall:"hebadg hi fcbe def gh", cloister:"hgdabcfihe eb", nave:"hebad efc ihg",
    fork:"hgdab efc he", bend:"hifcbadg de", mine:"hedab efc fi dg",
    split:"hgdabcfe if hi", spiral:"hgdabcfie", vault:"hedef eb abc ghi",
    terrace:"he def adg cfi ghi abc", garden:"hgdabefi hi cb", trail:"hifedabc dg",
    town:"ghi def abc adg beh cfi", gate:"he def abc eb gh hi", passage:"heb def ad cfi",
    ruin:"hgdab cfie hi eb", hollow:"hifcba de dg he", court:"heb def abc ghi"
  };
  function floor(site,suffix,theme,plan,features={}){
    const name="Af"+site.replace(/[^a-z]/gi,"")+suffix.replace(/[^a-z0-9]/gi,"");
    const collision=Array(width*height).fill(1),signs=[];
    const tile=(x,y)=>{collision[y*width+x]=0;};
    const wide=["town","hall","court","terrace","gate"].includes(plan);
    for(const path of plans[plan].split(" ")){
      let from=point(path[0]);
      for(const key of path){
        const to=point(key);
        for(let y=-2;y<=2;y++)for(let x=wide?-4:-2;x<=(wide?4:2);x++){
          if(!wide&&Math.abs(x)+Math.abs(y)===4)continue;
          tile(to.x+x,to.y+y);
        }
        while(from.x!==to.x||from.y!==to.y){
          const dx=Math.sign(to.x-from.x),dy=dx?0:Math.sign(to.y-from.y);
          for(let j=-1;j<=1;j++)tile(from.x+j*dy,from.y+j*dx);
          from.x+=dx;from.y+=dy;
        }
      }
    }
    const room=rooms[name]={name,site,theme,plan,collision,signs,...features};
    const blank=()=>Array(width*height).fill(0);
    WORLD_MAPS[name]={name,title:site+(suffix?" · "+suffix:""),realm:"alefgard",type:"indoor",
      imageRoot:"assets/alefgard/rooms/",width,height,showName:true,top:false,cycling:false,
      music:"mus_route1",borderWidth:2,borderHeight:2,collision,elevation:blank(),behavior:blank(),
      encounter:blank(),connections:[],warps:[],signs,triggers:[],people:[],wild:null};
    return room;
  }
  function marker(room,key,kind,props={}){
    const s={...point(key),kind,script:"Alefgard_Interior",...props};
    if(room.signs.some(t=>t.x===s.x&&t.y===s.y)||room.collision[s.y*width+s.x])throw Error(room.name+" "+key);
    room.signs.push(s);
    return s;
  }
  function arrive(room,key="h"){
    const {x,y}=point(key);
    return {map:room.name,x,y:y+(key==="h"?-1:1),facing:key==="h"?"up":"down"};
  }
  function link(a,key,b,kind="stairs"){
    marker(a,key,kind,{to:arrive(b)});
    marker(b,"h","back",{to:arrive(a,key)});
  }
  function area(site,theme,plan,features){
    const room=floor(site,"",theme,plan,features);
    entrances[site]=arrive(room);
    marker(room,"h","exit",{to:Alefgard.destination(site)});
    return room;
  }
  function wing(room,key,title,theme,plan,features,kind="door"){
    const next=floor(room.site,title,theme,plan,features);
    link(room,key,next,kind);
    return next;
  }
  const rune=(room,key,text)=>marker(room,key,"rune",{text});
  const rest=(room,key)=>marker(room,key,"spring");
  const boss=(room,key,id)=>marker(room,key,"boss",{id});
  const chest=(room,key,id)=>marker(room,key,"chest",{id});
  function dungeon(site,theme,levels){
    let room;
    return levels.map(([label,plan,key="b",style=theme])=>{
      const next=floor(site,label,style,plan,{hostile:true});
      if(room)link(room,key,next);
      else{
        entrances[site]=arrive(next);
        marker(next,"h","exit",{to:Alefgard.destination(site)});
      }
      room=next;
      return room;
    });
  }

  const castle=area("Tantegel","royal","court");
  const throne=wing(castle,"b","Throne Hall","royal","nave");
  rune(throne,"b","King: Bandits have taken Craggy Cave, west of the strait. Look for the sorcerer below them.");
  rest(wing(castle,"d","Infirmary","inn","hall"),"e");
  rune(wing(castle,"f","Library","temple","cloister"),"a","The Dragonlord keeps a stair behind his throne. Six levels separate it from his court.");
  for(const [site,theme,plan,note] of [
    ["Kol","grove","garden","Keep watch at the hot spring. Something has been circling the village."],
    ["Rimuldar","harbor","town","The dwarves carved two galleries into the cliffs south of town."],
    ["Faerie Village","grove","town","After the swarm falls on Weeping Isle, return to the village gates."],
    ["Cantlin","sand","gate","The walls are safe. Follow the western mountains north to Weeping Isle."]
  ]){
    const town=area(site,theme,plan);
    rest(wing(town,"d","Inn","inn","hall"),"e");
    rune(wing(town,"f","Guild Hall","timber","court"),"b",note);
    if(site==="Kol")boss(town,"b","spiketail");
    if(site==="Cantlin")boss(town,"e","golem");
    if(site==="Faerie Village")boss(town,"e","village");
    if(site==="Rimuldar")rest(town,"b");
  }
  for(const [site,theme,plan,note] of [
    ["Roadside Inn","inn","hall","A boat outside will take you to Western Isle."],
    ["Wayfarer's Inn","timber","nave","Mirages gather in threes in the heart of Weirdwood."],
    ["Wayfarer's Chapel","temple","nave","There are five floors in the Shrine of Rain. Watch the sky at the summit."],
    ["Sanctum","temple","cloister","The rainbow bridge lies west of Rimuldar. Cross it to reach the Dragonlord."],
    ["Citadel of the Medals","royal","hall","Metal slimes haunt the road north. They also gather around Weeping Isle."],
    ["Field of Flowers","grove","garden","A still pool glimmers among the flowers."],
    ["Western Isle","tide","fork","An inscription points back across the water to the Roadside Inn."],
    ["Forgotten Ruins","ruin","ruin","A worn carving shows a dragon guarding a passage beneath the marsh."],
    ["Nameless Ruins","ruin","split","The inscription reads: When the dead return, seek the lowest vault of Galen's Grave."]
  ]){
    const room=area(site,theme,plan);
    rune(room,"b",note);rest(room,"e");
  }
  const [hollow,deep]=dungeon("Erdrick's Hollow","cave",[["B1F","fork"],["B2F","vault","a"]]);
  rest(hollow,"c");rune(deep,"b","Erdrick's tablet marks the three sacred places. Seek the rain, the spirits and the sanctum.");
  const grave=dungeon("Galen's Grave","crypt",[["B1F","bend"],["B2F","ruin","c"],["B3F","mine","a"],["B4F","cloister","f"]]);
  rest(grave[1],"d");rune(grave[3],"b","A harp rests here in silence. Its strings tremble as you approach.");
  const dwarves=dungeon("Cave of the Dwarves","mine",[["B1F","mine"],["B2F","trail","c"]]);
  rest(dwarves[0],"a");rune(dwarves[1],"g","The last shift left a warning. A knight still patrols the abandoned streets of Damdara.");
  const crag=dungeon("Craggy Cave","cave",[["B1F","trail"],["B2F","bend","a","crypt"]]);
  boss(crag[0],"e","bandits");boss(crag[1],"g","sorcerer");
  const swamp=dungeon("Quagmire Cave","tide",[["B1F","passage"],["B2F","mine","d"]]);
  const south="Quagmire Cave · South";
  swamp[0].signs[0].to=Alefgard.destination(south);
  entrances[south]=entrances["Quagmire Cave"];
  entrances["Quagmire Cave"]=arrive(swamp[0],"b");
  marker(swamp[0],"b","exit",{to:Alefgard.destination("Quagmire Cave")});
  boss(swamp[0],"i","green");chest(swamp[1],"g","cannibox");
  const wood=area("Weirdwood","forest","trail",{hostile:true});
  boss(wing(wood,"a","Mist Glade","forest","garden",{hostile:true},"path"),"c","mirages");
  const dam=area("Damdara","ruin","ruin",{hostile:true});
  boss(dam,"c","knight");
  const isle=dungeon("Weeping Isle","tide",[["1F","split"],["2F","bend","f"],["Cliffs","terrace","g","harbor"]]);
  chest(isle[1],"a","mimic");rest(isle[2],"b");
  boss(wing(isle[2],"i","South Chamber","tide","vault",{hostile:true},"path"),"e","swarm");
  const rain=dungeon("Shrine of Rain","temple",[["1F","nave"],["2F","fork","c"],["3F","ruin","a"],["4F","split","i"],["5F","court","b"]]);
  rest(rain[3],"c");boss(rain[4],"b","gore");
  boss(area("Shrine of the Spirit","crypt","nave"),"e","armageddon");
  const lair=dungeon("Dragonlord's Castle","obsidian",[["1F","court"],["B1F","mine","b"],["B2F","fork","i"],
    ["B3F","ruin","c"],["B4F","bend","a"],["B5F","hollow","c"],["B6F","cloister","d"]]);
  rune(lair[0],"e","A draft stirs the carpet behind the throne.");
  rest(lair[3],"f");rest(lair[5],"c");boss(lair[6],"e","lord");
  // Keep the furniture footprint and the generated floor art in sync.
  for(const room of Object.values(rooms)){
    room.props=[];
    function prop(kind,x,y,w,h){
      room.props.push({kind,x,y,w,h});
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)room.collision[j*width+i]=1;
    }
    for(const door of room.signs.filter(s=>s.kind==="door"&&["harbor","sand","grove"].includes(room.theme))){
      prop("house",door.x-1,door.y-2,3,2);
      // Route the north road around the front of each building.
      if(!room.collision[(door.y-3)*width+door.x]){
        for(const side of [-2,2])for(let j=-3;j<=0;j++)room.collision[(door.y+j)*width+door.x+side]=0;
      }
    }
    if(room.theme==="inn"||room.site==="Wayfarer's Inn"){
      for(const x of [5,7,25,27])for(const y of [5,12])prop("bed",x,y,1,2);
    }
    if(room.name.endsWith("Library")||room.name.endsWith("GuildHall")){
      for(const x of [5,25])for(const y of [5,12,19])prop("shelf",x,y,3,1);
    }
    if(room.name.endsWith("ThroneHall")||room.name==="AfDragonlordsCastle1F")prop("throne",16,5,1,1);
  }
  return {rooms,entrances,width,height};
})();
