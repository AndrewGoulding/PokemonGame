// The personal PC lists printings by collector number, including foil variants.
window.PokemonCardCatalog = (() => {
  const ink = "#142b47", muted = "#496478", paper = "#f6f6e8", gold = "#ffda79";
  const cost = types => [...new Set(types)].map(t => {
    const n = types.filter(v => v === t).length;
    return n > 1 ? n + " " + t : t;
  }).join(" + ");
  const modifiers = list => list?.map(m => m.type + " " + m.value).join(", ") || "None";
  function details(card, g) {
    const lines = [];
    function add(text, bold = false) {
      if (!text) return;
      g.font = (bold ? "bold " : "") + "17px sans-serif";
      for (const paragraph of text.split("\n")) {
        let line = "";
        for (const word of paragraph.split(/\s+/)) {
          if (line && g.measureText(line + " " + word).width > 436) {
            lines.push({line, bold});
            line = "";
          }
          line += (line ? " " : "") + word;
        }
        if (line) lines.push({line, bold});
      }
    }
    add([card.subtypes?.join(" "), card.types?.join("/"), card.supertype,
      card.level && "Lv. " + card.level, card.hp && card.hp + " HP"].filter(Boolean).join(" · "), true);
    if (card.evolvesFrom) add("Evolves from " + card.evolvesFrom);
    for (const power of card.abilities || []) {
      add(power.type + " · " + power.name, true);
      add(power.text);
    }
    for (const attack of card.attacks || []) {
      add([attack.name, attack.damage, cost(attack.cost || [])].filter(Boolean).join("   ·   "), true);
      add(attack.text);
    }
    for (const rule of card.rules || []) add(rule);
    if (card.supertype === "Pokémon") {
      add("Weakness   " + modifiers(card.weaknesses));
      add("Resistance   " + modifiers(card.resistances));
      add("Retreat   " + (card.convertedRetreatCost || 0));
    }
    add("Illustration   " + card.artist);
    return lines;
  }
  const images = new Map();
  // Simple elemental emblems for the seven Energy printings.
  const symbols = {
    Fire:"M50 13 Q84 54 67 73 Q43 93 29 65 Q23 54 36 33 L41 49 Q54 39 50 13Z",
    Grass:"M25 71 Q15 30 77 22 Q78 79 35 74 L61 40Z",
    Fighting:"M25 53 L20 41 L30 33 L35 43 L35 23 H45 V36 H48 V20 H58 V36 H61 V24 H71 V38 H75 V53 L63 68 V80 H37 V68Z",
    Psychic:"M12 50 Q50 5 88 50 Q50 95 12 50Z M38 50 A12 12 0 1 0 62 50 A12 12 0 1 0 38 50",
    Water:"M50 14 Q5 66 45 79 Q76 85 73 54 Q72 43 50 14Z",
    Lightning:"M52 14 L24 57 H46 L39 86 L77 39 H54 L65 14Z"
  };
  function portrait(g,card,x,y,size,redraw) {
    const src = PokemonCardArt[card.id];
    if (!src) {
      const color = {Fire:"#bc4226",Grass:"#277947",Water:"#2764a8",Psychic:"#86418b",Lightning:"#916300",Fighting:"#934527"};
      g.save();
      g.fillStyle = color[card.name.split(" ")[0]] || "#395c82";
      g.beginPath(); g.arc(x+size/2,y+size/2,size*.47,0,2*Math.PI); g.fill();
      g.translate(x,y);g.scale(size/100,size/100);
      g.fillStyle="#fff";
      const path=symbols[card.name.split(" ")[0]];
      if(path)g.fill(new Path2D(path),"evenodd");
      else {
        g.textAlign="center";g.textBaseline="middle";g.font="bold 38px sans-serif";
        g.fillText("×2",50,50);
      }
      g.restore();
      return;
    }
    let pic=images.get(src);
    if(!pic) { pic=new Image();images.set(src,pic);pic.src=src; }
    if(!pic.complete) { pic.onload=redraw;return; }
    if(!pic.naturalWidth)return;
    const scale=size/Math.max(pic.naturalWidth,pic.naturalHeight);
    const w=pic.naturalWidth*scale,h=pic.naturalHeight*scale;
    g.drawImage(pic,x+(size-w)/2,y+(size-h)/2,w,h);
  }
  async function open(canvas,owned={},pulls=null) {
    const g = canvas.getContext("2d");
    const sets = pulls ? [{...pulls.set,cards:pulls.cards}] : window.PokemonTCG;
    const positions = sets.map(() => 0), rows = 9, visible = 7;
    let tab = 0, detail = false, scroll = 0, maxScroll = 0;
    function box(x,y,w,h,color) {
      g.fillStyle = color;
      g.fillRect(x,y,w,h);
    }
    function text(str,x,y,color,width,size=17,bold=false) {
      g.fillStyle = color;
      g.font = (bold ? "bold " : "") + size + "px sans-serif";
      g.fillText(str,x,y,width);
    }
    function draw() {
      const set = sets[tab], index = positions[tab], card = set.cards[index];
      canvas.dataset.printing = card.id;
      box(0,0,480,384,ink);
      text(pulls ? "PACK RESULTS" : "POKÉMON TCG",16,26,gold,202,19,true);
      text(set.name + "   ·   " + card.number + " / " + (pulls?.set.cards.length || set.cards.length),245,26,paper,220,18,true);
      box(10,40,460,304,paper);
      if (!detail) {
        const w = 460 / sets.length;
        sets.forEach((s,i) => {
          box(10+i*w,40,w,34,i===tab ? gold : "#b9d7dc");
          const count=s.cards.filter(c=>owned[c.id]).length;
          const title=pulls ? pulls.n*11+" cards   ·   "+pulls.fresh+" new   ·   "+(index+1)+" / "+s.cards.length :
            s.name+"  "+count+"/"+s.cards.length;
          text(title,19+i*w,63,ink,w-16,16,true);
        });
        const first = Math.floor(index / rows) * rows;
        set.cards.slice(first,first+rows).forEach((c,i) => {
          const y = 74+i*30, selected = index === first+i;
          if (selected || i%2) box(10,y,460,30,selected ? "#196668" : "#e4ede6");
          text(c.number.padStart(3,"0"),21,y+21,selected ? gold : muted,39);
          const amount=pulls?.counts[c.id];
          const fresh=amount && amount===owned[c.id];
          text(c.name,66,y+21,selected ? paper : ink,202,17,selected);
          text(pulls ? (fresh?"NEW ":"")+"+"+amount : "×"+(owned[c.id]||0),275,y+21,selected?gold:ink,61,15,true);
          text(c.rarity || "Basic Energy",337,y+21,selected ? paper : muted,126,16);
        });
      } else {
        box(10,40,460,100,gold);
        box(14,44,92,92,paper);
        portrait(g,card,15,45,90,()=>{if(canvas.dataset.printing)draw();});
        text(card.name,120,79,ink,333,24,true);
        text((card.rarity || "Basic Energy")+"   ·   "+card.supertype+"   ·   Owned "+(owned[card.id]||0),120,110,ink,328,17);
        const lines = details(card,g);
        maxScroll = Math.max(0,lines.length-visible);
        lines.slice(scroll,scroll+visible).forEach(({line,bold},i) =>
          text(line,21,167+i*23,bold ? "#105956" : ink,436,17,bold));
        if (maxScroll) text((scroll+1)+"–"+(scroll+visible)+" / "+lines.length,367,338,muted,95,14);
      }
      text(detail ? "← → Card      ↑ ↓ Scroll      B Back" :
        (pulls?"":"← → Set    ")+"↑ ↓ Card    START Page    A Details    B Exit",15,370,paper,450,16,true);
    }
    g.save();
    try {
      g.resetTransform();
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      canvas.classList.remove("hidden");
      draw();
      await GbaMenus.keys(k => {
        const count = sets[tab].cards.length;
        const dir = k === "left" || k === "up" ? -1 : 1;
        if (k === "b") {
          if (!detail) return true;
          detail = false;
        } else if (k === "a") detail = true;
        else if (k === "left" || k === "right") {
          if (detail) positions[tab] = (positions[tab]+dir+count)%count;
          else tab = (tab+dir+sets.length)%sets.length;
          scroll = 0;
        } else if (k === "up" || k === "down") {
          if (detail) scroll = Math.max(0,Math.min(maxScroll,scroll+dir));
          else positions[tab] = (positions[tab]+dir+count)%count;
        } else if (k === "start" && !detail) {
          const next = (Math.floor(positions[tab]/rows)+1)*rows;
          positions[tab] = next < count ? next : 0;
        } else return;
        if (!detail) scroll = 0;
        draw();
      });
    } finally {
      g.restore();
      delete canvas.dataset.printing;
      canvas.classList.add("hidden");
    }
  }
  return {open,details,portrait};
})();
