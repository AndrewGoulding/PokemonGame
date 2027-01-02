"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.johto={init:true,f:{FLAG_BEAT_AZALEA_ROCKETS:true},v:{VAR_UNK_4075:1,VAR_UNK_4080:1}};
    const lead=Party.create("Mewtwo",100);
    lead.moves[0]={name:"Psychic",pp:99};
    p.party=[lead];
  },{map:"AzaleaTown",x:15,y:18,facing:"left"},{out:"/tmp/azrival"});
  try{
    await s.boot();
    await s.eval(()=>Screen.setCharDelay(1));
    await s.walk("left",1);
    const seen=new Set();
    for(let i=0;i<500;i++){
      const {pos,npc,text,done}=await s.eval(()=>({
        pos:Overworld.position(),npc:Overworld.personPosition("obj_T23_gsrivel"),
        text:document.querySelector("#textbox").innerText,
        done:Game.player.flags.johto.v.VAR_UNK_4075===2 && Overworld.idle()
      }));
      const moment=text.includes("Tell me")?"before":text.includes("I hate the weak")?"after":null;
      if(moment&&!seen.has(moment)){
        assert.equal(npc?.x,pos.x+1);assert.equal(npc.y,pos.y);
        await s.shot(moment);seen.add(moment);
      }
      if(done){
        assert(!npc);assert.deepEqual([...seen],["before","after"]);
        console.log("Silver visible on both sides of the battle, then departed.");return;
      }
      if(s.errors.some(e=>e.includes("Error:")))throw Error(s.errors.join("\n"));
      await s.press("z",75);
    }
    throw Error(JSON.stringify(await s.eval(()=>[Overworld.position(),Game.player.flags.johto.v,document.body.innerText])));
  }catch(e){await s.shot("failure");throw e;}finally{await s.close();}
})();
