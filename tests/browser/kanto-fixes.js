"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.pokedex=false;p.flags.starter="Bulbasaur";
    p.party=[Party.create("Sylveon",35,{moves:["Tackle"]})];
    Player.addItem(p,"potion",2);Player.addItem(p,"venusaurite");
  },{map:"Route1",x:10,y:6},{init:()=>{
    // Capture the live scene environment without exposing test APIs in production.
    Object.defineProperty(window,"KantoTowns",{configurable:true,set(module){
      const create=module.create;
      module.create=env=>{window.kantoEnv=env;return create(env);};
      Object.defineProperty(window,"KantoTowns",{value:module});
    }});
  }});
  try{
    await s.boot();
    const teams=await s.eval(()=>{
      const env=window.kantoEnv,league=KantoLeague.create(env),gyms=KantoGyms.create(env);
      const view=team=>team.map(m=>[m.species,m.item||null]);
      const starters=Object.keys(env.RIVAL_PICK).map(n=>{
        Game.player.flags.starter=n;
        return [n,view(env.route22LeafTeam()),view(league.championTeam(false)),view(league.championTeam(true))];
      });
      return {starters,fire:[view(gyms.blaineTeam()),view(env.KANTO_REMATCH.CinnabarIsland_Gym_EventScript_Blaine.team())],
        lance:["","_2"].map(r=>view(league.swappedTeam("TRAINER_ELITE_FOUR_LANCE"+r)))};
    });
    const final={Squirtle:"Blastoise",Bulbasaur:"Venusaur",Charmander:"Charizard"};
    for(const [pick,leaf,...red] of teams.starters)for(const champ of red){
      const ace=t=>t.filter(([,item])=>item&&/ite(-[xy])?$/.test(item)).map(([sp])=>sp);
      assert.deepEqual([final[pick],...ace(leaf),...ace(champ)].sort(),Object.values(final).sort());
      assert.equal(new Set(champ.map(([n])=>n)).size,6);
    }
    for(const team of teams.fire){
      assert(team.some(([n])=>n==="Flareon"));
      assert(team.some(([n,it])=>n==="Charizard"&&it==="charizardite-y"));
      assert(!team.some(([n])=>["Houndoom","Magcargo"].includes(n)));
    }
    for(const team of teams.lance)assert.deepEqual(team.filter(([,it])=>it&&/ite(-[xy])?$/.test(it)),[["Dragonite","dragoninite"]]);
    console.log("Kanto teams passed");
    await s.eval(()=>{
      const open=BagScreen.open;
      window.seenBags=[];
      BagScreen.open=opts=>{
        const pockets=opts.pockets();
        seenBags.push({names:pockets.map(p=>p.name),stone:opts.actions({id:"venusaurite"}),potion:opts.actions({id:"potion"})});
        return open(opts);
      };
    });
    await s.press("Enter");await s.wait(500);
    for(const k of ["z","z","ArrowUp","ArrowUp","ArrowUp","z","z"])await s.press(k);
    await s.page.waitForFunction(()=>seenBags.length,{},{timeout:4000});
    assert.equal(await s.eval(()=>seenBags[0].stone[0].value),"give");
    await s.wait(500);await s.press("z");await s.press("z");
    await s.page.waitForFunction(()=>Game.player.party[0].item==="potion",null,{timeout:4000});
    for(const k of ["x","x","x"])await s.press(k);
    await s.wait(500);
    await s.eval(()=>{Game.wildBattle("Rattata",4);});
    for(let i=0;i<35&&!(await s.eval(()=>GbaMenus.showing==="battle"));i++)await s.press("x");
    await s.page.waitForFunction(()=>GbaMenus.showing==="battle");
    await s.press("ArrowRight");await s.press("z");
    await s.page.waitForFunction(()=>seenBags.length===2,null,{timeout:5000});
    const [give,battle]=await s.eval(()=>seenBags);
    assert.deepEqual(battle.names,give.names);
    assert.equal(battle.names.length,9);
    assert.deepEqual(battle.stone,[]);
    assert.equal(battle.potion[0].value,"use");
    console.log("Party and battle bags passed");
  }catch(e){console.error(s.errors);await s.shot("kanto-error");throw e;}finally{await s.close();}
})();
