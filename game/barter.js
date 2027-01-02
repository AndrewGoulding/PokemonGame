// One skill on the trainer save, shared by the realm wallets. Only settled
// purchases, sales and profit collections earn XP. Quotes and gifts never do.
window.Barter=(()=>{
  "use strict";
  // Keep earned XP on existing saves. Each step costs 8% more than the last.
  const LEVELS=[0];
  for(let i=0;i<99;i++)LEVELS.push(LEVELS[i]+Math.round(150*1.08**i));
  Object.freeze(LEVELS);
  const xp=p=>Math.max(0,Math.min(LEVELS[99],Math.floor(Number(p?.flags?.barterXp)||0)));
  const level=p=>{const value=xp(p);return LEVELS.filter(n=>n<=value).length;};
  const percent=p=>Math.floor(level(p)/5);
  const buy=(p,value)=>Math.ceil(value*(100-percent(p))/100);
  const sell=(p,value)=>Math.floor(value*(100+percent(p))/100);
  const profit=(p,value)=>Math.floor(value*(100+Math.floor(level(p)/2))/100);
  function award(p,amount){
    if(!p?.flags||!Number.isSafeInteger(amount)||amount<=0)return 0;
    const before=xp(p);
    p.flags.barterXp=Math.min(LEVELS[99],before+amount);
    return p.flags.barterXp-before;
  }
  // Exchange rates are reversible. Use the same value on either side and
  // limit each trade so a large wallet cannot max out the skill in one go.
  const exchange=(p,value)=>award(p,Math.min(10,Math.ceil(value/1000)));
  const service=(p,served)=>award(p,3*served);
  // Credit only money that fits in the wallet. Partial payments carry
  // their remainder forward so splitting a payment never changes total XP.
  function collect(p,s){
    if(!s?.pending)return 0;
    const before=p.money;
    Player.addMoney(p,s.pending);
    const paid=p.money-before;
    if(!paid)return 0;
    s.pending-=paid;
    s.profits=(s.profits||0)+paid;
    const credit=(s.xpRemainder||0)+paid;
    s.xpRemainder=credit%100;
    award(p,Math.floor(credit/100));
    return paid;
  }
  function earn(p,n,total){
    if(!p?.flags||!Number.isSafeInteger(n)||n<=0||!Number.isSafeInteger(total)||total<=0)return;
    // Two XP per item plus up to eight more for higher-value goods.
    // Round the bonus per copy before multiplying by the quantity.
    return award(p,n*(2+Math.min(8,Math.floor(total/n/500))));
  }
  // Existing regional sales can halve a price. Keep the shop's price
  // above its own buyback so repeated trades cannot generate cash or free XP.
  function martPrice(p,id,base){
    const offer=buy(p,Math.floor(base*UnovaFunfest.scale(p,"BARGAIN")));
    if(!percent(p)||Bag.isMachine(id)||Bag.isKeyItem(id))return offer;
    return Math.max(offer,Math.min(base,sell(p,Bag.sellPrice(id))+1));
  }
  function progress(p){
    const lv=level(p);
    return "Lv. "+lv+(lv===100?"  MAX":"");
  }
  const required=(p,n)=>"You need Barter Lv. "+n+" to buy this business. You're Lv. "+level(p)+". Buy or sell items to level up.";
  return {LEVELS,xp,level,percent,buy,sell,profit,collect,earn,exchange,service,required,progress,martPrice};
})();
