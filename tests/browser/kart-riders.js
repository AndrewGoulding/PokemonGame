"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(()=>{},{map:"RealmHub",x:11,y:15,facing:"down"});
  try{
    const result=await s.eval(async()=>{
      await RacePortraits.ready;
      const races=Object.keys(REALM_RACES),unique=new Set();
      const preview=document.createElement("canvas");
      preview.width=64*races.length;preview.height=190;
      const g=preview.getContext("2d");
      const item=category=>KalosFashion.items().find(i=>i.category===category&&i.color==="Red").id;
      const clothing={shirt:item("shirt"),hat:item("hat"),bag:item("bag")};
      for(const [index,race] of races.entries()){
        const p={body:"male",race},original=RacePortraits.rider(p);
        unique.add(original.back.toDataURL());
        p.appearance={clothing};
        const dressed=RacePortraits.rider(p);
        if(original.face.toDataURL()===dressed.face.toDataURL()||original.back.toDataURL()===dressed.back.toDataURL())
          throw Error("No garment change for "+race);
        g.drawImage(dressed.face,index*64,0);
        g.drawImage(dressed.back,index*64,90);
        g.drawImage(CharacterArt.figure(p,1),index*64,166);
      }
      return {count:races.length,unique:unique.size,preview:preview.toDataURL()};
    });
    assert.equal(result.count,result.unique);
    require("node:fs").writeFileSync("/tmp/kart-riders.png",Buffer.from(result.preview.split(",")[1],"base64"));
    console.log(result.count+" distinct drivers with fitted front and rear outfits.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
