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
  const MAX_YEN=999999999, YEN_RATE=20;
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
    if(p.location?.map==="SC_22"){
      const {map,x,y}=p.location;
      if(World.blockAt(map,x,y).collision || World.triggersAt(map,x,y).length)
        p.location={map,x:1,y:6,facing:"right"};
    }
    // Old saves deducted chips for losses and closed those opponents until a restart.
    const run=p.flags?.duelKingdom;
    if(run){
      run.wins ||= {};
      const earned=kingdom.sites.flatMap(s=>s.foes||[]).filter(k=>run.wins[k]).length;
      run.chips=Math.min(kingdom.goal,Math.max(run.chips||0,kingdom.start+earned));
      delete run.finished;
      // Preserve existing castle rounds. Return out-of-order saves to a reachable map.
      const site=kingdom.sites.find(s=>s.map===p.location.map);
      if(site && !kingdom.accessible(run,site))p.location={map:"RD_40",x:7,y:8,facing:"up"};
      // A save from before the spectators joined the glade may occupy their row.
      else if(site?.map==="DK_Glade" && !run.wins.weevil && p.location.y===7 && [5,6,9].includes(p.location.x))
        p.location={map:site.map,x:site.x,y:site.y,facing:"up"};
      // Older Forest Camp saves can land under the new trees or in the fire pit.
      else if(site?.map==="DK_Woods" && World.blockAt(site.map,p.location.x,p.location.y).collision)
        p.location={map:site.map,x:site.x,y:site.y,facing:"up"};
    }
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
  // Each trade uses whole lots. Reverse the same pair for sales so the
  // displayed quote, wallet caps and actual credit always agree.
  const exchangeRoutes=Object.freeze([
    ["dp",2,1],["yen",1,YEN_RATE],["shinyObjects",100,1],["kingdomCoins",50,1],["poke",10,1]
  ].flatMap(([key,price,quantity])=>[
    Object.freeze({from:"money",to:key,pay:price,receive:quantity}),
    Object.freeze({from:key,to:"money",pay:quantity,receive:price})
  ]));
  const route=(from,to)=>exchangeRoutes.find(r=>r.from===from && r.to===to);
  const wallet=(p,key)=>key==="money"?p:key==="poke"?p.realms.rescue:p.realms;
  const field=key=>key==="poke"?"money":key;
  function exchangeLimit(p,from,to) {
    const trade=route(from,to);
    if(!trade)return 0;
    const funds=wallet(p,from)[field(from)], held=wallet(p,to)[field(to)];
    if(balance(funds,from)!==funds || balance(held,to)!==held)return 0;
    const {pay,receive}=trade;
    return pay*Math.min(Math.floor(funds/pay),Math.floor((cap(to)-held)/receive));
  }
  function proceeds(from,to,n){
    const trade=route(from,to);
    if(!trade || !Number.isSafeInteger(n) || n<=0 || n%trade.pay)return 0;
    return n/trade.pay*trade.receive;
  }
  function convert(p,from,to,n) {
    const at=p.location;
    if (p.realms.area!=="hub" || at.map!=="RealmHub" || at.y!==5 || ![16,17].includes(at.x) ||
        !Number.isSafeInteger(n) || n<1 || n>exchangeLimit(p,from,to)) return false;
    const credit=proceeds(from,to,n);
    if(!Number.isSafeInteger(credit) || credit<=0)return false;
    wallet(p,from)[field(from)]-=n;
    wallet(p,to)[field(to)]+=credit;
    Barter.exchange(p,from==="money"?n:credit);
    return true;
  }
  // Keep the original two-way counter API for existing callers.
  const limit=(p,toDP)=>exchangeLimit(p,toDP?"money":"dp",toDP?"dp":"money");
  const exchange=(p,toDP,n)=>typeof toDP==="boolean" && convert(p,toDP?"money":"dp",toDP?"dp":"money",n);
  // Only filter home-map actors. Cutscene guests and tournament rosters stay available.
  function awayFromDomino(f,script) {
    if(script==="Domino_Mokuba" && !f.duelSolomonHome)return true;
    if(f.duelKingdomCleared)return false;
    const island=f.duelKingdomArrived;
    if(script==="Domino_Kaiba" || script==="Domino_Mokuba")
      return !!island && !!f.duelKingdom && kingdom.qualified(f.duelKingdom);
    if(!/^DominoHigh_Person1[2-5]$/.test(script))return false;
    if(island || f.duelSolomonSoulTaken || (f.duelSolomonTaken && !f.duelSolomonHome) ||
        invitationPending(f) || (f.duelTournament && !f.duelFinalsSeen))return true;
    return script==="DominoHigh_Person12" && ((f.duelInvited && !f.duelSolomonTaken) || tapePending(f));
  }

  // Story progress survives a trip back to Domino. Each opponent pays once.
  const kingdom = {
    start:2, goal:10,
    // Keys here are save data. A win counts once per run, including the original Weevil duel.
    sites:[
      {map:"RD_40",name:"Landing",x:7,y:8,marker:[112,104]},
      {map:"DK_Glade",name:"Moth Glade",x:7,y:7,marker:[62,85],foes:["weevil"]},
      {map:"DK_Meadow",name:"Harpie Meadow",x:7,y:7,marker:[62,46],foes:["mai"]},
      {map:"DK_Beach",name:"Shell Beach",x:7,y:8,marker:[172,88],foes:["mako"]},
      {map:"DK_Arena146",name:"Arena 146",x:7,y:7,marker:[148,76],foes:["phantom"]},
      {map:"DK_Ridge",name:"Dinosaur Ridge",x:7,y:7,marker:[142,51],foes:["rex"]},
      {map:"DK_Woods",name:"Forest Camp",x:7,y:6,marker:[112,66],foes:["bakura","panik"]},
      {map:"DK_Cave",name:"Bone Cave",x:3,y:8,marker:[172,48],foes:["bonz","para","dox"]},
      {map:"DK_Gate",name:"Castle Steps",x:7,y:8,marker:[112,32],stage:0},
      {map:"DK_Hall",name:"Duel Hall",x:7,y:8,marker:[139,14],stage:1},
      {map:"DK_Throne",name:"Pegasus Castle",x:7,y:8,marker:[85,14],stage:4}
    ],
    bracket:["kaiba","mai","keith","joey","pegasus"],
    // Site and opponent order are the story order. The brothers share one duel.
    next(run) {
      if(run.stage>0)return;
      for(const site of this.sites){
        const key=site.foes?.find(k=>!run.wins[k]);
        if(key)return {site,key};
      }
    },
    qualified(run) {
      return run.chips>=this.goal && !this.next(run);
    },
    accessible(run,site) {
      if(site.stage!=null)return this.qualified(run) && (run.stage||0)>=site.stage;
      const next=this.next(run);
      return !next || this.sites.indexOf(site)<=this.sites.indexOf(next.site);
    },
    advance(run,key,result) {
      const stage=run.stage||0;
      if(!this.qualified(run) || this.bracket[stage]!==key || result?.winner!==0)return false;
      run.stage=stage+1;
      return true;
    },

    enter(flags) {
      if (!flags.duelKingdomArrived) return;
      return flags.duelKingdom ||= {chips:this.start, wins:{}};
    },
    tagPartners:["tea","tristan","yugi","joey"],
    opponents(key) {
      return key==="para" || key==="dox" ? ["para","dox"] : [key];
    },
    official(run,key) {
      const next=this.next(run);
      return !!next && !run.wins[key] && this.opponents(next.key).includes(key);
    },
    settle(run, key, result) {
      if (result?.winner!==0 || !this.official(run,key)) return 0;
      const gain=Math.max(0,Math.min(this.goal-run.chips,this.opponents(key).length));
      for(const k of this.opponents(key))run.wins[k]=true;
      run.chips+=gain;
      return gain;
    }
  };
  const schoolRivals = ["yugi","tea","tristan","joey"];
  function schoolResult(flags,key,result) {
    if (flags.duelInvited || !schoolRivals.includes(key) || result?.winner!==0) return false;
    const wins = flags.duelSchoolWins ||= {};
    wins[key] = true;
    if (!schoolRivals.every(id=>wins[id])) return false;
    flags.duelInvited = true;
    return true;
  }
  const invitationPending = f => !!f.duelKaibaDefeated && !f.duelTournament;
  const tapePending = f => !!f.duelFinalsSeen && !f.duelSolomonSoulTaken;
  const clerkOnDuty = f => (!!f.duelSolomonSoulTaken && !f.duelKingdomCleared) || (f.duelSolomonTaken && !f.duelSolomonHome);
  function finishKaibaDuel(f,result) {
    if (!f.duelSolomonHome || f.duelTournament || f.duelKaibaDefeated || result?.winner!==0 || result.reason==="conceded") return false;
    f.duelKaibaDefeated = true;
    return true;
  }
  const destinations={
    pokemon:"Pokémon Regions",rescue:"Mystery Dungeon",duel:"Duel Monsters",
    kamurocho:"Kamurocho",bikini:"Bikini Bottom",alefgard:"Alefgard",kart:"Mushroom Kingdom"
  };
  // These realms predate separate save objects. Their inventories share
  // the hub, and Duel Monsters and kart records also use trainer flags.
  const fields={
    rescue:["rescue"],
    duel:["dp","trunk","decks","deckSlot","skillWins","itemHolders","gotPackTokens","exp","packTokens","packs"],
    kamurocho:["yen","debtCollected","metNishiki","pinkStreetFight","heroineKaraoke","nishikiLeft","leisure","arcade","streetGrace","streetItems","gear","weapon"],
    bikini:["shinyObjects","shinySpots","pearls","beaconLit","bikiniStory"],
    alefgard:["alefgardCleared"],
    kart:["kingdomCoins"]
  };
  const storyFields={
    kamurocho:["debtCollected","metNishiki","pinkStreetFight","heroineKaraoke","nishikiLeft"],
    bikini:["pearls","beaconLit","bikiniStory"],
    alefgard:["alefgardCleared"]
  };
  const pokemonAssets=new Set(["coins","bp","miningXp","farmingXp","fishingXp","pokemonCards",
    "berryFarm","sinnohBerries","celadonStore","celadonGameCorner","celadonRestaurant",
    "dayCare","dayCare2","johtoDayCare","sinnohDayCare","unovaDayCare","registered"]);
  function resetTrainerAssets(p,initial){
    // Quest items and HMs can be unobtainable once their events have fired.
    for(const [id,count] of Object.entries(p.bag)){
      if(ITEMS[id]?.category==="key-items"||/^hm\d/.test(id))initial.bag[id]=count;
    }
    for(const key of ["bag","money","pcItems","repelSteps","lureSteps"])p[key]=initial[key];
    const mons=[...p.party,...p.boxes.flat()];
    for(const key of pokemonAssets){
      if(/dayCare\d?$/i.test(key)){
        for(const entry of [].concat(p.flags[key]||[]))if(entry){
          if(entry.mon)entry.steps=0;
          mons.push(entry.mon||entry);
        }
      }else delete p.flags[key];
    }
    if(p.flags.hoennFrontier)p.flags.hoennFrontier.bp=0;
    for(const mon of mons){
      if(!mon||mon.egg||!DEX[mon.species])continue;
      mon.level=5;
      mon.exp=Experience.expForLevel(Experience.growthRate(mon.species),5);
      mon.evs={};
      mon.item="";
      mon.status="";
      mon.moves=RandomTeam.levelUpMoves(mon.species,5).map(name=>({name,pp:Party.maxPp(name)}));
      mon.hp=Party.maxHp(mon);
    }
  }
  function resetTeam(s,mode){
    if(mode==="both")return Rescue.load();
    // Leave the outing first so any property held at the entrance is restored.
    if(s.run)Rescue.endRun(s);
    if(mode==="story"){
      const raw={...s,story:[],cleared:[],jobs:{},recruits:RescueFriends.members(s),
        team:[],levels:{...s.levels},missions:s.missions&&{points:s.missions.points}};
      for(const name of raw.recruits)raw.levels[name]=RescueFriends.level(s,name);
      for(const k of ["leader","baseMorning","request","records","postgamePending","ordinaryPending",
        "flagKind","flagPending","departedLegends","artistName","rescues"])delete raw[k];
      return Rescue.load(raw);
    }
    const raw={starterLevel:5,squareVersion:1};
    for(const key of ["hero","partner","girl","teamName","nicknames","artistName","flagKind","flagPending",
      "story","cleared","jobs","request","ordinaryPending","postgamePending","baseMorning","records",
      "rescues","departedLegends","team","leader","recruits","marketDay",...Rescue.dungeonOptions.map(row=>row[1])])
      raw[key]=s[key];
    // Evolution paths are keyed by the current species. Preserve those identities
    // even when the experience that originally unlocked them has been reset.
    if(s.evolution){
      raw.identities=s.identities;
      raw.evolution={};
      raw.levels={};
      for(const [key,path] of Object.entries(s.evolution)){
        raw.levels[key]=5;
        raw.evolution[key]=path.map(([species])=>[species,5]);
      }
    }
    if(s.missions)raw.missions={...s.missions,points:0};
    return Rescue.load(raw);
  }
  function reset(p,id,mode="both"){
    if(!["story","resources","both"].includes(mode))throw new Error("Unknown reset mode");
    const story=mode!=="resources",resources=mode!=="story";
    if(!Object.hasOwn(destinations,id))throw new Error("Unknown realm");
    const r=p.realms,initial=Player.create(p.name,p.look);
    const foreignFlag=k=>k.startsWith("duel")||k==="circuitRecord"?"duel":k==="kingdomClears"||/^kart(Time|Wins|Score)/.test(k)?"kart":null;
    if(id==="pokemon"&&!story){
      resetTrainerAssets(p,initial);
    }else if(id==="pokemon"){
      if(!resources){
        for(const k of ["money","party","boxes","boxNames","boxWallpapers","bag","pcItems","pokedex","clockSteps"])
          initial[k]=p[k];
        for(const k of pokemonAssets)if(Object.hasOwn(p.flags,k))initial.flags[k]=p.flags[k];
        if(p.flags.hoennFrontier?.bp)initial.flags.hoennFrontier={bp:p.flags.hoennFrontier.bp};
      }
      for(const k of ["race","body","appearance","trainerId","playTimeMs","createdAt","savedAt"])
        if(Object.hasOwn(p,k))initial[k]=p[k];
      for(const [k,v] of Object.entries(p.flags))if(foreignFlag(k)||k==="barterXp")initial.flags[k]=v;
      if(resources)delete r.ultimaxPokemon;
      delete r.visited;
      if(r.area!=="pokemon"){
        r.returnTo=initial.location;
        initial.location=p.location;
      }else delete r.returnTo;
      for(const k of Object.keys(p))delete p[k];
      Object.assign(p,initial,{realms:r});
    }else if(id==="rescue"){
      r.rescue=resetTeam(r.rescue,mode);
    }else{
      for(const k of fields[id]){
        if(storyFields[id]?.includes(k)?!story:!resources)continue;
        delete r[k];
        if(Object.hasOwn(initial.realms,k))r[k]=initial.realms[k];
      }
      for(const k of Object.keys(p.flags)){
        if(foreignFlag(k)!==id)continue;
        const inventory=["duelLimited","duelRun","duelBracket"].includes(k);
        if(inventory?resources:story)delete p.flags[k];
      }
    }
    const belongs=k=>id==="pokemon"?k.startsWith("mon-"):id==="kamurocho"?
      ["kiryu","nishiki","majima"].includes(k):id==="alefgard"&&k==="dq1hero";
    if(story&&(id!=="pokemon"||resources))for(const field of ["formation","recruits","benched"])
      if(r[field])r[field]=r[field].filter(k=>!belongs(k));
    if(resources)for(const field of ["ultimaxVitals","ultimaxExp"])
      for(const k of Object.keys(r[field]||{}))if(belongs(k))delete r[field][k];
    if(id!=="pokemon"&&(r.area===id||id==="kart"&&p.location.map===Kart.spawn.map||
      id==="rescue"&&[...Rescue.places,Rescue.camp,Rescue.woods].includes(p.location.map))){
      Object.assign(r,{area:"hub",x:TIME_MACHINE.hub.x,y:TIME_MACHINE.hub.y});
      p.location={...TIME_MACHINE.hub};
    }
  }
  return {awayFromDomino,kingdom,destinations,reset,MAX_YEN,YEN_RATE,proceeds,resume,load,enter,limit,exchange,exchangeRoutes,exchangeLimit,convert,schoolResult,invitationPending,tapePending,clerkOnDuty,finishKaibaDuel};
})();
