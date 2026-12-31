"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const aide="obj_T22FS0101_assistantm";
  const s=await T.start(null,{map:"VioletCity_Mart",x:6,y:3,facing:"up"},{out:"/tmp/violet-egg"});
  try{
    await s.boot();
    await s.eval(id=>{
      const remove=Overworld.removeObject;
      Overworld.removeObject=who=>{
        if(who===id)window.exitTile=Overworld.personPosition(id);
        remove(who);
      };
    },aide);
    for(const [x,y,facing,mode] of [[6,3,"up","no"],[7,2,"left","full"],[5,2,"right","yes"]]){
      await s.eval(({x,y,facing,mode})=>{
        Screen.setCharDelay(1);
        const p=Game.player;
        p.flags.johto.f.FLAG_HIDE_VIOLET_SHOP_LAB_AIDE=false;
        p.party=p.party.slice(0,1);
        if(mode==="full")while(p.party.length<6)p.party.push(Party.create("Pidgey",3));
        return Overworld.teleport({map:"VioletCity_Mart",x,y,facing});
      },{x,y,facing,mode});
      await s.wait(350);
      await s.press("z");
      const lines=new Set();
      for(let i=0;i<140;i++){
        const [idle,text,menu,pos]=await s.eval(id=>[Overworld.idle(),document.querySelector("#textbox").innerText,GbaMenus.showing,Overworld.personPosition(id)],aide);
        if(idle)break;
        lines.add(text);
        if(menu==="yesno")assert.equal(pos.facing,{up:"down",left:"right",right:"left"}[facing]);
        await s.press(mode==="no"&&menu==="yesno"?"x":"z",65);
      }
      const p=await s.player(),got=mode==="yes";
      assert(await s.eval(()=>Overworld.idle()));
      assert.equal(!!p.flags.johto.f.FLAG_GOT_EGG_FROM_ELMS_ASSISTANT,got);
      assert.equal(p.party.filter(m=>m.egg&&m.species==="Togepi").length,Number(got));
      if(got){
        assert.deepEqual(await s.eval(()=>window.exitTile),{x:4,y:7,facing:"down"});
        assert(p.flags.johto.f.FLAG_HIDE_VIOLET_SHOP_LAB_AIDE);
        assert(!p.flags.johto.f.FLAG_HIDE_VIOLET_KIMONO_GIRL);
        assert.equal(p.flags.johto.v.VAR_SCENE_VIOLET_CITY_OW,3);
        assert(!await s.eval(id=>Overworld.personPosition(id),aide));
      }else assert.match([...lines].join(" "),mode==="no"?/say no/:/party is full/);
    }
    await s.eval(()=>Overworld.teleport({map:"VioletCity_Mart",x:4,y:6,facing:"down"}));
    assert(!await s.eval(id=>Overworld.personPosition(id),aide));
    await s.walk("down",2);
    await s.page.waitForFunction(()=>Overworld.position().map==="VioletCity");
    let metDancer=false;
    for(let i=0;i<160;i++){
      const [stage,me,npc,line]=await s.eval(()=>[Game.player.flags.johto.v.VAR_SCENE_VIOLET_CITY_OW,Overworld.position(),Overworld.personPosition("obj_T22_dancer"),document.querySelector("#textbox").innerText]);
      if(stage===4)break;
      if(!metDancer&&line.includes("Me oh my")){
        assert.deepEqual(npc,{x:me.x,y:me.y+1,facing:"up"});
        assert.equal(me.facing,"down");
        metDancer=true;
      }
      await s.press("z",80);
    }
    assert(metDancer);
    assert.equal((await s.player()).flags.johto.v.VAR_SCENE_VIOLET_CITY_OW,4);
    console.log("Violet aide refusal, full party, Togepi handoff and exit passed");
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }catch(e){console.error(s.errors);await s.shot("failure");throw e;}finally{await s.close();}
})();
