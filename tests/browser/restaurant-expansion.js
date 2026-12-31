"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.flags.gameClear=true;
    p.flags.celadonRestaurant={paidThrough:0,profits:0,best:0,seating:2,menu:2};
  },{map:"CeladonCity_Restaurant",x:11,y:4,facing:"down"});
  try{
    await s.boot();
    await s.shot("restaurant-expanded");
    const layout=await s.eval(()=>{
      // At this camera position map tile (4,0) starts at canvas (0,32).
      const g=document.getElementById("world").getContext("2d");
      const block=(x,y,w)=>g.getImageData((x-4)*16,32+y*16,w*16,16).data.join(",");
      return {
        aisles:[8,13].map(x=>block(x,7,1)===block(7,7,1)),
        windows:[8,12,16].map(x=>block(x,1,2)===block(4,1,2)),
        gaps:[10,14].map(x=>block(x,1,2)===block(6,1,2)),
        distinct:block(4,1,2)!==block(6,1,2)
      };
    });
    assert.deepEqual(layout,{aisles:[true,true],windows:[true,true,true],gaps:[true,true],distinct:true});
    console.log("Both expanded aisles match the floor and all four windows are evenly spaced.");
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
