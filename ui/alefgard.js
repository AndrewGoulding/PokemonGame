window.AlefgardScreen=(()=>{
  "use strict";
  function draw(g,map,x,y){
    if(map!=="RealmHub"&&map!=="Alefgard")return;
    g.save();
    g.translate(Math.round(x)+8,Math.round(y)+8);
    if(map==="RealmHub"){
      g.translate(Alefgard.gate.x*16,Alefgard.gate.y*16);
      for(const [w,h,color] of [[12,18,"#482748"],[11,17,"#ffdc75"],[9,15,"#a9571a"],[8,14,"#ffb02b"],[6,12,"#ffe991"]]){
        g.fillStyle=color;
        g.beginPath();g.ellipse(0,-9,w,h,0,0,Math.PI*2);g.fill();
      }
      g.fillStyle="#fffde7";g.fillRect(-1,-17,2,16);g.fillRect(-4,-12,8,3);
    }else{
      const bob=Math.round(Math.sin(performance.now()/280));
      for(const l of Alefgard.sites){
        const u=l.x*16,v=l.y*16;
        if(u+x < -16 || u+x>256 || v+y < -16 || v+y>208)continue;
        // Mark the exact interaction tile without covering the building.
        g.fillStyle="#482c23";g.fillRect(u-5,v+4+bob,10,4);
        g.fillStyle="#ffe692";g.fillRect(u-4,v+5+bob,8,2);
      }
    }
    g.restore();
  }
  async function atlas(canvas,loc){
    const img=new Image();
    img.src="assets/alefgard/Alefgard.png";
    await img.decode();
    const g=canvas.getContext("2d"),sites=Alefgard.sites;
    let cursor=Math.max(0,sites.indexOf(Alefgard.near(loc,3)));
    function paint(){
      const l=sites[cursor],s=GbaMenus.Surface(192),ink=[16,29,51],gold=[255,217,112],white=[252,248,230];
      s.fill(0,0,240,192,ink);
      s.text("ALEFGARD",5,1,gold,ink,"small");
      s.text(l.name,76,1,white,ink,"small");
      s.text("You",18,174,white,ink,"small");
      s.text("Left/Right  Map       B  Back",72,174,gold,ink,"small");
      g.save();
      g.setTransform(canvas.width/240,0,0,canvas.height/192,0,0);
      g.drawImage(s.canvas(),0,0);
      g.drawImage(img,42,17,156,156);
      g.imageSmoothingEnabled=false;
      function dot(u,v,size,color){
        g.fillStyle="#112039";g.fillRect(u-size-1,v-size-1,2*size+3,2*size+3);
        g.fillStyle=color;g.fillRect(u-size,v-size,2*size+1,2*size+1);
      }
      const x=p=>42+Math.floor((p.x+.5)*156/ALEFGARD_MAP.width);
      const y=p=>17+Math.floor((p.y+.5)*156/ALEFGARD_MAP.height);
      for(const p of sites)dot(x(p),y(p),1,"#fff6bc");
      dot(x(l),y(l),4,"#ffae2d");
      dot(x(loc),y(loc),2,"#58ffff");dot(10,181,2,"#58ffff");
      g.restore();
    }
    canvas.classList.remove("hidden");
    try{
      paint();
      await GbaMenus.keys(k=>{
        if(["a","b","start"].includes(k))return true;
        const delta={left:-1,up:-1,right:1,down:1}[k];
        if(delta){cursor=(cursor+delta+sites.length)%sites.length;paint();}
      });
    }finally{canvas.classList.add("hidden");}
  }
  return {draw,atlas};
})();
