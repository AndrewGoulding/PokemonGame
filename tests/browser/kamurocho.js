"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const missing=[];
  const s=await T.start(p=>{p.realms.dp=100;p.money=300;},{map:"RealmHub",x:17,y:5,facing:"up"},{onMissing:url=>{if(url!=="/favicon.ico")missing.push(url);}});
  try{
    await s.boot();
    const at=()=>s.eval(()=>Overworld.position());
    const check=async map=>assert.equal((await at()).map,map);
    async function go(dir,y){
      for(let n=0;n<18 && (await at()).y!==y;n++)await s.walk(dir,1);
      assert.equal((await at()).y,y);
    }
    async function travel(map){
      await s.press("z");
      await s.page.waitForFunction(()=>GbaMenus.showing==="yesno",null,{timeout:5000});
      await s.press("z");
      await s.page.waitForFunction(m=>Overworld.position().map===m,map,{timeout:6000});
      await s.wait(1200);
      await check(map);
    }
    await s.shot("exchange-stall");
    const waitMenu=name=>s.page.waitForFunction(n=>GbaMenus.showing===n,name,{timeout:8000});
    await s.press("z");await waitMenu("multichoice");
    await s.shot("currency-menu");
    for(let i=0;i<2;i++)await s.press("ArrowDown");
    await s.press("z");await waitMenu("exchange");
    for(const key of ["5","0","z"])await s.press(key);
    await waitMenu("yesno");await s.press("z");
    await s.page.waitForSelector("#textbox.more",{timeout:8000});
    await s.press("z");await s.wait(350);
    assert.equal((await s.player()).realms.yen,2500);
    for(let i=0;i<9;i++)await s.walk("left",1);
    await s.shot("kamurocho-hub");
    await go("up",4);
    await travel("KamurochoSewer");
    await s.shot("sewer");
    await go("up",3);
    // Observe text drawn by the regular area popup while crossing a street and returning.
    await s.eval(()=>{
      const surface=GbaMenus.Surface;
      window.streetLabels=[];
      GbaMenus.Surface=(...args)=>{
        const layer=surface(...args),draw=layer.text;
        layer.text=(label,...params)=>{
          if(label==="Tenkaichi Street" || label==="Showa Street")streetLabels.push(label);
          return draw(label,...params);
        };
        return layer;
      };
    });
    await travel("Kamurocho");
    await s.shot("tenkaichi");
    await go("down",102);
    await s.wait(500);
    await s.shot("showa-street");
    await go("up",100);
    await s.wait(500);
    assert.deepEqual(await s.eval(()=>window.streetLabels),["Tenkaichi Street","Showa Street","Tenkaichi Street"]);
    await s.press("m");await s.wait(600);await s.shot("kamurocho-yen");await s.press("z");
    await s.page.waitForSelector(".km-map");
    const label=()=>s.page.locator(".km-map p").textContent();
    const here=await at();
    assert.equal(await label(),"Tenkaichi Street");
    for(const [dir,name] of [["Left","Sewer entrance"],["Right","Tenkaichi Street"],
      ["Down","Showa Street"],["Up","Tenkaichi Street"]]){
      await s.press("Arrow"+dir,55);assert.equal(await label(),name);
    }
    const canvas=s.page.locator(".km-map canvas"),rect=await canvas.boundingBox();
    const point=(x,y)=>s.page.mouse.move(rect.x+(x+.5)*rect.width/100,rect.y+(y+.5)*rect.height/107);
    for(const p of await s.eval(()=>KAMUROCHO.landmarks)){
      await point(p.x,p.y);assert.equal(await label(),p.name);
    }
    await point(12,27);
    assert.equal(await label(),"Pocket Circuit Stadium");
    await s.shot("kamurocho-map");
    await point(24,90);
    assert.equal(await label(),"Serena");
    await s.press("ArrowRight",480);
    assert.notEqual(await label(),"Serena");
    await s.press("z");assert.equal(await label(),"Tenkaichi Street");
    assert.deepEqual(await at(),here);
    await s.press("x");await s.wait(500);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    await check("Kamurocho");
    assert.equal((await s.player()).realms.area,"kamurocho");
    await go("up",89);await s.shot("serena");
    await go("down",100);await s.press("ArrowLeft");
    await travel("KamurochoSewer");
    await go("down",8);
    await travel("RealmHub");
    const p=await s.player();
    assert.equal(p.realms.area,"hub");
    assert.equal(p.money,250);assert.equal(p.realms.dp,100);assert.equal(p.realms.yen,2500);
    assert.deepEqual(missing,[]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Kamurocho round trip and save passed");
  }catch(e){console.error(missing,await s.eval(()=>Overworld.position()),s.errors);await s.shot("kamurocho-error");throw e;}
  finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
