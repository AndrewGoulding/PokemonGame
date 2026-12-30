"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    const t=p.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",
      cleared:[0,1,2,3,4,5,7,8,9,11,13,42,15,17,19,20,60],
      story:["base","Team formation","Luminous Cave","Medicham","Lombre","Dive","Relic mail",
        "Relic rumor","Shiftry","Clear Wing","Southern Island","Surf","Lugia","Ho-Oh","Farewell"]});
    RescueStory.nextDay(t);
  },{map:"RescueBase",x:17,y:20,facing:"down"},{storage:{"pokemon-sound":"off"},out:process.env.GATES_OUT||"/tmp/rescue-gates"});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue;
    return {idle:Overworld.idle(),menu:GbaMenus.showing,day:t.baseMorning,story:t.story,
      text:document.querySelector(".rescue-opening")?.getAttribute("aria-label")||""};
  });
  async function through(done,shot){
    for(let i=0;i<450;i++){
      const p=await state();
      if(shot&&p.text){await s.shot(shot);shot=null;}
      if(done(p))return p;
      await s.press("z",65);
    }
    throw Error(JSON.stringify(await state()));
  }
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    const mornings=["Meteor report","Western expedition","Kecleon robbery"];
    for(const [i,key] of mornings.entries()){
      assert.equal((await state()).day,key);
      const p=await through(p=>p.idle&&!p.day&&p.story.includes(key),key);
      assert.deepEqual(mornings.filter(k=>p.story.includes(k)),mornings.slice(0,i+1));
      console.log(key);
      if(i<2){
        assert(await s.eval(()=>{
          const t=Game.player.realms.rescue;
          Rescue.begin(t,0,1);Rescue.fail(t);
          return Save.write(Game.player).ok;
        }));
        await s.page.reload({timeout:120000});await s.boot();
      }
    }
    await s.eval(async()=>{
      Game.player.realms.rescue=Rescue.load({hero:"Pikachu",partner:"Squirtle",cleared:[0,1,17,40],
        story:["awake","Medicham","Lombre","Dive","Wish Stone","Gengar missing","Escort","9-Tail Crest","Murky escort"]});
      await Overworld.teleport({map:"MysteryDungeon",x:35,y:16,facing:"up"});
    });
    await s.wait(600);
    for(const invite of [false,true]){
      await s.press("z");
      await through(p=>p.menu==="yesno");
      await s.shot(invite?"accept":"decline");
      if(!invite)await s.press("ArrowDown");
      await s.press("z");
      if(invite){
        await through(p=>p.menu==="yesno","joined");
        await s.press("ArrowDown");await s.press("z");
      }
      const p=await through(p=>p.idle&&!p.menu);
      assert.equal(p.story.includes("Gardevoir"),invite);
    }
    assert.deepEqual(await s.eval(()=>{
      const t=Player.load(JSON.parse(Player.serialize(Game.player))).player.realms.rescue;
      return [RescueFriends.level(t,"Gardevoir"),RescueMoves.known(t,"Gardevoir")];
    }),[5,["Confusion","Double Team","Teleport","Growl"]]);
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Gardevoir refusal, invitation and saved moves passed.");
  }finally{console.log(await state());await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
