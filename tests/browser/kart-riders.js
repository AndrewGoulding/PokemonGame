"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(()=>{},{map:"RealmHub",x:11,y:15,facing:"down"});
  try{
    const result=await s.eval(async()=>{
      await RacePortraits.ready;
      const races=Object.keys(REALM_RACES),unique=new Set();
      const preview=document.createElement("canvas");
      preview.width=64*races.length;preview.height=318;
      const g=preview.getContext("2d");
      const item=category=>KalosFashion.items().find(i=>i.category===category&&i.color==="Red").id;
      const clothing={shirt:item("shirt"),hat:item("hat"),bag:item("bag")};
      for(const [index,race] of races.entries()){
        const p={body:"male",race},original=RacePortraits.rider(p);

        p.appearance={clothing};
        const dressed=RacePortraits.rider(p);
        if(original.face.toDataURL()===dressed.face.toDataURL()||original.back.toDataURL()===dressed.back.toDataURL())
          throw Error("No garment change for "+race);
        g.drawImage(dressed.face,index*64,0);
        g.drawImage(dressed.back,index*64,90);
        g.drawImage(CharacterArt.figure(p,1),index*64,166);
        for(const [body,rider] of [original,RacePortraits.rider({...p,body:"female"})].entries()){
          const model=KartModel.create(rider),poses=new Set();
          for(let i=0;i<16;i++){
            const angle=i*Math.PI/8,frame=model(angle);
            if(frame!==model(angle-2*Math.PI))throw Error("Rotation was not cached");
            const pixels=frame.getContext("2d").getImageData(0,0,64,64).data;
            let area=0;
            for(let k=0;k<4096;k++)if(pixels[4*k+3]){
              area++;
              if(k%64===0||k%64===63||k<64||k>=4032)throw Error("Clipped kart "+race);
            }
            if(area<400)throw Error("Incomplete kart "+race);
            poses.add(frame.toDataURL());
          }
          if(poses.size!==16)throw Error("Missing kart view "+race);
          unique.add(model(0).toDataURL());
          for(const [row,angle] of [0,Math.PI/8,Math.PI/2,Math.PI].entries())
            g.drawImage(model(angle),index*64+32*body,190+32*row,32,32);
        }
      }
      return {count:races.length,unique:unique.size,preview:preview.toDataURL()};
    });
    assert.equal(result.count*2,result.unique);
    require("node:fs").writeFileSync("/tmp/kart-riders.png",Buffer.from(result.preview.split(",")[1],"base64"));
    console.log(result.unique+" distinct drivers with 16 cached views each.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
