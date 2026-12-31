// Only completed overworld steps after purchase count toward the next payout.
window.CeladonRestaurant=(()=>{
  "use strict";
  const price=100000, stepsPerPayout=1000, income=2500, duration=60000;
  function buy(p){
    if(!p.flags.gameClear||p.flags.celadonRestaurant||p.money<price)return false;
    Player.addMoney(p,-price);
    p.flags.celadonRestaurant={steps:0,pending:0,profits:0,best:0};
    return true;
  }
  // Carry old ten-minute saves forward once, including partial progress.
  function migrate(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop || shop.paidThrough==null)return;
    const elapsed=Math.max(0,p.playTimeMs-shop.paidThrough);
    const period=600000;
    shop.pending=(shop.pending||0)+Math.floor(elapsed/period)*rate(shop);
    shop.steps=Math.floor((elapsed%period)*stepsPerPayout/period);
    delete shop.paidThrough;
  }
  function step(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop)return;
    shop.steps=(shop.steps||0)+1;
    if(shop.steps>=stepsPerPayout){
      shop.steps-=stepsPerPayout;
      shop.pending=(shop.pending||0)+rate(shop);
    }
  }
  function collect(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop?.pending)return 0;
    const before=p.money;
    Player.addMoney(p,shop.pending);
    const amount=p.money-before;
    shop.pending-=amount;
    shop.profits+=amount;
    return amount;
  }
  const upgrades={
    seating:{label:"More seating",cost:[20000,45000],extra:1000,tip:100},
    menu:{label:"New dish",cost:[15000,35000],extra:750,tip:100},
    decor:{label:"Decor",cost:[15000,30000],extra:500,tip:100},
    staff:{label:"Waitress",cost:[30000,55000],extra:1000,tip:150}
  };
  const bonus=(shop,key)=>Object.entries(upgrades).reduce((sum,[id,u])=>sum+(shop[id]||0)*u[key],0);
  const rate=shop=>income+bonus(shop,"extra");
  function invest(p,id){
    const shop=p.flags.celadonRestaurant;
    const cost=shop&&upgrades[id]?.cost?.[shop[id]||0];
    if(!cost||p.money<cost)return false;
    Player.addMoney(p,-cost);
    shop[id]=(shop[id]||0)+1;
    return true;
  }

  // Insert a pair of tables in the aisle before the kitchen. The map renderer
  // uses the same strips for both layers, including the wall above the tables.
  const aisle=8, strip=5;
  let original;
  function syncMap(p){
    const maps=window.WORLD_MAPS;
    if(!maps?.CeladonCity_Restaurant)return;
    original ||= maps.CeladonCity_Restaurant;
    const shop=p.flags.celadonRestaurant;
    const count=shop?.seating||0, staff=shop?.staff||0;
    const current=maps.CeladonCity_Restaurant;
    if((current.expansion||0)===count && (current.staff||0)===staff)return;
    if(!count&&!staff){maps.CeladonCity_Restaurant=original;return;}
    const width=original.width+count*strip;
    const room={...original,width,expansion:count,staff,
      people:original.people.map(n=>({...n,x:n.x<aisle?n.x:n.x+strip*count}))};
    for(let i=0;i<staff;i++){
      // Keep the central aisle and the exit clear even before expanding.
      room.people.push({id:original.people.length+i,x:4,y:3+4*i,movement:"face_left",
        sprite:"bw2_waitress",width:32,height:32,frames:9,script:"CeladonRestaurant_Waitress",
        text:[i?"I’ll check on the lower tables. You can focus on the orders!":"I’ll keep the customers happy while you serve!"]});
    }
    for(const key of ["collision","elevation","behavior","encounter"]){
      room[key]=[];
      for(let y=0;y<original.height;y++){
        const row=original[key].slice(y*original.width,(y+1)*original.width);
        const start=y<2?3:0;
        for(let i=0;i<count;i++)row.splice(aisle,0,...row.slice(start,start+strip));
        room[key].push(...row);
      }
    }
    maps.CeladonCity_Restaurant=room;
  }
  function open(shop={}){
    // Seating expands the physical restaurant only. Every shift has six tables.
    const cols=3, foods=3+(shop.menu||0), patience=2000*(shop.staff||0);
    return {cols,foods,patience,tipBonus:bonus(shop,"tip"),time:duration,tray:null,served:0,missed:0,streak:0,tips:0,
      tables:Array.from({length:cols*2},(_,i)=>{
        const limit=18000+patience+i*2000;
        return {dish:i%foods,limit,wait:i<cols?limit:-(i-cols+1)*4000};
      })};
  }
  function miss(s,t){
    s.missed++;
    s.streak=0;
    t.wait=-3000;
  }
  function advance(s,ms){
    s.time=Math.max(0,s.time-ms);
    for(const t of s.tables){
      if(t.wait>0){
        t.wait-=ms;
        if(t.wait<=0)miss(s,t);
      }else if((t.wait+=ms)>=0){
        t.dish=Math.floor(Math.random()*s.foods);
        t.wait=t.limit=12000+s.patience+Math.ceil(s.time/10);
      }
    }
  }
  const nextTip=s=>400+s.tipBonus+100*Math.min(4,s.streak);
  function serve(s,index){
    if(!s.time||!Number.isInteger(index)||index<0||index>=s.tables.length+s.foods)return;
    if(index>=s.tables.length){
      s.tray=index-s.tables.length;
      return "Picked up";
    }
    const t=s.tables[index];
    if(t.wait<=0)return "Table empty";
    if(s.tray===null)return "Pick up food first";
    const correct=s.tray===t.dish;
    s.tray=null;
    if(!correct){
      miss(s,t);
      return "Wrong order!";
    }
    s.served++;
    const tip=nextTip(s);
    s.streak++;
    s.tips+=tip;
    t.wait=-4000;
    return "+"+tip;
  }
  return {price,stepsPerPayout,income,buy,migrate,step,collect,invest,upgrades,rate,syncMap,aisle,strip,open,advance,serve,nextTip};
})();
