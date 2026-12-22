(function () {
  "use strict";
  const navy=[24,48,72], teal=[16,112,120], mint=[112,240,192], white=[248,248,240], gold=[255,208,80];
  async function open(canvas, p, blocked) {
    const mode = Overworld.avatar(), surf = mode === "surf";
    const entries = DexNav.scan(p,surf), state = DexNav.session(p);
    const icons = await Promise.all(entries.map(async entry => {
      const img = new Image();
      img.src = Screen.iconUrl(entry.species);
      try { await img.decode(); return img; } catch { return null; }
    }));
    let cursor = Math.max(0, entries.findIndex(e => e.species === state.species)), notice;
    const draw = () => {
      const s = GbaMenus.Surface(), selected = entries[cursor];
      const label = (str,x,y,color=white) => s.text(str,x,y,color,navy,"small");
      s.fill(0,0,240,160,navy);
      s.fill(0,0,240,21,teal);
      label("DexNav",7,3,mint);
      label(surf ? "SURF" : "LAND",70,3);
      label("Caught "+entries.filter(e=>e.caught).length+"/"+entries.length,159,3);
      s.fill(0,21,240,1,mint);
      const start = Math.floor(cursor/12)*12;
      const page = entries.slice(start,start+12);
      page.forEach((e,i)=>{
        const x=6+i%6*38, y=27+Math.floor(i/6)*36;
        s.fill(x,y,36,34,e===selected ? gold : teal);
        s.fill(x+2,y+2,32,30,e===selected ? white : [128,192,192]);
        if (e.caught) s.fill(x+28,y+3,5,5,[224,64,64]);
        if (!icons[start+i]) label("?",x+15,y+9);
      });
      if (selected) {
        const name = selected.seen ? selected.species : "????";
        const levels = selected.slots;
        label(name,7,100,gold);
        if (selected.seen) label("Lv "+Math.min(...levels.map(t=>t.min))+"-"+Math.max(...levels.map(t=>t.max)),141,100);
        if (entries.length>12) label((1+start/12)+"/"+Math.ceil(entries.length/12),205,100);
        label("Search Lv "+DexNav.level(p,selected.species),7,116,mint);
        label("Chain "+(state.species===selected.species ? state.chain : 0),141,116,mint);
      } else label("No wild signals here.",57,62);
      s.fill(0,135,240,25,teal);
      label(notice || (state.target ? "A: Stop tracking    B: Return" : selected ? "Arrows: Select    A: Search    B: Back" : "B: Back"),6,140);
      s.show(canvas);
      const g=canvas.getContext("2d");
      g.save();
      g.setTransform(canvas.width/240,0,0,canvas.height/160,0,0);
      g.imageSmoothingEnabled=false;
      page.forEach((e,i)=>{
        const icon=icons[start+i];
        g.filter=e.seen ? "none" : "brightness(0)";
        if (icon) g.drawImage(icon,0,0,32,32,8+i%6*38,27+Math.floor(i/6)*36,32,32);
      });
      g.restore();
    };
    const previous = canvas.bandPaint;
    const header = GbaMenus.Surface();
    header.fill(0,0,240,32,navy);
    header.text(String(World.map(p.location.map).title || p.location.map).split(" · ")[0],8,8,white,teal);
    const image = header.canvas();
    canvas.bandPaint = g => g.drawImage(image,0,0,240,32,0,0,240,32);
    canvas.classList.remove("hidden");
    GbaMenus.showing="dexnav";
    try {
      draw();
      return await GbaMenus.keys(k=>{
        if (k==="b" || k==="start") return false;
        if (k==="a" && state.target) { DexNav.reset(p); return true; }
        if (!entries.length) return;
        const offset = {up:-6,down:6,left:-1,right:1}[k];
        notice = null;
        if (offset) cursor = (cursor+offset%entries.length+entries.length)%entries.length;
        if (k==="a") {
          notice = blocked || (!surf && mode!=="walk" ? "Get off your bike first." :
            DexNav.search(p,entries[cursor],surf,Overworld.occupiedForPlayer));
          if (!notice) { GbaMenus.se(); return true; }
        }
        GbaMenus.se();
        draw();
      });
    } finally {
      canvas.bandPaint = previous;
      GbaMenus.showing=null;
      canvas.classList.add("hidden");
    }
  }
  function draw(g,p,camX,camY) {
    const s=DexNav.session(p), t=s.target;
    if (!t || s.map!==p.location.map) return;
    const x=Math.round(t.x*16-camX), y=Math.round(t.y*16-camY);
    const distance=Math.abs(t.x-p.location.x)+Math.abs(t.y-p.location.y);
    g.save();
    g.fillStyle="#ffdb58";
    g.fillRect(x-1,y-1,18,2); g.fillRect(x-1,y+15,18,2);
    g.fillRect(x-1,y,2,16); g.fillRect(x+15,y,2,16);
    const top=y-8+Math.round(2*Math.sin(Date.now()/120));
    for(let i=0;i<5;i++) g.fillRect(x+3+i,top+i,10-i*2,1);
    if (y < 44) g.translate(0,158);
    g.fillStyle="#102840";
    g.fillRect(3,3,234,28);
    g.textAlign="left"; g.textBaseline="alphabetic";
    g.fillStyle="#90ffda";
    g.font="bold 10px sans-serif";
    g.fillText(s.species+"   "+distance+" away",8,15,121);
    const stars = Object.values(t.mon.ivs).filter(v=>v===31).length;
    g.fillStyle="#ffffff";
    g.fillText("Lv "+t.mon.level+"   "+t.mon.ability+"   "+(t.mon.moves[0]?.name || ""),8,27,176);
    g.fillText("31 IVs: "+stars,187,27,46);
    g.fillStyle="#ffe084";
    g.fillText((t.surf?"Surf":"Walk")+"   "+t.steps+" steps",138,15,94);
    g.restore();
  }
  window.DexNavScreen={open,draw};
})();
