"use strict";
const T=require("./lib"),assert=require("node:assert/strict"),fs=require("node:fs");
const out="/tmp/player-throws";
(async()=>{
  const s=await T.start(p=>{
    Object.assign(p,{look:"custom",body:"female",race:"goomba"});
    p.party.push(Party.create("Mew",40));
  },{map:"PalletTown",x:10,y:10},{out});
  try{
    await s.boot();
    await s.eval(()=>RacePortraits.ready.then(()=>true));
    const races=await s.eval(()=>Object.keys(REALM_RACES));
    const errors=[];
    for(const race of races)for(const body of ["male","female"]){
      const report=await s.eval(({race,body})=>{
        const p={race,body,look:"custom"};
        if(!RacePortraits.release(p))return null;
        const canvas=(width,height)=>Object.assign(document.createElement("canvas"),{width,height});
        const render=appearance=>RacePortraits.portrait({...p,appearance},320,canvas);
        const pixels=c=>new Uint32Array(c.getContext("2d").getImageData(0,0,64,320).data.buffer);
        const base=pixels(render({})),missed=new Set();
        function check(label,appearance){
          const changed=pixels(render(appearance));
          for(let f=0;f<5;f++){
            const start=f*4096;
            if(!changed.subarray(start,start+4096).some((v,i)=>v!==base[start+i]))missed.add(label+"-"+f);
          }
        }
        check("skin",{skin:"deep"});
        check("hair",{hair:"blue"});
        const clothing={},items=KalosFashion.allItems();
        for(const item of items){
          if(!clothing[item.category])clothing[item.category]=item.id;
          check(item.category,{clothing:{[item.category]:item.id}});
        }
        delete clothing.dress;
        return {errors:[...missed],url:render({clothing}).toDataURL(),count:items.length};
      },{race,body});
      if(!report)continue;
      if(report.errors.length)errors.push([race,body,...report.errors]);
      console.log(race,body,report.count,report.errors.join(","));
      fs.writeFileSync(out+"/"+race+"-"+body+".png",Buffer.from(report.url.split(",")[1],"base64"));
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
