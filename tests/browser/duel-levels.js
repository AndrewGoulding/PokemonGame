"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{Realms.enter(p,"hub");Realms.enter(p,"duel");},{map:"DH_02",x:10,y:4,facing:"up"},{out:"/tmp/duel-levels"});
  try{
    await s.boot();
    await s.eval(()=>{
      const D=DuelMonsters,create=D.create;
      D.create=opts=>{
        const d=create(opts);
        d.run=async()=>{
          d.players[0].zones[0]=D.newZone(D.newCard(D.numberOf("Blue-Eyes Ultimate Dragon"),0));
          d.phase="battle";d.turn=3;
          await d.battlePhase(0);
          return {winner:0};
        };
        return d;
      };
      window.match=DuelScreen.open({cards:YUGIOH_CARDS,deck:[],foe:{name:"Test",deck:[]}});
    });
    await s.wait(1100);await s.shot("field");
    await s.press("x");await s.wait(700);await s.shot("detail");
    const rows=await s.eval(()=>{
      const g=document.createElement("canvas").getContext("2d");
      const out=[];
      let stars=[];
      g.drawImage=(img,x)=>{if(img.src?.endsWith("/trunk/star.png"))stars.push(x);};
      const surface=GbaMenus.Surface();
      YUGIOH_CARDS.cards.forEach((c,n)=>{
        if(!(c?.[5]>=10))return;
        stars=[];
        TrunkScreen.detail(g,surface,n,YUGIOH_CARDS);
        out.push([c[0],c[5],stars]);
      });
      return out;
    });
    assert(rows.some(([,level])=>level===12));
    for(const [name,level,x] of rows){
      assert.equal(x.length,level,name);
      assert(x[0]>=8 && x.at(-1)+8<=104,name);
      if(level>10)assert.equal(x[0]+x.at(-1)+8,112,name);
    }
    console.log(rows.length,"high-level card layouts passed");
  }finally{await s.close();}
})();
