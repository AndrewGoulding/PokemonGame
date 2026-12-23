// Native overworld locations drive movement. Keep old overlay coordinates for save migration.
window.Realms = (() => {
  "use strict";
  function walkable(area,x,y) {
    const map=WORLD_MAPS.RealmHub;
    return area==="hub" && Number.isInteger(x) && Number.isInteger(y) &&
      x>=0 && x<map.width && y>=0 && y<map.height && !map.collision[y*map.width+x];
  }
  const spawn=area=>area==="hub"?TIME_MACHINE.hub:{x:7,y:5};
  function load(raw,oldBag) {
    const area = ["hub","duel","kamurocho"].includes(raw?.area) ? raw.area : "pokemon";
    const valid = area!=="pokemon" && walkable(area,raw.x,raw.y);
    const trunk = {};
    for (const [id,count] of Object.entries(raw?.trunk || {})) {
      if (/^[1-9]\d*$/.test(id) && Number.isSafeInteger(count) && count>0) trunk[id]=count;
    }
    const result={area,x:valid?raw.x:spawn(area).x,y:valid?raw.y:spawn(area).y,trunk,
      dp:Number.isSafeInteger(raw?.dp) && raw.dp>=0 ? Math.min(Player.MAX_MONEY,raw.dp) : 0};
    if(Array.isArray(raw?.formation))result.formation=[...new Set(raw.formation.filter(k=>typeof k==="string" && k.length<=48))].slice(0,8);
    if(raw?.visited)result.visited=true;
    if(raw?.returnTo && WORLD_MAPS[raw.returnTo.map] && !WORLD_MAPS[raw.returnTo.map].realm)
      result.returnTo={map:raw.returnTo.map,x:raw.returnTo.x|0,y:raw.returnTo.y|0,facing:raw.returnTo.facing};
    DuelClub.restore(result,raw);
    KameGame.restore(result,raw,oldBag);
    return result;
  }
  function enter(p,area) {
    const r=p.realms;
    if (area==="hub" ? !["pokemon","duel","kamurocho"].includes(r.area) :
        r.area!=="hub" || !["pokemon","duel","kamurocho"].includes(area)) return false;
    const {x,y}=spawn(area);
    Object.assign(r,{area,x,y});
    return true;
  }
  function resume(p) {
    const r=p.realms, realm=WORLD_MAPS[p.location.map]?.realm;
    if(realm==="kamurocho"){
      r.area=realm;
      return;
    }
    if(realm==="hub" || realm==="yugioh") {
      r.area=realm==="hub"?"hub":"duel";
      // Previous blimp exits stranded saves above the boarding stairs.
      if (p.location.map==="SC_23" && p.location.y===0 && [8,9].includes(p.location.x))
        Object.assign(p.location,{x:9,y:1,facing:"down"});
      return;
    }
    // Older visits used an overlay and left the saved location in Pokémon.
    if(r.area==="pokemon")return;
    if(p.location.map!==TIME_MACHINE.lane.map)r.returnTo={...p.location};
    p.location=r.area==="hub"?{map:"RealmHub",x:r.x,y:r.y,facing:"down"}:
      r.area==="kamurocho"?{...KAMUROCHO.sewer}:{...TIME_MACHINE.under};
  }
  function limit(p,toDP) {
    const {money,realms:{dp}}=p;
    return toDP ? Math.min(money,Player.MAX_MONEY-dp) : Math.min(dp,Player.MAX_MONEY-money);
  }
  function exchange(p,toDP,n) {
    const at=p.location;
    if (p.realms.area!=="hub" || at.map!=="RealmHub" || at.y!==5 || ![16,17].includes(at.x) ||
        typeof toDP!=="boolean" || !Number.isSafeInteger(n) || n<1 || n>limit(p,toDP)) return false;
    const delta=toDP?n:-n;
    p.money-=delta;
    p.realms.dp+=delta;
    return true;
  }
  const schoolRivals = ["yugi","tea","tristan","joey"];
  function schoolResult(flags,key,result) {
    if (flags.duelInvited || !schoolRivals.includes(key) || result?.winner!==0) return false;
    const wins = flags.duelSchoolWins ||= {};
    wins[key] = true;
    if (!schoolRivals.every(id=>wins[id])) return false;
    flags.duelInvited = true;
    return true;
  }
  const tapePending = f => !!f.duelFinalsSeen && !f.duelSolomonSoulTaken;
  const clerkOnDuty = f => !!f.duelSolomonSoulTaken || (f.duelSolomonTaken && !f.duelSolomonHome);
  function finishKaibaDuel(f,result) {
    if (!f.duelSolomonHome || f.duelTournament || !result || result.reason==="conceded") return false;
    f.duelTournament = true;
    return true;
  }
  return {resume,load,enter,limit,exchange,schoolResult,tapePending,clerkOnDuty,finishKaibaDuel};
})();
