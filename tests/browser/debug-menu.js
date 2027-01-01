"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{p.realms.rescue.hero="Pikachu";p.realms.rescue.money=4321;p.realms.yen=808;},{map:"ViridianCity_PokemonCenter_1F",x:11,y:2,facing:"up"},{onMissing:url=>missing.push(url),out:process.env.DEBUG_OUT||"/tmp/debug-menu"});
  const press=async(...keys)=>{for(const k of keys)await s.press(k,70);};
  const menu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:10000});
  const choice=async text=>{
    await s.page.waitForFunction(q=>GbaMenus.showing==="multichoice"&&document.getElementById("textbox").textContent.includes(q),text,{timeout:10000});
  };
  async function options(){
    await press("z");await menu("option");await s.wait(900);
    await press("ArrowUp","ArrowUp","z");
  }
  try{
    await s.boot();await press("m");await menu("start");
    await press("ArrowUp","ArrowUp");await options();await menu("exchange");
    await s.shot("password");await press("x");await menu("start");
    await options();await menu("exchange");
    await press("1","2","3","4","Enter");
    for(let i=0;i<8&&!await s.eval(()=>GbaMenus.showing);i++)await press("z");
    await menu("start");await options();await menu("exchange");
    for(const [i,n] of [1,3,2,4].entries()){
      if(i)await press("ArrowRight");
      for(let j=0;j<n;j++)await press("ArrowUp");
    }
    await press("z");await choice("Debug menu");await s.shot("debug");
    await press("z");await choice("first letter");await press("p","z");await choice("changes page");
    await press("p","i","k","a","c","h","u");await s.shot("pokemon");await press("z");await menu("exchange");
    await press("2","5");await s.shot("level");await press("z");await choice("Pikachu");await s.shot("variant");
    await press("ArrowDown","z");
    await s.page.waitForFunction(()=>Game.player.party.length===2);
    const mon=(await s.player()).party[1];
    assert.equal(mon.species,"Pikachu");assert.equal(mon.level,25);assert(mon.shiny);
    for(let i=0;i<8&&!await s.eval(()=>GbaMenus.showing);i++)await press("z");
    await choice("Debug menu");await press("ArrowDown","z");
    await s.page.waitForFunction(()=>Game.player.flags.debugCandy);
    for(let i=0;i<8&&!await s.eval(()=>GbaMenus.showing);i++)await press("z");
    await choice("Debug menu");
    await press("ArrowDown","ArrowDown","ArrowDown","z");
    await s.page.waitForFunction(()=>Player.itemCount(Game.player,"master-ball")>=99);
    for(let i=0;i<8&&!await s.eval(()=>GbaMenus.showing);i++)await press("z");
    await choice("Debug menu");
    for(let i=0;i<10;i++)await press("ArrowDown");
    await s.shot("travel");await press("x");await menu("start");
    await options();await choice("Debug menu");
    for(let i=0;i<12;i++)await press("ArrowDown");
    await press("z");await choice("Reset which realm");await s.shot("realms");
    await press("ArrowDown","z");await choice("What should");await s.shot("scopes");await press("ArrowDown","ArrowDown","z");await choice("Erase all");await s.shot("confirm-reset");
    await press("z");await choice("Debug menu");
    assert.equal((await s.player()).realms.rescue.money,4321);
    await press("z");await choice("Reset which realm");
    await press("ArrowDown","z");await choice("What should");await press("ArrowDown","ArrowDown","z");await choice("Erase all");await press("ArrowDown","z");
    await s.page.waitForFunction(()=>!Game.player.realms.rescue.hero);
    const reset=await s.player();
    assert.equal(reset.realms.rescue.money,0);
    assert.equal(reset.realms.yen,808);
    assert.equal(reset.party.length,2);
    for(let i=0;i<10&&!await s.eval(()=>Overworld.idle());i++)await press("z");
    await s.page.waitForFunction(()=>Overworld.idle()&&!GbaMenus.showing);
    // Wait for the field to accept input again after leaving Options.
    await s.page.keyboard.down("ArrowDown");
    await s.page.waitForFunction(()=>Overworld.position().y>2);
    await s.page.keyboard.up("ArrowDown");
    await s.page.waitForFunction(()=>Overworld.idle());
    await press("m");await menu("start");await options();await choice("Debug menu");
    for(let i=0;i<5;i++)await press("ArrowDown");
    await press("z");
    await s.page.waitForFunction(()=>!!BattleScreen._test.battle,null,{timeout:30000});
    assert.deepEqual(missing.filter(url=>url!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Debug cancel, unlock, shiny Pokémon, candy toggle, item grant, re-entry, return and wild battle passed.");
  }finally{console.log(missing,await s.text());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
