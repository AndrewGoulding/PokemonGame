// Use the same tile coordinates for traversal, the atlas and landmark interactions.
window.Alefgard=(()=>{
  "use strict";
  const {width,height,rows,locations,blocked,passages}=ALEFGARD_MAP;
  const map="Alefgard",gate={x:1,y:9,script:"RealmHub_Alefgard"};
  WORLD_MAPS.RealmHub.signs.push(gate);
  const blank=()=>Array(width*height).fill(0);
  const sites=locations.map(l=>({...l,script:"Alefgard_Site"}));
  const site=name=>sites.find(l=>l.name===name);
  const destination=name=>({map,x:site(name).x,y:site(name).y,facing:"down"});
  const spawn=destination("Tantegel");
  WORLD_MAPS[map]={name:map,title:map,realm:"alefgard",type:"route",music:"mus_route1",
    imageRoot:"assets/alefgard/",width,height,showName:true,top:false,cycling:false,
    borderWidth:2,borderHeight:2,collision:Array.from(rows.join(""),t=>+blocked.includes(+t)),
    elevation:blank(),behavior:blank(),encounter:blank(),connections:[],warps:[],signs:sites,
    triggers:[],hidden:[],people:[],wild:null};
  const routes=[...passages,["Roadside Inn","Western Isle"],["Faerie Village","Weeping Isle"]];
  function crossing(name){
    const pair=routes.find(p=>p.includes(name));
    return pair?.find(end=>end!==name);
  }
  function near({x,y},radius=1){
    return sites.find(l=>Math.max(Math.abs(l.x-x),Math.abs(l.y-y))<=radius);
  }
  function rest(player){
    const team=UltimaxParty.roster(player);
    for(const f of team){f.hp=f.maxHp;f.mp=f.resource==="Heat"?0:f.maxMp;}
    UltimaxParty.saveVitals(player.realms,team);
  }
  const {roster:monsters,regions,challenges}=ALEFGARD_ENCOUNTERS;
  // Expand all regions together, so water and mountain barriers separate pools.
  const zones=blank(),queue=[];
  function visit(x,y,name){
    const i=y*width+x;
    if(x<0||x>=width||y<0||y>=height||zones[i]||blocked.includes(+rows[y][x]))return;
    zones[i]=name;
    queue.push(i);
  }
  for(const [name,{starts}] of Object.entries(regions)){
    for(const start of starts){
      const [x,y]=Array.isArray(start)?start:[site(start).x,site(start).y];
      visit(x,y,name);
    }
  }
  for(let j=0;j<queue.length;j++){
    const i=queue[j],x=i%width,y=Math.floor(i/width),name=zones[i];
    visit(x-1,y,name);visit(x+1,y,name);visit(x,y-1,name);visit(x,y+1,name);
  }
  const regionAt=({x,y})=>zones[y*width+x];
  const challenge=name=>challenges[name==="Quagmire Cave · South"?"Quagmire Cave":name];
  function fighter(key,lv){
    const [name,type,art]=monsters[key]||ALEFGARD_ENCOUNTERS.scripted[key];
    const skill=({1:"Slime Slam",3:"Wing Slash",13:"Tentacle Tap"})[key]||"Strike";
    const hp=(name==="Slime"?7:12)+3*lv,mp=5+lv;
    return Ultimax.fighter({name,lv,race:"Alefgard",picture:"dq-"+(art||"unknown"),types:[type],
      resource:"MP",hp,maxHp:hp,mp,maxMp:mp,str:4+lv*2,def:3+lv,int:4+lv,
      will:3+lv,spd:3+lv,abilities:{
        [skill]:{name:skill,kind:"phys",power:55,target:"one",element:Ultimax.elementOf(type),mp:3}
      }});
  }
  function opponents(team,loc,practice=false,random=Math.random,landmark){
    const group=practice?Object.keys(monsters):landmark?challenge(landmark):regions[regionAt(loc)].ids;
    // A high-level Pokémon in the visitor's party shouldn't overwhelm the hero.
    const hero=team.find(f=>f.key==="player")||team[0];
    const level=practice?Math.max(...team.map(f=>f.lv)):Math.max(1,Math.floor(hero.lv*.85));
    const count=practice?Math.min(4,team.length):Math.min(hero.lv<5?1:hero.lv<12?2:3,team.filter(f=>f.hp>0).length);
    // The guides list habitats without weights. Roll each slot independently.
    return Array.from({length:count},()=>fighter(group[Math.floor(random()*group.length)],level));
  }
  // Keep an encounter-free margin around landmarks and after every fight.
  const strides=new WeakMap();
  function step(player,random=Math.random){
    const loc=player.location;
    if(loc.map!==map||!regionAt(loc)||near(loc,3)||rows[loc.y][loc.x]==="7")return;
    const n=(strides.get(player)||0)+1;
    strides.set(player,n);
    if(n<10||random()>.075)return;
    strides.set(player,0);
    return {type:"alefgard-fight"};
  }
  return {gate,spawn,sites,near,destination,crossing,rest,step,regionAt,challenge,opponents,fighter,monsters};
})();
