"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{p.realms.area="hub";},{map:"RealmHub",x:11,y:15,facing:"down"},
    {out:"/tmp/plaza",onMissing:url=>missing.push(url)});
  const state=()=>s.eval(()=>[Game.player.location,GbaMenus.showing,document.getElementById("textbox").innerText,document.getElementById("overlay-full").dataset.kart]);
  async function until(fn,press=false) {
    for(let n=0;n<35;n++){
      const a=await state();
      if(fn(a))return;
      if(press)await s.press("z");
      await s.wait(180);
    }
    throw Error(JSON.stringify(await state()));
  }
  try{
    await s.boot();await s.eval(()=>Screen.setCharDelay(1));await s.wait(500);await s.shot("gate");
    async function worldMap(){
      await s.press("z");
      await s.page.waitForFunction(()=>GbaMenus.showing==="yesno");
      await s.press("z");
      await s.page.waitForFunction(()=>document.getElementById("overlay-full").dataset.kingdom==="map");
    }
    await worldMap();
    for(const direction of "RRDDDDRRRRRRRR"){
      await s.press(direction==="R"?"ArrowRight":"ArrowDown");
      await s.wait(210);
    }
    await s.press("z");
    await until(a=>a[0].map==="MushroomKingdom");await s.wait(1600);await s.shot("plaza");
    const riders=await s.eval(async()=>{
      await RacePortraits.ready;
      return Object.keys(REALM_RACES).map(race=>{
        const {back,face}=RacePortraits.rider({...Game.player,race});
        return [back,face].every(c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v=>v));
      });
    });
    assert.equal(riders.length,17);
    assert(riders.every(Boolean));
    await s.walk("left",3);await s.walk("up",1);

    await until(a=>!!a[3],true);
    await s.wait(3600);await s.shot("grid");
    await s.press("z",1900);await s.shot("race");
    await s.press("Enter");await s.wait(300);await s.shot("pause");
    await s.press("x");await s.press("z");await until(a=>!a[3]);
    await s.wait(500);
    // Race a full Trial at accelerated simulation speed, without skipping
    // the countdown, checkpoints or finish handler.
    await s.eval(()=>{
      const tick=Kart.tick,countdown=Kart.countdown;
      let gridFrames=0;
      Kart.countdown=(r,k)=>{
        if(r.clock||r.frames)throw Error("Trial clock started on grid");
        gridFrames++;
        countdown(r,k);
      };
      // Steer toward the next stretch with the same button inputs as a player.
      Kart.tick=(r,k)=>{
        if(gridFrames!==180)throw Error("Unexpected countdown length "+gridFrames);
        if(!r.frames&&!r.burnout)throw Error("Held gas failed to overheat");
        if(r.driver!==8)throw Error("My Racer not selected");
        for(let i=0;i<45;i++){
          const target=r.track.at(r.d+Math.max(8,r.speed*.36));
          const a=Math.atan2(target.y-r.y,target.x-r.x)-r.angle;
          const error=Math.atan2(Math.sin(a),Math.cos(a))-r.motion.steer*.000082;
          const slow=Math.abs(error)>.36&&r.speed>25;
          tick(r,{a:!slow,brake:slow,left:error<-.055,right:error>.055});
        }
      };
    });
    for(let i=0;i<9&&(await state())[0].x<9;i++)await s.walk("right",1);
    await s.walk("up",1);
    await until(a=>!!a[3],true);
    await s.page.keyboard.down("z");
    await s.page.waitForFunction(()=>Game.player.flags["kartTime"+Kart.cups[0].indices[0]]>0,null,{timeout:20000});
    await s.page.keyboard.up("z");
    await s.shot("trial");
    await s.wait(800);await s.presses("x",6);
    await s.wait(600);
    for(let i=0;i<6&&(await state())[0].x>8;i++)await s.walk("left",1);
    await s.walk("down",3);
    await worldMap();await s.press("x");
    await until(a=>a[0].map==="RealmHub");
    assert.deepEqual(missing.filter(u=>u!=="/favicon.ico"),[]);
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
    console.log("Kart gate, Cup start, pause, quit, Trial finish and return passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
