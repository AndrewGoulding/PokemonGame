"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{p.party=[Object.assign(Party.create("Gyarados",40,{moves:["Splash"]}),{item:"gyaradosite"})];},
    {map:"PalletTown",x:10,y:10},{out:"/tmp/gyarados-fit"});
  try{
    await s.boot();
    await s.eval(()=>{
      const run=BattleScreen.run,choose=Battle.prototype.choose;
      Battle.prototype.choose=function(side,c){
        if(side==="p1"&&c.type==="move"&&this.turn===1)c.mega=true;
        return choose.call(this,side,c);
      };
      BattleScreen.run=cfg=>run({...cfg,levelCap:100});
      Game.wildBattle("Magikarp",20);
    });
    for(const species of ["Gyarados","Gyarados-Mega"]){
      let ready=false;
      for(let i=0;i<150;i++){
        if(await s.eval(n=>BattleScreen._test.view?.p1?.species===n&&!!GbaMenus.showing,species)){ready=true;break;}
        await s.press("z");
      }
      assert(ready,species);
      await s.shot(species);
      const bounds=await s.eval(()=>{
        const f=document.getElementById("field").getBoundingClientRect();
        const img=document.getElementById("sprite-player"),b=img.getBoundingClientRect();
        const id=DEX[BattleScreen._test.view.p1.species].id;
        return [b.top+SPRITE_METRICS.backTop[id]*b.height/96,b.bottom-SPRITE_METRICS.back[id]*b.height/96]
          .map(y=>(y-f.top)*112/f.height);
      });
      console.log(species,bounds);
      assert(bounds[0]>=45.95&&bounds[1]<=110.1);
    }
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
