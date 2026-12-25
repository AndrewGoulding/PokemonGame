// Native overworld locations drive movement. Keep old overlay coordinates for save migration.
window.Realms = (() => {
  "use strict";
  // Both stops retain the original Pokémon return point until the Regions gate is used.
  function pokemonStop(name,title,left,top,right,bottom) {
    const width=21,height=16, size=width*height;
    const blank=()=>Array(size).fill(0);
    const map=WORLD_MAPS[name]={
      name,title,width,height,type:"hub",realm:"hub",music:WORLD_MAPS.RealmHub.music,
      townMapSection:"PALLET_TOWN",cycling:false,showName:true,top:false,borderWidth:2,borderHeight:2,
      collision:Array(size).fill(1),elevation:blank(),behavior:blank(),encounter:blank(),
      connections:[],warps:[],signs:[],triggers:[],hidden:[],people:[],wild:null
    };
    for(let y=top;y<=bottom;y++) map.collision.fill(0,y*width+left,y*width+right+1);
    return (x,y,action)=>{
      map.collision[y*width+x]=1;
      map.signs.push({x,y,script:"RealmHub_"+action,text:null});
    };
  }
  const gate=pokemonStop("PokemonHub","Pokémon Hub",5,5,15,11);
  for(const x of [6,7]) gate(x,4,"Regions");
  for(const x of [12,13]) gate(x,4,"MysteryDungeon");
  for(const x of [9,10,11]){
    gate(x,12,"Back");
  }

  function walkable(area,x,y) {
    const map=WORLD_MAPS.RealmHub;
    return area==="hub" && Number.isInteger(x) && Number.isInteger(y) &&
      x>=0 && x<map.width && y>=0 && y<map.height && !map.collision[y*map.width+x];
  }
  const spawn=area=>area==="hub"?TIME_MACHINE.hub:area==="alefgard"?Alefgard.spawn:{x:7,y:5};
  const MAX_YEN=999999999, YEN_RATE=100;
  const cap=key=>key==="yen"?MAX_YEN:key==="poke"?RescueBag.maxMoney:Player.MAX_MONEY;
  const balance=(n,key)=>Number.isSafeInteger(n) && n>=0 ? Math.min(cap(key),n) : 0;
  function load(raw,oldBag) {
    const area = ["hub","duel","kamurocho","bikini","alefgard"].includes(raw?.area) ? raw.area : "pokemon";
    const valid = area!=="pokemon" && walkable(area,raw.x,raw.y);
    const trunk = {};
    for (const [id,count] of Object.entries(raw?.trunk || {})) {
      if (/^[1-9]\d*$/.test(id) && Number.isSafeInteger(count) && count>0) trunk[id]=count;
    }
    const rescue=Rescue.load(raw?.rescue);
    const result={area,rescue,x:valid?raw.x:spawn(area).x,y:valid?raw.y:spawn(area).y,trunk,
      kingdomCoins:balance(raw?.kingdomCoins),dp:balance(raw?.dp),shinyObjects:balance(raw?.shinyObjects ?? raw?.clams),yen:balance(raw?.yen,"yen")};
    if(Array.isArray(raw?.formation))result.formation=[...new Set(raw.formation.filter(k=>typeof k==="string" && k!=="partner" && k.length<=48))].slice(0,8);
    if(raw?.debtCollected===true)result.debtCollected=true;
    if(result.debtCollected&&raw.metNishiki===true)result.metNishiki=true;
    if(result.metNishiki&&raw.pinkStreetFight===true)result.pinkStreetFight=true;
    if(result.pinkStreetFight&&raw.heroineKaraoke===true)result.heroineKaraoke=true;
    if(result.metNishiki&&raw.nishikiLeft===true)result.nishikiLeft=true;
    if(raw?.leisure)result.leisure=KamurochoLeisure.restore(raw.leisure);
    if(raw?.arcade)result.arcade=KamurochoGames.restore(raw.arcade);
    KamurochoStreets.restore(result,raw);
    UltimaxParty.restore(result,raw);
    AlefgardStory.restore(result,raw);
    if(Number.isInteger(raw?.pearls) && raw.pearls>0 && raw.pearls<=7)result.pearls=raw.pearls;
    if(result.pearls===7 && raw.beaconLit===true)result.beaconLit=true;
    if(Number.isInteger(raw?.shinySpots) && raw.shinySpots>0 && raw.shinySpots<32)result.shinySpots=raw.shinySpots;
    if(["wish","search","spatula"].includes(raw?.bikiniStory))result.bikiniStory=raw.bikiniStory;
    if(raw?.visited)result.visited=true;
    if(raw?.returnTo && WORLD_MAPS[raw.returnTo.map] && !WORLD_MAPS[raw.returnTo.map].realm)
      result.returnTo={map:raw.returnTo.map,x:raw.returnTo.x|0,y:raw.returnTo.y|0,facing:raw.returnTo.facing};
    DuelClub.restore(result,raw);
    KameGame.restore(result,raw,oldBag);
    return result;
  }
  function enter(p,area) {
    const r=p.realms;
    if (area==="hub" ? !["pokemon","duel","kamurocho","bikini","alefgard"].includes(r.area) :
        r.area!=="hub" || !["pokemon","duel","kamurocho","bikini","alefgard"].includes(area)) return false;
    const {x,y}=spawn(area);
    Object.assign(r,{area,x,y});
    return true;
  }
  function resume(p) {
    Rescue.resume(p);
    const r=p.realms, realm=WORLD_MAPS[p.location.map]?.realm;
    if(realm==="alefgard"){
      r.area=realm;
      if(World.blockAt(p.location.map,p.location.x,p.location.y).collision)p.location={...Alefgard.spawn};
      return;
    }
    if(realm==="kamurocho" || realm==="bikini"){
      // The first Tide Square layout had walkable tiles under the new homes.
      if(realm==="bikini" && World.blockAt(p.location.map,p.location.x,p.location.y).collision)
        p.location={...BikiniBottom.spawn};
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
      r.area==="alefgard"?{...Alefgard.spawn}:
      r.area==="bikini"?{...BikiniBottom.spawn}:
      r.area==="kamurocho"?{...KAMUROCHO.sewer}:{...TIME_MACHINE.under};
  }
  const currencies=["money","dp","yen","shinyObjects","kingdomCoins","poke"];
  const wallet=(p,key)=>key==="money"?p:key==="poke"?p.realms.rescue:p.realms;
  const field=key=>key==="poke"?"money":key;
  function exchangeLimit(p,from,to) {
    if(from===to || !currencies.includes(from) || !currencies.includes(to))return 0;
    const funds=wallet(p,from)[field(from)], held=wallet(p,to)[field(to)];
    if(balance(funds,from)!==funds || balance(held,to)!==held)return 0;
    const unit=from==="yen"?YEN_RATE:1;
    return unit*Math.min(Math.floor(funds/unit),Math.floor((cap(to)-held)/(to==="yen"?YEN_RATE:1)));
  }
  function proceeds(from,to,n){
    return from==="yen"?n/YEN_RATE:to==="yen"?n*YEN_RATE:n;
  }
  function convert(p,from,to,n) {
    const at=p.location;
    if (p.realms.area!=="hub" || at.map!=="RealmHub" || at.y!==5 || ![16,17].includes(at.x) ||
        !Number.isSafeInteger(n) || n<1 || n>exchangeLimit(p,from,to)) return false;
    const credit=proceeds(from,to,n);
    if(!Number.isSafeInteger(credit))return false;
    wallet(p,from)[field(from)]-=n;
    wallet(p,to)[field(to)]+=credit;
    return true;
  }
  // Keep the original two-way counter API for existing callers.
  const limit=(p,toDP)=>exchangeLimit(p,toDP?"money":"dp",toDP?"dp":"money");
  const exchange=(p,toDP,n)=>typeof toDP==="boolean" && convert(p,toDP?"money":"dp",toDP?"dp":"money",n);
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
  return {MAX_YEN,YEN_RATE,proceeds,resume,load,enter,limit,exchange,exchangeLimit,convert,schoolResult,tapePending,clerkOnDuty,finishKaibaDuel};
})();
