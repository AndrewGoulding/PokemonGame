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
  const wings=["health-wing","muscle-wing","resist-wing","genius-wing","clever-wing","swift-wing"];
  const steps=CeladonRestaurant.stepsPerPayout;
  const state=(p,b)=>p.flags[b.flag];
  const active=(p,b,i)=>b===store?i<(state(p,b)?.tier||0):!!state(p,b)?.[b.upgrades[i].id];
  const rate=(p,b)=>Barter.profit(p,b.upgrades.reduce((sum,u,i)=>sum+(active(p,b,i)?u.extra:0),b.income));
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
    for(const b of [store,corner]){
      const s=state(p,b);
      if(s&&++s.steps>=steps){
        s.steps-=steps;
        s.pending+=rate(p,b);
      }
    }
  }
  function collect(p,b){
    const s=state(p,b),before=p.money;
    if(!s?.pending)return 0;
    Player.addMoney(p,s.pending);
    const paid=p.money-before;
    s.pending-=paid;
    s.profits+=paid;
    return paid;
  }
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
  return {store,corner,buy,invest,collect,steps,step,rate,state,active,stock,room,syncRoom};
})();
