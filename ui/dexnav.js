// Original panels and field effects based on ghoulslash’s DexNav for RHH (Rom Hacking Hideout).
// https://github.com/rh-hideout/pokeemerald-expansion/blob/09791b20c122568468be72f64865b2510847aee4/src/dexnav.c
// https://github.com/rh-hideout/pokeemerald-expansion/pull/4818
(function () {
  "use strict";
  const ink=[28,48,73], white=[255,255,248], red=[225,60,67], shadow=[125,32,54];
  const pale=[205,223,229], yellow=[255,220,85];
  // The bottom habitat is fishing in this game. Keep the saved group IDs.
  const habitats=[
    {group:0,label:"SURF",cols:5,y:2,rows:1,edge:[32,107,175],fill:[144,213,248],light:[202,244,255]},
    {group:1,label:"LAND",cols:6,y:34,rows:2,edge:[33,124,87],fill:[157,222,131],light:[222,249,172]},
    {group:DexNav.FISHING,label:"FISHING",cols:5,y:90,rows:2,edge:[19,127,146],fill:[107,212,206],light:[180,247,228]}
  ];
  const rows=habitats.flatMap(h=>Array(h.rows).fill(h));
  const typeColors={
    Water:"#3286dd",Grass:"#469854",Bug:"#829e30",Poison:"#9858b8",Normal:"#888578",
    Fairy:"#df649f",Flying:"#7784d4",Fire:"#d45239",Ground:"#b57740",Rock:"#a18a4b",
    Ice:"#3ba9bd",Electric:"#c88b12",Dark:"#554958",Ghost:"#6f5d9d",Fighting:"#b34040",
    Psychic:"#da4677",Steel:"#657f97",Dragon:"#6455d9"
  };
  function plate(s,x,y,w,h,color) {
    s.fill(x+2,y,w-4,h,color);
    s.fill(x,y+2,w,h-4,color);
    s.fill(x+1,y+1,w-2,h-2,color);
  }
  function center(s,label,x,y,fg,bg,width) {
    const w=Math.min(width,s.textWidth(String(label),"small"));
    text(s,label,x-Math.floor(w/2),y,fg,bg,width);
  }
  function habitat(s,h,entries) {
    const height=h.rows===1?31:55;
    plate(s,3,h.y,151,height,h.edge);
    plate(s,5,h.y+2,147,height-4,h.fill);
    // Alternating bands of wave crests or grass along the habitat floor.
    for(let x=6;x<147;x+=8){
      const y=h.y+height-5;
      s.fill(x,y,4,1,h.light);
      s.fill(x+4,y-1,3,1,h.light);
      if(h.group===1)s.fill(x+2,y-2,2,2,h.light);
    }
    for(let i=0;i<h.cols*h.rows;i++){
      const x=slotX(h,i%h.cols),y=slotY(h,Math.floor(i/h.cols));
      plate(s,x-10,y-8,21,17,h.light);
      s.fill(x-3,y,7,2,h.fill);
    }
    plate(s,5,h.y,46,11,h.edge);
    center(s,h.label,28,h.y-2,white,ink,44);
    if(entries.length){
      const caught=entries.filter(c=>c.caught).length;
      plate(s,119,h.y,33,11,h.edge);
      center(s,caught+"/"+entries.length,135,h.y-2,caught===entries.length?yellow:white,ink,32);
    }
  }
  const slotX=(h,col)=>Math.round(78+(col-(h.cols-1)/2)*(h.cols===5?28:24));
  const slotY=(h,i)=>h.y+19+i*22;
  const icons = new Map();
  function icon(name) {
    if (!icons.has(name)) {
      const image = new Image();
      image.src = Screen.iconUrl(name);
      icons.set(name,image);
    }
    return icons.get(name);
  }
  function text(s,str,x,y,fg,bg,width) {
    let label=String(str);
    if (width && s.textWidth(label,"small")>width) {
      while (label && s.textWidth(label+"…","small")>width) label=label.slice(0,-1);
      label+="…";
    }
    s.text(label,x,y,fg,bg,"small");
  }
  function cursor(g,x,y) {
    g.fillStyle="#253649"; g.fillRect(x-12,y-10,24,21);
    g.fillStyle="#ffd74d";
    g.fillRect(x-11,y-9,22,19);
    g.fillStyle="#fff3ad";g.fillRect(x-9,y-7,18,15);
    g.fillStyle="#e83e39";
    for(const i of [-1,1])for(const j of [-1,1]){
      g.fillRect(x+i*12,y+j*10,-i*7,-j*2);
      g.fillRect(x+i*12,y+j*10,-i*2,-j*6);
    }
  }
  function search(p,entry,water) {
    if (entry.group === DexNav.FISHING) {
      if (!entry.seen) return "See this Pokémon first.";
      if (entry.required) return "Needs fishing level "+entry.required+".";
      if (!Player.itemCount(p,"fishing-rod")) return "You need a Fishing Rod.";
      if (!Overworld.ahead().fishable) return "Face fishable water first.";
      return null;
    }
    const mode = Overworld.avatar();
    if (water && mode !== "surf") return "Use Surf to search here.";
    if (!water && mode !== "walk") return "Search on foot here.";
    return DexNav.search(p,entry,water,Overworld.occupiedForPlayer);
  }
  async function open(canvas,p,blocked) {
    const mode=Overworld.avatar(), state=DexNav.session(p);
    const cells=[];
    for (const [group,list] of [[0,DexNav.scan(p,true)], [1,DexNav.scan(p,false)],
      [DexNav.FISHING,DexNav.fishing(p)]]) {
      const first=rows.findIndex(r=>r.group===group);
      const h=rows[first],columns=h.cols,size=columns*h.rows;
      list.forEach((entry,i)=>{
        const row=first+Math.floor((i%size)/columns), col=i%columns;
        cells.push({...entry,group,row,col,page:Math.floor(i/size),x:slotX(h,col),y:slotY(h,row-first)});
      });
    }
    const pages=1+Math.max(0,...cells.map(c=>c.page));
    await Promise.all(cells.map(c=>icon(c.species).decode().catch(()=>null)));
    const saved=p.flags.dexNavRegistered;
    const preferred=mode==="surf" ? 0 : Overworld.ahead().fishable ? DexNav.FISHING : 1;
    let current=cells.find(c=>c.group===saved?.group && c.species===saved.species)
      || cells.find(c=>c.group===preferred && c.species===state.species)
      || cells.find(c=>c.group===preferred) || cells.find(c=>c.group===1) || cells[0];
    let notice="";
    const previous=canvas.bandPaint;
    function draw() {
      const s=GbaMenus.Surface(), page=current?.page || 0;
      const registered=p.flags.dexNavRegistered;
      const title=String(World.map(p.location.map).title || p.location.map).split(" · ")[0];
      const header=GbaMenus.Surface(32);
      header.fill(0,0,240,32,shadow);
      header.fill(0,1,240,28,red);
      header.fill(0,2,240,2,[255,130,117]);
      for(let i=0;i<13;i++)header.fill(93-i,5+i,4,2,shadow);
      plate(header,6,6,20,20,shadow);
      plate(header,8,8,16,16,ink);
      plate(header,10,10,12,12,[53,181,194]);
      header.fill(12,11,5,3,white);
      header.fill(17,17,3,3,[128,247,245]);
      header.text("DexNav",31,8,white,shadow);
      text(header,title,103,9,white,shadow,pages>1?100:132);
      if(pages>1)text(header,(page+1)+"/"+pages,209,9,yellow,shadow,30);
      const banner=header.canvas();
      canvas.bandPaint=g=>g.drawImage(banner,0,0);
      s.fill(0,0,240,160,ink);
      for(const h of habitats)habitat(s,h,cells.filter(c=>c.group===h.group));
      const known=current?.seen,dex=known&&DEX[current.species];
      const slots=current?.slots||[];
      const range=known&&slots.length ? [Math.min(...slots.map(a=>a.min)),Math.max(...slots.map(a=>a.max))] : null;
      const levels=range ? "Lv "+[...new Set(range)].join("-") : current?.required?"Fish Lv "+current.required:"-----";
      plate(s,156,2,81,143,shadow);
      plate(s,157,3,79,141,red);
      function panel(y,heading,value) {
        center(s,heading,196,y,white,shadow,76);
        plate(s,159,y+14,75,15,white);
        center(s,value,196,y+14,ink,pale,73);
      }
      plate(s,159,5,75,43,white);
      center(s,known?current.species:"?????",196,5,ink,pale,74);
      center(s,levels,196,33,ink,pale,74);
      panel(48,"SEARCH LEVEL",known?DexNav.level(p,current.species):"---");
      panel(79,"HIDDEN ABILITY",current?.caught?dex?.hiddenAbility||"None":known?"Catch first!":"---");
      panel(110,"CHAIN",state.chain);
      const action=current?.group===DexNav.FISHING?"A Fish":"A Search";
      text(s,notice||(state.target?"A Cancel    B Return":action+"   R Register   B Exit"),5,145,white,ink,notice?230:153);
      if(!notice&&registered)text(s,"R "+registered.species,161,145,yellow,ink,77);
      s.show(canvas);
      const g=canvas.getContext("2d");
      g.save();
      g.setTransform(canvas.width/240,0,0,canvas.height/160,0,0);
      g.imageSmoothingEnabled=false;
      g.font="bold 8px sans-serif"; g.textAlign="center"; g.textBaseline="middle";
      const types=known?dex.types:["???"];
      types.forEach((type,i)=>{
        const x=types.length===1?196:178+36*i;
        g.fillStyle=typeColors[type]||"#516989";g.fillRect(x-17,20,35,12);
        g.fillStyle="#fff";g.fillText(type,x,26,33);
      });
      if(!cells.length){
        g.fillStyle="#203449";g.fillRect(37,61,82,16);
        g.fillStyle="#fff";g.fillText("NO SIGNAL",78,69);
      }
      for (const c of cells.filter(c=>c.page===page)) {
        const {x,y}=c, img=icon(c.species);
        if(c===current)cursor(g,x,y);
        if (img.naturalWidth) {
          g.filter=c.seen ? "none" : "brightness(0)";
          g.drawImage(img,0,0,32,32,x-13,y-15,26,26);
          g.filter="none";
        }
        if (c.caught) {
          g.fillStyle="#253649";g.fillRect(x+4,y+3,7,7);
          g.fillStyle="#db3941";g.fillRect(x+5,y+4,5,2);
          g.fillStyle="#fff";g.fillRect(x+5,y+7,5,2);
        }
      }
      g.restore();
      window.ScreenBand?.refresh();
    }
    function move(k) {
      const n=cells.length, i=cells.indexOf(current);
      if (k==="left" || k==="right") current=cells[(i+(k==="right"?1:-1)+n)%n];
      else {
        for (let j=1;j<=rows.length;j++) {
          const next=(current.row+(k==="down"?j:-j)+rows.length)%rows.length;
          const options=cells.filter(c=>c.page===current.page && c.row===next);
          if (options.length) { current=options[Math.min(current.col,options.length-1)]; break; }
        }
      }
    }
    canvas.classList.remove("hidden");
    GbaMenus.showing="dexnav";
    try {
      draw();
      return await GbaMenus.keys(k=>{
        if (k==="b" || k==="start") return false;
        if (k==="a" && state.target) { DexNav.reset(p); return true; }
        notice="";
        if (!current) notice="No wild Pokémon here.";
        else if (k==="register" || k==="select") {
          if (!current.seen) notice="See this Pokémon first.";
          else {
            p.flags.dexNavRegistered={species:current.species,group:current.group};
            notice="Registered "+current.species+"!";
          }
        } else if (k==="a") {
          const water=current.group===0;
          notice=blocked || search(p,current,water);
          if (!notice) { GbaMenus.se(); return current.group===DexNav.FISHING ? current : true; }
        } else move(k);
        GbaMenus.se();
        draw();
      });
    } finally {
      canvas.bandPaint=previous;
      GbaMenus.showing=null;
      canvas.classList.add("hidden");
      window.ScreenBand?.refresh();
    }
  }

  // Pixel effects anchored to the map tile, independent of player movement.
  function bubbles(g,x,y,frame) {
    const radius=3+frame%6;
    g.fillStyle="#b8fbff";
    for(const side of [-1,1]){
      g.fillRect(x+8-radius,y+10+side*2,2*radius,1);
      g.fillRect(x+8+side*radius,y+9,1,3);
    }
    for(let i=0;i<3;i++){
      const age=(frame+4*i)%12;
      const bx=x+2+5*i+(age%4<2?1:0),by=y+10-age;
      if(age>9){
        g.fillStyle="#fff";g.fillRect(bx-1,by,1,1);g.fillRect(bx+4,by-1,1,1);
        continue;
      }
      g.fillStyle="#1666a4";g.fillRect(bx,by,4,4);
      g.fillStyle="#79eaff";g.fillRect(bx+1,by+1,2,2);
      g.fillStyle="#fff";g.fillRect(bx,by,3,1);g.fillRect(bx,by+1,1,2);
    }
  }
  function rustle(g,x,y,frame,cave) {
    const lean=[0,-2,2,-2,1,0,0,0][frame%8];
    if(!cave){
      // Sway the upper blades farther than their roots.
      for(let i=0;i<3;i++){
        const shift=Math.round(lean*(3-i)/3);
        if(shift)g.drawImage(g.canvas,x,y+i*5,16,5,x+shift,y+i*5,16,5);
      }
    }
    for(let i=0;i<5;i++){
      const age=(frame+i*3)%10,side=i%2?1:-1;
      const left=x+6+side*Math.floor(age*.9)+lean,top=y+7-Math.round(11*Math.sin(age*.35))+i;
      g.fillStyle=cave?"#936448":"#146949";
      g.fillRect(left,top+1,4,2);g.fillRect(left+side,top,3,1);
      g.fillStyle=cave?"#ffe3ac":"#c1fc59";
      g.fillRect(left+side,top,3,1);g.fillRect(left,top+1,2,1);
    }
  }
  function draw(g,p,camX,camY,cast) {
    const active=DexNav.active(p);
    if(!cast&&!active)return;
    const frame=Math.floor(performance.now()/90);
    if(cast){
      g.save();
      bubbles(g,Math.round(cast.x*16-camX),Math.round(cast.y*16-camY),frame);
      g.restore();
    }
    if (!active) return;
    const s=DexNav.session(p), t=s.target, mon=t.mon;
    const x=Math.round(t.x*16-camX), y=Math.round(t.y*16-camY);
    const dx=t.x-p.location.x, dy=t.y-p.location.y;
    const direction=(dy<0?"↑":dy>0?"↓":"")+(dx<0?"←":dx>0?"→":"");
    const perfect=Object.values(mon.ivs).filter(n=>n===31).length;
    g.save();
    if(t.surf)bubbles(g,x,y,frame);
    else rustle(g,x,y,frame,World.map(s.map).type==="underground");
    const top=y-13+Math.round(2*Math.sin(frame*.5));
    for(let i=0;i<6;i++){
      g.fillStyle="#493248";g.fillRect(x+2+i,top+i,12-i*2,2);
      g.fillStyle="#ffdf4d";g.fillRect(x+3+i,top+i,10-i*2,1);
    }
    if (y<49) g.translate(0,154);
    g.fillStyle="#892934";g.fillRect(2,2,236,34);
    g.fillStyle="#fffbed";g.fillRect(4,4,232,30);
    g.fillStyle="#ce3949";g.fillRect(4,4,232,14);
    const img=icon(s.species);
    if (img.naturalWidth) g.drawImage(img,0,0,32,32,3,1,32,32);
    g.font="bold 10px sans-serif";g.textBaseline="middle";g.textAlign="left";
    g.fillStyle="#fff";
    g.fillText(s.species+" Lv "+mon.level,34,11,94);
    g.fillText("Chain "+s.chain,132,11,53);
    g.fillText(direction+" "+(Math.abs(dx)+Math.abs(dy)),190,11,42);
    g.fillStyle="#273448";
    g.fillText(mon.ability,34,26,76);
    g.fillText(mon.moves[0]?.name || "-",116,26,74);
    g.fillStyle="#995810";
    g.fillText("★ "+perfect,201,26);
    g.restore();
  }
  window.DexNavScreen={open,draw,search};
})();
