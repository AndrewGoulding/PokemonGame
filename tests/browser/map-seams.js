"use strict";
const T=require("./lib"),assert=require("node:assert/strict");
(async()=>{
  const s=await T.start(p=>{
    p.repelSteps=9999;
    p.flags.gameClear=true;
  },{map:"FuchsiaCity",x:3,y:19,facing:"left"},{out:"/tmp/map-seams",storage:{"pokemon-sound":"off"}});
  try{
    await s.boot();
    await s.eval(()=>{
      const canvas=document.getElementById("world"),g=canvas.getContext("2d"),draw=g.drawImage;
      window.check={frames:0,shared:0,bad:0,black:0};
      let parts=new Set();
      g.drawImage=function(img,...a){
        if(/maps\/(FuchsiaCity|Route18|DiglettsCave_B1F)(-top|-border|-anim)?\.png$/.test(img.src)){
          if(!a.every(Number.isInteger))check.bad++;
          if(/(FuchsiaCity|Route18|DiglettsCave_B1F)\.png$/.test(img.src)){
            const [sx,sy,w,h,x,y,dw,dh]=a;
            if(a.length!==8||w!==dw||h!==dh||x<0||y<0||x+w>240||y+h>192)check.bad++;
            parts.add(img.src);
          }
        }
        return draw.call(this,img,...a);
      };
      function sample(){
        if(window.sampling&&parts.size){
          if(parts.size>1)check.shared++;
          check.frames++;
          const pixels=g.getImageData(0,0,240,192).data;
          const rows=new Uint16Array(192),cols=new Uint16Array(240);
          for(let i=0;i<pixels.length;i+=4){
            if(Math.max(pixels[i],pixels[i+1],pixels[i+2])<16){
              rows[Math.floor(i/960)]++;cols[(i/4)%240]++;
            }
          }
          check.black=Math.max(check.black,...rows,...cols);
        }
        parts.clear();
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    for(const [map,x,y,dir,to] of [
      ["FuchsiaCity",3,19,"Left","Route18"],["Route18",56,9,"Right","FuchsiaCity"],
      ["DiglettsCave_B1F",55,50,"Right"],["DiglettsCave_B1F",71,60,"Down"]
    ]){
      await s.eval(async loc=>{await Overworld.teleport(loc);Overworld.setAvatar("bike");},{map,x,y,facing:dir.toLowerCase()});
      await s.wait(500);
      await s.eval(()=>{window.sampling=true;window.check={frames:0,shared:0,bad:0,black:0};});
      await s.press("Arrow"+dir,800);
      await s.wait(300);
      const result=await s.eval(()=>{window.sampling=false;return {...check,...Overworld.position()};});
      console.log(map,dir,result);
      await s.shot(map+"-"+dir);
      assert.equal(result.map,to||map);
      assert(result.frames>5&&(!to||result.shared>0));
      assert(to||Math.abs(result.x-x)+Math.abs(result.y-y)>3);
      assert.equal(result.bad,0);
      assert(result.black<40);
    }
    assert.deepEqual(s.errors.filter(e=>!e.includes("404")),[]);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
