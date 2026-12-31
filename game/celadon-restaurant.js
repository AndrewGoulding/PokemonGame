// The restaurant earns from the same clock as the trainer card, including
// partial pay periods across saves. No time before the purchase counts.
window.CeladonRestaurant=(()=>{
  "use strict";
  const price=100000, interval=600000, income=2500, duration=60000;
  function buy(p){
    if(!p.flags.gameClear||p.flags.celadonRestaurant||p.money<price)return false;
    Player.addMoney(p,-price);
    p.flags.celadonRestaurant={paidThrough:p.playTimeMs,profits:0,best:0};
    return true;
  }
  function accrue(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop)return;
    const periods=Math.floor((p.playTimeMs-shop.paidThrough)/interval);
    if(periods>0){
      shop.paidThrough+=periods*interval;
      shop.pending=(shop.pending||0)+periods*rate(shop);
    }
  }
  function collect(p){
    accrue(p);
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
    menu:{label:"New dish",cost:[15000,35000],extra:750,tip:100}
  };
  const bonus=(shop,key)=>Object.entries(upgrades).reduce((sum,[id,u])=>sum+(shop[id]||0)*u[key],0);
  const rate=shop=>income+bonus(shop,"extra");
  function invest(p,id){
    const shop=p.flags.celadonRestaurant;
    const cost=shop&&upgrades[id]?.cost?.[shop[id]||0];
    if(!cost||p.money<cost)return false;
    accrue(p);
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
    const count=p.flags.celadonRestaurant?.seating||0;
    if((maps.CeladonCity_Restaurant.expansion||0)===count)return;
    if(!count){maps.CeladonCity_Restaurant=original;return;}
    const width=original.width+count*strip;
    const room={...original,width,expansion:count,
      people:original.people.map(n=>({...n,x:n.x<aisle?n.x:n.x+strip*count}))};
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
    const cols=3+(shop.seating||0), foods=3+(shop.menu||0);
    return {cols,foods,tipBonus:bonus(shop,"tip"),time:duration,tray:null,served:0,missed:0,streak:0,tips:0,
      tables:Array.from({length:cols*2},(_,i)=>({dish:i%foods,wait:i<cols?18000+i*2000:-(i-cols+1)*4000}))};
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
        t.wait=12000+Math.ceil(s.time/10);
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
  return {price,interval,income,buy,accrue,collect,invest,upgrades,rate,syncMap,aisle,strip,open,advance,serve,nextTip};
})();
