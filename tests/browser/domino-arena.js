"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelTournament:true,duelFinalsSeen:true});
    DuelClub.prepare(p.realms);
    Object.assign(p.realms,{dp:10000,exp:0,packTokens:0});
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);p.realms.decks[0].main=deck;
  },{map:"SC_Reception",x:14,y:7,facing:"up"},{out:"/tmp/arena-play"});
  async function until(fn){
    for(let i=0;i<30;i++){
      if(await s.eval(fn))return;
      await s.press("z",100);await s.wait(100);
    }
    throw Error(JSON.stringify([await s.text(),s.errors.filter(x=>!x.includes("404"))]).slice(-600));
  }
  const menu=()=>s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:5000});
  const choose=async i=>{await menu();await s.wait(150);while(i-->0)await s.press("ArrowDown");await s.press("z");};
  const idle=async()=>{await until(()=>Overworld.idle());await s.wait(450);};
  const talk=async()=>{await until(()=>GbaMenus.showing==="multichoice");};
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      window.matches=[];
      DuelScreen.open=async({foe,deck})=>{matches.push([foe.name,DuelClub.mainCount(foe.deck),DuelClub.mainCount(deck)]);return {winner:0};};
      CardShop.results=async()=>{};
    });
    await s.shot("desk");await s.press("z");await menu();await s.shot("locked");
    await choose(1);await choose(0);await idle();assert.equal(await s.eval(()=>matches.length),0);
    await s.eval(()=>{Game.player.flags.duelFaced=["mako","bakura","mai"];});
    await talk();await choose(1);await choose(0);
    await until(()=>GbaMenus.showing==="yesno");await s.press("z");
    for(let i=0;i<3;i++){await until(()=>GbaMenus.showing==="multichoice");await choose(0);}
    await idle();
    assert.equal(await s.eval(()=>Game.player.flags.duelArenaTitles),1);
    assert.equal(await s.eval(()=>new Set(matches.map(m=>m[0])).size),3);
    const balance=()=>s.eval(()=>{const {dp,exp,packTokens}=Game.player.realms;return [dp,exp,packTokens];});
    assert.deepEqual(await balance(),[17000,400,3]);
    async function editDeck(){
      assert.deepEqual(await s.eval(()=>Game.player.flags.duelLimited.deck.main),[]);
      // Simulate taking the first 40 eligible cards in the manual editor.
      await s.eval(()=>{
        const open=TrunkScreen.open;
        TrunkScreen.open=async({deck,limited})=>{
          TrunkScreen.open=open;
          const used={};
          for(const n of limited.pools[0]){
            if(!DuelClub.mainCount([n]) || used[n]>=3)continue;
            used[n]=(used[n]||0)+1;
            deck.main.push(n);
            if(deck.main.length===40)break;
          }
        };
      });
      await choose(0);
      await menu();
      assert.equal(await s.eval(()=>DuelClub.mainCount(Game.player.flags.duelLimited.deck.main)),40);
    }
    for(const mode of ["Sealed","Draft"]){
      const before=await s.eval(()=>Game.player.realms.trunk);
      await talk();await choose(0);await choose(mode==="Draft"?1:2);await choose(mode==="Draft"?1:0);await choose(0);
      await until(()=>GbaMenus.showing==="yesno");await s.press("z");
      if(mode==="Draft"){
        await s.wait(500);await s.shot("pick");
        const keys=async(...list)=>{for(const k of list)await s.press(k);};
        await keys("ArrowRight","z","ArrowLeft"); // Empty picks cannot draft a card.
        await keys("x","z","ArrowRight","ArrowRight","z"); // Sort by attack.
        await keys("x","ArrowDown","z","ArrowRight","ArrowLeft","z"); // Filter and return to All.
        await keys("x","ArrowDown","ArrowDown","z"); // Grid.
        await keys("x","ArrowDown","ArrowDown","ArrowDown","z","x"); // Details.
        await keys("x","x"); // Cancel options.
        assert.equal(await s.eval(()=>Game.player.flags.duelLimited.pools[0].length),0);
        assert(!await s.eval(()=>GbaMenus.showing==="yesno"));
        await keys("z");
        assert.deepEqual(await s.eval(()=>Game.player.flags.duelLimited.pickView),{sort:2,filter:0,grid:true});
        const beforeReview=await s.eval(()=>Game.player.flags.duelLimited);
        await s.shot("visible-picks"); // The pick appears before switching columns.
        await keys("x","ArrowDown","ArrowDown","z"); // Return to list view.
        await keys("ArrowDown","ArrowRight"); // Second pack card, then focus picks.
        await keys("z","x","s","ArrowLeft","z","a","ArrowRight","z","x");
        assert.deepEqual(await s.eval(()=>Game.player.flags.duelLimited),beforeReview);
        const expected=await s.eval(()=>ArenaDraft.choices(Game.player.flags.duelLimited)
          .sort((a,b)=>YUGIOH_CARDS.cards[b][6]-YUGIOH_CARDS.cards[a][6]||a-b)[1]);
        await keys("z");
        assert.equal(await s.eval(()=>Game.player.flags.duelLimited.pools[0][1]),expected);
        // Picks stay alphabetical while the pack stays sorted by attack.
        const view=()=>s.eval(()=>Game.player.flags.duelLimited.pickView);
        assert.deepEqual(await view(),{sort:2,picksSort:1,filter:0,grid:false});
        await s.shot("sorted-picks");
        await keys("ArrowRight","s","z","ArrowLeft"); // Reconfirm the saved right sort.
        await keys("x","ArrowUp","z");
        await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:5000});
        await keys("x");
        assert.equal(await s.eval(()=>Game.player.flags.duelLimited.pools[0].length),2);
        assert.equal((await view()).picksSort,1);
        for(let i=0;i<80 && !await s.eval(()=>Game.player.flags.duelLimited.deck);i++)await s.press("z",75);
      }
      await menu();
      if(mode==="Draft")assert.equal(await s.eval(()=>Game.player.flags.duelLimited.pickView.picksSort),1);
      const pool=await s.eval(()=>Game.player.flags.duelLimited.pools[0]);
      assert(pool.length>=40);
      await editDeck();
      for(const no of pool)before[no]=(before[no]||0)+1;
      assert.deepEqual(await s.eval(()=>Game.player.realms.trunk),before);
      await choose(0);await until(()=>GbaMenus.showing==="multichoice");await choose(0);await idle();
      assert.deepEqual(await s.eval(()=>Game.player.realms.trunk),before);
      assert.deepEqual(await s.eval(()=>matches.at(-1)),[mode+" rival",40,40]);
      assert(!await s.eval(()=>Game.player.flags.duelLimited));
      assert.deepEqual(await balance(),mode==="Sealed"?[20000,600,4]:[24000,900,5]);
    }
    await s.eval(()=>{
      const r=Game.player.realms,d=r.decks[r.deckSlot];
      const spare=ARENA_PACKS.LOB.c.find(n=>!d.main.includes(n) && DuelClub.mainCount([n]));
      DuelClub.gain(r,[spare]);
      d.side=[spare];
      window.registered=JSON.stringify(d);
      window.swaps=[];
      TrunkScreen.open=async({deck,trunk})=>{
        if(trunk[spare]!==1 || Object.values(trunk).reduce((a,b)=>a+b)!==41)throw Error("Outside match pool");
        [deck.main[0],deck.side[0]]=[deck.side[0],deck.main[0]];
      };
      window.games=[1,0,0];
      const play=DuelScreen.open;
      DuelScreen.open=async opts=>{swaps.push(opts.deck.includes(spare));await play(opts);return {winner:games.shift()??0};};
    });
    await talk();await choose(0);await choose(0);
    await until(()=>GbaMenus.showing==="yesno");await s.press("z");
    await until(()=>GbaMenus.showing==="multichoice");await choose(1);
    for(let i=0;i<2;i++){await until(()=>GbaMenus.showing==="multichoice");await choose(0);}
    await idle();
    assert.equal(await s.eval(()=>matches.length),10);
    assert.equal(await s.eval(()=>new Set(matches.slice(-3).map(m=>m[0])).size),1);
    assert.deepEqual(await s.eval(()=>swaps),[false,true,true]);
    assert(await s.eval(()=>JSON.stringify(Game.player.realms.decks[0])===registered));
    await talk();await choose(1);await choose(2);await choose(1);await choose(0);
    await until(()=>GbaMenus.showing==="yesno");await s.press("z");
    for(const length of [7,3,1]){
      await until(()=>GbaMenus.showing==="multichoice");
      assert.equal(await s.eval(()=>Game.player.flags.duelLimited.field.length),length);
      if(length===7)await editDeck();
      await choose(0);
    }
    await idle();
    assert.equal(await s.eval(()=>Game.player.flags.duelArenaTitles),2);
    assert.equal(await s.eval(()=>matches.length),13);
    assert(await s.eval(()=>matches.slice(-3).every(m=>m[0].startsWith("Duelist "))));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){await s.shot("failure");console.error(s.errors.filter(e=>!e.includes("404")),e);process.exitCode=1;}
  finally{await s.close();}
})();
