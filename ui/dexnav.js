// Menu graphics and layout from ghoulslash’s DexNav for RHH (Rom Hacking Hideout).
// https://github.com/rh-hideout/pokeemerald-expansion/blob/09791b20c122568468be72f64865b2510847aee4/src/dexnav.c
// https://github.com/rh-hideout/pokeemerald-expansion/pull/4818
(function () {
  "use strict";
  const ink=[28,48,73], white=[255,255,248], pale=[205,223,229], yellow=[255,220,85];
  const sheet=new Image();
  sheet.src="assets/dexnav/sheet.png";
  const habitats=[
    {group:0,cols:5,rows:1,x:30,y:35,labelY:11},
    {group:1,cols:6,rows:2,x:20,y:72,labelY:52},
    {group:DexNav.FISHING,cols:5,rows:1,x:30,y:138,labelY:116}
  ];
  const rows=habitats.flatMap(h=>Array(h.rows).fill(h));
  const typeColors={
    Water:"#3286dd",Grass:"#469854",Bug:"#829e30",Poison:"#9858b8",Normal:"#888578",
    Fairy:"#df649f",Flying:"#7784d4",Fire:"#d45239",Ground:"#b57740",Rock:"#a18a4b",
    Ice:"#3ba9bd",Electric:"#c88b12",Dark:"#554958",Ghost:"#6f5d9d",Fighting:"#b34040",
    Psychic:"#da4677",Steel:"#657f97",Dragon:"#6455d9"
  };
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
        cells.push({...entry,group,row,col,page:Math.floor(i/size),x:h.x+24*col,y:h.y+28*(row-first)});
      });
    }
    await sheet.decode();
    await Promise.all(cells.map(c=>icon(c.species).decode().catch(()=>null)));
    const saved=p.flags.dexNavRegistered;
    const preferred=mode==="surf" ? 0 : Overworld.ahead().fishable ? DexNav.FISHING : 1;
    let current=cells.find(c=>c.group===saved?.group && c.species===saved.species)
      || cells.find(c=>c.group===preferred && c.species===state.species)
      || cells.find(c=>c.group===preferred) || cells.find(c=>c.group===1) || cells[0];
    let notice="";
    const previous=canvas.bandPaint;
    // Each habitat keeps its own page so moving to a second page of fish
    // doesn't clear the Land and Water panels.
    const pageByGroup=new Map();
    function draw() {
      if(current)pageByGroup.set(current.group,current.page);
      const registered=p.flags.dexNavRegistered;
      const title=String(World.map(p.location.map).title || p.location.map).split(" · ")[0];
      const known=current?.seen,dex=known&&DEX[current.species];
      const slots=current?.slots||[];
      const limits=known&&slots.length ? [Math.min(...slots.map(a=>a.min)),Math.max(...slots.map(a=>a.max))] : [];
      const levels=current?.required?"Fish Lv "+current.required:limits.length?"Lv "+[...new Set(limits)].join("-"):"";
      const header=GbaMenus.Surface(32);
      header.fill(0,0,240,32,ink);
      header.fill(0,0,240,16,[1,81,113]);
      header.text("DexNav",6,0,white,ink);
      text(header,title,60,0,white,ink,121);
      text(header,levels,184,0,yellow,ink,55);
      const action=current?.group===DexNav.FISHING?"A Fish":"A Search";
      text(header,notice||(state.target?"A Cancel    B Return":current?action+"    R Register    B Exit":"No wild Pokémon here.    B Exit"),6,16,notice?yellow:white,ink,228);
      const banner=header.canvas();
      canvas.bandPaint=g=>g.drawImage(banner,0,0);

      // Draw the supplied 240x160 tilemap at native resolution. Extend the
      // lower panel with its own edge and fill tiles for five fishing slots.
      const g=canvas.getContext("2d");
      g.save();
      g.setTransform(canvas.width/240,0,0,canvas.height/160,0,0);
      g.imageSmoothingEnabled=false;
      g.drawImage(sheet,0,0,240,160,0,0,240,160);
      g.drawImage(sheet,34,119,3,40,9,119,3,40);
      g.drawImage(sheet,90,119,1,40,12,119,130,40);
      g.drawImage(sheet,116,119,3,40,142,119,3,40);

      const s=GbaMenus.Surface();
      text(s,registered?registered.species:"TO REGISTER",29,-1,white,ink,125);
      text(s,"FISHING",13,116,white,[153,32,32],53);
      const info=(label,y)=>text(s,label,164,y,ink,pale,72);
      info(known?current.species:"--------",45);
      info(known?DexNav.level(p,current.species):"----",93);
      info(current?.caught?dex?.hiddenAbility||"None":known?"Catch first!":"--------",117);
      info(state.chain,141);
      for(const h of habitats){
        const entries=cells.filter(c=>c.group===h.group);
        const page=pageByGroup.get(h.group)||0;
        const count=Math.ceil(entries.length/(h.cols*h.rows));
        const caught=entries.filter(c=>c.caught).length;
        if(count>1)text(s,(page+1)+"/"+count,74,h.labelY,white,ink,28);
        if(entries.length){
          text(s,caught+"/"+entries.length,104,h.labelY,white,ink,28);
          if(caught===entries.length)g.drawImage(sheet,72,160,8,8,133,h.labelY+4,8,8);
        }else g.drawImage(sheet,32,160,32,32,61,h.y-16+(h.rows-1)*14,32,32);
        for(const c of entries){
          if(c.page!==page)continue;
          const {x,y}=c,img=icon(c.species);
          // Scale the cursor ring around the sprite so silhouettes cannot hide it.
          if(c===current)g.drawImage(sheet,8,173,16,14,x-12,y-7,24,22);
          if(img.naturalWidth){
            g.filter=c.seen?"none":"brightness(0)";
            g.drawImage(img,0,0,32,32,x-14,y-14,28,28);
            g.filter="none";
          }
          if(c.caught)g.drawImage(sheet,64,160,8,8,x+4,y+6,8,8);
        }
      }
      g.drawImage(s.canvas(),0,0);
      g.font="bold 8px sans-serif";g.textAlign="center";g.textBaseline="middle";
      const types=known?dex.types:["???"];
      types.forEach((type,i)=>{
        const x=types.length===1?200:181+37*i;
        g.fillStyle=typeColors[type]||"#516989";g.fillRect(x-17,71,35,12);
        g.fillStyle="#fff";g.fillText(type,x,77,33);
      });
      g.restore();
      window.ScreenBand?.refresh();
    }
    function move(k) {
      const n=cells.length, i=cells.indexOf(current);
      if (k==="left" || k==="right") current=cells[(i+(k==="right"?1:-1)+n)%n];
      else {
        for (let j=1;j<=rows.length;j++) {
          const next=(current.row+(k==="down"?j:-j)+rows.length)%rows.length;
          const options=cells.filter(c=>c.page===(pageByGroup.get(c.group)||0) && c.row===next);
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
    const distance=Math.abs(dx)+Math.abs(dy);
    if(sheet.naturalWidth)g.drawImage(sheet,88,distance<3?160:distance<5?168:176,16,8,184,7,16,8);
    g.fillText(direction+" "+distance,202,11,32);
    g.fillStyle="#273448";
    g.fillText(mon.ability,34,26,76);
    g.fillText(mon.moves[0]?.name || "-",116,26,74);
    g.fillStyle="#995810";
    if(sheet.naturalWidth)g.drawImage(sheet,80,160,8,8,202,22,8,8);
    g.fillText(String(perfect),214,26);
    g.restore();
  }
  window.DexNavScreen={open,draw,search};
})();
