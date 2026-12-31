// One skill on the trainer save, shared by the realm wallets. Only settled
// purchases and sales earn XP. Quotes, gifts and currency exchanges never do.
window.Barter=(()=>{
  "use strict";
  const xp=p=>Math.max(0,Math.min(Mining.LEVELS[99],Math.floor(Number(p?.flags?.barterXp)||0)));
  const level=p=>Mining.level(xp(p));
  const percent=p=>Math.floor(level(p)/5);
  const buy=(p,value)=>Math.ceil(value*(100-percent(p))/100);
  const sell=(p,value)=>Math.floor(value*(100+percent(p))/100);
  const profit=(p,value)=>Math.floor(value*(100+Math.floor(level(p)/2))/100);
  function earn(p,n,total){
    if(!p?.flags||!Number.isSafeInteger(n)||n<=0||!Number.isSafeInteger(total)||total<=0)return;
    // Two XP per item plus up to eight more for higher-value goods.
    p.flags.barterXp=Math.min(Mining.LEVELS[99],xp(p)+2*n+Math.min(8*n,Math.floor(total/500)));
  }
  // Existing regional sales can halve a price. Keep the shop's price
  // above its own buyback so repeated trades cannot generate cash or free XP.
  function martPrice(p,id,base){
    const offer=buy(p,Math.floor(base*UnovaFunfest.scale(p,"BARGAIN")));
    if(!percent(p)||Bag.isMachine(id)||Bag.isKeyItem(id))return offer;
    return Math.max(offer,Math.min(base,sell(p,Bag.sellPrice(id))+1));
  }
  function progress(p){
    const next=Mining.toNext(xp(p));
    return "Lv. "+level(p)+(next==null?"  MAX":"  "+next+" XP left");
  }
  const required=(p,n)=>"You need Barter Lv. "+n+" to buy this business. You're Lv. "+level(p)+". Buy or sell items to level up.";
  return {xp,level,percent,buy,sell,profit,earn,required,progress,martPrice};
})();
