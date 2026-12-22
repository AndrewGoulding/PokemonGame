// Keep the campaign's map and avatar untouched while visiting another realm.
window.Realms = (() => {
  "use strict";
  // RealmHub collision rows and arrival tile from 850f1773.
  const floor=[
    "1111111111111111111111",
    "1111111111111111111111",
    "1110110110110110110111",
    "1110110110110110110111",
    "1111110000110000111111",
    "1110000000000000000111",
    "1100000000000000000011",
    "1100000000000000000011",
    "1100000000000000000011",
    "1100000000000000000011",
    "1100000000000000000011",
    "1100000000000000000011",
    "1100000000000000000011",
    "1100000000000000000011",
    "1110000000000000000111",
    "1111000000000000001111",
    "1111111111111111111111",
    "1111111111111111111111",
  ];
  const spawn=area=>area==="hub"?{x:11,y:13}:{x:7,y:5};
  const sites = {
    hub: [
      {x:4,y:4,id:"pokemon",label:"Pokémon"},
      {x:10,y:4,id:"duel",label:"Duel Monsters"},
      {x:16,y:4,id:"exchange",label:"Exchange"}
    ],
    duel: [
      {x:3,y:3,id:"hub",label:"Realm Hub"},
      {x:7,y:3,id:"arena",label:"Duel table"},
      {x:11,y:3,id:"trunk",label:"Trunk"}
    ]
  };
  function walkable(area,x,y) {
    if(area==="hub")return Number.isInteger(x)&&Number.isInteger(y)&&floor[y]?.[x]==="0";
    return Number.isInteger(x) && Number.isInteger(y) && x>=2 && x<=12 && y>=3 && y<=8 &&
      !sites[area].some(s=>s.x===x && s.y===y);
  }
  function load(raw) {
    const area = ["hub","duel"].includes(raw?.area) ? raw.area : "pokemon";
    const valid = area!=="pokemon" && walkable(area,raw.x,raw.y);
    const trunk = {};
    for (const [id,count] of Object.entries(raw?.trunk || {})) {
      if (/^[1-9]\d*$/.test(id) && Number.isSafeInteger(count) && count>0) trunk[id]=count;
    }
    const result={area,x:valid?raw.x:spawn(area).x,y:valid?raw.y:spawn(area).y,trunk,
      dp:Number.isSafeInteger(raw?.dp) && raw.dp>=0 ? Math.min(Player.MAX_MONEY,raw.dp) : 0};
    if(raw?.visited)result.visited=true;
    DuelClub.restore(result,raw);
    return result;
  }
  function enter(p,area) {
    const r=p.realms;
    if (!sites[r.area]?.some(s=>s.id===area) && !(r.area==="pokemon" && area==="hub")) return false;
    if (!["pokemon","hub","duel"].includes(area)) return false;
    Object.assign(r,{area},spawn(area));
    if (area==="duel") QuickDuel.starter(r);
    return true;
  }
  function nearby(r) {
    if(r.area==="hub")return sites.hub.find(s=>r.y===5&&(r.x===s.x||r.x===s.x+1));
    return sites[r.area].find(s=>Math.abs(s.x-r.x)+Math.abs(s.y-r.y)===1);
  }
  function limit(p,toDP) {
    const {money,realms:{dp}}=p;
    return toDP ? Math.min(money,Player.MAX_MONEY-dp) : Math.min(dp,Player.MAX_MONEY-money);
  }
  function exchange(p,toDP,n) {
    if (p.realms.area!=="hub" || nearby(p.realms)?.id!=="exchange" ||
        typeof toDP!=="boolean" || !Number.isSafeInteger(n) || n<1 || n>limit(p,toDP)) return false;
    const delta=toDP?n:-n;
    p.money-=delta;
    p.realms.dp+=delta;
    return true;
  }
  return {sites,walkable,load,enter,nearby,limit,exchange};
})();
