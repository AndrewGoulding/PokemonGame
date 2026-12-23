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
  function pay(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop)return;
    const periods=Math.floor((p.playTimeMs-shop.paidThrough)/interval);
    if(periods>0){
      shop.paidThrough+=periods*interval;
      const before=p.money;
      Player.addMoney(p,periods*income);
      shop.profits+=p.money-before;
    }
  }
  function open(){
    return {time:duration,tray:null,served:0,missed:0,streak:0,tips:0,
      tables:Array.from({length:6},(_,i)=>({dish:i%3,wait:i<3?18000+i*2000:-(i-2)*4000}))};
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
        t.dish=Math.floor(Math.random()*3);
        t.wait=12000+Math.ceil(s.time/10);
      }
    }
  }
  const nextTip=s=>400+100*Math.min(4,s.streak);
  function serve(s,index){
    if(!s.time||!Number.isInteger(index)||index<0||index>8)return;
    if(index>=6){
      s.tray=index-6;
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
  return {price,interval,income,buy,pay,open,advance,serve,nextTip};
})();
