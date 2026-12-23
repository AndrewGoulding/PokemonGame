// The original Kame Game menus and Trunk inventory, backed by the realm wallet.
window.KameScreen = (() => {
  "use strict";
  const {PRICE, PACK_SETS, PACK_CARDS, TOKEN_UP, TOKENS_PER_CARD, RARITY_NAME,
    TOKEN_PACK, nextRarity, rarityRank, rarityOf, packOf, duelistLevel, packsSold} = KameGame;
  function completion(y,key) {
    const set = window.YUGIOH_SETS[key], DM = window.DuelMonsters;
    const all = ["common", "rare", "super", "ultra", "secret"].reduce((a, k) => a.concat(set[k]), []).map((n) => DM.numberOf(n)).filter(Boolean);
    return all.length ? Math.floor(100 * all.filter((no) => y.trunk[no] > 0).length / all.length) : 0;
  }
  async function exchange(y, pack) {
    const rates = pack ? TOKEN_PACK : TOKEN_UP, sources = Object.keys(rates);
    for (;;) {
      const i = await CardShop.choose(pack ? "For one Pack Token" : "Upgrade which tokens?",
        sources.map(r => rates[r] + " " + RARITY_NAME[r] + " (own " + (y.tokens[r] || 0) + ")"));
      if (i < 0) return;
      const r = sources[i], cost = rates[r], source = RARITY_NAME[r];
      const target = pack ? "Pack" : RARITY_NAME[nextRarity(r)];
      const max = Math.floor((y.tokens[r] || 0) / cost);
      if (!max) {
        await CardShop.say("You need " + cost + " " + source + "\nfor one " + target + " Token.");
        continue;
      }
      const n = await CardShop.quantity(max, n => [
        "Trade " + n * cost + " " + source + (n * cost === 1 ? " Token" : " Tokens"),
        "for " + n + " " + target + " Token" + (n === 1 ? "?" : "s?")
      ]);
      if (!n) continue;
      if (KameGame.exchangeTokens(y, r, n, pack))
        await CardShop.say("You got " + n + " " + target + " Token" + (n === 1 ? "!" : "s!"));
      else await CardShop.say("Couldn't complete the trade.");
    }
  }
  async function dismantleExtras(y) {
    const {total,earned}=KameGame.dismantleExtras(y);
    if (!total) return CardShop.say("You have no cards with more\nthan three copies.");
    const summary=Object.entries(earned).map(([r,n])=>n+" "+RARITY_NAME[r]);
    await CardShop.say("Keep three copies of each card.\nTrade all extras for one token\neach, matching the card's rarity.");
    const answer=await CardShop.choose("Dismantle "+total+" extra "+(total===1?"copy?":"copies?"),["Cancel", "Dismantle extras"]);
    if (answer!==1) return;
    KameGame.dismantleExtras(y,true);
    const lines=[];
    for (let i=0;i<summary.length;i+=2) lines.push(summary.slice(i,i+2).join(", "));
    await CardShop.say("Tokens received\n"+lines.join("\n"));
  }
  async function shop(player) {
    const y=player.realms, C=YUGIOH_CARDS.cards;
    DuelClub.prepare(y);
    y.tokens ||= {};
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
      const options = ["Buy booster packs.", "Dismantle cards.", "Trade in tokens."];
      const i = await CardShop.choose(keeper+": What'll it be?", options);
      if (i < 0) break;
      if (i===0) {
        const payment = await CardShop.choose("Pay per booster pack with?", [
          PRICE + " DP (own " + y.dp + ")", "1 Pack Token (own " + (y.packTokens || 0) + ")"
        ]);
        if (payment < 0) continue;
        const tokens = payment === 1;
        await CardShop.picker({
          sets:YUGIOH_SETS, order:packsSold(y), money:()=>tokens?(y.packTokens || 0):y.dp,
          price:tokens?1:PRICE, perPack:PACK_CARDS, tokens, comp:key=>completion(y,key), trunk:()=>y.trunk,
          buy:basket=>{
            if(!KameGame.buy(y,basket,tokens)) return {error:tokens?"Not enough Pack Tokens.":"Not enough DP."};
            const n=basket.reduce((sum,b)=>sum+b.n,0);
            return {message:keeper+": Here "+(n===1?"is your pack":"are your "+n+" packs")+"!\nOpen "+(n===1?"it":"them")+" from your Trunk's\nInventory."};
          }
        });
        setup();
      } else if (i === 1) {
        const mode=await CardShop.choose("Dismantle cards", ["Choose individual cards", "Dismantle extras (keep 3)"]);
        if (mode<0) continue;
        if (mode===1) { await dismantleExtras(y); continue; }
        await CardShop.say(keeper+": Dismantle the cards you\ndon't need, and you'll get a token\nof the card's rarity for each.");
        await CardShop.say("(SELECT sorts your cards.)");
        CardShop.close();
        // (a card's copies in use: as many as the deck with the most of it has)
        const inDeck = (no) => Math.max(...y.decks.map((d) => d.main.filter((m) => m === no).length + d.side.filter((m) => m === no).length));
        await TrunkScreen.open({ cards: window.YUGIOH_CARDS, trunk: y.trunk, deck: y.decks[y.deckSlot], mode: "dismantle", title: "Dismantle", tokens: () => y.tokens,
          action: (no) => {
            const spare = (y.trunk[no] || 0) - inDeck(no), r = rarityOf(no);
            if (spare <= 0) return { error: "That card's in one of your decks.\nTake it out first to dismantle it." };
            const take = (n) => { y.trunk[no] -= n; if (!y.trunk[no]) delete y.trunk[no]; y.tokens[r] = (y.tokens[r] || 0) + n; };
            if (spare > 1) return { most: spare, many: () => "Dismantle how many?",
              run: (n) => { take(n); return "You got " + n + " " + RARITY_NAME[r] + " Token" + (n > 1 ? "s" : "") + "!"; } };
            return { ask: "Dismantle " + C[no][0] + "?\nYou'll get " + (r === "u" ? "an " : "a ") + RARITY_NAME[r] + " Token.",
              run: () => { take(1); return null; } };
          } });
      } else {
        const trade = await CardShop.choose("Trade your tokens for...", ["Cards.", "Higher rarity tokens.", "Pack Tokens."]);
        if (trade < 0) continue;
        if (trade > 0) { await exchange(y, trade === 2); continue; }
        await CardShop.say(keeper+": Bring me " + TOKENS_PER_CARD + " tokens of a\ncard's rarity, and the card's yours!");
        await CardShop.say("SELECT or S sorts cards. Choose\nRARITY for rarest cards first.");
        CardShop.close();
        // (only the cards of the packs your Duelist Level has opened)
        const opened = packsSold(y), tradeable = window.YUGIOH_CARDS.cards.map((c, no) => no).filter((no) => no && opened.includes(packOf(no)));
        await TrunkScreen.open({ cards: window.YUGIOH_CARDS, trunk: y.trunk, deck: y.decks[y.deckSlot], mode: "trade", title: "Trade", tokens: () => y.tokens, only: tradeable,
          action: (no) => {
            const r = rarityOf(no);
            if ((y.tokens[r] || 0) < TOKENS_PER_CARD) return { error: "You need " + TOKENS_PER_CARD + " " + RARITY_NAME[r] + " Tokens\nfor this card." };
            return { ask: "Trade " + TOKENS_PER_CARD + " " + RARITY_NAME[r] + " Tokens\nfor " + C[no][0] + "?",
              run: () => { y.tokens[r] -= TOKENS_PER_CARD; y.trunk[no] = (y.trunk[no] || 0) + 1; return null; } };
          } });
      }
    }
    await CardShop.say(keeper+": Come again! And may the\nheart of the cards guide you!");
  }
  async function trunk(y) {
    DuelClub.prepare(y);
    const S = window.YUGIOH_SETS;
    await TrunkScreen.open({ cards: window.YUGIOH_CARDS, trunk: y.trunk, decks: y.decks, slot: y.deckSlot, selectDeck: (i) => { y.deckSlot = i; },
      inventory: () => [(() => { const L = duelistLevel(y); return { label: "Duelist Level " + L.lv, count: L.lv===99 ? "MAX" : L.into + "/" + L.next + " EXP" }; })()]
        .concat(PACK_SETS.map((k) => ({ label: S[k].name + " Pack", count: y.packs?.[k] || 0, pack: k })))
        .concat([{label:"Duel Points", count:y.dp}, {label:"Pack Tokens", count:y.packTokens||0}])
        .concat(["c", "r", "s", "u", "x"].map((r) => ({ label: RARITY_NAME[r] + " Tokens", count: (y.tokens || {})[r] || 0, token: r }))),
      tokenCost: TOKEN_UP,
      tradeTokens: (r, n) => {
        const next = nextRarity(r);
        if (!KameGame.exchangeTokens(y, r, n)) return "Couldn't complete the trade.";
        return "You got " + n + " " + RARITY_NAME[next] + " Token" + (n > 1 ? "s" : "") + ".";
      },
      openPack: async (key, n) => {
        const all=KameGame.open(y,key,n), list=[];
        if(!all.length)return;
        CardShop.setup({money:()=>y.dp,sets:S});
        await CardShop.opening(key, all, n);
        for (const c of all) {
          const m = list.find((x) => x.no === c.no);
          if (m) m.count++; else list.push({ no: c.no, isNew: c.isNew, count: 1 });
        }
        list.sort((a, b) => rarityRank(a.no) - rarityRank(b.no) || a.no - b.no);
        await CardShop.results({ sets: S, title: S[key].name + (n > 1 ? " x" + n : ""), cards: list, comp: completion(y,key), packKey: key });
        CardShop.close();
      } });
  }
  return {shop,trunk};
})();
