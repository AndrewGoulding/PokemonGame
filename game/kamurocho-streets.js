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
  // Match purchased goods to existing drops by name. Keep venue prices
  // separate, and never let a cheaper branch enable a pawn profit loop.
  const medicines={
    "Staminan Light":{hp:20,mp:20},"Staminan Royale":{hp:100,mp:100},
    "Toughness Light":{hp:25},"Toughness Emperor":{hp:100},
    "Tauriner ++":{mp:100},"AppStim RX":{mp:15}
  };
  function effect(group,name,price,stat){
    if(group==="Medicine")return medicines[name];
    if(group==="Food")return {hp:Math.min(75,15+5*Math.floor(price/150))};
    if(group==="Drinks")return {mp:Math.min(75,10+5*Math.floor(price/150))};
    if(group==="Weapons")return {strength:Math.min(60,8+Math.round((stat||45)/8))};
    if(["Gear","Armor","Accessories"].includes(group))return {defense:Math.min(50,5+Math.abs(stat??2))};
    return {};
  }
  const shops={};
  for(const [id,groups] of Object.entries(KAMUROCHO_STOCK)){
    const offers=shops[id]=new Map();
    for(const [group,rows] of Object.entries(groups)){
      for(const [name,price,stat] of rows){
        offers.set(name,{name,price,group});
        if(!items[name])items[name]={...effect(group,name,price,stat),value:Math.max(1,Math.floor(price/4))};
        items[name].value=Math.min(items[name].value,price);
      }
    }
  }
  // Restaurants, cafés and bars serve the order at the table. Retailers
  // can sell the same item as a portable good at a different price.
  const dineIn=id=>[6,10,14,16,17,18,19,23,24,26,29,34,36,38].includes(Number(id));
  function meal(id,name){
    const offer=shops[id]?.get(name);
    if(!offer||!dineIn(id))return;
    const boost=effect(offer.group,name,offer.price);
    return {hp:boost.hp||Math.ceil(boost.mp/2),mp:boost.mp||0};
  }
  function recover(f,{hp=0,mp=0},count=1){
    const health=Math.min(f.maxHp-f.hp,count*Math.ceil(f.maxHp*hp/100));
    const energy=Math.min(f.maxMp-f.mp,count*Math.ceil(f.maxMp*mp/100));
    f.hp+=health;f.mp+=energy;
    return {health,energy};
  }
  function eat(player,id,name,count=1){
    const food=meal(id,name),r=player.realms;
    if(!food||!Number.isSafeInteger(count)||count<1||count>99)return;
    const cost=Barter.buy(player,shops[id].get(name).price)*count;
    if(!Number.isSafeInteger(r.yen)||r.yen<cost)return;
    const party=UltimaxParty.roster(player);
    const total={health:0,energy:0};
    for(const f of party){
      const gain=recover(f,{...food,mp:f.resource==="Heat"?0:food.mp},count);
      total.health+=gain.health;
      total.energy+=gain.energy;
    }
    if(total.health||total.energy){
      r.yen-=cost;
      Barter.earn(player,count,cost);
      UltimaxParty.saveVitals(r,party);
    }
    return total;
  }
  function useOutside(player,f,name){
    const r=player.realms,item=items[name];
    if(!r.streetItems?.[name]||!item)return false;
    const {health,energy}=recover(f,{...item,mp:f.resource==="Heat"?0:item.mp});
    if(!health&&!energy)return false;
    UltimaxParty.saveVitals(r,[f]);
    if(!--r.streetItems[name])delete r.streetItems[name];
    return true;
  }
  function buy(r,id,name,count=1,p){
    if(dineIn(id))return false;
    const offer=shops[id]?.get(name);
    if(!offer||!Number.isSafeInteger(count)||count<1||count>99)return false;
    const cost=Barter.buy(p,offer.price)*count,held=r.streetItems?.[name]||0;
    if(!Number.isSafeInteger(r.yen)||cost>r.yen||held+count>Player.MAX_REALM_BALANCE)return false;
    r.yen-=cost;
    Barter.earn(p,count,cost);
    (r.streetItems??={})[name]=held+count;
    return true;
  }
  const drops=[
    ["Salmon Onigiri","Takoyaki","Bento Lunch Set","Oden","Pocket Tissues"],
    ["Staminan X","Toughness Z","Tauriner","Staminan XX","Toughness ZZ","Tauriner +"],
    ["Wooden Bat","Iron Pipe","Brass Knuckles"],["Silver Plate","Gold Plate"]
  ];
  function describe(name){
    const {strength,defense,hp,mp,value}=items[name];
    if(defense)return "Player Defense +"+defense+"%";
    if(strength)return "Player Strength +"+strength+"%";
    return [hp&&"Health +"+hp+"%",mp&&"Energy +"+mp+"%"].filter(Boolean).join(", ")||"Ebisu Pawn pays "+value+" yen.";
  }
  function usable(f,name){
    const item=items[name];
    return f.hp>0 && !!(item?.hp&&f.hp<f.maxHp||item?.mp&&f.mp<f.maxMp);
  }
  function use(r,f,name){
    if(!r.streetItems?.[name]||!usable(f,name))return false;
    recover(f,items[name]);
    if(!--r.streetItems[name])delete r.streetItems[name];
    return true;
  }
  function equip(r,f){
    const guard=items[r.gear]?.defense;
    if(guard&&r.streetItems?.[r.gear])f.def+=Math.ceil(f.def*guard/100);
    const bonus=items[r.weapon]?.strength;
    if(bonus&&r.streetItems?.[r.weapon])f.str+=Math.ceil(f.str*bonus/100);
  }
  const grace=24;
  function restore(r,raw){
    if(Number.isInteger(raw?.streetGrace))r.streetGrace=Math.max(0,Math.min(grace,raw.streetGrace));
    for(const name of Object.keys(items)){
      const n=raw?.streetItems?.[name];
      if(Number.isSafeInteger(n)&&n>0&&n<=Player.MAX_REALM_BALANCE)(r.streetItems??={})[name]=n;
    }
    if(r.streetItems?.[raw?.gear]&&items[raw.gear]?.defense)r.gear=raw.gear;
    if(r.streetItems?.[raw?.weapon]&&items[raw.weapon]?.strength)r.weapon=raw.weapon;
  }
  const safeTile=(x,y)=>KAMUROCHO.inLot(x,y)||safe.has(x+","+y);
  // Flood out from the player. Each tile points one walkable step back.
  function routes(x,y,range,blocked){
    const paths=new Map([[x+","+y,{x,y,distance:0}]]);
    for(const tile of paths.values()){
      if(tile.distance>=range)break;
      for(const [dir,[dx,dy]] of Object.entries(World.DIRS)){
        const x=tile.x+dx,y=tile.y+dy,key=x+","+y;
        if(paths.has(key)||World.blockAt("Kamurocho",x,y).collision||safeTile(x,y)||blocked(x,y))continue;
        paths.set(key,{x,y,distance:tile.distance+1,facing:World.OPPOSITE[dir]});
      }
    }
    return paths;
  }
  function step(player,random=Math.random){
    const r=player.realms,{map,x,y}=player.location;
    if(map!=="Kamurocho"||r.area!=="kamurocho"||safeTile(x,y))return;
    if((r.streetGrace??=grace)>0){r.streetGrace--;return;}
    if(random()>=.03)return;
    r.streetGrace=grace;
    return {type:"street-patrol"};
  }
  function opponents(team,random=Math.random){
    const pool=["Punk","Biker","Thug"];
    // The player can be in reserve. A high-level visitor from another
    // realm shouldn't set the difficulty of the player's first streets.
    const lv=(team.find(f=>f.key==="player")||team[0]).lv;
    const available=team.filter(f=>f.hp!==0).length;
    const limit=lv<5?1:lv<10?2:3;
    const count=Math.min(available,1+Math.floor(random()*limit));
    const level=Math.max(1,Math.floor(lv*Math.min(.85,.45+.04*lv)));
    return Array.from({length:count},()=>{
      const name=pool.splice(Math.floor(random()*pool.length),1)[0];
      const foe=Ultimax.yakuza(name,level,name.toLowerCase());
      if(lv<5){
        // Give a solo beginner time to act before the first Heavy Strike.
        foe.hp=foe.maxHp=foe.maxHp-2*(5-lv);
        foe.str-=5-lv;
        foe.attackGain=10;
      }
      return foe;
    });
  }
  function reward(r,outcome,foes,random=Math.random){
    if(outcome!=="won"||!foes.length)return;
    // Street opponents share a level, up to 85 for a level 100 party.
    const levelBonus=250*Math.max(0,foes[0].lv-5);
    const yen=Math.min(Realms.MAX_YEN-r.yen,50000,10000*foes.length+levelBonus);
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
  function resale(name,p){
    let value=Barter.sell(p,items[name].value);
    for(const shop of Object.values(shops))if(shop.has(name))value=Math.min(value,Math.max(1,Barter.buy(p,shop.get(name).price)-1));
    return value;
  }
  function sell(r,name,p){
    if(!Object.hasOwn(items,name)||!r.streetItems?.[name]||r.yen+resale(name,p)>Realms.MAX_YEN)return false;
    const paid=resale(name,p);
    r.yen+=paid;
    Barter.earn(p,1,paid);
    if(!--r.streetItems[name])delete r.streetItems[name];
    if(r.gear===name&&!r.streetItems[name])delete r.gear;
    if(r.weapon===name&&!r.streetItems[name])delete r.weapon;
    return true;
  }
  return {meal,eat,dineIn,useOutside,grace,safeTile,routes,shops,buy,restore,step,opponents,reward,items,describe,usable,use,equip,resale,sell};
})();
