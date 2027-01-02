// Each property keeps its own step remainder and uncollected earnings.
window.CeladonBusinesses=(()=>{
  "use strict";
  const store={
    flag:"celadonStore",name:"Dept. Store",requiredLevel:30,price:200000,income:5000,
    upgrades:[
      {label:"Basic TMs",floor:"2F",cost:25000,extra:750,counter:"ClerkTMs",
        items:["tm17","tm40","tm43","tm54","tm72","tm78"]},
      {label:"Evolution stones",floor:"4F",cost:40000,extra:1000,counter:"Clerk",
        items:["moon-stone","sun-stone","shiny-stone","dusk-stone","dawn-stone","ice-stone"]},
      {label:"Vitamins",floor:"5F",cost:55000,extra:1250,counter:"ClerkVitamins"},
      {label:"Special Balls",floor:"2F",cost:70000,extra:1500,counter:"ClerkItems",
        items:["ultra-ball","timer-ball","quick-ball","dusk-ball","repeat-ball","net-ball","nest-ball",
          "dive-ball","heal-ball","luxury-ball","premier-ball"]},
      {label:"Advanced TMs",floor:"2F",cost:90000,extra:2000,counter:"ClerkTMs",
        items:["tm95","tm90","tm70","tm97","tm13","tm24","tm35","tm30"]},
      {label:"Exp. Candies",floor:"5F",cost:120000,extra:2500,counter:"ClerkVitamins",
        items:["exp-candy-xs","exp-candy-s","exp-candy-m","exp-candy-l","exp-candy-xl"]},
      {id:"cards",label:"Pokémon Cards",floor:"2F",cost:150000,extra:3000}
    ]
  };
  const corner={
    flag:"celadonGameCorner",name:"Game Corner",requiredLevel:20,price:150000,income:3750,
    upgrades:[
      {id:"mahjong",label:"Mahjong",cost:50000,extra:1250,area:[15,4,4,4]},
      {id:"poker",label:"Poker",cost:80000,extra:2000,area:[1,4,7,3]},
      {id:"blackjack",label:"Blackjack",cost:60000,extra:1500,area:[9,4,5,3]},
      {id:"roulette",label:"Roulette",cost:70000,extra:1750,area:[3,9,4,1]}
    ]
  };
  const hotel={
    flag:"celadonHotel",name:"Celadon Hotel",location:"Celadon Hotel front desk",requiredLevel:40,price:350000,income:6000,
    upgrades:[
      {id:"rooms",label:"Renovated rooms",cost:45000,extra:1500},
      {id:"floors",label:"Extra floors",cost:90000,extra:3000},
      {id:"staff",label:"Housekeeping",cost:50000,extra:1500},
      {id:"pool",label:"Swimming pool",cost:65000,extra:2000},
      {id:"penthouse",label:"Penthouse",cost:110000,extra:3500},
      {id:"guests",label:"Celebrity guests",cost:85000,extra:2500}
    ]
  };
  const fossils=["helix-fossil","dome-fossil","old-amber","root-fossil","claw-fossil","skull-fossil","armor-fossil"];
  const museum={
    flag:"pewterMuseum",name:"Pewter Museum",location:"Pewter Museum ticket counter",requiredLevel:50,price:500000,income:5000,
    upgrades:[
      {id:"exhibits",label:"More exhibits",cost:75000,extra:2000},
      {id:"archaeologists",label:"Archaeologists",cost:100000,extra:2500},
      {id:"expeditions",label:"Expeditions",cost:200000,extra:5000}
    ]
  };
  const anne={
    flag:"ssAnneBusiness",name:"S.S. Anne",location:"Vermilion pier or ship lobby",requiredLevel:80,price:2500000,income:20000,
    upgrades:[
      {id:"renovations",label:"Renovations",cost:200000,extra:4000},
      {id:"suites",label:"Luxury suites",cost:300000,extra:6000},
      {id:"trainers",label:"Guest trainers",cost:250000,extra:5000},
      {id:"casino",label:"Casino",cost:350000,extra:7000},
      {id:"tournament",label:"Battle tournament",cost:400000,extra:8000},
      {id:"routes",label:"Overseas routes",cost:500000,extra:10000}
    ]
  };
  const silph={
    flag:"silphBusiness",name:"Silph Co.",location:"Silph Co. 1F reception",requiredLevel:90,price:5000000,income:35000,
    upgrades:[
      {id:"balls",label:"Ball factory",cost:400000,extra:8000,item:"quick-ball"},
      {id:"medicine",label:"Medicine",cost:450000,extra:9000,item:"full-restore"},
      {id:"evolution",label:"Evolution research",cost:500000,extra:10000,item:"moon-stone"},
      {id:"machines",label:"Advanced TMs",cost:550000,extra:11000,item:"tm24"},
      {id:"prototype",label:"Prototype tech",cost:650000,extra:12000,item:"pp-up"},
      {id:"distribution",label:"Distribution",cost:750000,extra:15000}
    ]
  };
  const properties=[store,corner,hotel,museum,anne,silph];
  function donate(p,id){
    const s=p.flags.pewterMuseum,i=fossils.indexOf(id);
    if(!s||i<0||(s.exhibitsMask&(1<<i))||!Player.itemCount(p,id))return false;
    Player.removeItem(p,id,1);
    s.exhibitsMask|=1<<i;
    return true;
  }
  function portfolio(p){
    const rows=[],r=p.flags.celadonRestaurant,R=CeladonRestaurant;
    if(r){
      const ids=Object.keys(R.upgrades);
      rows.push({name:"Restaurant",location:"Celadon Restaurant chef",s:r,rate:R.rate(r,p),
        count:ids.reduce((n,id)=>n+(r[id]||0),0),total:ids.reduce((n,id)=>n+R.upgrades[id].cost.length,0)});
    }
    for(const b of properties){
      const s=state(p,b);
      if(s)rows.push({name:b.name,location:b.location||(b===store?"Celadon Dept. Store 1F":"Celadon Game Corner desk"),
        s,rate:rate(p,b),count:b.upgrades.filter((u,i)=>active(p,b,i)).length,total:b.upgrades.length});
    }
    return rows;
  }
  const wings=["health-wing","muscle-wing","resist-wing","genius-wing","clever-wing","swift-wing"];
  const steps=CeladonRestaurant.stepsPerPayout;
  const state=(p,b)=>p.flags[b.flag];
  const active=(p,b,i)=>b===store?i<(state(p,b)?.tier||0):!!state(p,b)?.[b.upgrades[i].id];
  function rate(p,b){
    const income=b.upgrades.reduce((sum,u,i)=>sum+(active(p,b,i)?u.extra:0),b.income);
    const exhibits=b===museum?fossils.filter((_,i)=>state(p,b)?.exhibitsMask&(1<<i)).length:0;
    return Barter.profit(p,income+500*exhibits);
  }
  function buy(p,b){
    if(!p.flags.gameClear||Barter.level(p)<b.requiredLevel||state(p,b)||p.money<b.price)return false;
    Player.addMoney(p,-b.price);
    p.flags[b.flag]={steps:0,pending:0,profits:0,tier:0};
    return true;
  }
  function invest(p,b,i){
    const s=state(p,b),u=b.upgrades[i];
    if(!s||!u||active(p,b,i)||p.money<u.cost||(b===store&&s.tier!==i))return false;
    Player.addMoney(p,-u.cost);
    if(b===store)s.tier++;
    else s[u.id]=true;
    return true;
  }
  function step(p){
    for(const b of properties){
      const s=state(p,b);
      if(s&&++s.steps>=steps){
        s.steps-=steps;
        s.pending+=rate(p,b);
        s.cycles=(s.cycles||0)+1;
        if(b===museum&&s.expeditions){
          s.digSteps=(s.digSteps||0)+1;
          if(s.digSteps>=(s.archaeologists?3:5)){
            s.digSteps=0;
            // Queue one digit per find so a full Bag never rerolls a fossil.
            s.finds=(s.finds||"")+Math.floor(Math.random()*fossils.length);
          }
        }
        if(b===silph&&b.upgrades.some(u=>u.item&&s[u.id]))s.samples=(s.samples||0)+(s.distribution?2:1);
      }
    }
  }
  function collect(p,b){return Barter.collect(p,state(p,b));}
  function stock(p,person){
    const counter=person.script.split("_EventScript_")[1];
    const list=counter==="ClerkVitamins"?wings.slice():person.mart.slice();
    for(const u of store.upgrades.slice(0,state(p,store)?.tier||0)){
      if(u.counter===counter)list.push(...(u.items||person.mart));
    }
    return list;
  }

  // Rebuild from the original room so switching saves also removes tables.
  const room="CeladonCity_GameCorner_CardRoom";
  let original;
  function syncRoom(p){
    const maps=window.WORLD_MAPS;
    if(!maps?.[room])return;
    original ||= maps[room];
    const open=state(p,corner)||{};
    const layout=corner.upgrades.filter(u=>open[u.id]).map(u=>u.id).join(",");
    if(maps[room].layout===layout)return;
    const m={...original,layout,collision:original.collision.slice(),signs:[],
      people:original.people.filter(n=>n.script==="Game_EventScript_PokerDealer"?open.poker:open.blackjack)};
    for(const u of corner.upgrades){
      const [x,y,w,h]=u.area;
      if(u.id==="roulette"){
        if(open.roulette)for(let i=x;i<x+w;i++){
          m.collision[y*m.width+i]=1;
          m.signs.push({x:i,y,script:"Game_EventScript_RouletteTable"});
        }
        continue;
      }
      for(const s of original.signs){
        if(s.x<x||s.x>=x+w||s.y<y||s.y>=y+h)continue;
        if(open[u.id])m.signs.push(s);
        else m.collision[s.y*m.width+s.x]=0;
      }
    }
    maps[room]=m;
  }
  return {store,corner,hotel,museum,anne,silph,properties,portfolio,donate,fossils,buy,invest,collect,steps,step,rate,state,active,stock,room,syncRoom};
})();
