// Keep the campaign's map and avatar untouched while visiting another realm.
window.Realms = (() => {
  "use strict";
  const sites = {
    hub: [
      {x:3,y:3,id:"pokemon",label:"Pokémon"},
      {x:7,y:3,id:"exchange",label:"Exchange"},
      {x:11,y:3,id:"duel",label:"Duel Monsters"}
    ],
    duel: [
      {x:3,y:3,id:"hub",label:"Realm Hub"},
      {x:7,y:3,id:"arena",label:"Duel table"},
      {x:11,y:3,id:"trunk",label:"Trunk"}
    ]
  };
  function walkable(area,x,y) {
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
    return {area,x:valid?raw.x:7,y:valid?raw.y:5,trunk,
      dp:Number.isSafeInteger(raw?.dp) && raw.dp>=0 ? Math.min(Player.MAX_MONEY,raw.dp) : 0};
  }
  function enter(p,area) {
    const r=p.realms;
    if (!sites[r.area]?.some(s=>s.id===area) && !(r.area==="pokemon" && area==="hub")) return false;
    if (!["pokemon","hub","duel"].includes(area)) return false;
    Object.assign(r,{area,x:7,y:5});
    if (area==="duel") QuickDuel.starter(r);
    return true;
  }
  function nearby(r) {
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
