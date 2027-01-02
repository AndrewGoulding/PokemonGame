"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    Realms.enter(p,"hub");Realms.enter(p,"duel");
    DuelClub.prepare(p.realms);
    KameGame.welcome(p.realms);
    p.flags.duelSchoolWins={tea:true,joey:true,tristan:true};
    const deck=KameGame.classmate("DominoHigh_Person7").nos;
    DuelClub.gain(p.realms,deck);
    p.realms.decks[0].main=deck;
  },{map:"DH_02",x:10,y:4,facing:"up"},{out:"/tmp/domino-story"});
  try {
    await s.boot();
    await s.eval(()=>{
      DuelScreen.open=async()=>({winner:0});
      CardShop.results=async()=>{};
      const read=Screen.read;
      window.lines=[];
      Screen.read=text=>{lines.push(text);return read(text);};
    });
    async function advance(until){
      for(let i=0;i<100;i++){
        if(await s.eval(until))return;
        await s.press("z",65);
      }
      throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),lines,Game.player.flags.duelSchoolWins])));
    }
    await s.press("z");
    await advance(()=>Overworld.idle());
    assert((await s.player()).flags.duelSchoolMet.yugi);
    assert(!(await s.player()).flags.duelInvited);
    assert(await s.eval(()=>lines.some(t=>t.includes("I'm Yugi"))));
    await advance(()=>lines.some(t=>t.includes("all four")));
    await s.eval(()=>Screen.printed());await s.shot("invite");
    await advance(()=>Overworld.idle());
    assert((await s.player()).flags.duelInvited);
    await s.eval(()=>Overworld.teleport({map:"RD_06",x:8,y:5,facing:"up"}));
    await s.walk("up",1);
    await advance(()=>!!document.querySelector('.duel-speech canvas[aria-label="Blue-Eyes White Dragon"]'));
    await s.shot("blue-eyes");
    await advance(()=>lines.some(t=>t.includes("check.")));
    await s.eval(()=>Screen.printed());await s.shot("offer");
    await advance(()=>!!document.querySelector(".duel-time-skip"));
    assert(await s.eval(()=>lines.some(t=>t.includes("taken the check"))));
    assert.equal(await s.eval(()=>document.querySelector(".duel-time-skip").textContent),"A little while later...");
    await s.shot("later");
    await advance(()=>lines.some(t=>t.includes("forced me")));
    assert.deepEqual(await s.eval(()=>Overworld.personPosition("yugi")),{x:7,y:5,facing:"up"});
    await s.eval(()=>Screen.printed());await s.shot("call");
    await advance(()=>lines.some(t=>t.includes("going after Kaiba")));
    await s.eval(()=>{
      window.chase=[];
      const track=()=>{
        const yugi=Overworld.debugPeople().people.find(p=>p[0]==="yugi");
        if(!yugi)return;
        const tile=yugi.slice(1,3).join(",")+","+Overworld.personPosition("yugi").facing;
        if(chase.at(-1)!==tile)chase.push(tile);
        requestAnimationFrame(track);
      };
      track();
    });
    await advance(()=>Game.player.flags.duelSolomonTaken && Overworld.idle());
    assert.deepEqual(await s.eval(()=>chase),["7,5,down","7,6,down","7,7,down","7,8,down","7,9,down"]);
    assert.deepEqual(await s.eval(()=>Overworld.debugPeople().people),[]);
    assert((await s.player()).flags.duelKaibaCorp);
    assert(await s.eval(()=>Save.write(Game.player).ok));
    await s.page.reload();await s.boot();
    assert((await s.player()).flags.duelKaibaCorp);
    assert.deepEqual(await s.eval(()=>Overworld.debugPeople().people.map(p=>p[3])),["rd_person_080"]);
    await s.press("m");await s.wait(450);await s.press("ArrowDown");await s.press("z");
    await s.page.waitForSelector(".domino-map");
    assert.equal(await s.eval(()=>document.querySelectorAll(".dm-marker").length),3);
    await s.press("x");await s.wait(700);
    await s.eval(()=>Overworld.teleport({map:"RD_06",x:8,y:5,facing:"up"}));
    await s.walk("up",1);
    await s.page.waitForFunction(()=>Overworld.position().map==="RD_07" && Overworld.idle(),null,{timeout:8000});
    assert.deepEqual(await s.eval(()=>Overworld.debugPeople().people.map(p=>p[3])),["rd_person_080"]);
    await s.eval(()=>{
      const say=CardShop.say;
      CardShop.say=text=>{window.greeting=String(text);return say(text);};
      return Overworld.teleport({map:"RD_07",x:5,y:5,facing:"up"});
    });
    await s.press("z");
    await s.page.waitForFunction(()=>window.greeting?.startsWith("Clerk:"),null,{timeout:8000});
    console.log("Invitation, Kame Game scene and saved Kaiba unlock passed.");
  } catch(e){await s.shot("failure");console.error(s.errors,e);process.exitCode=1;}
  finally {await s.close();}
})();
