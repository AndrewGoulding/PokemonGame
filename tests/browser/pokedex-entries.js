"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    for(const species of ["Bulbasaur","Marowak-Alola","Pecharunt"])Player.markCaught(p,species);
    Player.markSeen(p,"Turtwig");
    Player.addItem(p,"master-ball",2);
  },{map:"ViridianCity_PokemonCenter_1F",x:11,y:2,facing:"up"},{out:"/tmp/dex-entries",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    // Record the strings actually drawn with the GBA font.
    const observe=()=>s.eval(()=>{
      window.drawn=new Set();
      const make=GbaMenus.Surface;
      GbaMenus.Surface=(...a)=>{
        const surface=make(...a),draw=surface.text;
        surface.text=(str,...args)=>{drawn.add(str);return draw(str,...args);};
        return surface;
      };
    });
    await observe();
    // Start prepared wild encounters and select a Master Ball. Let the
    // battle engine catch and register each new species before opening the list.
    for(const species of ["Sylveon","Annihilape"]){
      await s.eval(name=>{
        const action=GbaMenus.battleAction,bag=BagScreen.open;
        GbaMenus.battleAction=async()=>({action:"bag",cursor:1});
        BagScreen.open=async()=>({id:"master-ball",pocket:"Poké Balls"});
        Screen.setCharDelay(0);
        drawn.clear();window.finished=false;
        Game.wildBattle(name,30).finally(()=>{
          GbaMenus.battleAction=action;BagScreen.open=bag;window.finished=true;
        });
      },species);
      let registered=false;
      for(let n=0;n<300&&!await s.eval(()=>finished);n++){
        const page=await s.eval(name=>drawn.has(POKEDEX_TEXT[DEX[name].id].category+" Pokémon"),species);
        if(page&&!registered){
          await s.wait(1200);await s.shot("caught-"+species);registered=true;
        }
        if(page||await s.eval(()=>!!document.querySelector("#textbox.more")||document.getElementById("textbox").textContent.includes("nickname")))
          await s.press("z",65);
        else await s.wait(125);
      }
      assert(registered&&await s.eval(()=>finished),"No catch page for "+species);
      assert((await s.player()).pokedex.caught.includes(species));
    }
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:120000});
    await s.boot();await observe();
    await s.press("m");await s.wait(650);await s.press("z");await s.wait(1200);
    await s.press("z");await s.wait(1200);await s.press("z");
    for(const id of [1,105,387,700,979,1025]){
      if(id!==1)await s.press("ArrowDown");
      await s.page.waitForFunction(id=>drawn.has(String(id).padStart(3,"0"))&&
        drawn.has((id===387?"???????????":POKEDEX_TEXT[id].category)+" Pokémon"),id,{timeout:12000});
      await s.wait(900);
      assert.equal(await s.eval(id=>POKEDEX_TEXT[id].description.split("\n").every(line=>drawn.has(line)),id),id!==387);
      await s.shot("entry-"+id);
      await s.eval(()=>drawn.clear());
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
