"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.pokedex=false;p.flags.starter="Bulbasaur";
    p.party=[Party.create("Sylveon",35,{moves:["Tackle"]})];
    Player.addItem(p,"potion");Player.addItem(p,"venusaurite");
  },{map:"Route1",x:10,y:6},{init:()=>{
    performance.setResourceTimingBufferSize(5000);
    // Capture the live scene environment without exposing test APIs in production.
    Object.defineProperty(window,"KantoTowns",{configurable:true,set(module){
      const create=module.create;
      module.create=env=>{window.kantoEnv=env;return create(env);};
      Object.defineProperty(window,"KantoTowns",{value:module});
    }});
  }});
  try{
    await s.boot();
    await s.eval(()=>Overworld.act([{who:"player",moves:["walk_up","walk_up"]}]));
    assert.equal(await s.eval(()=>kantoEnv.follower.look("Route1").iconFallback),"700");
    assert.equal(await s.eval(()=>Overworld.follower.position().facing),"up");
    assert(await s.eval(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/back/700.png"))));
    const result=await s.eval(async()=>{
      const env=window.kantoEnv, log=[], noop=()=>{};
      const overrides={battle:async()=>"won",say:t=>log.push([String(t).slice(0,18),Overworld.position()]),
        sayWithJingle:noop,persist:noop,sfx:noop,music:noop,show:noop,sleep:noop};
      const scenes=new Proxy(env,{get:(e,k)=>k in overrides?overrides[k]:e[k]});
      Object.assign(Game.player.flags,{megaAideMet:true,rescuedMrFuji:true});
      await Overworld.teleport({map:"PokemonTower_7F",x:11,y:15,facing:"up"});
      await KantoTowns.create(scenes).megaTower();
      await Overworld.teleport({map:"TwoIsland_JoyfulGameCorner",x:5,y:8,facing:"up"});
      let biker;
      const add=Overworld.addObject;
      Overworld.addObject=(who,...args)=>{
        if(who===env.GC_BIKER)biker=[Overworld.position(),Overworld.follower.position()];
        return add(who,...args);
      };
      await KantoSevii.create(scenes).gameCornerHelp();
      const hidden=[];
      const hide=Overworld.follower.hide;
      Overworld.follower.hide=on=>{hidden.push(on);hide(on);};
      Game.player.flags.celioScene=2;
      await Overworld.teleport({map:"OneIsland_PokemonCenter_1F",x:7,y:4,facing:"up"});
      Seagallop.ride=async()=>{};
      await KantoSevii.create(scenes).leaveOneIsland(1);
      return {log,biker,hidden,landed:Game.player.flags.cinnabarScene};
    });

    const at=prefix=>result.log.findLast(([t])=>t.startsWith(prefix))[1];
    assert.deepEqual(at("Oak: Splendid"),{map:"PokemonTower_7F",x:11,y:7,facing:"up"});
    assert.equal(at("Oak: Here").y,5);
    assert.equal(at("Red: …").facing,"right");
    assert.equal(at("Leaf: We all").facing,"left");
    assert.equal(at("{RIVAL}: Hmph").facing,"left");
    assert.equal(result.biker[0].x,4);
    assert.deepEqual(result.biker[1],{x:3,y:8,facing:"right"});
    assert.deepEqual(result.hidden,[true,false]);
    assert.equal(result.landed,4);
    console.log("Mega tournament, Game Corner and Bill escort passed");
  }finally{await s.close();}
})();
