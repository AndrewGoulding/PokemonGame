const T = require("./lib"), assert=require("node:assert/strict");
(async()=>{
  T.loadHeadless();
  const m=WORLD_MAPS.Route1;
  let start;
  for(let y=1;y<m.height-2&&!start;y++) for(let x=1;x<m.width-1;x++) {
    if ([0,1,2].every(i=>World.isGrass(World.blockAt("Route1",x,y+i))&&!World.blockAt("Route1",x,y+i).collision)) {
      start={map:"Route1",x,y}; break;
    }
  }
  assert(start);
  const missing=new Set();
  const s=await T.start(p=>Player.markCaught(p,m.wild.slots[0].species),start,{out:"/tmp/dexnav",onMissing:path=>missing.add(path)});
  try {
    await s.boot();
    await s.press("m"); await s.wait(300);
    await s.shot("menu");
    assert(await s.eval(()=>{
      const canvas=document.querySelector("#overlay-full");
      const screen=document.querySelector(".screen");
      const top=canvas.getBoundingClientRect().top;
      const pixels=canvas.getContext("2d").getImageData(0,0,canvas.width,8).data;
      return Math.abs(top-screen.getBoundingClientRect().top)<2 &&
        pixels.some((value,i)=>i%4===3 && value);
    }),"Start menu should draw at the top of the game screen");
    await s.press("ArrowDown"); await s.press("z"); await s.wait(450);
    await s.shot("scan");
    assert(await s.eval(()=>{
      const overlay=document.querySelector("#overlay"),g=overlay.getContext("2d");
      const pixel=(x,y)=>Array.from(g.getImageData(x*overlay.width/240,y*overlay.height/160,1,1).data).join(",");
      return pixel(0,0)==="4,4,4,255" && pixel(220,37)==="217,73,73,255" && pixel(20,65)==="237,29,37,255";
    }),"DexNav should render the tilemap, red info panel and selected land cursor");
    assert.equal(await s.eval(()=>GbaMenus.showing),"dexnav");
    await s.press("r");
    assert.equal(await s.eval(()=>Game.player.flags.dexNavRegistered.species),"Pidgey");
    await s.press("z"); await s.wait(500);
    assert(await s.eval(()=>DexNav.active(Game.player)));
    await s.press("r");
    assert(!await s.eval(()=>DexNav.active(Game.player)));
    await s.wait(400); // Field input resumes after the menu debounce.
    await s.press("r"); await s.wait(400);
    await s.shot("tracker");
    const state=await s.eval(()=>DexNav.session(Game.player));

    assert(state.target);
    // Check the tile animation and the clear space above it separately.
    assert(await s.eval(async()=>{
      const p=Game.player,t=DexNav.session(p).target;
      const canvas=document.createElement("canvas");
      canvas.width=240;canvas.height=192;
      const g=canvas.getContext("2d");
      function sample(surf) {
        const original=t.surf;
        try {
          t.surf=surf;
          g.clearRect(0,0,240,192);
          DexNavScreen.draw(g,p,t.x*16-80,t.y*16-80);
          if(g.getImageData(80,64,16,10).data.some(value=>value))
            throw Error("Unexpected marker above the shaking tile");
          return Array.from(g.getImageData(80,80,16,16).data).join(",");
        } finally {t.surf=original;}
      }
      const grass=sample(false),water=sample(true);
      await new Promise(resolve=>setTimeout(resolve,220));
      return grass!==water&&grass!==sample(false)&&water!==sample(true);
    }),"Grass and bubbling water should animate independently");
    const path = await s.eval(() => {
      const p=Game.player, t=DexNav.session(p).target;
      const back=World.pathBack(World.walkable(p.location,Overworld.occupiedForPlayer,6),t.x+","+t.y);
      return back.reverse().map(dir=>World.OPPOSITE[dir]);
    });
    assert(path.length);
    for (const dir of path) await s.walk(dir,1);
    await s.page.waitForFunction(()=>BattleScreen._test.battle?.wild,null,{timeout:15000});
    assert.equal(await s.eval(()=>BattleScreen._test.battle.sides.p2.pokemon[0].species),state.species);
    assert.equal(await s.eval(()=>DexNav.level(Game.player,"Pidgey")),1);
    assert.deepEqual([...missing].filter(path=>path!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  } finally {await s.close();}
})();
