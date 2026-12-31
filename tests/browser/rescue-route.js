"use strict";
const assert=require("node:assert/strict");
const {plan}=require("./rescue-walkthrough");

const readText=()=>(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent);

// Keyboard controls shared by the story routes that start at the team base.
function controls(s,state,save,legends=false,wish){
  async function advance(test,max=2000){
    for(let i=0;i<max;i++){
      const p=await state();
      if(test(p))return p;
      if(p.menu==="yesno"&&(await s.eval(readText)).includes("Give a nickname to"))await s.press("ArrowDown");
      if(i%200===0)console.log(i,p.map,p.x,p.y,p.menu);
      await s.press("z",60);
    }
    throw Error(JSON.stringify(await state()));
  }
  const idle=p=>p.idle&&!p.menu;
  const walk=async(dir,axis,value,map)=>{
    for(let i=0;i<300;i++){
      const p=await state();
      if(idle(p)&&(map?p.map===map:p[axis]===value))return;
      if(idle(p))await s.press("Arrow"+dir,125);
      else await s.wait(90);
    }
    throw Error(JSON.stringify(await state()));
  };
  async function register(move){
    const index=await s.eval(m=>RescueActions.options(Game.player.realms.rescue).indexOf(m),move);
    assert(index>=0,move);
    await s.wait(320);
    await s.press("Escape");
    await s.wait(450);
    for(let i=0;i<5;i++){
      if(await s.eval(()=>document.querySelector(".rescue-opening")?.getAttribute("aria-label")==="Moves"))break;
      await s.press("ArrowDown");
    }
    await s.press("z");
    for(const name of ["moves","actions"]){
      await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice",null,{timeout:5000});
      await s.wait(250);
      for(let i=0;i<(name==="actions"?1:index);i++)await s.press("ArrowDown");
      await s.shot(name);
      await s.press("z");
    }
    await s.press("x");
    await advance(idle,25);
    assert.equal(await s.eval(()=>{
      const t=Game.player.realms.rescue;
      return t.run.setMoves?.[RescueFriends.leader(t)];
    }),move);
  }
  async function dungeon(zone,label,last=0,stopAt=null,answers=[]){
    let prev="",repeat=0,invitations=0;
    const captured=new Set();
    const kb=s.page.keyboard;
    const total=await s.eval(id=>Rescue.floorCount(id),zone);
    const rescue=zone===26&&!(await state()).story.includes("Wish Stone");
    // An unoccupied summit or final chamber returns directly to base.
    const resident={5:"Zapdos",9:"Moltres",11:"Articuno",20:"Lugia",21:"Deoxys",23:"Mewtwo",26:"Jirachi"}[zone];
    const emptyCave=resident&&(await state()).story.includes(resident);
    const reserve=[15,17,19].includes(zone)?0:4;
    // Allow for the Sky Tower ending and the longer Stormy Sea descent.
    const limit=[20,23,27].includes(zone)?14000:[17,19].includes(zone)?6400:3200;
    for(let i=0;i<limit;i++){
      const a=await s.eval(plan,zone);
      if(process.env.FOREST_SCENES&&i&&i%100===0){console.log("Turn check",a);await s.shot(label+"-progress");}
      if(legends&&s.errors.some(e=>!e.includes("404")))throw Error(s.errors.join("\n"));
      if(a.end){
        assert(rescue?(await state()).story.includes("Wish Stone"):a.cleared.includes(zone),"Expedition ended on floor "+last);
        assert.equal(last,rescue?19:emptyCave||zone===62||zone===53?total-1:total);
        assert.equal(answers.length,0,"Missing recruitment prompt");
        if(zone===26&&!rescue&&!emptyCave&&(wish===undefined||wish===2))assert(captured.has("Jirachi offer"));
        assert.equal(a.map,zone>=75?"MakuhitaDojo":"RescueBase");
        if(zone===28)assert.equal(invitations,process.env.SOLAR_ACCEPT?1:3,"Expected the invitation, second offer and final decision");
        await save(label);
        return;
      }
      if(a.busy){
        const p=await state();
        if((zone===53||zone===28)&&a.naming){
          await s.wait(950);
          await s.press("ArrowDown");await s.press("ArrowDown"); // Uppercase row
          await s.press("z");await s.press("ArrowRight");await s.press("z");
          await s.press("m");await s.shot("nickname");await s.press("z");
          await s.page.waitForSelector(".naming-canvas",{state:"detached",timeout:5000});
          continue;
        }
        if(zone===28&&p.menu==="yesno"&&p.cleared.includes(28)&&p.text?.includes("nickname")){
          const name=captured.has("Latios")?"Latias":"Latios";
          assert(p.text.includes(name),p.text);
          captured.add(name);
          await s.shot(name+"-offer");
          if(name==="Latias")await s.press("ArrowDown");
          await s.press("z");continue;
        }
        if(zone===53&&p.menu==="yesno"&&!captured.has("artist")&&
            (await s.eval(readText)).includes("nickname")){
          captured.add("artist");await s.wait(250);await s.shot("nickname-offer");
        }
        if(zone===62&&p.depth===99&&p.menu==="multichoice"){
          const prompt=await s.eval(readText);
          assert.match(prompt,/Allow Celebi|Are you sure/);
          assert(answers.length,"Unexpected Celebi prompt");
          await s.wait(300);
          if(answers.shift())await s.press("ArrowDown");
          await s.shot(label+"-choice-"+answers.length);
        }
        if(zone===40&&p.depth===19&&p.menu==="multichoice"&&!captured.has("judge")){
          assert(!p.cleared.includes(40));
          captured.add("judge");
          await s.wait(250);await s.shot("judge");
        }
        // Do not send A during a cutscene pause. It can land on the
        // newly opened wish menu and accept the first option.
        if(zone===26&&p.depth===99&&!p.menu){await s.wait(60);continue;}
        if(zone===26&&p.depth===99&&p.menu==="multichoice"&&!captured.has("wish")&&
           /What is your\s+wish/.test(await s.eval(readText))){
          captured.add("wish");
          assert(Number.isInteger(wish));
          await s.wait(250);
          for(let j=0;j<wish;j++)await s.press("ArrowDown");
          assert.equal(await s.eval(()=>Number(document.querySelector('.rescue-opening[data-mode="choice"]').dataset.cursor||0)),wish);
          await s.shot("wish-"+wish);
        }
        // Keep species names on automated dungeon routes.
        if(p.menu==="yesno"&&zone!==53&&(await s.eval(readText)).includes("nickname")){
          await s.press("ArrowDown");await s.press("z");continue;
        }
        if(legends&&p.menu==="yesno"){
          const text=await s.eval(readText);
          if(/wants to join/.test(text)){
            if(zone===26&&text.includes("Jirachi"))captured.add("Jirachi offer");
            if(text.includes("Jirachi")&&wish===undefined||/Zapdos|Moltres|Articuno|Lugia|Deoxys|Ho-Oh|Mewtwo/.test(text))await s.shot(label+"-join");
            else await s.press("ArrowDown");
          }
        }
        if(zone===28&&p.menu==="yesno"&&!p.cleared.includes(28)){
          const text=await s.eval(readText);
          if(/wants to join/.test(text))await s.press("ArrowDown");
        }
        if(zone===28&&p.cleared.includes(28)&&p.menu==="multichoice"){
          // Refuse twice to hear Alakazam's warning, then accept both siblings.
          await s.wait(300);
          if(++invitations<3&&!process.env.SOLAR_ACCEPT)await s.press("ArrowDown");
          await s.shot("invitation-"+invitations);
        }
        if(p.zone===16&&p.depth>=2&&!captured.has(p.depth)){
          await s.wait(3000); // Let the floor banner clear the rescuers.
          await s.shot("encounter-"+p.depth);
          captured.add(p.depth);
        }
        if(zone===15&&p.cleared.includes(15)&&p.menu==="multichoice"&&!captured.has("sendoff")){
          captured.add("sendoff");
          await s.shot("sendoff");
        }
        if(zone===17&&p.cleared.includes(17)&&(!p.menu||p.menu==="dialogue")){
          const {text,set}=await s.eval(()=>({text:(document.querySelector(".rescue-opening")?.getAttribute("aria-label")||document.getElementById("textbox").textContent),set:RescueDirector.set}));
          if(set==="101/68"&&!captured.has("reunion")){
            assert.equal(text,"","The last line before the credits must be cleared");
            captured.add("reunion");
            await s.page.waitForFunction(()=>RescueDirector.set==="101/68"&&RescueDirector.frame>=1570,null,{timeout:40000});
            await s.shot("reunion");
          }
          if(set==="177/1"&&!p.menu&&!captured.has("end-card")){
            assert.equal(text,"");
            assert(captured.has("reunion"));
            captured.add("end-card");
            await s.wait(900);await s.shot("end-card");
          }
          for(const [key,part] of [["meteor","shooting star"],["farewell","I have to leave"],["epilogue","A new adventure"]]){
            if(!captured.has(key)&&text.includes(part)){
              await s.shot(key);
              captured.add(key);
            }
          }
        }
        if(zone===17&&p.cleared.includes(17)&&p.menu==="yesno"){
          assert(captured.has("end-card"),"Expected the reunion and END card before the save prompt");
          await s.shot("save-prompt");
        }
        if(zone===17&&p.cleared.includes(17)&&p.menu==="multichoice"){
          await s.shot("credits");
          await s.press("x");
          continue;
        }
        if(zone===0&&p.menu==="yesno"&&p.depth<3&&p.done?.includes(p.depth)){
          await s.press("ArrowDown");
        }
        await s.press("z",60);
        continue;
      }
      if(a.depth!==last){
        assert.equal(a.depth,++last);
        console.log(label,last,a.target,a.bosses,a.belly,a.hp,a.pp);
        if(zone===13||zone===40){
          assert.equal(await s.eval(()=>Game.player.realms.rescue.run.escort),"Gengar #9999");
          if(last%5===0||last>=total-1)await save(label+last);
        }
        if(legends){
          if(last===total){
            assert.equal(a.target,label);
            if(zone!==7)assert.equal(a.bosses,1);
          }
          if(zone===21&&last<total)assert.match(a.mirage,/^Deoxys [ADS]$/);
          if(last%5===0||last>=total-1)await save(label+last);
        }
        if([28,29,36].includes(zone)){
          if(last%5===0||[11,16,19,24].includes(last))await save(label+last);
          if(zone===29&&last===25){assert.equal(a.target,"Latios");assert.equal(a.bosses,1);}
          if(zone===28&&last===25)assert.equal(a.target,undefined);
        }
        if(zone===42&&last===10)assert.equal(a.bosses,label==="forest"?3:undefined);
        if(zone===27){
          const name={15:"Regirock",25:"Regice",35:"Registeel"}[last];
          if(name){assert.equal(a.bosses,1);assert.equal(a.target,name);}
          if(last%5===0||[16,26,36,99].includes(last)||a.mew)await save("floor"+last);
        }
        if(zone===19){
          if(last===40){assert.equal(a.bosses,1);assert.equal(a.target,"Kyogre");}
          if(last%5===0||last===39)await save("floor"+last);
        }
        if(zone===17){
          assert.equal(a.zone,last<=25?17:18);
          if(last===34){assert.equal(a.bosses,1);assert.equal(a.target,"Rayquaza");}
          if(last>=32||last%5===0)await save("floor"+last);
        }
        if(zone===15){
          assert.equal(a.zone,last<=23?15:16);
          if(last===25)assert.equal(a.target,undefined);
          if(last===26){assert.equal(a.bosses,1);assert.equal(a.target,"Groudon");}
          if(last>=23||last%5===0)await save("floor"+last);
        }
        await s.shot(label+"-"+last);
        if(last===stopAt)return;
      }
      if(zone===26&&last===99&&a.bosses==null&&!captured.has("drops")){
        captured.add("drops");
        assert.equal((await state()).wish,wish);
        await s.shot("prizes-"+wish);
      }
      const key=[last,a.k,a.turn].join();
      repeat=key===prev?repeat+1:0;prev=key;
      assert(!a.blocked&&repeat<12,JSON.stringify(a));
      if([20,23,26,27,34,35,37,60].includes(zone)&&!a.attack&&!a.bosses&&a.belly<15){
        const slot=await s.eval(()=>{
          const t=Game.player.realms.rescue,bag=RescueBag.slots(t);
          const food=bag.findIndex(([id,,sticky])=>!sticky&&[82,83,85,70].includes(id));
          return food<0&&[20,23].includes(t.run.zone)?bag.findIndex(([id,,sticky])=>!sticky&&id===84):food;
        });
        if(slot>=0){
          await s.wait(350);
          await s.press("Backspace");
          await s.page.waitForSelector('.rescue-opening[data-mode="items"]',{timeout:5000});
          if(slot>=10)await s.press("ArrowRight");
          for(let j=0;j<slot%10;j++)await s.press("ArrowDown",70);
          await s.press("z");
          await s.press("z");
          continue;
        }
      }
      if(!a.escaping&&!a.attack&&!a.poisoned&&!a.bosses&&a.hp<a.max*(zone===28?0.9:0.6)&&a.belly>25){await s.press(".",85);continue;}
      let smoke=false;
      if(zone===27&&!a.bosses)a.pp=0;
      if([17,19,27].includes(zone)&&a.bosses&&a.attack){
        const boss=await s.eval(()=>{
          const t=Game.player.realms.rescue,r=t.run,foe=r.board?.foes[0];
          return {whiff:foe?.fx?.whiff,move:r.setMoves?.[t.hero],
            pp:RescueActions.options(t).includes("Smokescreen")&&RescueMoves.pp(t,t.hero,"Smokescreen")};
        });
        if(boss.pp&&boss.move!=="Smokescreen"){await register("Smokescreen");continue;}
        smoke=boss.move==="Smokescreen";
        if(smoke&&boss.whiff)a.pp=0;
      }
      if(!smoke&&[15,17,19].includes(zone)&&a.attack&&a.pp===0){
        const move=await s.eval(()=>{
          const t=Game.player.realms.rescue;
          return RescueActions.options(t).find(m=>["Scratch","Metal Claw","Ember","Water Gun","Tackle","Mud-Slap"].includes(m)&&RescueMoves.pp(t,t.hero,m)>0);
        });
        if(move){await register(move);continue;}
      }
      const dirs=[["Down"],["Down","Right"],["Right"],["Up","Right"],["Up"],["Up","Left"],["Left"],["Down","Left"]][a.d];
      const keys=[...(a.attack?["c"]:dirs.length===2?["r"]:[]),...dirs.map(d=>"Arrow"+d)];
      for(const k of keys)await kb.down(k);
      await s.wait(78);
      for(const k of keys.reverse())await kb.up(k);
      if(a.attack){
        let useMove=a.pp>(a.depth<total?reserve:0);
        if([19,27].includes(zone)&&useMove){
          const blocked=await s.eval(()=>{
            const t=Game.player.realms.rescue,r=t.run,m=r.setMoves?.[t.hero];
            return RescueCombat.allowed(r.fx,m)?null:{move:m,fx:r.fx};
          });
          if(blocked){console.log("Move unavailable",blocked);useMove=false;}
        }
        await s.press(useMove?"v":"z",65);
      }
      await s.page.waitForFunction(()=>Overworld.idle()||GbaMenus.showing||!Game.player.realms.rescue.run,null,{timeout:500}).catch(()=>{});
    }
    throw Error("Dungeon timeout");
  }
  async function destination(zone,label){
    await walk("Down","y",25);
    await s.press("ArrowDown",95);
    await s.page.waitForFunction(()=>GbaMenus.showing==="multichoice");
    const index=await s.eval(zone=>{
      const t=Game.player.realms.rescue;
      return [...new Set(Rescue.groups.slice(0,-1).flatMap(g=>g[1]))].filter(i=>!RescueStory.lock(t,i)).indexOf(zone);
    },zone);
    assert(index>=0);
    for(let i=0;i<index;i++)await s.press("ArrowDown",70);
    await s.shot(label+"-map");
  }
  async function enter(zone,label){
    await destination(zone,label);
    const p=await advance(p=>p.zone!=null&&idle(p),300);
    assert.equal(p.zone,zone);
    if(!legends&&zone&&![28,29,36].includes(zone))await register(zone===19?"Scratch":"Ember");
    await dungeon(zone,label);
  }
  return {idle,advance,walk,enter,dungeon,destination,register};
}
// Capture in-game frames while the keyboard route advances the text.
function watchWishScenes(s){
  const press=s.press,seen=new Set();
  const markers={
    lost:/find a way out/,rescue:/come to rescue/,reward:/safe!|so sorry, Ekans/,
    voice:/still sleepy/,arrival:/I'm Jirachi/,awake:/Eyes wide open/,
    power:/Taaaaa/,sleep:/deep sleep/,area:/obtained the Friend Area/i
  };
  s.press=async(...args)=>{
    const text=await s.eval(readText);
    for(const [tag,match] of Object.entries(markers)){
      if(!seen.has(tag)&&match.test(text)){
        seen.add(tag);console.log(tag,text);await s.shot(tag);
      }
    }
    return press(...args);
  };
}
function watchForestScenes(s){
  const press=s.press,seen=new Set();
  s.press=async(...args)=>{
    const text=await s.eval(readText);
    for(const [tag,marker] of Object.entries({
      maze:"Defeat the opposing",discovery:"someone there",celebi:"Time Travel",left:"left dejectedly",joined:"Celebi joined",
      absent:"no one here",lost:"lost my bearings",relief:"glad to see you",pack:"nothing we can do",
      flag:"design of that flag",artist:"Smeargle joined",clear:"cleared the dungeon"
    })){
      if(!seen.has(tag)&&text.replace(/\s+/g," ").includes(marker)){
        seen.add(tag);console.log(tag,text);await s.shot(tag);
      }
    }
    return press(...args);
  };
  return seen;
}
module.exports={controls,watchForestScenes,watchWishScenes};
