"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Object.assign(p.flags,{starter:"Bulbasaur",pokedex:true,parcelDelivered:true,rivalLabBattle:true,gameClear:true});
    p.badges=Player.REGION_BADGES.kanto.slice();
    for(const [name,d] of Object.entries(DEX))if(d.id>0&&d.id<=150)Player.markCaught(p,name);
    p.party=["Rayquaza","Mewtwo","Kyogre"].map((name,i)=>{
      const mon=Party.create(name,100,{moves:[["Dragon Claw","Shadow Ball","Surf"][i]],ivs:31});
      mon.ot={name:p.name,id:p.trainerId};
      return mon;
    });
  },{map:"PalletTown_ProfessorOaksLab",x:6,y:4,facing:"up"},
    {out:"/tmp/oak/screens",storage:{"pokemon-options":JSON.stringify({sound:2,textSpeed:2,battleScene:1,battleStyle:1})}});
  const invited=()=>s.eval(()=>RaidDens.leaders(Game.player.flags).some(l=>l.name==="Professor Oak"));
  try{
    await s.boot();
    assert(!await invited());
    await s.press("z");
    const pages=[];
    for(let i=0;i<80;i++){
      const {text,offer}=await s.eval(()=>({text:document.getElementById("textbox").textContent,
        offer:GbaMenus.showing==="yesno"}));
      pages.push(text);
      if(offer)break;
      await s.press("z");
    }
    assert.match(pages.join(" "),/shaping up.*150 Pokémon owned.*battle with me/s);
    assert(await s.eval(()=>GbaMenus.showing==="yesno"));
    await s.shot("challenge");await s.press("z");
    assert.equal(await s.eval(()=>Player.itemCount(Game.player,"old-sea-map")),0);
    let sawOak=false,receipt=false;
    for(let i=0;i<750;i++){
      const state=await s.eval(()=>({won:Game.player.flags.oakBattleWon,idle:Overworld.idle(),
        oak:!!document.querySelector('img[src$="oak-speech-oak.png"]')?.getClientRects().length,
        text:document.getElementById("textbox").textContent}));
      if(i%80===0)console.log(i,state);
      if(state.oak&&!sawOak){await s.wait(250);await s.shot("oak");sawOak=true;}
      if(state.won&&!receipt&&/received the old sea map/i.test(state.text)){
        receipt=true;await s.shot("map");
      }
      if(receipt&&state.idle)break;
      await s.press("z",55);
    }
    assert(receipt,"Oak presented the Old Sea Map");
    assert(await invited());
    assert(await s.eval(()=>Overworld.idle()&&Game.player.flags.gotOldSeaMap&&Player.itemCount(Game.player,"old-sea-map")===1));
    assert(await s.eval(()=>Save.write(Game.player).ok&&RaidDens.leaders(Save.read().player.flags).some(l=>l.name==="Professor Oak")));
    assert.equal(await s.eval(()=>Player.itemCount(Save.read().player,"old-sea-map")),1);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Oak defeated and raid invitation saved.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
