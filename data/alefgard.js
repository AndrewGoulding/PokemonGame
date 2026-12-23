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
  const monsters={
    slime:["Slime","Normal","Slime Slam"],
    healslime:["Healslime","Water","Tentacle Tap"],
    flame:["Fire Spirit","Fire","Ember Rush"],
    imp:["Golden Imp","Ground","Tail Sweep"],
    dracky:["Dracky","Flying","Wing Slash"],
    hammerhood:["Hammerhood","Ground","Hammer Blow"],
    yeti:["Yeti","Ice","Frost Claw"],
    fungus:["Toadstool","Poison","Spore Strike"]
  };
  function fighter(key,lv){
    const [name,type,skill]=monsters[key];
    const hp=(key==="slime"?7:12)+3*lv,mp=5+lv;
    return Ultimax.fighter({name,lv,race:"Alefgard",picture:"dq-"+key,types:[type],
      resource:"MP",hp,maxHp:hp,mp,maxMp:mp,str:4+lv*2,def:3+lv,int:4+lv,
      will:3+lv,spd:3+lv,abilities:{
        [skill]:{name:skill,kind:"phys",power:55,target:"one",element:Ultimax.elementOf(type),mp:3}
      }});
  }
  const pools={
    grass:["slime","healslime","dracky"],
    woods:["dracky","fungus","slime"],
    hills:["hammerhood","yeti","imp"],
    sand:["flame","imp","hammerhood"],
    marsh:["fungus","flame","dracky"]
  };
  function opponents(team,{x,y},practice=false,random=Math.random){
    const terrain=ALEFGARD_MAP.terrain[rows[y][x]];
    const group=practice?Object.keys(monsters):pools[terrain]||pools.grass;
    // A high-level Pokémon in the visitor's party shouldn't overwhelm the hero.
    const hero=team.find(f=>f.key==="player")||team[0];
    const level=practice?Math.max(...team.map(f=>f.lv)):Math.max(1,Math.floor(hero.lv*.85));
    const count=practice?Math.min(4,team.length):Math.min(hero.lv<5?1:hero.lv<12?2:3,team.filter(f=>f.hp>0).length);
    const first=Math.floor(random()*group.length);
    return Array.from({length:count},(_,i)=>fighter(group[(first+i)%group.length],level));
  }
  // Keep an encounter-free margin around landmarks and after every fight.
  const strides=new WeakMap();
  function step(player,random=Math.random){
    const loc=player.location;
    if(loc.map!==map||near(loc,3)||rows[loc.y][loc.x]==="7")return;
    const n=(strides.get(player)||0)+1;
    strides.set(player,n);
    if(n<10||random()>.075)return;
    strides.set(player,0);
    return {type:"alefgard-fight"};
  }
  return {gate,spawn,sites,near,destination,crossing,rest,step,opponents,fighter,monsters};
})();
