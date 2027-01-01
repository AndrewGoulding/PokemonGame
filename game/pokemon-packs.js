// Collect by printing ID so foil and non-foil editions remain separate.
window.PokemonPacks=(()=>{
  "use strict";
  const price=p=>Barter.buy(p,1000);
  const unlocked=p=>CeladonBusinesses.active(p,CeladonBusinesses.store,
    CeladonBusinesses.store.upgrades.findIndex(u=>u.id==="cards"));

  function open(set,rng){
    const cards=[];
    function pull(rarity,n){
      const pool=set.cards.filter(c=>c.rarity===rarity);
      for(let i=0;i<n;i++)cards.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
    }
    // Base has two additional basic Energy slots. Double Colorless stays uncommon.
    const base=set.id==="base1";
    if(base)pull(undefined,2);
    pull("Common",base?5:7);
    pull("Uncommon",3);
    pull(rng()<1/3?"Rare Holo":"Rare",1);
    return cards;
  }

  function buy(p,id,n,rng=Math.random){
    const set=PokemonTCG.find(s=>s.id===id);
    if(!set||!unlocked(p)||!Number.isInteger(n)||n<1||n>99)return null;
    const cost=price(p)*n;
    if(p.money<cost)return null;
    const counts={},owned=p.flags.pokemonCards||{};
    for(let i=0;i<n;i++){
      for(const card of open(set,rng))counts[card.id]=(counts[card.id]||0)+1;
    }
    const cards=set.cards.filter(c=>counts[c.id]);
    const fresh=cards.filter(c=>!owned[c.id]).length;
    Player.addMoney(p,-cost);
    for(const c of cards)owned[c.id]=(owned[c.id]||0)+counts[c.id];
    p.flags.pokemonCards=owned;
    Barter.earn(p,n,cost);
    return {set,cards,counts,fresh,n};
  }
  return {price,unlocked,buy};
})();
