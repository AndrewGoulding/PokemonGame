// Only city steps advance the encounter clock. Keep the Empty Lot, sewers,
// shops and the tiles immediately outside their doors clear.
window.KamurochoStreets=(()=>{
  "use strict";
  const safe=new Set([KAMUROCHO.street,...Object.values(KAMUROCHO.venues).map(v=>v.outside)].map(p=>p.x+","+p.y));
  // Recovery is a percentage of the user's Ultimax maxima.
  const items={
    "Staminan X":{hp:35,mp:35,value:300},"Staminan XX":{hp:60,mp:60,value:550},
    "Toughness Z":{hp:50,value:200},"Toughness ZZ":{hp:85,value:400},
    "Tauriner":{mp:50,value:200},"Tauriner +":{mp:100,value:400},
    "Salmon Onigiri":{hp:25,value:60},"Takoyaki":{hp:30,value:80},
    "Bento Lunch Set":{hp:45,value:150},"Oden":{hp:35,value:100},
    "Pocket Tissues":{value:10},"Silver Plate":{value:750},"Gold Plate":{value:1500},
    "Wooden Bat":{strength:10,value:400},"Iron Pipe":{strength:15,value:600},
    "Brass Knuckles":{strength:20,value:900}
  };
  const drops=[
    ["Salmon Onigiri","Takoyaki","Bento Lunch Set","Oden","Pocket Tissues"],
    ["Staminan X","Toughness Z","Tauriner","Staminan XX","Toughness ZZ","Tauriner +"],
    ["Wooden Bat","Iron Pipe","Brass Knuckles"],["Silver Plate","Gold Plate"]
  ];
  function describe(name){
    const {strength,hp,mp,value}=items[name];
    if(strength)return "Player Strength +"+strength+"%";
    return [hp&&"Health +"+hp+"%",mp&&"Energy +"+mp+"%"].filter(Boolean).join(", ")||"Ebisu Pawn pays "+value+" yen.";
  }
  function usable(f,name){
    const item=items[name];
    return f.hp>0 && !!(item?.hp&&f.hp<f.maxHp||item?.mp&&f.mp<f.maxMp);
  }
  function use(r,f,name){
    if(!r.streetItems?.[name]||!usable(f,name))return false;
    const {hp=0,mp=0}=items[name];
    f.hp=Math.min(f.maxHp,f.hp+Math.ceil(f.maxHp*hp/100));
    f.mp=Math.min(f.maxMp,f.mp+Math.ceil(f.maxMp*mp/100));
    if(!--r.streetItems[name])delete r.streetItems[name];
    return true;
  }
  function equip(r,f){
    const bonus=items[r.weapon]?.strength;
    if(bonus&&r.streetItems?.[r.weapon])f.str+=Math.ceil(f.str*bonus/100);
  }
  const grace=24;
  function restore(r,raw){
    if(Number.isInteger(raw?.streetGrace))r.streetGrace=Math.max(0,Math.min(grace,raw.streetGrace));
    for(const name of Object.keys(items)){
      const n=raw?.streetItems?.[name];
      if(Number.isSafeInteger(n)&&n>0&&n<=Player.MAX_MONEY)(r.streetItems??={})[name]=n;
    }
    if(r.streetItems?.[raw?.weapon]&&items[raw.weapon]?.strength)r.weapon=raw.weapon;
  }
  function step(player,random=Math.random){
    const r=player.realms,{map,x,y}=player.location;
    if(map!=="Kamurocho"||r.area!=="kamurocho"||KAMUROCHO.inLot(x,y)||safe.has(x+","+y))return;
    if((r.streetGrace??=grace)>0){r.streetGrace--;return;}
    if(random()>=.03)return;
    r.streetGrace=grace;
    return {type:"street-fight"};
  }
  function opponents(team,random=Math.random){
    const pool=["Punk","Biker","Thug"];
    const count=Math.min(team.length,1+Math.floor(random()*3));
    const level=Math.max(1,Math.floor(Math.max(...team.map(f=>f.lv))*.85));
    return Array.from({length:count},()=>{
      const name=pool.splice(Math.floor(random()*pool.length),1)[0];
      return Ultimax.yakuza(name,level,name.toLowerCase());
    });
  }
  function reward(r,outcome,count,random=Math.random){
    if(outcome!=="won")return;
    const yen=Math.min(Player.MAX_MONEY-r.yen,400+200*(count-1)+50*Math.floor(random()*5));
    r.yen+=yen;
    let item;
    if(random()<.35){
      const roll=random();
      const names=drops[roll<.4?0:roll<.8?1:roll<.95?2:3];
      item=names[Math.floor(random()*names.length)];
      const bag=r.streetItems??={};
      bag[item]=(bag[item]||0)+1;
    }
    return {yen,item};
  }
  function sell(r,name){
    if(!Object.hasOwn(items,name)||!r.streetItems?.[name]||r.yen+items[name].value>Player.MAX_MONEY)return false;
    r.yen+=items[name].value;
    if(!--r.streetItems[name])delete r.streetItems[name];
    if(r.weapon===name&&!r.streetItems[name])delete r.weapon;
    return true;
  }
  return {restore,step,opponents,reward,items,describe,usable,use,equip,sell};
})();
