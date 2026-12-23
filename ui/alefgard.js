window.AlefgardScreen=(()=>{
  "use strict";
  const sprites=new Map();
  function drawRoom(g,room,x,y,player){
    const bob=Math.round(Math.sin(performance.now()/250));
    g.save();
    g.translate(Math.round(x)+8,Math.round(y)+8);
    g.imageSmoothingEnabled=false;
    for(const s of room.signs){
      const u=s.x*16,v=s.y*16;
      const rect=(dx,dy,w,h,color)=>{g.fillStyle=color;g.fillRect(u+dx,v+dy,w,h);};
      const ink="#231e34",gold="#ffe681";
      if(s.to){
        const back=s.kind==="back"||s.kind==="exit";
        for(let i=-5;i<=5;i++){
          const dy=(back?1:-1)*(4-Math.abs(i))+bob;
          rect(i,dy-2,1,6,ink);rect(i,dy,1,3,back?"#79edff":gold);
        }
      }else if(s.kind==="chest"){
        const shut=AlefgardStory.pending(player,s);
        rect(-8,-8,16,14,ink);rect(-7,-7,14,12,gold);
        rect(-5,-6,10,10,"#9c3828");rect(-7,-3,14,shut?2:6,ink);
        if(shut)rect(-2,-4,4,5,gold);
      }else if(s.kind==="boss"){
        const id=AlefgardStory.pending(player,s);
        if(!id)continue;
        const key=AlefgardStory.events[id].ids[0];
        if(!sprites.has(key)){
          const img=new Image();
          img.src="assets/alefgard/monsters/"+(Alefgard.monsters[key]||ALEFGARD_ENCOUNTERS.scripted[key])[2]+".png";
          sprites.set(key,img);
        }
        const img=sprites.get(key);
        if(img.naturalWidth){
          const scale=36/Math.max(img.width,img.height);
          const w=Math.round(img.width*scale),h=Math.round(img.height*scale);
          g.drawImage(img,u-Math.floor(w/2),v+4-h+bob,w,h);
        }
        rect(10,-30+bob,7,13,ink);rect(12,-29+bob,3,7,gold);rect(12,-21+bob,3,2,gold);
      }else{
        rect(-1,-16+bob,2,6,gold);rect(-3,-14+bob,6,2,"#fffde7");
      }
      if(Math.abs(player.location.x-s.x)+Math.abs(player.location.y-s.y)===1&&s.kind!=="boss"){
        const label=s.to?(s.kind==="exit"?"Outside":WORLD_MAPS[s.to.map].title.split(" · ").pop()):"A";
        g.font="bold 9px sans-serif";
        const width=Math.ceil(g.measureText(label).width)+8;
        const top=s.y>player.location.y?13:-32;
        rect(-Math.floor(width/2),top,width,13,ink);
        g.fillStyle=gold;g.textAlign="center";g.fillText(label,u,v+top+10);
      }
    }
    g.restore();
  }
  function draw(g,map,x,y,player){
    const room=AlefgardInteriors.rooms[map];
    if(room)return drawRoom(g,room,x,y,player);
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
    const room=AlefgardInteriors.rooms[loc.map];
    if(room)loc=Alefgard.destination(room.site);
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
