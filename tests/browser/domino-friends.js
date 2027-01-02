"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    Object.assign(p.flags,{duelSolomonHome:true,duelSolomonSoulTaken:true,duelKingdomArrived:true,
      duelKingdom:{chips:6,wins:{weevil:true,mai:true,mako:true,phantom:true}}});
    DuelClub.prepare(p.realms);
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.deckSlot=2;
    p.realms.decks[2].main=deck;
  },{map:"DK_Ridge",x:5,y:7,facing:"up"},{out:"/tmp/domino-friends"});
  const until=async fn=>{
    for(let i=0;i<150;i++){
      if(await s.eval(fn))return;
      if(s.errors.some(e=>e.includes("Error:")))break;
      await s.press("z",110);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),GbaMenus.showing,document.body.innerText])));
  };
  const idle=()=>until(()=>Overworld.idle());
  const place=(map,x,y)=>s.eval(loc=>Overworld.teleport(loc),{map,x,y,facing:"up"});
  async function talk(pick){
    await s.press("z");
    if(pick!==undefined){
      await until(()=>GbaMenus.showing==="multichoice");
      for(let n=0;n<pick;n++)await s.press("ArrowDown");
      await s.press(pick<0?"x":"z");
    }
    await idle();
  }
  try{
    await s.boot();
    await s.eval(()=>{
      Screen.setCharDelay(1);
      DuelScreen.open=async({foe})=>{
        window.maxCopies=Math.max(...foe.deck.map(id=>foe.deck.filter(c=>c===id).length));
        window.rexHasRedEyes=foe.deck.includes(DuelMonsters.numberOf("Red-Eyes Black Dragon"));
        return {winner:0};
      };
      CardShop.results=async()=>{};
    });
    const run=(await s.player()).flags.duelKingdom;
    assert.equal(run.chips,6);
    assert(!run.story?.wager);
    await place("DK_Ridge",8,7);
    await s.shot("ridge");
    await s.press("z");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("because I trust you"));
    await s.shot("yugi-joey");
    await until(()=>document.querySelector("#textbox").textContent.replace(/\s+/g," ").includes("thousand-year plan"));
    await until(()=>GbaMenus.showing==="yesno");
    assert.deepEqual((await s.player()).flags.duelKingdom.story,{joeyWon:true});
    assert(!await s.eval(()=>Overworld.personPosition("rd_joey")));
    await s.press("x");await idle();
    assert.equal((await s.player()).flags.duelKingdom.chips,6);
    await s.press("z");await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:7000});
    await s.press("z");await idle();
    assert.equal((await s.player()).flags.duelKingdom.chips,7);
    assert.equal(await s.eval(()=>window.rexHasRedEyes),false);
    assert(await s.eval(()=>window.maxCopies<=3));
    await place("DK_Woods",9,7);
    await s.shot("camp");
    const chosen=await s.eval(()=>{
      const deck=Game.player.realms.decks[2].main;
      deck.unshift(DuelMonsters.numberOf("Monster Reborn"),DuelMonsters.numberOf("Mirror Force"));
      return YUGIOH_CARDS.cards[[...new Set(deck)].filter(id=>DuelMonsters.card.isMonster(id))[2]][0];
    });
    await talk(-1);
    assert(!(await s.player()).flags.duelKingdom.story.card);
    await talk(2);
    assert.equal((await s.player()).flags.duelKingdom.story.card,chosen);
    await s.eval(()=>Object.assign(Game.player.flags.duelKingdom.wins,{bakura:true,panik:true,bonz:true}));
    await place("DK_Labyrinth",4,8);await talk(1);
    await s.eval(()=>{const run=Game.player.flags.duelKingdom;run.chips=10;Object.assign(run.wins,{para:true,dox:true});});
    await place("DK_Gate",5,9);await talk();
    await s.eval(()=>Object.assign(Game.player.flags.duelKingdom,{stage:1,chips:10}));
    await place("DK_Hall",4,8);await talk();
    await s.eval(()=>Game.player.flags.duelKingdom.stage=4);
    await place("DK_Throne",3,8);await talk(1);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert.deepEqual((await s.player()).flags.duelKingdom.story,{...run.story,joeyWon:true,card:chosen,door:"air",brother:true,pass:true,signal:"glove"});
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Island friends, canceled choices, Joey's wager, castle conversations and saved callbacks passed.");
  }catch(e){await s.shot("failure");console.error(s.errors);throw e;}
  finally{await s.close();}
})();
