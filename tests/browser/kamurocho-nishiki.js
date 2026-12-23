"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{
    Object.assign(p.realms,{area:"kamurocho",yen:572,debtCollected:true});
    ["Pikachu","Squirtle","Abra","Bulbasaur","Eevee","Pidgey"].forEach((n,i)=>p.boxes[0][i]=Party.create(n,50));
    for(const m of [...p.party,...Player.boxed(p)])assert(UltimaxParty.toggle(p,m));
  },
    {map:"Kamurocho",x:55,y:56,facing:"right"},{onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  try{
    await s.boot();
    await s.press("m");await s.wait(600);await s.press("z");
    await s.page.waitForSelector(".km-map",{timeout:5000});
    for(let i=0;i<3;i++)await s.press("ArrowRight",55);
    assert.equal(await s.page.locator(".km-map p").textContent(),"Help the student");
    await s.shot("nishiki-map");
    await s.press("x");await s.wait(600);
    await s.walk("right",3);
    await s.page.waitForSelector("#textbox.more",{timeout:9000});
    const original=await s.eval(()=>Game.player.realms.ultimaxPokemon);
    assert.equal(original.length,7);
    let battled=false,chosen=false;
    const shots=["Yocchan","Nishikiyama","Kazama-san","Fashion","Pink Street"];
    for(let i=0;i<900;i++){
      const [text,menu,done]=await s.eval(()=>[document.querySelector("#textbox").textContent,GbaMenus.showing,Game.player.realms.metNishiki]);
      if(done)break;
      if(!chosen&&await s.eval(()=>!!document.querySelector(".um-returns"))){
        await s.shot("rescue-choose");
        for(const key of ["z","ArrowDown","ArrowDown","z","x","z","z"])await s.press(key,55);
        await s.shot("rescue-confirm");
        assert.match(await s.page.locator(".um-returns aside").innerText(),/Charizard and Squirtle/);
        assert.deepEqual(await s.eval(()=>Game.player.realms.ultimaxPokemon),original);
        await s.press("z",60);
        chosen=true;
        continue;
      }
      if(!battled&&await s.eval(()=>!!document.querySelector(".um-grid"))){
        const party=await s.page.locator(".um-party").innerText();
        assert.doesNotMatch(party,/Charizard|Squirtle/);
        assert.match(party,/Pikachu/);
        assert.match(party,/RED[\s\S]*Kiryu[\s\S]*Nishiki/i);
        assert.match(await s.page.locator(".um-stage").innerText(),/Yocchan[\s\S]*Kenji-kun/);
        await s.shot("rescue-fight");
        battled=true;
      }
      assert.notEqual(menu,"multichoice");
      if(shots.length&&text.includes(shots[0]))await s.shot("nishiki-"+shots.shift().replaceAll(" ","-"));
      await s.press("z",28);
    }
    await s.wait(1100);
    assert(chosen&&battled);
    assert.deepEqual(shots,[]);
    assert((await s.player()).realms.metNishiki);
    assert.equal((await s.player()).realms.yen,20572);
    assert(await s.eval(()=>Overworld.follower.shown()));
    assert.equal(await s.eval(()=>KAMUROCHO.streetAt(Game.player.location.x,Game.player.location.y)),"Pink Street");
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).realms.metNishiki);
    assert.deepEqual(await s.eval(()=>UltimaxParty.roster(Game.player).slice(0,3).map(f=>f.key)),["player","kiryu","nishiki"]);
    assert.deepEqual(await s.eval(()=>Game.player.realms.ultimaxPokemon),original.filter((_,i)=>i!==0&&i!==2));
    assert.deepEqual(await s.eval(()=>[Game.player.party[0].species,Game.player.boxes[0][1].species]),["Charizard","Squirtle"]);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Map marker, alley encounter, Pink Street, follower and reload passed.");
  }catch(e){await s.shot("nishiki-error");console.error(s.errors,await s.eval(()=>Overworld.position()));throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
