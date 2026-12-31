"use strict";
// Use the real scene director and dialogue renderer. Advance intervening
// text automatically and stop for keyboard input at selected camera marks.
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.realms.area="hub";
    Object.assign(p.realms.rescue,{hero:"Mudkip",partner:"Charmander",cleared:[0,1,2,3,4,5,7],
      story:["awake","friends","Whiscash"],nicknames:{Charmander:"Ember"}});
  },{map:"MysteryDungeon",x:32,y:20,facing:"up"},{out:"/tmp/rescue-thunder-trail",storage:{"pokemon-sound":"off"}});
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();
    await s.page.waitForFunction(()=>Overworld.idle());
    await s.eval(()=>{
      const t=Game.player.realms.rescue;
      const read=text=>{
        if(/Gyaoooh|Are you OK|what should we do|Kwaaaaa|Gasp, gasp.*shock|We held a town meeting|Take care!$|^Ember: Yup! Thank you/.test(text)){
          return RescueOpening.say(text);
        }
      };
      const answers=[1,1,1,1,1,0,1];
      window.trailMenus=[];
      const choose=(_,x,y,options)=>{
        trailMenus.push(options);
        return answers.shift();
      };
      window.trailRun=(async()=>{
        for(const id of [5,7])await RescueDirector.play(t,RescueStory.scene(t,id,true),read,choose);
        const event=RescueStory.events(t,true).find(entry=>entry.key==="Fugitives");
        await RescueDirector.play(t,event.lines,read,choose);
        return answers.length;
      })();
    });
    for(const [tag,label] of [["summit","Gyaoooh"],["rescue","Are you OK"],["hill","what should we do"],
      ["cry","Kwaaaaa"],["yard","Gasp, gasp"],["warning","We held a town meeting"],
      ["sendoff","Take care!"],["trail","Yup! Thank you"]]){
      await s.page.waitForSelector('.rescue-opening[aria-label*="'+label+'"]',{timeout:10000});
      await s.wait(150);await s.shot(tag);await s.press("z");
    }
    assert.equal(await s.eval(()=>trailRun),0);
    const menus=await s.eval(()=>trailMenus);
    assert.equal(menus.length,7);
    assert.deepEqual(menus[4],["...Listen, Ember.","...Hey, Ember."]);
    assert(!await s.eval(()=>RescueDirector.active));
    // Keep normal timing for the charge, two clashes and final whiteout.
    await s.page.emulateMedia({reducedMotion:"no-preference"});
    await s.eval(()=>{
      const t=Game.player.realms.rescue;
      window.freezeRun=RescueDirector.play(t,RescueStory.scene(t,13,true).slice(0,25),
        text=>/Get them!|Cease this at once|Cease fighting/.test(text)?RescueOpening.say(text):undefined);
    });
    for(const [title,words] of [["charge","Get them!"],["interrupt","Cease this at once"],["peace","Cease fighting"]]){
      await s.page.waitForSelector('.rescue-opening[aria-label*="'+words+'"]',{timeout:20000});
      await s.wait(150);await s.shot(title);await s.press("z");
    }
    await s.eval(()=>freezeRun);
    assert(!await s.eval(()=>RescueDirector.active));
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
    console.log("Mt. Thunder, Xatu, the accusation, departure, camp arrival and Mt. Freeze passed.");
  }finally{await s.shot("last");await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
