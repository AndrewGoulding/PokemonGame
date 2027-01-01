// The original Kame Game menus and Trunk inventory, backed by the realm wallet.
window.KameScreen = (() => {
  "use strict";
  const {completion, packPrice, PACK_CARDS, SELL_DP, rarityRank, rarityOf, duelistLevel, packsSold} = KameGame;
  async function shop(player) {
    const y=player.realms, startXP=Barter.xp(player), startLevel=Barter.level(player);
    DuelClub.prepare(y);
    const setup=()=>CardShop.setup({money:()=>y.dp,sets:YUGIOH_SETS});
    setup();
    const keeper=Realms.clerkOnDuty(player.flags) ? "Clerk" : "Grandpa";
    if (!y.gotPackTokens && Realms.clerkOnDuty(player.flags)) {
      await CardShop.say("Clerk: Solomon left you these 10 Pack Tokens. Pick out some packs!");
      KameGame.welcome(y);
    } else if (!y.gotPackTokens) {
      // (the first time: 10 Pack Tokens, a booster pack of your choice each, to build your first deck from)
      await CardShop.say(["Grandpa: Welcome to the Kame Game\nshop! I'm Solomon Muto, Yugi's\ngrandpa.", "So you want to be a duelist? Then\nyou'll need a deck of your own!",
        "Here, take these: 10 Pack Tokens.\nTrade them in for any booster packs\nyou like, one pack a token.", player.name + " got 10 Pack Tokens!",
        "Open your packs from your Trunk's\nInventory, then build a deck of 40\ncards or more. Good luck!",
        "Duel, and your Duelist Level will\nrise. The higher it is, the more\npacks I'll have for you!"]);
      KameGame.welcome(y);
    } else await CardShop.say([keeper+": Welcome back to the Kame\nGame shop!"]);
    for (;;) {
      const options = ["Buy", "Sell"];
      const i = await CardShop.choose(keeper+": What'll it be?", options);
      if (i < 0) break;
      if (i===0) {
        const payment = await CardShop.choose("Pay per booster pack with?", [
          "DP (own " + y.dp + ")", "1 Pack Token (own " + (y.packTokens || 0) + ")"
        ]);
        if (payment < 0) continue;
        const tokens = payment === 1;
        await CardShop.picker({
          sets:YUGIOH_SETS, order:packsSold(y), money:()=>tokens?(y.packTokens || 0):y.dp,
          price:key=>packPrice(key,tokens,player), perPack:PACK_CARDS, tokens, comp:key=>completion(y,key), trunk:()=>y.trunk,
          buy:basket=>{
            if(!KameGame.buy(y,basket,tokens,player)) return {error:tokens?"Not enough Pack Tokens.":"Not enough DP."};
            const n=basket.reduce((sum,b)=>sum+b.n,0);
            return {message:keeper+": Here "+(n===1?"is your pack":"are your "+n+" packs")+"!\nOpen "+(n===1?"it":"them")+" from your Trunk's\nInventory."};
          }
        });
        setup();
      } else {
        await sellMenu(y,setup,player);
      }
    }
    const gained=Barter.xp(player)-startXP, level=Barter.level(player);
    if(gained>0){
      const status=level>startLevel?"Level up! Lv. "+startLevel+" to "+level:"Still at Lv. "+level+".";
      await CardShop.say("Earned "+gained+" Barter XP!\n"+status);
    }
    await CardShop.say(keeper+": Come again! And may the\nheart of the cards guide you!");
  }
  async function sellMenu(y,setup,player) {
    for (;;) {
      const choice=await CardShop.choose("What would you like to sell?", [
        "Sell cards", "Automatically sell extras", "Sell booster packs"
      ]);
      if (choice<0) return;
      if (choice===0) {
        CardShop.close();
        await TrunkScreen.open({ cards:YUGIOH_CARDS, trunk:y.trunk, deck:y.decks[y.deckSlot],
          mode:"sell", title:"Sell cards", rightTitle:"Price (DP)", rarityValues:()=>Object.fromEntries(Object.entries(SELL_DP).map(([k,v])=>[k,Barter.sell(player,v)])),
          action:no=>{
            const most=KameGame.available(y,no), price=Barter.sell(player,SELL_DP[rarityOf(no)]);
            if (!most) return {error:"All copies are in saved decks."};
            return {most, many:n=>"Sell for "+n*price+" DP?",
              ask:"Sell "+YUGIOH_CARDS.cards[no][0]+"?\nYou'll get "+price+" DP.",
              run:(n=1)=>{
                const dp=KameGame.sell(y,no,n,player);
                return dp ? "You got "+dp+" DP!" : "Not enough room for more DP.";
              }};
          }});
        setup();
      } else if (choice===1) {
        const sale=KameGame.sellExtras(y,player);
        await CardShop.say(!sale ? "Not enough room for more DP." : !sale.total ? "You have no extra copies." :
          "Sold "+sale.total+" extra "+(sale.total===1?"card":"cards")+" for "+sale.dp+" DP!");
      } else {
        await sellPacks(y,player);
      }
    }
  }
  async function sellPacks(y,player) {
    for (;;) {
      const owned=KameGame.PACK_SETS.filter(key=>y.packs?.[key]>0);
      if (!owned.length) {
        await CardShop.say("You have no unopened packs.");
        return;
      }
      const i=await CardShop.choose("Unopened packs",owned.map(key=>
        YUGIOH_SETS[key].name+"  x"+y.packs[key]));
      if (i<0) return;
      const key=owned[i], price=KameGame.packSellPrice(key,player);
      const n=await CardShop.quantity(y.packs[key],amount=>[
        YUGIOH_SETS[key].name+"  "+price+" DP each",
        "Sell "+amount+" of "+y.packs[key]+" for "+amount*price+" DP?"
      ]);
      if (!n) continue;
      const dp=KameGame.sellPacks(y,key,n,player);
      await CardShop.say(dp ? "Sold "+n+" "+(n===1?"pack":"packs")+" for "+dp+" DP!" : "Not enough room for more DP.");
      if (!owned.some(k=>y.packs[k])) return;
    }
  }
  async function trunk(y, kingdom) {
    DuelClub.prepare(y);
    const S = window.YUGIOH_SETS;
    const unlocked=new Set(packsSold(y));
    let opening=false;
    await TrunkScreen.open({ cards: window.YUGIOH_CARDS, trunk: y.trunk, decks: y.decks, slot: y.deckSlot, selectDeck: (i) => { y.deckSlot = i; },
      inventory: () => [(() => { const L = duelistLevel(y); return { label: "Duelist Level " + L.lv, count: L.lv===99 ? "MAX" : L.into + "/" + L.next + " EXP" }; })()]
        .concat(kingdom ? [{label:"Star Chips", count:kingdom.chips + "/" + Realms.kingdom.goal}] : [])
        .concat(KameGame.PACK_SETS.filter(k=>y.packs?.[k]||unlocked.has(k)).map(k => ({ label: S[k].name + " Pack", count: y.packs?.[k] || 0, pack: k })))
        .concat([{label:"Duel Points", count:y.dp}, {label:"Pack Tokens", count:y.packTokens||0}]),
      openPack: async (key, n) => {
        if(opening)return;
        opening=true;
        try {
          const all=KameGame.open(y,key,n);
          if(!all.length)return;
          const totals=new Map();
          for(const c of all){
            if(!totals.has(c.no))totals.set(c.no,{...c,count:0});
            totals.get(c.no).count++;
          }
          const list=[...totals.values()].sort((a,b)=>rarityRank(a.no)-rarityRank(b.no)||a.no-b.no);
          CardShop.setup({money:()=>y.dp,sets:S});
          // The inventory has already been updated. A failed animation
          // must still lead to the summary without opening the packs twice.
          try { await CardShop.opening(key,all,n); }
          catch(error){console.warn("Booster animation interrupted",error);}
          await CardShop.results({sets:S,title:S[key].name+(n>1?" x"+n:""),cards:list,comp:completion(y,key),packKey:key});
        } finally {
          opening=false;
          CardShop.close();
        }
      } });
  }
  return {shop,trunk};
})();
