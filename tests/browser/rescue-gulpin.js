"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Bulbasaur",partner:"Squirtle",cleared:[0,1,2],story:["awake","friends"],
      squareVersion:1,money:200,levels:{Bulbasaur:5},moves:{Bulbasaur:["Tackle","Growl"]}});
  },{map:"MysteryDungeon",x:41,y:32,facing:"up"},{onMissing:path=>missing.push(path),
    storage:{"pokemon-sound":"off"},out:"/tmp/link-shop"});
  const label=()=>s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label"));
  async function prompt(part){
    await s.page.waitForFunction(q=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")?.includes(q),part,{timeout:8000});
    await s.wait(160);
  }
  async function press(...keys){for(const key of keys)await s.press(key,115);}
  async function open(){
    for(let i=0;i<60&&!await label();i++)await press("z");
    await prompt("Link Shop");
  }
  const team=async()=> (await s.player()).realms.rescue;
  const idle=()=>s.page.waitForFunction(()=>Overworld.idle());
  const down="ArrowDown",up="ArrowUp";
  async function finish(){
    await press("x");await prompt("go on");await press(down,"z","z");await idle();
  }
  async function advance(part){
    for(let i=0;i<15&&!(await label())?.includes(part);i++)await press("z");
    await prompt(part);
  }
  try{
    await s.boot();await open();await s.shot("welcome");
    await press("z","z","z");await prompt("Bulbasaur");await s.shot("services");
    await press("z","z");await prompt("Tackle");await s.shot("actions");
    await press(down,"z");await prompt("Growl");await s.shot("linked");
    assert.deepEqual((await team()).links.Bulbasaur,[["Tackle","Growl"]]);
    await press("z",down,down,"z");await prompt("Growl");await s.shot("delinked");
    assert(!((await team()).links?.Bulbasaur));
    await press(down,"z",up,up,"z");await prompt("forget");await s.shot("forget");
    await press(up,"z");await advance("Bulbasaur\nTackle");
    await press("x","z",up,"z");await prompt("recall");
    await press("z","z");await prompt("Growl");await s.shot("remember");
    await press("z");await advance("remembered the move");await s.shot("remembered");
    await press("z","z","z","z",down,"z","z","z");await prompt("Growl");await s.shot("set");
    await press("x");await finish();assert.equal((await team()).money,50);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload({timeout:120000});await s.boot();
    const t=await team();
    assert.deepEqual(t.links.Bulbasaur,[["Tackle","Growl"]]);
    assert.equal(t.setMoves.Bulbasaur,"Tackle");assert.equal(t.money,50);
    await open();await press("z","z","z","z","z",down,"z");
    await prompt("enough money");await s.shot("broke");
    await press("z","x");await finish();
    assert.equal((await team()).money,50);
    // A second, full moveset. Cancel the group replacement once before accepting.
    const recalled=await s.eval(()=>{
      const t=Game.player.realms.rescue;
      t.levels.Bulbasaur=15;
      t.moves.Bulbasaur=["Tackle","Growl","Leech Seed","Vine Whip"];
      return RescueMoves.relearnable(t,"Bulbasaur")[0];
    });
    await open();await press("z","z","z",up,"z","z","z","z");
    await prompt("Only four");await s.shot("full");
    await press("z","z");await prompt("any moves linked");await s.shot("replace");
    await press("x");await prompt("Only four");
    assert.deepEqual((await team()).links.Bulbasaur,[["Tackle","Growl"]]);
    await press("z","z",up,"z");await advance("has been remembered");await s.shot("replaced");
    await press("z");await finish();
    const after=await team();
    assert.deepEqual(after.moves.Bulbasaur,["Leech Seed","Vine Whip",recalled]);
    assert(!after.links?.Bulbasaur&&!after.setMoves?.Bulbasaur);
    assert.equal(after.money,50);
    assert.deepEqual(missing.filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Link, delink, forget, remember, set, single fee, reload and insufficient cash passed.");
  }catch(e){console.error(await label(),await s.eval(()=>Overworld.position()));throw e;}
  finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
