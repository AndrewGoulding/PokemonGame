// Browser adaptation of RHH's DexNav row layout, registration and reader.
// https://github.com/rh-hideout/pokeemerald-expansion/blob/09791b20c122568468be72f64865b2510847aee4/src/dexnav.c
// Icon coordinates from include/dexnav.h. Panels drawn with the game's menu renderer.
(function () {
  "use strict";
  const ink=[32,56,72], white=[255,255,248], red=[209,54,60], shadow=[132,36,48];
  const blue=[24,112,168], green=[56,128,76], violet=[99,83,144];
  // Group IDs are saved in registrations. Display the rod next to Surf
  // without renumbering the land and radar groups.
  const rows = [
    {group:0,label:"SURF",shade:[155,220,244],edge:blue},
    {group:DexNav.FISHING,label:"FISHING",shade:[150,225,216],edge:[22,117,115]},
    {group:1,label:"LAND",shade:[190,229,155],edge:green},
    {group:1,label:"LAND",shade:[190,229,155],edge:green},
    {group:2,label:"HIDDEN",shade:[217,205,236],edge:violet}
  ];
  const columns = 5;
  const cellX = col => 16 + 22*col;
  const cellY = row => 31 + 28*row;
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
    for (const [group,list] of [[0,DexNav.scan(p,true)], [DexNav.FISHING,DexNav.fishing(p)],
      [1,DexNav.scan(p,false)], [2,DexNav.scan(p,false,true)]]) {
      const first=rows.findIndex(r=>r.group===group);
      const size=columns*rows.filter(r=>r.group===group).length;
      list.forEach((entry,i)=>{
        const row=first+Math.floor((i%size)/columns), col=i%columns;
        cells.push({...entry,group,row,col,page:Math.floor(i/size),x:cellX(col),y:cellY(row)});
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
      const header=GbaMenus.Surface();
      header.fill(0,0,240,32,shadow);
      header.fill(0,2,240,28,red);
      header.text("DexNav",8,8,white,shadow);
      const action=current?.required ? "Fish Lv "+current.required : current?.group===DexNav.FISHING ? "A Fish" : "A Search";
      text(header,notice || (state.target ? "A Cancel   B Return" : action+"   R Register   B Exit"),69,9,white,shadow,166);
      const banner=header.canvas();
      canvas.bandPaint=g=>g.drawImage(banner,0,0,240,32,0,0,240,32);
      s.fill(0,0,240,160,shadow);
      s.fill(0,0,240,16,red);
      text(s,registered ? "R  "+registered.species : "R  TO REGISTER",6,1,white,shadow,116);
      text(s,(pages>1 ? (page+1)+"/"+pages+"  " : "")+title,125,1,white,shadow,110);
      for (const [i,r] of rows.entries()) {
        const y=cellY(i)-14, height=28;
        s.fill(3,y,155,height,r.edge);
        s.fill(5,y+1,151,height-2,r.shade);
        for(let col=0;col<columns;col++){
          const x=cellX(col);
          s.fill(x-10,cellY(i)-8,20,17,r.edge);
          s.fill(x-9,cellY(i)-7,18,15,r.shade);
          s.fill(x-4,cellY(i),8,2,r.edge);
        }
      }
      const visible=cells.filter(c=>c.page===page);
      const known=current?.seen, dex=known && DEX[current.species];
      const panel=(y,heading,value)=>{
        s.fill(160,y,78,15,red);
        text(s,heading,164,y,white,shadow,71);
        s.fill(160,y+15,78,19,white);
        text(s,value,164,y+17,ink,[208,215,220],70);
      };
      s.fill(160,18,78,34,white);
      panel(53,"SEARCH LEVEL",known ? DexNav.level(p,current.species) : "--------");
      panel(88,"HIDDEN ABILITY",current?.caught ? dex?.hiddenAbility || "None" : known ? "Catch first!" : "--------");
      panel(123,"CHAIN",state.chain);
      s.show(canvas);
      const g=canvas.getContext("2d");
      g.save();
      g.setTransform(canvas.width/240,0,0,canvas.height/160,0,0);
      g.imageSmoothingEnabled=false;
      g.font="bold 8px sans-serif"; g.textAlign="center"; g.textBaseline="middle";
      function tag(str,x,y,w,color) {
        g.fillStyle=color; g.fillRect(x,y,w,10);
        g.fillStyle="#fff"; g.fillText(str,x+w/2,y+5,w-2);
      }
      rows.forEach((r,i)=>tag(r.label,116,cellY(i)-5,40,"rgb("+r.edge.join(",")+")"));
      tag(known ? dex.types.join("/") : "???",162,34,74,"#425875");
      g.fillStyle="#21354a";g.font="bold 10px sans-serif";
      g.fillText(known ? current.species : "--------",199,26,74);
      if (!cells.length) tag("NO SIGNAL",51,81,60,"#287545");
      for (const c of visible) {
        const {x,y}=c, img=icon(c.species);
        g.fillStyle=["#c5edff","#dcf5c3","#ede4ff","#c7faf3"][c.group];
        g.fillRect(x-10,y-8,20,17);
        if (c===current) cursor(g,x,y);
        if (img.naturalWidth) {
          g.filter=c.seen ? "none" : "brightness(0)";
          g.drawImage(img,0,0,32,32,x-14,y-16,28,28);
          g.filter="none";
        }
        if (c.caught) {
          g.fillStyle="#253649";g.fillRect(x+4,y+4,7,7);
          g.fillStyle="#db3941";g.fillRect(x+5,y+5,5,2);
          g.fillStyle="#fff";g.fillRect(x+5,y+8,5,2);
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

  function draw(g,p,camX,camY) {
    if (!DexNav.active(p)) return;
    const s=DexNav.session(p), t=s.target, mon=t.mon;
    const x=Math.round(t.x*16-camX), y=Math.round(t.y*16-camY);
    const dx=t.x-p.location.x, dy=t.y-p.location.y;
    const direction=(dy<0?"↑":dy>0?"↓":"")+(dx<0?"←":dx>0?"→":"");
    const perfect=Object.values(mon.ivs).filter(n=>n===31).length;
    g.save();
    g.fillStyle="#ffdf4d";
    g.fillRect(x-1,y-1,18,2); g.fillRect(x-1,y+15,18,2);
    g.fillRect(x-1,y,2,16); g.fillRect(x+15,y,2,16);
    const top=y-9+Math.round(2*Math.sin(Date.now()/120));
    for(let i=0;i<5;i++) g.fillRect(x+3+i,top+i,10-i*2,1);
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
