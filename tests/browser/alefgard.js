"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
 const missing=new Set();
 const s=await T.start(p=>{
   p.flags.starter="Bulbasaur";
   p.realms.visited=true;
   p.realms.ultimaxPokemon=[p.party[0].personality];
 },{map:"RealmHub",x:2,y:9,facing:"left"},{out:"/tmp/alefgard",onMissing:path=>missing.add(path)});
 const position=()=>s.eval(()=>Overworld.position());
 async function enter(map){
   for(let n=0;n<15&&(await position()).map!==map;n++)await s.press("z");
   await s.wait(1000);
   assert.equal((await position()).map,map);
 }
 try{
   await s.boot();
   await s.shot("gate");
   await enter("Alefgard");
   assert.deepEqual(await position(),await s.eval(()=>Alefgard.spawn));
   assert.equal((await s.player()).realms.area,"alefgard");
   assert.deepEqual((await s.player()).realms.recruits,["dq1hero"]);
   for(let i=0;i<18;i++){
     if(await s.eval(()=>document.querySelector("#textbox").classList.contains("empty")))break;
     await s.press("z");await s.wait(300);
   }
   await s.wait(500);
   await s.shot("arrival");
   await s.wait(1600);
   await s.shot("tantegel");
   await s.press("m");await s.wait(450);
   await s.press("ArrowDown");await s.press("z");await s.wait(500);
   await s.shot("atlas");
   await s.press("x");await s.wait(500);
   await s.walk("left",2);
   assert((await position()).x<63);
   await s.wait(500);
   await s.shot("followers");
   assert(await s.eval(()=>Overworld.follower.shown()));
   await s.press("m");await s.wait(450);await s.press("ArrowUp");await s.press("z");
   await s.page.waitForSelector(".um-team",{timeout:5000});
   await s.press("ArrowDown");await s.wait(350);await s.shot("party");
   assert(await s.eval(()=>document.querySelector(".um-details img")?.naturalWidth===24));
   await s.press("m");
   await s.page.waitForSelector(".um-stage.alefgard",{timeout:5000});
   await s.wait(700);await s.shot("practice");
   assert.equal(await s.page.locator(".um-foe").count(),3);
   for(const key of ["ArrowDown","ArrowRight","z"])await s.press(key);
   await s.page.waitForFunction(()=>document.querySelector(".um-actions")?.textContent.includes("Continue"),null,{timeout:5000});
   await s.press("z");await s.page.waitForSelector(".um-team",{timeout:5000});
   await s.press("x");await s.wait(500);
   await s.walk("right",2);
   assert.equal((await position()).x,63);
   await s.press("z");await s.wait(850);
   await s.shot("rest");
   await s.press("ArrowDown");await s.press("z");
   await enter("RealmHub");
   assert.equal((await s.player()).realms.area,"hub");
   assert.deepEqual([...missing].filter(p=>/alefgard|dq1hero/i.test(p)),[]);
   assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
 }catch(e){
   console.log(await position(),await s.text(),s.errors);
   await s.shot("failure");throw e;
 }finally{await s.close()}
})();
