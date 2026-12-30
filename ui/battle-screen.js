// Battle screen
// Depends on: everything in data/ and engine/, plus ui/screen.js.
//
//   const result = await BattleScreen.run({
//     p1: { name: "You", team: [...sets] }, p2: { name: "Youngster Ben", team: [...sets] },
//     wild: false, exp: true, bag: { "poke-ball": 5 }, catchContext: {...},
//     terrain: "grass",              // background, assets/battle/<terrain>.png
//     trainer: "red",                // your back sprite in the opening
//     foeTrainer: "bug_catcher",     // the opponent's picture (assets/sprites/trainers/front)
//     defeatText: ["No!", ...],      // what they say when you win
//     opponent: (battle) => choice
//   });
//   result.outcome   // "won" | "lost" | "caught" | "ran" | "draw"
//                    // (the Safari Zone, cfg.safari = { balls }: also "fled",
//                    // and "noballs" when the last Safari Ball missed;
//                    // result.battle.safari.balls is how many are left)
//   (cfg.victoryMusic: the song to play when you win, e.g. "mus_victory_wild")
//
// Double battles (FireRed's BATTLE_TYPE_DOUBLE): cfg.format = "doubles". Two
// Pokémon a side at FireRed's double battle positions, the smaller doubles
// healthboxes, "What will … do?" for each of yours in turn (B on the second
// goes back to the first), FireRed's target cursor for moves aimed at one
// Pokémon, and a replacement for each fainted slot at the end of the turn.
// Tag battles: cfg.p1.partner = { name, team } (with cfg.partnerTrainer, the
// partner's back picture); the partner's slot b is chosen by
// cfg.partnerAI(battle) (OpponentAI.choose(battle, "p1b") by default). Two
// opposing trainers: cfg.p2.partner = { name, team }, cfg.foeTrainer2 (their
// picture) and cfg.defeatText2, chosen by cfg.opponent2(battle) ("p2b").
//
// Horde battles (X and Y's): cfg.format = "horde" with cfg.wild, the wild
// team's five (or fewer) all out at once, smaller, three behind and two in
// front (HORDE_LAYOUT); their boxes are one panel of rows at the top left of
// the screen (drawHordePanel), yours the singles box. "Whoa! A horde of Zubat
// appeared!"; the target cursor goes down the panel's rows; a move's
// animation is given yours, the foe it's about and one more (hordeAnimSlots).
//
// The screen never reads HP or status straight from the engine while events are
// playing. It replays battle.events one at a time, updating its own copy of each
// side's active Pokémon, so the HP bars move in step with the text box.

(function () {
  "use strict";

  const SHAKE_MS = 750;      // one wobble of a thrown ball

  const ballName = (id) => window.Bag.name(id);
  const an = (w) => (/^[AEIOU]/i.test(w) ? "an " : "a ") + w;   // ("an Ultra Ball")
  const BREAK_FREE = [
    "Oh no! The Pokémon broke free!", "Aww! It appeared to be caught!",
    "Aargh! Almost had it!", "Gah! It was so close, too!"
  ];

  // ---------- Message text ----------
  //
  // Templates are keyed by effect id (lowercase letters and digits only).
  //   {who}  the Pokémon at the start of a sentence ("The opposing Onix")
  //   {whom} the same mid-sentence ("the opposing Onix")
  //   {foe}  the Pokémon on the other side
  //   {team} "your team" or "the opposing team"
  // A null template means "show nothing".

  const STAT_NAMES = {
    atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed",
    accuracy: "accuracy", evasion: "evasiveness"
  };
  const STATUS_START = {
    brn: "{who} was burned!", par: "{who} is paralyzed! It may be unable to move!",
    slp: "{who} fell asleep!", frz: "{who} was frozen solid!",
    psn: "{who} was poisoned!", tox: "{who} was badly poisoned!"
  };
  const STATUS_CURE = {
    brn: "{who}'s burn was healed!", par: "{who} was cured of paralysis!", slp: "{who} woke up!",
    frz: "{who} thawed out!", psn: "{who} was cured of its poisoning!", tox: "{who} was cured of its poisoning!"
  };
  const CANT = {
    par: "{who} is paralyzed! It can't move!", slp: "{who} is fast asleep.", frz: "{who} is frozen solid!",
    recharge: "{who} must recharge!", scared: "{who} is too scared to move!", flinch: "{who} flinched and couldn't move!",
    attract: "{who} is immobilized by love!", truant: "{who} is loafing around!",
    focuspunch: "{who} lost its focus and couldn't move!", healblock: "{who} can't use that move because of Heal Block!",
    throatchop: "The effects of Throat Chop prevent {who} from using certain moves!"
  };
  const DAMAGE_FROM = {
    poison: "{who} is hurt by poison!", badpoison: "{who} is hurt by poison!", burn: "{who} is hurt by its burn!",
    confusion: "It hurt itself in its confusion!", recoil: "{who} is damaged by the recoil!",
    sandstorm: "{who} is buffeted by the sandstorm!", hail: "{who} is buffeted by the hail!",
    shadowsky: "{who} is hurt by the shadowy aura!",
    leechseed: "{who}'s health is sapped by Leech Seed!", stealthrock: "Pointed stones dug into {whom}!",
    spikes: "{who} is hurt by the spikes!", nightmare: "{who} is locked in a nightmare!",
    curse: "{who} is afflicted by the curse!",
    substitute: null, bellydrum: null // the -start / -setboost message that follows covers these
  };
  const HEAL_FROM = {
    heal: "{who} regained health!", drain: "{foe} had its energy drained!", leechseed: null,
    aquaring: "A veil of water restored {whom}'s HP!", ingrain: "{who} absorbed nutrients with its roots!",
    grassyterrain: "{who}'s HP was restored by the grassy terrain.", wish: "{who}'s wish came true!",
    rest: "{who} slept and became healthy!", healingwish: "The healing wish came true for {whom}!",
    lunardance: "{who} became cloaked in mystical moonlight!"
  };
  const VOLATILE_START = {
    confusion: "{who} became confused!", substitute: "{who} put in a substitute!",
    shadowhold: "{who} can no longer escape!",
    aquaring: "{who} surrounded itself with a veil of water!", attract: "{who} fell in love!",
    bide: "{who} is storing energy!", curse: "{who} was cursed!", disable: "{who}'s move was disabled!",
    encore: "{who} received an encore!", embargo: "{who} can't use items anymore!",
    foresight: "{who} was identified!", gastroacid: "{who}'s Ability was suppressed!",
    grudge: "{who} wants its target to bear a grudge!", healblock: "{who} was prevented from healing!",
    helpinghand: "{who} is ready to help!", imprison: "{who} sealed any moves its target shares with it!",
    ingrain: "{who} planted its roots!", leechseed: "{who} was seeded!",
    magnetrise: "{who} levitated with electromagnetism!", nightmare: "{who} began having a nightmare!",
    partiallytrapped: "{who} was trapped!", perishsong: "All Pokémon that heard the song will faint in three turns!",
    powertrick: "{who} switched its Attack and Defense!", ragepowder: "{who} became the center of attention!",
    smackdown: "{who} fell straight down!", snatch: "{who} waits for a target to make a move!",
    taunt: "{who} fell for the taunt!", telekinesis: "{who} was hurled into the air!",
    truant: null, typechange: "{who}'s type changed!", yawn: "{who} grew drowsy!",
    electrify: "{who}'s moves have been electrified!", flashfire: "{who}'s Fire-type moves were powered up!",
    slowstart: "{who} can't get it going!", minimize: null, defensecurl: null, stockpile: null,
    laserfocus: "{who} concentrated intensely!", shackled: "{who} can no longer escape!", throatchop: null,
    octolock: "{who} can no longer escape because of Octolock!", noretreat: "{who} can no longer escape because it used No Retreat!",
    tarshot: "{who} became weaker to fire!",
    dragoncheer: "{who} is getting pumped!", saltcure: "{who} is being salt cured!", syrupbomb: "{who} got covered in sticky candy syrup!", glaiverush: null,
    burningbulwark: "{who} protected itself!", silktrap: "{who} protected itself!"
  };
  const VOLATILE_END = {
    confusion: "{who} snapped out of its confusion!", substitute: "{who}'s substitute faded!",
    taunt: "{who} shook off the taunt!", encore: "{who}'s encore ended!", disable: "{who} is no longer disabled!",
    magnetrise: "{who}'s electromagnetism wore off!", bind: "{who} was freed from Bind!",
    whirlpool: "{who} was freed from Whirlpool!", firespin: "{who} was freed from Fire Spin!",
    sandtomb: "{who} was freed from Sand Tomb!", stockpile: "{who}'s stockpiled effect wore off!",
    bide: "{who} unleashed its energy!", slowstart: "{who} finally got its act together!",
    healblock: "{who}'s Heal Block wore off!", syrupbomb: "{who} was freed from the sticky candy syrup!"
  };
  const ACTIVATE = {
    confusion: "{who} is confused!", attract: "{who} is in love with {foe}!", bide: "{who} is storing energy!",
    destinybond: "{who} took its attacker down with it!", endure: "{who} endured the hit!",
    healbell: "A bell chimed!", protect: "{who} protected itself!", mist: "{who} is protected by the mist!",
    safeguard: "{who} is protected by Safeguard!", mistyterrain: "{who} surrounds itself with a protective mist!",
    quickguard: "Quick Guard protected {whom}!", stickyweb: "{who} was caught in a sticky web!",
    substitute: "The substitute took damage for {whom}!", snatch: "{who} snatched the move!",
    psychicterrain: "{who} is protected by the Psychic Terrain!", speedswap: "{who} switched Speed with its target!",
    spectralthief: "{who} stole the target's boosted stats!", disguise: "Its disguise served it as a decoy!",
    battlebond: "{who} became fully charged due to its bond with its Trainer!",
    powerconstruct: "You sense the presence of many!", shieldsdown: null,
    queenlymajesty: "{who}'s Queenly Majesty blocked the move!", dazzling: "{who}'s Dazzling blocked the move!",
    armortail: "{who}'s Armor Tail blocked the move!", ficklebeam: "{who} is going all out for this attack!",
    commander: "{who} was swallowed by its ally and is commanding from inside!", goodasgold: null,
    courtchange: "{who} swapped the battle effects affecting each side of the field!",
    poltergeist: "{who} is about to be attacked by its item!", eeriespell: "It reduced the PP of {who}'s move!",
    jawlock: "Neither Pokémon can run away!", perishbody: "Both Pokémon will faint in three turns!",
    wanderingspirit: "{who} swapped Abilities with its target!", iceface: null, gulpmissile: null
  };
  const PREPARE = {
    solarbeam: "{who} absorbed light!", solarblade: "{who} absorbed light!", dig: "{who} burrowed its way under the ground!", electroshot: "{who} absorbed electricity!",
    fly: "{who} flew up high!", bounce: "{who} sprang up!", dive: "{who} hid underwater!",
    phantomforce: "{who} vanished instantly!", shadowforce: "{who} vanished instantly!",
    skullbash: "{who} tucked in its head!", skyattack: "{who} became cloaked in a harsh light!",
    razorwind: "{who} whipped up a whirlwind!", geomancy: "{who} is absorbing power!",
    freezeshock: "{who} became cloaked in a freezing light!", iceburn: "{who} became cloaked in freezing air!",
    meteorbeam: "{who} is overflowing with space power!",
    skydrop: "{who} took its target into the sky!"
  };
  const ABILITY = {
    pressure: "{who} is exerting its pressure!", moldbreaker: "{who} breaks the mold!",
    unnerve: "{team} is too nervous to eat Berries!", turboblaze: "{who} is radiating a blazing aura!",
    teravolt: "{who} is radiating a bursting aura!", darkaura: "{who} is radiating a dark aura!",
    fairyaura: "{who} is radiating a fairy aura!", aurabreak: "{who} reversed all other Pokémon's auras!",
    sturdy: "{who} held on with its sturdiness!", anticipation: "{who} shuddered!",
    airlock: "The effects of the weather disappeared.", cloudnine: "The effects of the weather disappeared.",
    comatose: "{who} is drowsing!", neutralizinggas: "Neutralizing gas filled the area!", asone: "{who} has two Abilities!"
  };
  const SIDE_START = {
    stealthrock: "Pointed stones float in the air around {team}!",
    spikes: "Spikes were scattered around the feet of {team}!",
    toxicspikes: "Poison spikes were scattered around the feet of {team}!",
    stickyweb: "A sticky web spreads out beneath {team}'s feet!",
    tailwind: "The tailwind blew from behind {team}!",
    reflect: "Reflect raised {team}'s Defense!", lightscreen: "Light Screen raised {team}'s Sp. Def!",
    safeguard: "{Team} cloaked itself in a mystical veil!", mist: "{Team} became shrouded in mist!",
    luckychant: "Lucky Chant shielded {team} from critical hits!",
    auroraveil: "Aurora Veil made {team} stronger against physical and special moves!",
    gmaxwildfire: "{Team} were surrounded by fire!", gmaxvinelash: "{Team} got trapped with vines!",
    gmaxcannonade: "{Team} got caught in the vortex of water!", gmaxvolcalith: "{Team} became surrounded by rocks!",
    gmaxsteelsurge: "Sharp-pointed pieces of steel started floating around {team}!"
  };
  const FIELD_START = {
    grassyterrain: "Grass grew to cover the battlefield!", mistyterrain: "Mist swirled about the battlefield!",
    electricterrain: "An electric current runs across the battlefield!", gravity: "Gravity intensified!",
    psychicterrain: "The battlefield got weird!",
    trickroom: "The dimensions were twisted!", iondeluge: "A deluge of ions showers the battlefield!",
    magicroom: "It created a bizarre area in which Pokémon's held items lose their effects!",
    wonderroom: "It created a bizarre area in which Defense and Sp. Def stats are swapped!",
    watersport: "Fire's power was weakened!", mudsport: "Electricity's power was weakened!"
  };
  const FIELD_END = {
    grassyterrain: "The grass disappeared from the battlefield.", mistyterrain: "The mist disappeared from the battlefield.",
    electricterrain: "The electricity disappeared from the battlefield.", gravity: "Gravity returned to normal!",
    psychicterrain: "The weirdness disappeared from the battlefield!",
    trickroom: "The twisted dimensions returned to normal!", magicroom: "Magic Room wore off, and held items' effects returned to normal!",
    wonderroom: "Wonder Room wore off, and Defense and Sp. Def stats returned to normal!",
    watersport: "The effects of Water Sport have faded.", mudsport: "The effects of Mud Sport have faded.",
    iondeluge: null
  };
  const WEATHER_START = {
    SunnyDay: "The sunlight turned harsh!", RainDance: "It started to rain!",
    Sandstorm: "A sandstorm kicked up!", Hail: "It started to hail!", Snow: "It started to snow!",
    ShadowSky: "A shadowy aura filled the sky!"
  };
  const WEATHER_UPKEEP = {
    SunnyDay: "The sunlight is strong.", RainDance: "Rain continues to fall.",
    Sandstorm: "The sandstorm rages.", Hail: "Hail continues to fall.", Snow: "Snow continues to fall.",
    ShadowSky: "The shadowy aura continues."
  };

  // "move: Light Screen" -> "lightscreen", "[from] bad poison" -> "badpoison"
  const effectId = (s) => String(s || "").replace(/^\[from\] /, "").replace(/^(move|ability|item): /, "")
    .toLowerCase().replace(/[^a-z0-9]/g, "");
  // (The engine's items go by their ids, "sitrus-berry": shown by their names, Sitrus Berry.)
  const itemText = (s) => (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(s) && window.Bag && window.Bag.name(s)) || s;
  const effectName = (s) => itemText(String(s || "").replace(/^\[from\] /, "").replace(/^(move|ability|item): /, ""));

  // ---------- DOM ----------

  const $ = (sel) => document.querySelector(sel);
  const el = {
    field: $("#field"),
    ball: $("#ball"),
    // Keyed by position: "p1" / "p2" are slot a (the only one in singles),
    // "p1b" / "p2b" slot b of a double battle.
    sides: {
      p1: { sprite: $("#sprite-player") },
      p2: { sprite: $("#sprite-foe") }
    }
  };
  // Slot b's pictures: the foe's behind theirs in slot a, yours in front.
  {
    const mk = (cls) => Object.assign(document.createElement("img"), { className: "sprite " + cls + " slot-b hidden", alt: "" });
    el.sides.p2b = { sprite: mk("foe") };
    el.sides.p1b = { sprite: mk("player") };
    el.field.insertBefore(el.sides.p2b.sprite, el.sides.p2.sprite);
    el.sides.p1.sprite.after(el.sides.p1b.sprite);
    el.sides.p1c = { sprite: Object.assign(mk("player"), { className: "sprite player slot-c hidden" }) };
    el.sides.p1b.sprite.after(el.sides.p1c.sprite);
    // (A horde's other three: X and Y's horde battles, slots c to e.)
    for (const k of ["c", "d", "e"]) {
      el.sides["p2" + k] = { sprite: Object.assign(mk("foe"), { className: "sprite foe slot-" + k + " hidden" }) };
      el.field.insertBefore(el.sides["p2" + k].sprite, el.sides.p2.sprite);
    }
  }
  // (In battler order, as the GBA numbers them: yours even, theirs odd; a
  // horde's last three after FireRed's four, for the screen alone: animOpts
  // gives ui/battle-anim.js four of them at a time, hordeAnimSlots.)
  const POSITIONS = ["p1", "p2", "p1b", "p2b", "p2c", "p2d", "p2e", "p1c"];
  const SLOT_LETTERS = "abcde";
  // A horde (X and Y's: your one against five wild Pokémon, all out at
  // once): where each of the five stands, in the field's 240x112, as
  // FireRed's sprites are placed (the picture's box; its feet at `feet` once
  // placeSprite has moved it down by its empty rows), 0.58 of the usual
  // size: three behind (slots a to c, left to right), two in front (d, e).
  const HORDE_SCALE = 0.58;
  // On this game's 240x192 screen the foe's side stands FOE_UP lines higher than FireRed's, within the 144
  // lines over the text box (its half of the background, its Pokémon, trainers, boxes, and where balls land: the
  // CSS's percentages too); the scene can draw into the TOP lines over it.
  const FOE_UP = window.BattleAnim.FOE_UP, TOP = 32;
  el.field.style.setProperty("--foe-up", FOE_UP / 112 * 100 + "%");
  const HORDE_BALL_BASE = 22;   // (a thrown ball's base line over a horde foe's feet: ballThrow)
  const HORDE_LAYOUT = { p2: [148, 52 - FOE_UP, 2], p2b: [183, 50 - FOE_UP, 2], p2c: [218, 52 - FOE_UP, 2], p2d: [165, 65 - FOE_UP, 3], p2e: [200, 65 - FOE_UP, 3] };
  function layoutHorde(on) {
    el.field.classList.toggle("horde", !!on);
    for (const [pos, [cx, feet, z]] of Object.entries(HORDE_LAYOUT)) {
      const st = el.sides[pos].sprite.style;
      if (!on) { st.left = st.top = st.width = st.right = st.zIndex = ""; continue; }
      const w = 72 * HORDE_SCALE;
      Object.assign(st, { left: ((cx - w / 2) / 240 * 100).toFixed(3) + "%", top: ((feet - w) / 112 * 100).toFixed(3) + "%",
        width: (w / 240 * 100).toFixed(3) + "%", right: "auto", zIndex: String(z) });
    }
  }
  const TRIPLE_LAYOUT = {p1:[24,104],p1b:[62,99],p1c:[100,94],p2:[218,20],p2b:[180,25],p2c:[142,30]};
  function layoutTriples(on) {
    el.field.classList.toggle("triples", !!on);
    if(!on)el.field.classList.remove("rotation");
    for (const [pos,[cx,feet]] of Object.entries(TRIPLE_LAYOUT)) {
      const st=el.sides[pos].sprite.style;
      if(!on){st.left=st.top=st.width=st.right=st.bottom=st.zIndex="";continue;}
      const size=52;Object.assign(st,{left:((cx-size/2)/240*100)+"%",top:((feet-size)/112*100)+"%",width:(size/240*100)+"%",right:"auto",bottom:"auto",zIndex:String(pos.startsWith("p1")?4:2)});
    }
  }
  // The Substitute doll (pokeemerald-expansion's, assets/battle-anims/): in
  // place of a Pokémon behind a Substitute, standing where its picture stood.
  for (const p of POSITIONS) {
    const d = Object.assign(document.createElement("img"), { className: "sprite-doll hidden", alt: "" });
    el.sides[p].sprite.after(d);
    el.sides[p].doll = d;
  }

  // ---------- The healthboxes (src/battle_interface.c) ----------
  //
  // FireRed's boxes, drawn on a canvas over the field (assets/battle-interface/,
  // tools/build-healthbox.js): the opponent's at the top left (its sprites at
  // 44, 30), yours at the bottom right (158, 88), each made of the box, the
  // name and gender, "Lv" and the level, the HP bar (48 pixels; green, yellow
  // below half, red below a fifth), and on yours the HP as numbers and the EXP
  // bar (64 pixels). The HP bar moves 1 HP a frame (or 1 pixel, under 48 max
  // HP), the EXP bar 1 pixel a frame after 13 frames, both as FireRed's do. A
  // box slides in 115 pixels, 5 a frame, as its Pokémon comes out; yours bobs
  // a pixel while you choose what to do, and a box shakes when its Pokémon is
  // hit. At a level up your box's frame flashes light blue.
  // (These canvases are the scene and the TOP lines over it, drawn TOP lines down, so the foe's boxes, FOE_UP
  // higher, can go above the scene.)
  const hbLayer = document.createElement("canvas");
  hbLayer.className = "party-bars healthboxes";
  hbLayer.width = 240; hbLayer.height = 112 + TOP;
  el.field.appendChild(hbLayer);
  const hbImg = (n) => Object.assign(new Image(), { src: "assets/battle-interface/" + n + ".png" });
  const HB = {
    p1: { box: hbImg("healthbox-player"), frame: hbImg("healthbox-player-frame"), x: 126, y: 72, h: 64, slideFrom: 115 },
    p2: { box: hbImg("healthbox-opponent"), frame: hbImg("healthbox-opponent-frame"), x: 12, y: 2 - FOE_UP, h: 32, slideFrom: -115 }
  };
  // A double battle's smaller boxes (healthbox_doubles_*.png), at FireRed's
  // InitBattlerHealthboxCoords for each position (the sprite's centre less
  // 32, 16): yours at (159, 75) and (171, 100), the opponent's at (44, 19)
  // and (32, 44). Yours show the name, level and HP bar like the
  // opponent's (no HP numbers or EXP bar in a double battle), the status
  // icon over "HP" (tile 0x12).
  const dpBox = hbImg("healthbox-doubles-player"), dpFrame = hbImg("healthbox-doubles-player-frame");
  const doBox = hbImg("healthbox-doubles-opponent"), doFrame = hbImg("healthbox-doubles-opponent-frame");
  const HB_DOUBLES = {
    p1: { box: dpBox, frame: dpFrame, x: 127, y: 59, h: 32, slideFrom: 115, mine: true },
    p1b: { box: dpBox, frame: dpFrame, x: 139, y: 84, h: 32, slideFrom: 115, mine: true },
    p2: { box: doBox, frame: doFrame, x: 12, y: 3 - FOE_UP, h: 32, slideFrom: -115 },
    p2b: { box: doBox, frame: doFrame, x: 0, y: 28 - FOE_UP, h: 32, slideFrom: -115 }
  };
  const HB_TRIPLES = Object.fromEntries(["p1","p2"].flatMap(side=>[0,1,2].map(slot=>[side+(slot?"abc"[slot]:""),{box:side==="p1"?dpBox:doBox,frame:side==="p1"?dpFrame:doFrame,x:side==="p1"?127:0,y:(side==="p1"?30:-13)+27*slot,h:32,slideFrom:side==="p1"?115:-115,mine:side==="p1"}])));
  let doublesLayout = false;
  // (A horde: your box is the singles one; theirs are rows of the horde's panel, drawHordePanel.)
  // (A Tera Raid: the Pokémon's box is the bar along the screen's top instead, drawRaidPanel.)
  const hbCfg = (pos) => (battle && battle.horde ? (pos === "p1" ? HB.p1 : null) : config && config.raid && pos === "p2" ? null
    : battle && (battle.triples || battle.rotation) ? HB_TRIPLES[pos] : doublesLayout ? HB_DOUBLES[pos] : HB[pos]);
  // How a box is laid out: the singles player's (name at 16, HP numbers, EXP
  // bar) or the opponent's style (name at 8, the status over "HP"), which a
  // double battle's player boxes share with the name at 16.
  const hbStyle = (pos) => {
    const singlesPlayer = !doublesLayout && pos === "p1", mine = sideOf(pos) === "p1";
    return { singlesPlayer, foe: !singlesPlayer, nameX: mine ? 16 : 8, lvX: mine ? 72 : 64, barX: mine ? 48 : 40,
      status: singlesPlayer ? [16, 24] : mine ? [16, 16] : [8, 16] };
  };
  const hbBar = hbImg("healthbar"), hbElements = hbImg("healthbox-elements"), hbStatus = hbImg("status-icons");
  // In the Safari Zone your box is FireRed's Safari one (healthbox_safari):
  // "SAFARI BALLS" and how many are left (UpdateSafariBallsTextOnHealthbox,
  // UpdateLeftNoOfBallsTextOnHealthbox).
  const hbSafari = hbImg("healthbox-safari");
  // Mega Evolution, as pokeemerald-expansion shows it (tools/build-mega-icons.js,
  // src/battle_gimmick.c): a Mega Evolved Pokémon's box has the Mega symbol
  // where "Lv" was (CreateIndicatorSprite, UpdateLvlInHealthbox); while you
  // choose a move for a Pokémon that can Mega Evolve, the trigger slides out
  // from behind its box (15 pixels left, 1 a frame: SpriteCb_GimmickTrigger),
  // lit up while START has it on, and back in once you've chosen.
  const hbMega = hbImg("mega-indicator"), hbTrigger = hbImg("mega-trigger");
  // (Terastallizing: the expansion's Tera trigger, and its indicators, one a
  // type in this order. TERA_RGB: each type's teraTypeRGBValue, 5 bits a channel.)
  const hbTeraTrigger = hbImg("tera-trigger"), hbTera = hbImg("tera-indicators");
  const TERA_TYPES = ["Normal", "Fighting", "Flying", "Poison", "Ground", "Rock", "Bug", "Ghost", "Steel", "Fire", "Water",
    "Grass", "Electric", "Psychic", "Ice", "Dragon", "Dark", "Fairy", "Stellar"];
  const TERA_RGB = {};
  for (const [t, r, gr, bl] of [["Normal", 31, 31, 31], ["Fighting", 26, 8, 14], ["Flying", 31, 26, 7], ["Poison", 26, 10, 25],
    ["Ground", 25, 23, 18], ["Rock", 18, 16, 8], ["Bug", 18, 24, 6], ["Ghost", 12, 10, 16], ["Steel", 19, 19, 20], ["Fire", 31, 20, 11],
    ["Water", 10, 18, 27], ["Grass", 12, 24, 11], ["Electric", 30, 26, 7], ["Psychic", 31, 14, 15], ["Ice", 14, 26, 25],
    ["Dragon", 10, 18, 27], ["Dark", 6, 5, 8], ["Fairy", 31, 15, 21], ["Stellar", 10, 18, 27]]) TERA_RGB[t] = [r, gr, bl].map((x) => (x << 3) | (x >> 2));
  let trigger = null;   // { pos, on, x (its centre less the box's), hide }
  function showTrigger(pos, kind, altKind) {
    trigger = { pos, kind, altKind, on: false, altOn: false, focus: 0, x: trigger && trigger.pos === pos ? trigger.x : -15, hide: false };
    hbStart();
  }
  function hideTrigger() { if (trigger) { trigger.hide = true; trigger.on = trigger.altOn = false; } }
  const HB_CREAM = [255, 255, 222], HB_TEXT = [65, 65, 65], HB_SHADOW = [222, 213, 180];
  const HB_MALE = [65, 205, 255], HB_FEMALE = [255, 156, 148];
  const HB_STATUS = { psn: 0, tox: 0, par: 1, slp: 2, frz: 3, brn: 4 };
  let hb = {}, hbRaf = 0, hbWaiters = [];
  function hbReset() {
    hb = {};
    for (const side of POSITIONS) {
      hb[side] = { shown: false, x2: 0, y2: 0, shake: 0, bounce: false, bounceIdx: 128, key: null,
        hp: 0, hpTo: 0, maxhp: 1, exp: 0, expTo: 0, expDelay: 0, flash: -1, data: {}, layer: null, layerKey: null };
    }
  }
  hbReset();
  // The pixels of HP bar the HP fills (CalcBarFilledPixels).
  function hpPixels(hp, max, width = 48) {
    const px = Math.floor(hp * width / Math.max(1, max));
    return px === 0 && hp > 0 ? 1 : px;
  }
  // An 8x8 tile of a 40-tile-wide sheet.
  const hbTile = (g, img, t, x, y) => g.drawImage(img, (t % 40) * 8, Math.floor(t / 40) * 8, 8, 8, x, y, 8, 8);

  // The box and its text, redrawn when what it shows changes (box-relative).
  function safariLayer(b) {
    const key = "safari|" + !!b.data.park + "|" + b.data.balls;
    if (b.layer && b.layerKey === key) return b.layer;
    b.layerKey = key;
    const s = window.GbaMenus.Surface();
    s.text(b.data.park?"PARK BALLS":"SAFARI BALLS", 16, 3, HB_TEXT, HB_SHADOW, "small");
    const left = "Left: " + b.data.balls;
    s.text(left, 96 - s.textWidth(left, "small"), 19, HB_TEXT, HB_SHADOW, "small");
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    if (hbSafari.complete) g.drawImage(hbSafari, 0, 0);
    g.drawImage(s.canvas(), 0, 0);
    b.layer = c;
    return c;
  }
  const STAR = ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", "##...##"];
  function drawStar(g, x, y) {
    for (const [dx, dy, colour] of [[1, 1, "#9c6b00"], [0, 0, "#f8d030"]]) {
      g.fillStyle = colour;
      STAR.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "#") g.fillRect(x + i + dx, y + j + dy, 1, 1); }));
    }
  }
  function hbLayerFor(side) {
    const b = hb[side], d = b.data, cfg = hbCfg(side), st = hbStyle(side);
    if (b.data.safari) return safariLayer(b);
    const shownHp = b.hp < b.hpTo ? Math.floor(b.hp) : Math.ceil(b.hp);
    const key = [d.name, d.gender, d.level, d.status, d.caught, d.mega, d.tera, d.shiny, shownHp, b.maxhp, doublesLayout].join("|");
    if (b.layer && b.layerKey === key) return b.layer;
    b.layerKey = key;
    const s = window.GbaMenus.Surface();
    // The windows FireRed prints into (filled cream, then rows 5-15 copied in).
    const win = st.singlesPlayer ? [[16, 5, 56, 11], [72, 5, 24, 11], [56, 21, 40, 11]]
      : [[st.nameX, 5, 56, 11], [st.lvX, 5, 24, 11]];
    win.forEach(([x, y, w, h]) => s.fill(x, y, w, h, HB_CREAM));
    // Name, then the gender symbol after it (FONT_SMALL at window (0, 3)).
    const nx = st.nameX;
    const w = s.text(d.name || "", nx, 3, HB_TEXT, HB_SHADOW, "small");
    const gw = d.gender === "M" || d.gender === "F" ? s.text(d.gender === "M" ? "♂" : "♀", nx + w, 3, d.gender === "M" ? HB_MALE : HB_FEMALE, HB_SHADOW, "small") : 0;
    // "Lv" and the level, right-aligned in 24 pixels (Mega Evolved, the
    // level alone, the Mega symbol before it, Terastallized too; Terastallized
    // alone, "Lv" stays: its Tera Type's symbol goes left of "HP").
    const lv = String(d.level || "");
    const lvW = s.textWidth("{LV}", "small"), lvAt = st.lvX + 5 * (3 - lv.length);
    const gimmick = !!d.mega;
    s.text(gimmick ? lv : "{LV}" + lv, gimmick ? lvAt + lvW : lvAt, 3, HB_TEXT, HB_SHADOW, "small");
    // Your HP: "cur/" at (60, 21) and "max" at (80, 21), each right-aligned to 3.
    if (st.singlesPlayer) {
      const cur = String(Math.max(0, shownHp)), max = String(b.maxhp);
      s.text(cur + "/", 60 + 5 * (3 - cur.length), 21, HB_TEXT, HB_SHADOW, "small");
      s.text(max, 80 + 5 * (3 - max.length), 21, HB_TEXT, HB_SHADOW, "small");
    }
    const c = document.createElement("canvas");
    c.width = 128; c.height = cfg.h;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    if (cfg.box.complete) g.drawImage(cfg.box, 0, 0);
    // (Only the windows' rows 5-15 reach the box.)
    g.save();
    g.beginPath();
    win.forEach(([x, y, ww, hh]) => g.rect(x, y, ww, hh));
    g.clip();
    g.drawImage(s.canvas(), 0, 0);
    g.restore();
    // The status icon: yours left of the HP numbers, theirs over "HP".
    const stIcon = HB_STATUS[d.status];
    if (stIcon != null && hbStatus.complete) g.drawImage(hbStatus, 0, ((sideOf(side) === "p2" ? 5 : 0) + stIcon) * 8, 24, 8, st.status[0], st.status[1], 24, 8);
    // (Terastallized, Mega Evolved or not: its Tera Type's indicator, under the
    // name's start, left of "HP", so "Lv" stays; theirs with a status, after
    // the status icon, which covers "HP".)
    // (A wild Pokémon's or a Tera Raid's: after its name and gender, where the
    // ball for one you've caught before can't cover it, and after the shiny
    // star if it has one.)
    const wildTera = d.tera && st.foe && battle && battle.wild;
    if (d.tera && hbTera.complete && TERA_TYPES.includes(d.tera) && !wildTera) {
      const afterStatus = HB_STATUS[d.status] != null && !st.singlesPlayer;
      g.drawImage(hbTera, TERA_TYPES.indexOf(d.tera) * 8, 0, 8, 16, afterStatus ? st.status[0] + 22 : st.nameX + 2, 8, 8, 16);
    }
    // (Mega Evolved and Terastallized both: both marks, the Mega's where "Lv" was.)
    if (d.mega && hbMega.complete) g.drawImage(hbMega, lvAt + lvW - 10, -1);
    // (This game's own: a gold star after a shiny wild Pokémon's name, kept inside the name's window.)
    const starX = Math.min(nx + w + (gw || 0) + 1, nx + 56 - 7 - (wildTera ? 9 : 0));
    if (d.shiny) drawStar(g, starX, 6);
    if (wildTera && hbTera.complete && TERA_TYPES.includes(d.tera))
      g.drawImage(hbTera, TERA_TYPES.indexOf(d.tera) * 8, 0, 8, 16, Math.min(d.shiny ? starX + 8 : nx + w + (gw || 0) + 1, nx + 56 - 8), -3, 8, 16);
    b.layer = c;
    return c;
  }

  // ---------- A horde's panel (this game's own, after X and Y) ----------
  //
  // The five wild Pokémon's boxes, as one of FireRed's boxes (its colours:
  // the border, the cream, the shadow) with a row each: name and gender in
  // the small font, then the 40-pixel HP bar (healthbar.png's tiles, moving
  // as the boxes' bars do); a fainted one's row greyed, "Fainted". It stands
  // at the top left of the screen, over the 32 lines above the battle scene
  // and the scene's top (the screen's 240x192, not the field's 240x112), clear
  // of your Pokémon. While you aim a move its target's row is lit, with ▶.
  const hordePanel = document.createElement("canvas");
  hordePanel.width = 240; hordePanel.height = 192;
  hordePanel.className = "horde-panel hidden";
  {
    const gbaEl = document.querySelector(".gba");
    if (gbaEl) gbaEl.parentNode.insertBefore(hordePanel, gbaEl);
  }
  const HP_BORDER = "rgb(32,57,0)", HP_CREAM = "rgb(255,255,222)", HP_SHADOW = "rgb(82,106,98)", HP_LIT = "rgb(222,213,180)";
  const HORDE_PANEL = { x: 3, y: 3, w: 118, row: 13, barWidth: 40 };
  let hordeTarget = null;   // (the row lit while you aim: its position)
  let hordeText = null, hordeTextKey = null;
  function drawHordePanel() {
    const on = !!(battle && battle.horde && Object.keys(HORDE_LAYOUT).some((k) => hb[k] && hb[k].shown));
    hordePanel.classList.toggle("hidden", !on);
    if (!on) return;
    const g = hordePanel.getContext("2d");
    g.clearRect(0, 0, 240, 192);
    g.imageSmoothingEnabled = false;
    const rows = Object.keys(HORDE_LAYOUT).filter((k) => view[k] && view[k].species);
    const P = HORDE_PANEL, h = rows.length * P.row + 4;
    const bx = P.x + P.w - P.barWidth - 5, nameX = P.x + 12;
    g.fillStyle = HP_SHADOW; g.fillRect(P.x + 2, P.y + 2, P.w, h);
    g.fillStyle = HP_BORDER; g.fillRect(P.x, P.y, P.w, h);
    g.fillStyle = HP_CREAM; g.fillRect(P.x + 1, P.y + 1, P.w - 2, h - 2);
    // (The words: drawn again only when they change.)
    const key = rows.map((k) => [k, view[k].name, hb[k].data.gender, view[k].fainted, view[k].caught, hordeTarget === k].join(":")).join("|");
    if (key !== hordeTextKey) {
      hordeTextKey = key;
      const surf = window.GbaMenus.Surface();
      rows.forEach((k, i) => {
        const v = view[k], ry = P.y + 2 + i * P.row;
        const ink = v.fainted ? [170, 170, 160] : HB_TEXT;
        if (hordeTarget === k) surf.text("▶", P.x + 4, ry, HB_TEXT, HB_SHADOW, "small");
        const gd = hb[k].data.gender, symbol = gd === "M" ? "♂" : gd === "F" ? "♀" : "";
        const available = bx - 2 - nameX - surf.textWidth(symbol, "small");
        let name = v.name;
        const spacing = surf.textWidth(name, "small") > available ? -1 : 0;
        while (name.length > 1 && surf.textWidth(name, "small") + spacing * name.length > available) {
          name = name.replace(/…$/, "").slice(0, -1) + "…";
        }
        const w = surf.text(name, nameX, ry, ink, HB_SHADOW, "small", null, spacing);
        if (symbol) surf.text(symbol, nameX + w, ry, gd === "M" ? HB_MALE : HB_FEMALE, HB_SHADOW, "small");
        if (v.fainted) surf.text(v.caught ? "Caught" : "Fainted", bx, ry, ink, HB_SHADOW, "small");
      });
      hordeText = surf.canvas();
    }
    rows.forEach((k, i) => {
      const ry = P.y + 4 + i * P.row;
      if (hordeTarget === k) { g.fillStyle = HP_LIT; g.fillRect(P.x + 2, ry - 1, P.w - 4, P.row - 1); }
      if (view[k].fainted || !hbBar.complete) return;
      const b = hb[k], by = ry + 1;
      // The target arrow takes the caught marker's place while aiming.
      if (b.data.caught && hordeTarget !== k) hbTile(g, hbBar, 70, P.x + 3, by);
      // Close both ends in the same colour as the tiles' top and bottom edges.
      g.fillStyle = "rgb(82,106,90)";
      g.fillRect(bx - 1, by + 1, 1, 7);
      g.fillRect(bx + P.barWidth, by + 1, 1, 7);
      const px = hpPixels(b.hp, b.maxhp, P.barWidth), base = px > P.barWidth / 2 ? 3 : px > P.barWidth / 5 ? 47 : 56;
      for (let x = 0; x < P.barWidth; x += 8) hbTile(g, hbBar, base + Math.max(0, Math.min(8, px - x)), bx + x, by);
    });
    if (hordeText) g.drawImage(hordeText, 0, 0);
  }

  function drawHealthboxes() {
    drawHordePanel();
    drawRaidPanel();
    const g = hbLayer.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, hbLayer.width, hbLayer.height);
    g.setTransform(1, 0, 0, 1, 0, TOP);
    g.imageSmoothingEnabled = false;
    // The Mega trigger, behind its box (32x32, centred 30 left of the box's
    // centre and 10 below it, 4 in a double battle; frame 1 when on).
    if (trigger && hb[trigger.pos].shown && hbTrigger.complete) {
      const b = hb[trigger.pos], cfg = hbCfg(trigger.pos);
      const img = (kind) => (kind === "tera" && hbTeraTrigger.complete ? hbTeraTrigger : hbTrigger);
      const x = cfg.x + 32 + trigger.x - 16, y = cfg.y + b.y2 + (doublesLayout ? 4 : 10);
      // (Two: the second further out, and the one START would switch dimmed
      // less: the other is see-through until it's on.)
      if (trigger.altKind) {
        g.globalAlpha = trigger.focus === 1 || trigger.altOn ? 1 : 0.55;
        g.drawImage(img(trigger.altKind), 0, trigger.altOn ? 32 : 0, 32, 32, x + (trigger.x + 15) * 2, y, 32, 32);
        g.globalAlpha = trigger.focus === 0 || trigger.on ? 1 : 0.55;
      }
      g.drawImage(img(trigger.kind), 0, trigger.on ? 32 : 0, 32, 32, x, y, 32, 32);
      g.globalAlpha = 1;
    }
    for (const side of POSITIONS) {
      const b = hb[side], cfg = hbCfg(side);
      if (!cfg || !b.shown || !b.data.name) continue;
      const st = hbStyle(side), foe = st.foe;
      const ox = cfg.x + b.x2, oy = cfg.y + b.y2;
      g.drawImage(hbLayerFor(side), ox, oy);
      if (b.data.safari) continue;
      if (b.flash >= 0 && cfg.frame.complete) {
        // (Colour 6 blends toward RGB(20, 27, 31) and back, 2/16 a frame.)
        g.globalAlpha = (b.flash <= 8 ? b.flash : 16 - b.flash) * 2 / 16;
        g.drawImage(cfg.frame, ox, oy);
        g.globalAlpha = 1;
      }
      if (!hbBar.complete) continue;
      // The healthbar: (the caught ball,) "HP", then the bar's six tiles.
      const bx = ox + st.barX, by = oy + 16;
      const status = HB_STATUS[b.data.status] != null;
      if (!foe || !status) { hbTile(g, hbBar, 1, bx - 16, by); hbTile(g, hbBar, 2, bx - 8, by); }
      else hbTile(g, hbBar, 65, bx - 8, by);
      if (foe && b.data.caught && !status) hbTile(g, hbBar, 70, ox + 8, by);
      const px = hpPixels(b.hp, b.maxhp), base = px > 24 ? 3 : px > 9 ? 47 : 56;
      for (let i = 0; i < 6; i++) hbTile(g, hbBar, base + Math.max(0, Math.min(8, px - 8 * i)), bx + 8 * i, by);
      // Your EXP bar (64 pixels at 32, 32).
      if (st.singlesPlayer && hbElements.complete) {
        const e = Math.round(b.exp);
        for (let i = 0; i < 8; i++) hbTile(g, hbElements, 12 + Math.max(0, Math.min(8, e - 8 * i)), ox + 32 + 8 * i, oy + 32);
      }
    }
  }

  function tickHealthboxes() {
    if (trigger && !trigger.hide && trigger.x > -30) trigger.x--;
    else if (trigger && trigger.hide && ++trigger.x >= -15) trigger = null;
    for (const side of POSITIONS) {
      const b = hb[side];
      if (b.x2) b.x2 = b.x2 > 0 ? Math.max(0, b.x2 - 5) : Math.min(0, b.x2 + 5);
      // HP: 1 HP a frame, or 1 pixel's worth when the max is under 48.
      if (b.hp !== b.hpTo) {
        const step = b.maxhp >= 48 ? 1 : b.maxhp / 48;
        b.hp = b.hp < b.hpTo ? Math.min(b.hpTo, b.hp + step) : Math.max(b.hpTo, b.hp - step);
      }
      if (b.expDelay > 0) b.expDelay--;
      else if (b.exp !== b.expTo) b.exp = b.exp < b.expTo ? Math.min(b.expTo, b.exp + 1) : b.expTo;
      if (b.flash >= 0 && ++b.flash > 16) b.flash = -1;
      // DoHitAnimHealthboxEffect: +1, -1, ... for 21 frames.
      if (b.shake > 0) { b.shake--; b.y2 = b.shake ? (b.shake % 2 ? 1 : -1) : 0; }
      else if (b.bounce) {
        // DoBounceEffect: yours while you choose (7, 1); a move's target while
        // you aim it (15, 1: twice as fast).
        b.y2 = (b.bounceIdx === 64 ? 2 : b.bounceIdx <= 128 ? 1 : 0);
        b.bounceIdx = (b.bounceIdx + (b.bounce === "target" ? 15 : 7)) & 255;
      }
      else b.y2 = 0;
    }
    drawHealthboxes();
    const busy = POSITIONS.some((sd) => { const b = hb[sd]; return b.hp !== b.hpTo || b.exp !== b.expTo || b.flash >= 0 || b.x2; }) || !!(trigger && trigger.hide);
    if (!busy && hbWaiters.length) { const w = hbWaiters; hbWaiters = []; w.forEach((r) => r()); }
    hbRaf = requestAnimationFrame(tickHealthboxes);
  }
  // Resolves when the bars have stopped moving (and boxes sliding in).
  const hbSettled = () => new Promise((r) => hbWaiters.push(r));
  function hbStart() { if (!hbRaf) hbRaf = requestAnimationFrame(tickHealthboxes); }
  function hbStop() { cancelAnimationFrame(hbRaf); hbRaf = 0; hbWaiters.splice(0).forEach((r) => r()); hbReset(); trigger = null; drawHealthboxes(); }
  // Showing or hiding a box (what the old info boxes' classList did): shown,
  // it slides in.
  function hbShow(side, on) {
    const b = hb[side];
    const cfg = hbCfg(side);
    if (on && !b.shown && cfg) b.x2 = cfg.slideFrom;
    b.shown = !!on;
  }
  // Your Safari box, sliding in as the battle starts; then the count of balls.
  function showSafariBox(balls) {
    hb.p1.data = { safari: true, park:!!config.safari?.park, name: "safari", balls };
    hbShow("p1", true);
    hbStart();
  }
  const hbInfo = (side) => ({
    classList: {
      add: (c) => { if (c === "hidden") hbShow(side, false); },
      remove: (c) => { if (c === "hidden") hbShow(side, true); },
      toggle: (c, on) => { if (c === "hidden") hbShow(side, !on); }
    }
  });
  for (const pos of POSITIONS) el.sides[pos].info = hbInfo(pos);

  // ---------- The party summary bars (src/battle_interface.c) ----------
  //
  // In a trainer battle, FireRed shows each side's party as a row of balls on
  // a bar: both sides as the battle starts, and the trainer's again when they
  // send out their next Pokémon. A ball for each Pokémon (the status ball for
  // one with a status problem, the dark one once fainted), the empty ball for
  // each empty slot of six. Yours slide in from the right below your
  // Pokémon, theirs from the left above theirs (the trainer's first Pokémon
  // is the rightmost ball). They fade out as the Pokémon are sent out.
  const barLayer = document.createElement("canvas");
  barLayer.className = "party-bars";
  barLayer.width = 240; barLayer.height = 112 + TOP;
  el.field.appendChild(barLayer);
  const barImg = Object.assign(new Image(), { src: "assets/battle-interface/party-bar.png" });
  const ballsImg = Object.assign(new Image(), { src: "assets/battle-interface/party-balls.png" });
  let bars = {}, barRaf = 0;   // side -> { balls: [frame x6], t (frames shown), fade (0-16) }
  function ballFrames(side) {
    const team = battle.sides[side].pokemon;
    const frames = [];
    for (let i = 0; i < 6; i++) {
      const m = team[i];
      frames.push(!m ? 1 : m.fainted || m.hp <= 0 ? 3 : m.status ? 2 : 0);
    }
    return frames;
  }
  function drawBars() {
    const g = barLayer.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, barLayer.width, barLayer.height);
    g.setTransform(1, 0, 0, 1, 0, TOP);
    g.imageSmoothingEnabled = false;
    for (const side of Object.keys(bars)) {
      const b = bars[side], foe = side === "p2";
      g.globalAlpha = Math.max(0, 1 - b.fade / 16);
      // The bar slides 100 pixels in, 5 a frame; each ball 120, 7 frames apart.
      const barOff = Math.max(0, 100 - b.t * 5);
      g.save();
      if (foe) { g.translate(-8 + 128 - barOff, 36 - FOE_UP + b.dy); g.scale(-1, 1); g.drawImage(barImg, 0, 0); }
      else g.drawImage(barImg, 120 + barOff, 92);
      g.restore();
      b.balls.forEach((f, i) => {
        const wait = foe ? (6 - i) * 7 + 10 : i * 7 + 10;
        const off = Math.max(0, 120 - Math.max(0, b.t - wait) * 12);
        const x = foe ? 26 + 10 * i - off : 156 + 10 * i + off;
        g.drawImage(ballsImg, f * 8, 0, 8, 8, x, foe ? 32 - FOE_UP + b.dy : 88, 8, 8);
      });
      g.globalAlpha = 1;
    }
  }
  function tickBars() {
    let alive = false;
    for (const side of Object.keys(bars)) {
      const b = bars[side];
      b.t++;
      if (b.leaving) b.fade++;
      if (b.fade >= 16) delete bars[side]; else alive = true;
    }
    drawBars();
    barRaf = alive ? requestAnimationFrame(tickBars) : 0;
  }
  // Shows `side`'s bar (the foe's balls in reverse: their lead is rightmost).
  // (In a double battle the foe's comes 24 pixels higher once the battle is
  // under way, at y 16: CreatePartyStatusSummarySprites.)
  function showBar(side, midBattle) {
    const frames = ballFrames(side);
    bars[side] = { balls: side === "p2" ? frames.slice().reverse() : frames, t: 0, fade: 0, leaving: false,
      dy: midBattle && battle.doubles && side === "p2" ? -24 : 0 };
    if (window.GameAudio && window.GameAudio.se) window.GameAudio.se("se_ball_tray_enter");
    if (!barRaf) barRaf = requestAnimationFrame(tickBars);
    return new Promise((r) => setTimeout(r, 600));
  }
  function hideBars() {
    for (const b of Object.values(bars)) b.leaving = true;
    if (!barRaf && Object.keys(bars).length) barRaf = requestAnimationFrame(tickBars);
  }

  // ---------- State ----------

  let battle = null;
  let config = null;
  const GHOST_PIC = "assets/battle-interface/ghost.png";
  let cursor = 0;       // index of the next battle event to play
  let view = null;      // what the screen currently shows for each side
  let teraShown = {};   // ("p1:2": the Tera Type that Pokémon has Terastallized into)

  const sideOf = (ident) => String(ident).slice(0, 2);
  const nameOf = (ident) => String(ident).replace(/^p\d(?:[a-e]|r\d)?: /, "");
  const otherSide = (side) => (side === "p1" ? "p2" : "p1");
  // The screen position an engine identity stands in: "p1" / "p2" for slot a
  // (all of singles), "p1b" / "p2b" for slot b.
  // (A horde's other three: "p2c" to "p2e".)
  const posOf = (ident) => { const m = /^(p\d)([a-e])?/.exec(String(ident)); return m ? m[1] + (m[2] && m[2] !== "a" ? m[2] : "") : String(ident); };
  const slotOf = (pos) => (pos.length > 2 ? Math.max(0, SLOT_LETTERS.indexOf(pos[2])) : 0);
  const posAt = (side, slot) => side + (slot ? SLOT_LETTERS[slot] || "" : "");
  // The Pokémon standing across from `pos` (the one opposite, else the other foe).
  const foeView = (pos) => {
    // (A horde: yours, or the first of theirs still standing.)
    if (battle && battle.horde) {
      if (sideOf(pos) === "p2") return view.p1;
      const live = Object.keys(HORDE_LAYOUT).map((k) => view[k]).find((v) => v && v.species && !v.fainted);
      return live || view.p2;
    }
    if(battle && battle.triples){const o=otherSide(sideOf(pos));return [2-slotOf(pos),1,0,2].map(i=>view[posAt(o,i)]).find(v=>v&&v.species&&!v.fainted)||view[o];}
    const o = otherSide(sideOf(pos)), a = view[posAt(o, slotOf(pos))], b = view[posAt(o, 1 - slotOf(pos))];
    return a && a.species && !a.fainted ? a : b && b.species && !b.fainted ? b : a;
  };
  // The position across from `pos`: the one opposite in a double battle; in a
  // horde, yours (for theirs) or the first of theirs still standing.
  const opposite = (pos) => {
    if (battle && battle.horde) {
      if (sideOf(pos) === "p2") return "p1";
      return Object.keys(HORDE_LAYOUT).find((k) => view[k] && view[k].species && !view[k].fainted) || "p2";
    }
    return posAt(otherSide(sideOf(pos)), battle && battle.triples ? 2-slotOf(pos) : slotOf(pos));
  };
  // A side's trainer for a Pokémon (tag battles: its own trainer).
  const trainerName = (side, teamIndex) => {
    const s = battle.sides[side], m = s.pokemon[teamIndex];
    return s.trainers && m && s.trainers[m.owner] ? s.trainers[m.owner] : s.name;
  };
  // The team set behind a team index (a tag side: the trainer's 3, then the partner's).
  const setOf = (side, teamIndex) => {
    const c = config[side], all = c.partner && battle.sides[side].tag ? (c.team || []).slice(0, 3).concat((c.partner.team || []).slice(0, 3)) : c.team;
    return raidViews?.get(teamIndex)?.set || all[teamIndex] || {};
  };
  const { message, ask, say, clearMenu } = window.Screen;
  // (A wait A can't cut short: the battle's animations, a trainer sending
  // out a Pokémon, a thrown ball dropping and shaking, play out in full.)
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const wait = pause;

  // "Charizard" / "the opposing Blastoise" / "the wild Pidgey"
  function label(side, name) {
    if (side === "p1") return name;
    return (battle.wild ? "the wild " : "the opposing ") + name;
  }
  const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // Fills a message template for the Pokémon (or side) named by `ident`.
  function fill(template, ident) {
    if (template == null) return null;
    const side = /^p\d$/.test(ident) ? ident : sideOf(ident);
    const name = /^p\d$/.test(ident) ? "" : label(side, nameOf(ident));
    const foe = battle.doubles && !/^p\d$/.test(ident) ? foeView(posOf(ident)) : view[otherSide(side)];
    const team = side === "p1" ? "your team" : "the opposing team";
    return template
      .replace(/\{who\}/g, capitalize(name)).replace(/\{whom\}/g, name)
      .replace(/\{foe\}/g, foe && foe.name ? label(otherSide(side), foe.name) : "its foe")
      .replace(/\{Team\}/g, capitalize(team)).replace(/\{team\}/g, team);
  }

  // A status, as "… has been ___ due to …'s Ability!" says it.
  const STATUS_DONE = { psn: "poisoned", tox: "badly poisoned", par: "paralyzed", slp: "put to sleep", brn: "burned", frz: "frozen" };

  // Looks `key` up in `table`; falls back to `fallback` when the key is missing.
  function lookup(table, key, fallback) {
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : fallback;
  }

  function parseHp(str) {
    const m = /^(\d+)\/(\d+)(?:\s+(\w+))?/.exec(str || "");
    return m ? { hp: +m[1], maxhp: +m[2], status: m[3] || "" } : null;
  }

  // ---------- Rendering ----------

  // ---------- Standing on the platform ----------
  //
  // The sprites leave empty rows under small Pokémon (data/sprite-metrics.js),
  // so each moves down by its own gap to stand on the platform. Foes that float
  // or fly sit higher by FireRed's elevation (gEnemyMonElevation; for later
  // Pokémon, 8 pixels if they have Levitate).
  const RAID_BAR_BOTTOM = -2;
  function placeSprite(sprite, v, back) {
    const M = window.SPRITE_METRICS, dex = window.DEX[v.species];
    if (!M || !dex) return;
    const table = back ? M.back : M.front;
    const key = window.Screen.spriteKey(v.species, v.form);
    const of = (t) => (t[key] != null ? t[key] : t[dex.id]) || 0;
    let pct = of(table) / 96 * 100;
    const standard = battle && !(battle.triples || battle.rotation || battle.horde || config.raid);
    const single = standard && !battle.doubles;
    // Grow from the visible feet, keeping Dynamax inside the available height.
    sprite.style.removeProperty("--max-scale");
    sprite.style.removeProperty("--feet");
    function fitGrowth(size, height, room, width) {
      const scale = Math.min(1.35, width / size, room * 96 / (height * size));
      sprite.style.setProperty("--max-scale", Math.max(1, scale));
      sprite.style.setProperty("--feet", (96 - of(table)) / 96 * 100 + "%");
    }
    sprite.style.removeProperty("--back-size");
    sprite.style.removeProperty("--front-size");
    if (back && single && M.backTop) {
      // Leave a gap below the foe's HP box and stop short of our own box at x126.
      const room = 110 - (HB.p2.y + HB.p2.h + 4);
      const height = Math.max(1, 96 - of(table) - of(M.backTop));
      const size = Math.min(108, Math.floor(96 * room / height));
      sprite.style.setProperty("--back-size", size / 240 * 100 + "%");
      fitGrowth(size, height, room, 138);
    }
    if (!back) {
      const lift = M.elevation[v.species] != null ? M.elevation[v.species]
        : dex.id > 386 && (dex.abilities || []).includes("Levitate") ? 8 : 0;
      let size = 72;
      if (standard) {
        const feet = 66 - FOE_UP - (sprite.classList.contains("slot-b") ? 8 : 0);
        const height = Math.max(1, 96 - of(table) - of(M.frontTop || {}));
        const room = feet + TOP - 2 - lift;
        if (single) {
          size = Math.max(72, Math.min(88, Math.floor(96 * room / height)));
          sprite.style.setProperty("--front-size", size / 240 * 100 + "%");
        }
        fitGrowth(size, height, room, 124);
        // Lower unusually tall or airborne foes just enough to clear the top edge.
        pct += Math.max(0, height * size / 96 - room) / size * 100;
      }
      pct -= lift / size * 100;
      // (A Tera Raid's Pokémon, half as big again (1.8 times Dynamaxed), from its feet: a tall one only as big as
      // keeps its head under the bar along the screen's top (drawRaidPanel's, to line -3 of the field), but never
      // smaller than in any other battle; one still too tall stands lower. Its box is 72 tall,
      // scaled about 90% of the way down it, then moved down by `pct` (of its 72).)
      if (config && config.raid) {
        const boxTop = 66 - FOE_UP - 72;
        const originY = boxTop + 0.9 * 72, feetY = originY + pct / 100 * 72;
        const above = originY - (boxTop + of(M.frontTop || {}) * 0.75);
        const fit = above > 0 ? (feetY - RAID_BAR_BOTTOM) / above : 2;
        const scale = Math.max(1, Math.min(1.5, fit)), dmax = Math.max(1, Math.min(1.8, fit));
        sprite.style.setProperty("--raid-scale", scale.toFixed(3));
        sprite.style.setProperty("--raid-dmax-scale", dmax.toFixed(3));
        pct += Math.max(0, RAID_BAR_BOTTOM - (feetY - scale * above)) / 72 * 100;
      } else {
        sprite.style.removeProperty("--raid-scale");
        sprite.style.removeProperty("--raid-dmax-scale");
      }
    }
    sprite.style.translate = "0 " + pct.toFixed(2) + "%";
  }

  // A Pokémon behind a Substitute: the doll where its picture stood (its
  // feet where the picture's are; ui/battle-anim.js's dollPlace), the picture
  // itself kept in place but unseen. (`subSwapped`: it has come out from
  // behind the doll for its move's animation, as in FireRed.)
  const subSwapped = {};
  function placeDoll(id) {
    const v = view[id], { sprite, doll } = el.sides[id];
    // (Not while it's out of sight for a two-turn move: under the ground, up in the air.)
    const on = !!(v && v.species && v.substitute && !subSwapped[id] && !v.fainted && !v.inBall && !v.commanding && !sprite.classList.contains("flying"));
    doll.classList.toggle("hidden", !on);
    sprite.classList.toggle("behind-sub", on);
    if (!on) return;
    const back = sideOf(id) === "p1";
    doll.src = "assets/battle-anims/substitute" + (back ? "-back" : "") + ".png";
    const box = monBox(id), BA = window.BattleAnim;
    if (!box || !BA) return;
    const d = BA.dollPlace(box, back);
    doll.style.left = ((d.cx - 32) / 240 * 100).toFixed(3) + "%";
    doll.style.top = ((d.cy - 32) / 112 * 100).toFixed(3) + "%";
  }
  // A Pokémon's picture's box in GBA pixels (as ui/battle-anim.js measures
  // it): its middle, its size, and the empty rows above and below the picture.
  function monBox(pos) {
    const im = el.sides[pos].sprite, fr = el.field.getBoundingClientRect(), r = im.getBoundingClientRect();
    if (!r.width || !fr.width) return null;
    const k = 240 / fr.width, size = r.width * k, m = monMetrics(pos) || { top: 0, bottom: 0 };
    return { cx: (r.left + r.width / 2 - fr.left) * k, cy: (r.top + r.width / 2 - fr.top) * k, size, top: m.top * size / 96, bottom: m.bottom * size / 96 };
  }
  function monMetrics(p) {
    const M = window.SPRITE_METRICS || {}, v = view[p], dex = v && window.DEX && window.DEX[v.species];
    if (!dex) return null;
    const key = window.Screen.spriteKey(v.species, v.form), back = sideOf(p) === "p1";
    const of = (t) => (t ? (t[key] != null ? t[key] : t[dex.id]) || 0 : 0);
    return { top: back ? of(M.backTop) : 0, bottom: of(back ? M.back : M.front) };
  }

  function renderSide(id) {
    const v = view[id];
    const { sprite, info } = el.sides[id];
    if (!v.species) {
      // Between battles: no picture, no leftover fainted pose to animate back from.
      sprite.classList.add("hidden");
      sprite.classList.remove("fainted", "hit", "behind-sub");
      el.sides[id].doll.classList.add("hidden");
      window.Screen.clearSprite(sprite);
      info.classList.add("hidden");
      return;
    }
    const side = sideOf(id);
    // (Pokémon Tower's unidentified Ghost: FireRed's gGhostFrontPic.)
    if (id === "p2" && config && config.ghost) { if (sprite.getAttribute("src") !== GHOST_PIC) { sprite.src = GHOST_PIC; sprite.style.visibility = ""; } }
    else window.Screen.setSprite(sprite, v.species, v.form, side === "p1", v.shiny, v.tera ? TERA_RGB[v.tera] : null);
    placeSprite(sprite, v, side === "p1");
    sprite.classList.toggle("rotation-reserve", !!battle.rotation && slotOf(id)>0);
    sprite.alt = v.name;
    sprite.classList.toggle("hidden", !!v.inBall || !!v.commanding);   // (Commander: in Dondozo's mouth)
    sprite.classList.toggle("fainted", v.fainted);
    info.classList.toggle("hidden", v.fainted);
    placeDoll(id);

    // The box: a new Pokémon's shows its HP and EXP at once; after that the
    // bars move to what changed.
    const b = hb[id], mon = raidViews?.get(v.teamIndex)?.mon || battle.sides[side].pokemon[v.teamIndex] || {};
    // (A Shadow Pokémon, Orre's: its black aura, always.)
    sprite.classList.toggle("shadow-mon", !!mon.shadow);
    const key = v.teamIndex + ":" + v.species;
    b.data = {
      name: v.name, level: v.level, status: v.status,
      gender: /^Nidoran/.test(v.species) || (id === "p2" && config && config.ghost) ? "" : mon.gender,
      // (A wild Pokémon's box shows a ball if you've caught its kind before.)
      caught: side === "p2" && battle.wild && config.catchContext && config.catchContext.caughtBefore
        ? !!config.catchContext.caughtBefore(v.species) : false,
      mega: /-Mega(-|$)/.test(v.species || ""),
      tera: v.tera || null,
      shiny: side === "p2" && !!(battle && battle.wild) && !!v.shiny
    };
    b.maxhp = v.maxhp || 1;
    b.hpTo = v.hp;
    const expPx = v.exp == null ? 0 : Math.floor(v.exp * 64);
    if (b.key !== key) { b.key = key; b.hp = v.hp; b.exp = b.expTo = expPx; }
    else if (!hbStyle(id).singlesPlayer) b.exp = b.expTo = expPx;   // (no EXP bar to fill)
    else if (expPx !== b.expTo) { b.expTo = expPx; b.expDelay = 13; }
    hbStart();
  }

  // ---------- Animations and sound effects ----------
  //
  // FireRed's sound effects (ui/audio.js GameAudio.se): a move's own (se_m_*,
  // when FireRed has one by its name) or one for its type, the hit by how
  // effective it was, fainting, stat changes, the balls, running, Exp. Each
  // move animates by its kind, in its type's colour: a physical move lunges at
  // the target, a special one sends an orb over, a status move rings the
  // target or glows round the user. BATTLE SCENE: OFF (the Option screen)
  // leaves the animations, and their sounds, out.
  const sceneOn = () => !(window.GameOptions && window.GameOptions.get().battleScene === 1);
  const sfx = (name) => { if (name && window.GameAudio && window.GameAudio.se) window.GameAudio.se(name); };
  const TYPE_SE = {   // [physical, special / status]
    Normal: ["se_m_comet_punch", "se_m_swift"], Fire: ["se_m_fire_punch", "se_m_flamethrower"], Water: ["se_m_crabhammer", "se_m_surf"],
    Electric: ["se_m_thunder_wave", "se_m_thunderbolt"], Grass: ["se_m_cut", "se_m_absorb"], Ice: ["se_m_icy_wind", "se_m_blizzard"],
    Fighting: ["se_m_mega_kick", "se_m_vital_throw"], Poison: ["se_m_toxic", "se_m_toxic"], Ground: ["se_m_dig", "se_m_earthquake"],
    Flying: ["se_m_wing_attack", "se_m_gust"], Psychic: ["se_m_psybeam", "se_m_psybeam"], Bug: ["se_m_string_shot", "se_m_string_shot"],
    Rock: ["se_m_rock_throw", "se_m_rock_throw"], Ghost: ["se_m_lick", "se_m_nightmare"], Dragon: ["se_m_dragon_rage", "se_m_dragon_rage"],
    Dark: ["se_m_bite", "se_m_faint_attack"], Steel: ["se_m_vicegrip", "se_m_harden"], Fairy: ["se_m_charm", "se_m_moonlight"],
    Shadow: ["se_m_faint_attack", "se_m_nightmare"]
  };
  const TYPE_COLOR = {
    Normal: "#c6c6a7", Fire: "#f08030", Water: "#6890f0", Electric: "#f8d030", Grass: "#78c850", Ice: "#98d8d8",
    Fighting: "#c03028", Poison: "#a040a0", Ground: "#e0c068", Flying: "#a890f0", Psychic: "#f85888", Bug: "#a8b820",
    Rock: "#b8a038", Ghost: "#705898", Dragon: "#7038f8", Dark: "#705848", Steel: "#b8b8d0", Fairy: "#ee99ac",
    Shadow: "#604878"
  };
  function moveSound(name, data) {
    const own = "se_m_" + name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    if (window.MUSIC_DATA && window.MUSIC_DATA.songs[own]) return own;
    const t = TYPE_SE[data.type] || TYPE_SE.Normal;
    return data.cat === "Physical" ? t[0] : t[1];
  }
  // Where a side's Pokémon is, in % of the field (its picture's middle).
  function centerOf(side) {
    const f = el.field.getBoundingClientRect(), r = el.sides[side].sprite.getBoundingClientRect();
    return [((r.left + r.width / 2) - f.left) / f.width * 100, ((r.top + r.height / 2) - f.top) / f.height * 100];
  }
  // `side` is the user's position; `targets`, in a double battle, the
  // positions it aims at (the Pokémon opposite otherwise, as in singles).
  // setUp: a two-turn move's first turn (its charging animation, not its strike).
  // Two-turn moves whose user is out of sight between its turns (Fly has its own scene).
  const GOES_AWAY = new Set(["Dig", "Dive", "Bounce", "Phantom Force", "Shadow Force", "Sky Drop"]);
  // Out of sight (its Substitute's doll too), or back.
  function outOfSight(pos, on) {
    const sprite = el.sides[pos] && el.sides[pos].sprite;
    if (!sprite || sprite.classList.contains("flying") === on) return;
    sprite.classList.toggle("flying", on);
    placeDoll(pos);
  }
  async function animateMove(side, name, targets, setUp) {
    const data = window.MOVES && window.MOVES[name];
    if (!data || !sceneOn()) return;
    const foeSide = opposite(side);
    const aims = targets && targets.length ? targets : [battle.doubles ? foeSide : (side === "p1" ? "p2" : "p1")];
    if (await expansionAnim(side, name, data, aims, setUp)) return;
    if (setUp) return;
    const user = el.sides[side].sprite;
    const color = TYPE_COLOR[data.type] || "#fff";
    const self = data.cat === "Status" && /^(self|allySide|allies|adjacentAllyOrSelf|all)$/.test(data.target);
    sfx(moveSound(name, data));
    if (data.cat === "Physical") {
      // A lunge at the target and back.
      const [dx, dy] = sideOf(side) === "p1" ? [14, -10] : [-14, 10];
      await user.animate([{ transform: "translate(0, 0)" }, { transform: "translate(" + dx + "%, " + dy + "%)", offset: 0.4 },
        { transform: "translate(0, 0)" }], { duration: 380, easing: "ease-in-out" }).finished;
      return;
    }
    if (self) {
      // A glow round the user, twice.
      await user.animate([{ filter: "none" }, { filter: "drop-shadow(0 0 6px " + color + ") brightness(1.4)" }, { filter: "none" },
        { filter: "drop-shadow(0 0 6px " + color + ") brightness(1.4)" }, { filter: "none" }], { duration: 700 }).finished;
      return;
    }
    await Promise.all(aims.map(async (aim) => {
      const fx = document.createElement("div");
      fx.className = "move-fx";
      fx.style.setProperty("--fx", color);
      el.field.appendChild(fx);
      const [x1, y1] = centerOf(aim);
      if (data.cat === "Special") {
        // An orb from the user to the target.
        const [x0, y0] = centerOf(side);
        fx.classList.add("orb");
        await fx.animate([{ left: x0 + "%", top: y0 + "%", transform: "translate(-50%, -50%) scale(0.6)" },
          { left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(1.2)" }], { duration: 380, easing: "ease-in" }).finished;
        await fx.animate([{ left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(1.2)", opacity: 1 },
          { left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(2.4)", opacity: 0 }], { duration: 200 }).finished;
      } else {
        // Rings closing in on the target.
        fx.classList.add("ring");
        await fx.animate([{ left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(2)", opacity: 0 },
          { left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(1)", opacity: 1, offset: 0.5 },
          { left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(0.4)", opacity: 0 }], { duration: 600 }).finished;
      }
      fx.remove();
    }));
  }
  // A Shadow Pokémon's dark aura flaring up round it.
  function shadowAura(side) {
    const sprite = el.sides[side] && el.sides[side].sprite;
    if (!sprite) return Promise.resolve();
    const dark = "drop-shadow(0 0 5px #8040c0) drop-shadow(0 0 3px #301048) brightness(0.75)";
    return sprite.animate([{ filter: "none" }, { filter: dark, offset: 0.3 }, { filter: dark, offset: 0.7 }, { filter: "none" }], { duration: 600 }).finished.catch(() => {});
  }
  // The move's own animation, pokeemerald-expansion's (ui/battle-anim.js:
  // its script and C, run as the GBA runs them over the field); false if
  // there's none to play (the one above, then).
  function expansionAnim(side, name, data, aims, setUp) {
    const BA = window.BattleAnim;
    if (!BA || !BA.has(name)) return Promise.resolve(false);
    // (A move used on itself, Roost's feathers: the GBA's target is then the user, not the Pokémon opposite.)
    const target = data.cat === "Status" && data.target === "self" ? side : aims.find((a) => a !== side) || aims[0];
    // (A Shadow move: first the user's dark aura flares, as in Pokémon XD.)
    if (data.type === "Shadow") return shadowAura(side).then(() => playAnim(Object.assign(animOpts(side, target), {
      move: name, type: data.type, category: data.cat, turn: 0, power: data.power || 0, damage: 40, itemPicture: null })));
    const o = Object.assign(animOpts(side, target), {
      move: name, type: data.type, category: data.cat,
      // (A two-turn move: the GBA's script has an animation for each turn, charging (0) and striking (1).)
      turn: data.flags && data.flags.charge && !setUp ? 1 : 0, power: data.power || 0, damage: 40,
      itemPicture: heldItemPicture(name === "Poltergeist" ? target : side)
    });
    // (A horde's spread move: the GBA's script has the target and one more; what it draws round the target
    // is drawn round each of the others it hits too.)
    if (battle.horde || battle.triples) {
      const rest = aims.filter((a) => (battle.triples || HORDE_LAYOUT[a]) && !animOrder.includes(a) && view[a] && view[a].species && !view[a].fainted);
      if (rest.length) { o.echoSprites = rest.map((a) => el.sides[a].sprite); o.echoFrom = animOrder.indexOf(target); }
    }
    return playAnim(o);
  }
  // What ui/battle-anim.js is told of the battle: who's where (as the
  // pictures are on the page), their species, HP, ball and whether they're
  // behind a Substitute; the field to draw over; sounds and cries.
  // A horde's battlers for one animation: the GBA's four places, so yours
  // as battler 0, the foe the move is about (its user or its target) as 1,
  // and another of the horde still standing as 3 (a spread move's second
  // target; the rest stay as they are). Each animates where its picture is.
  function hordeAnimSlots(side, target) {
    const live = Object.keys(HORDE_LAYOUT).filter((k) => view[k] && view[k].species && !view[k].fainted);
    const main = [side, target].find((p) => p && sideOf(p) === "p2") || live[0] || "p2";
    return ["p1", main, null, live.find((k) => k !== main) || null];
  }
  // (Where a position is among the battlers animOpts gives: -1 if it isn't.)
  let animOrder = POSITIONS;
  const animBattler = (pos) => animOrder.indexOf(pos);
  function animOpts(side, target) {
    const triples = battle && battle.triples;
    const tripleSlots = sd => [...new Set([side,target,...Object.keys(TRIPLE_LAYOUT)].filter(p=>p&&sideOf(p)===sd&&view[p]&&view[p].species&&!view[p].fainted))].slice(0,2);
    const mine=triples?tripleSlots("p1"):[],foes=triples?tripleSlots("p2"):[];
    const order = animOrder = battle && battle.horde ? hordeAnimSlots(side, target) : triples ? [mine[0]||null,foes[0]||null,mine[1]||null,foes[1]||null] : POSITIONS;
    const mons = order.map((p) => {
      const v = p && view[p];
      if (!v || !v.species || v.fainted || (!battle.doubles && slotOf(p))) return null;
      const set = setOf(sideOf(p), v.teamIndex);
      return { name: v.species, form: v.form, hp: v.hp, maxHP: v.maxhp, shiny: v.shiny, ball: set.ball };
    });
    return {
      attacker: order.indexOf(side), target: order.indexOf(target == null ? side : target),
      doubles: !!battle.doubles && !!(order[2] || order[3]), mons, metrics: order.map((p) => (p ? monMetrics(p) : null)),
      // (A horde's foes stand where the GBA's places aren't: their base lines from their pictures.)
      measuredBase: triples ? order.map(p=>!!p) : battle && battle.horde ? order.map((p) => !!(p && HORDE_LAYOUT[p])) : null,
      // (and the rest of the horde, which the animation draws over its backgrounds where they stand)
      extraSprites: triples || battle && battle.horde ? Object.keys(triples?TRIPLE_LAYOUT:HORDE_LAYOUT).filter((p) => !order.includes(p) && view[p] && view[p].species && !view[p].fainted)
        .map((p) => el.sides[p].sprite) : null,
      substitute: order.map((p) => !!(p && view[p] && view[p].substitute && !subSwapped[p])),
      environment: config && config.terrain,
      // (The backdrop's lines over the scene too, dimmed and moved with it.)
      field: el.field, before: hbLayer, terrain: [...el.field.querySelectorAll(".terrain")].concat(fieldSky() ? [fieldSky()] : []),
      sprites: order.map((p) => (p ? el.sides[p].sprite : null)),
      tint: (b) => { const sp = order[b] && el.sides[order[b]].sprite; const f = sp && getComputedStyle(sp).filter; return f && f !== "none" ? f : ""; },
      sound: (se) => (window.GameAudio && window.GameAudio.se ? window.GameAudio.se(se) : null),
      cry: (species) => { if (window.GameAudio) window.GameAudio.cry(species); },
      hideBoxes: (on) => { hbLayer.style.visibility = on ? "hidden" : ""; },
      picture: (species, form, back) => window.Screen.spriteUrl(species, form, back, false)
    };
  }
  // Plays one (the dolls out of the way: the animation draws them itself).
  async function playAnim(opts) {
    // A freshly changed form may still be decoding. Do not snapshot its temporary
    // hidden state and restore that after the image has already become ready.
    const loading = opts.sprites.filter(im => im?.dataset.wanted && im.style.visibility === "hidden");
    if (loading.length) await Promise.all(loading.map(spriteReady));
    for (const p of POSITIONS) el.sides[p].doll.classList.add("hidden");
    try { return await window.BattleAnim.play(opts); } finally { for (const p of POSITIONS) placeDoll(p); }
  }
  // One of pokeemerald-expansion's other animations (its general, status and
  // special tables): a stat change, a status, the weather going on, a ball
  // thrown...; `o` adds to what animOpts says. False if it can't be played.
  function tableAnim(kind, id, pos, o) {
    const BA = window.BattleAnim;
    if (!sceneOn() || !BA || !BA.hasAnim(kind, id) || !view[pos] || !view[pos].species) return Promise.resolve(false);
    return playAnim(Object.assign(animOpts(pos, (o && o.targetPos) || pos), { anim: kind, id }, o || {}));
  }
  // A Pokémon's held item's picture (for the animations that show it): the
  // item it holds now (view[].item follows -item and -enditem), or its set's.
  function heldItemPicture(pos) {
    const v = view[pos];
    if (!v || !v.species) return null;
    const item = v.item !== undefined ? v.item : (setOf(sideOf(pos), v.teamIndex) || {}).item;
    return itemPicture(item);
  }
  function itemPicture(item) {
    const Bag = window.Bag;
    if (!item || !Bag || !Bag.sprite) return null;
    return Bag.sprite(item) || Bag.sprite(String(item).toLowerCase().replace(/[^a-z0-9]+/g, "-")) || null;
  }
  // The animations FireRed plays with a status: on its start, each turn it
  // hurts, and when it keeps a Pokémon from moving.
  const STATUS_ANIM = { psn: "STATUS_PSN", tox: "STATUS_PSN", brn: "STATUS_BRN", par: "STATUS_PRZ", slp: "STATUS_SLP", frz: "STATUS_FRZ",
    confusion: "STATUS_CONFUSION", attract: "STATUS_INFATUATION", nightmare: "STATUS_NIGHTMARE", curse: "STATUS_CURSED" };
  const statusAnim = (pos, id) => (STATUS_ANIM[id] ? tableAnim("status", STATUS_ANIM[id], pos) : Promise.resolve(false));
  // The weather going on (each turn, and when an Ability brings it).
  const WEATHER_ANIM = { RainDance: "RAIN_CONTINUES", SunnyDay: "SUN_CONTINUES", Sandstorm: "SANDSTORM_CONTINUES", Hail: "HAIL_CONTINUES", Snow: "SNOW_CONTINUES" };
  const TRAP_MOVES = new Set(["bind", "wrap", "firespin", "clamp", "whirlpool", "sandtomb", "magmastorm", "infestation", "snaptrap", "thundercage"]);
  // A stat rising or falling: the expansion's (the stat's colour, "sharply"
  // for two stages or more), or the glow below.
  const STAT_ANIM = { atk: "STAT_ATK", def: "STAT_DEF", spe: "STAT_SPEED", spa: "STAT_SPATK", spd: "STAT_SPDEF", accuracy: "STAT_ACC", evasion: "STAT_EVASION" };
  async function statAnim(pos, up, stat, amount) {
    const BA = window.BattleAnim, S = BA && BA.stats;
    if (!amount) return;   // (it can't go any higher or lower: no animation, as in FireRed)
    if (S && STAT_ANIM[stat] && S[STAT_ANIM[stat]] != null) {
      const arg = S[up ? (amount > 1 ? "STAT_ANIM_PLUS2" : "STAT_ANIM_PLUS1") : (amount > 1 ? "STAT_ANIM_MINUS2" : "STAT_ANIM_MINUS1")] + S[STAT_ANIM[stat]];
      if (await tableAnim("general", "STATS_CHANGE", pos, { arg })) return;
    }
    await animateStat(pos, up);
  }
  // Mega Evolution's animation, pokeemerald-expansion's
  // gBattleAnimGeneral_MegaEvolution (tools/build-mega-anim.js), frame for
  // frame at 60 a second: the Pokémon flashes yellow six times
  // (blend_color_cycle to 11/16 of RGB(31, 31, 11)) while three rounds of
  // specks fly in to it from round about (gMegaParticlesSpriteTemplate: 13
  // frames each, 3 apart) to SE_M_MEGA_KICK; then SE_M_SOLAR_BEAM and the
  // stone grows over it (1/8 to double size in 120 frames), turning white
  // 20 frames in as everything else does (80 and 48 frames); in the white it
  // cries and becomes its Mega Evolution, the white fades (48 frames), it
  // shakes (5 pixels, 14 frames), the Mega symbol grows on it, pulses and
  // shrinks away, and six purple puffs swirl up round it (AnimParticleInVortex).
  // `pos`: whose; `species`: what it becomes.
  const FRAME_MS = 1000 / 60;
  // Terastallizing, as pokeemerald-expansion animates it (General_TeraCharge
  // and General_TeraActivate): the picture flickers through the rainbow, a
  // crystal grows over it and everything goes white; the crystal shatters,
  // and out of the white it comes in its Tera Type's colours, shaking, its
  // cry, the Tera symbol over it.
  async function terastalAnim(pos, species) {
    const v = view[pos], sprite = el.sides[pos].sprite;
    const swap = () => { if (species) { v.species = species; v.form = ""; } renderSide(pos); };
    if (!sceneOn()) { swap(); return; }
    const frames = (n) => wait(n * FRAME_MS);
    const [px, py] = centerOf(pos), cx = px * 2.4, cy = py * 1.12;
    const piece = (file, w, h, cls) => {
      const d = document.createElement("div");
      d.className = "mega-fx" + (cls ? " " + cls : "");
      if (file) d.style.backgroundImage = "url(assets/battle-interface/" + file + ")";
      d.style.width = (w / 2.4) + "%";
      d.style.height = (h / 1.12) + "%";
      el.field.appendChild(d);
      return d;
    };
    const at = (x, y) => ({ left: (x / 2.4) + "%", top: (y / 1.12) + "%" });
    const all = [];
    sfx("se_m_dragon_rage");
    const rainbow = [];
    for (let i = 0; i <= 12; i++) rainbow.push({ filter: "sepia(1) saturate(5) hue-rotate(" + (i * 30) + "deg)" });
    rainbow.push({ filter: "none" });
    await sprite.animate(rainbow, { duration: 60 * FRAME_MS }).finished;
    // The crystal grows over it; the white.
    sfx("se_m_solar_beam");
    const crystal = piece("tera-crystal.png", 64, 64);
    Object.assign(crystal.style, at(cx, cy));
    all.push(crystal.animate([{ transform: "translate(-50%, -50%) scale(0.25)", opacity: 0.5 }, { transform: "translate(-50%, -50%) scale(1.25)", opacity: 1 }],
      { duration: 20 * FRAME_MS, fill: "forwards" }).finished);
    const white = piece(null, 240, 112 + TOP, "white");   // (the scene and the TOP lines over it)
    Object.assign(white.style, { left: "0", top: (-TOP / 1.12) + "%", transform: "none", opacity: 0 });
    await frames(20);
    all.push(white.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 32 * FRAME_MS, fill: "forwards" }).finished);
    await Promise.all(all.splice(0));
    crystal.remove();
    // It shatters: six shards fly out (gTeraCrystalSpreadSpriteTemplate).
    sfx("se_m_brick_break");
    for (const [f, dx, dy] of [[0, -5, 8], [1, 5, 9], [2, 5, -8], [2, -5, -8], [1, -10, 0], [0, 10, 0]]) {
      const shard = piece("tera-shatter.png", 16, 16);
      shard.style.backgroundPosition = "0 " + (-f * 100) + "%";
      shard.style.backgroundSize = "100% 300%";
      all.push(shard.animate([Object.assign(at(cx, cy), { transform: "translate(-50%, -50%)", opacity: 1 }),
        Object.assign(at(cx + dx * 4, cy + dy * 4), { transform: "translate(-50%, -50%)", opacity: 0 })],
        { duration: 24 * FRAME_MS, fill: "forwards" }).finished.then(() => shard.remove()));
    }
    // In the white: its new colours.
    swap();
    cry(pos);
    await spriteReady(sprite);
    all.push(white.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 32 * FRAME_MS, fill: "forwards" }).finished.then(() => white.remove()));
    const shake = [], gbaPx = el.field.clientWidth / 240;
    for (let i = 0; i < 14; i++) shake.push({ transform: "translateX(" + (i % 2 ? -5 : 5) * gbaPx + "px)" });
    shake.push({ transform: "translateX(0)" });
    all.push(sprite.animate(shake, { duration: 14 * FRAME_MS }).finished);
    const symbol = piece("tera-symbol.png", 32, 32);
    Object.assign(symbol.style, at(cx, cy));
    const sc = (k) => ({ transform: "translate(-50%, -50%) scale(" + (k / 256) + ")" });
    const kf = [sc(16), sc(496), sc(496)];
    for (let i = 0; i < 6; i++) kf.push(sc(i % 2 ? 496 : 432));
    kf.push(sc(16));
    const times = [0, 15, 17, 21, 25, 29, 33, 37, 41, 56];
    all.push(symbol.animate(kf.map((k, i) => Object.assign(k, { offset: times[i] / 56 })), { duration: 56 * FRAME_MS }).finished.then(() => symbol.remove()));
    await Promise.all(all);
  }

  async function megaEvolution(pos, species) {
    const v = view[pos], sprite = el.sides[pos].sprite;
    const swap = () => { if (species) { v.species = species; v.form = ""; renderSide(pos); } };
    if (!sceneOn()) { swap(); return; }
    const frames = (n) => wait(n * FRAME_MS);
    // (In GBA pixels: the field is 240x112.)
    const [px, py] = centerOf(pos), cx = px * 2.4, cy = py * 1.12;
    const mirror = sideOf(pos) === "p1" ? 1 : -1;   // (SetAnimSpriteInitialXOffset)
    const piece = (file, w, h, cls) => {
      const d = document.createElement("div");
      d.className = "mega-fx" + (cls ? " " + cls : "");
      if (file) d.style.backgroundImage = "url(assets/battle-anims/" + file + ")";
      d.style.width = (w / 2.4) + "%";
      d.style.height = (h / 1.12) + "%";
      el.field.appendChild(d);
      return d;
    };
    const at = (x, y) => ({ left: (x / 2.4) + "%", top: (y / 1.12) + "%" });
    const all = [];

    // Yellow flashes and the specks.
    for (let i = 0; i < 3; i++) setTimeout(() => sfx("se_m_mega_kick"), i * 13 * FRAME_MS);
    const yellow = "sepia(1) saturate(4) hue-rotate(5deg) brightness(1.3)";
    all.push(sprite.animate([{ filter: "none" }, { filter: yellow }, { filter: "none" }],
      { duration: 22 * FRAME_MS, iterations: 6 }).finished);
    const SPECKS = [[40, -10], [-35, -10], [15, -40], [-10, -32], [25, -20], [-40, -20], [5, -40]];
    for (let round = 0; round < 3; round++) {
      for (const [dx, dy] of SPECKS) {
        const p = piece("mega-particles.png", 16, 16, "speck");
        all.push(p.animate([Object.assign(at(cx + dx * mirror, cy + dy), { transform: "translate(-50%, -50%) scale(1)" }),
          Object.assign(at(cx, cy), { transform: "translate(-50%, -50%) scale(" + (1 - 13 * 5 / 256) + ")" })],
          { duration: 13 * FRAME_MS, fill: "forwards" }).finished.then(() => p.remove()));
        await frames(3);
      }
    }
    await Promise.all(all.splice(0));

    // The stone, and everything turning white.
    sfx("se_m_solar_beam");
    const white = piece(null, 240, 112 + TOP, "white");   // (the scene and the TOP lines over it)
    Object.assign(white.style, { left: "0", top: (-TOP / 1.12) + "%", transform: "none", opacity: 0 });
    const stone = piece("mega-stone.png", 64, 64), stoneWhite = piece("mega-stone-white.png", 64, 64);
    for (const st of [stone, stoneWhite]) {
      Object.assign(st.style, at(cx, cy));
      all.push(st.animate([{ transform: "translate(-50%, -50%) scale(0.125)" }, { transform: "translate(-50%, -50%) scale(2)" }],
        { duration: 120 * FRAME_MS, fill: "forwards" }).finished);
    }
    stoneWhite.style.opacity = 0;
    await frames(20);
    all.push(stoneWhite.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 80 * FRAME_MS, fill: "forwards" }).finished);
    all.push(white.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 48 * FRAME_MS, fill: "forwards" }).finished);
    await Promise.all(all.splice(0));
    stone.remove(); stoneWhite.remove();

    // In the white: its cry, and it's changed.
    swap();
    cry(pos);
    await spriteReady(sprite);
    all.push(white.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 48 * FRAME_MS, fill: "forwards" }).finished.then(() => white.remove()));
    const shake = [], gbaPx = el.field.clientWidth / 240;
    for (let i = 0; i < 14; i++) shake.push({ transform: "translateX(" + (i % 2 ? -5 : 5) * gbaPx + "px)" });
    shake.push({ transform: "translateX(0)" });
    all.push(sprite.animate(shake, { duration: 14 * FRAME_MS }).finished);
    // The symbol: 1/16 to about double in 15 frames, a pause, six pulses of
    // 1/16 either way over 4 frames, and down again in 15.
    const symbol = piece("mega-symbol.png", 32, 32);
    Object.assign(symbol.style, at(cx, cy));
    const sc = (k) => ({ transform: "translate(-50%, -50%) scale(" + (k / 256) + ")" });
    const kf = [sc(16), sc(496), sc(496)];
    for (let i = 0; i < 6; i++) kf.push(sc(i % 2 ? 496 : 432));
    kf.push(sc(16));
    const times = [0, 15, 17, 21, 25, 29, 33, 37, 41, 56];
    all.push(symbol.animate(kf.map((k, i) => Object.assign(k, { offset: times[i] / 56 })), { duration: 56 * FRAME_MS }).finished.then(() => symbol.remove()));
    await frames(2);
    // The puffs: [y, rise (1/256 pixel a frame), frames, sway step, sway].
    const PUFFS = [[12, 528, 30, 13, 50], [0, 480, 20, 16, -46], [1, 576, 20, 8, 42], [15, 400, 25, 11, -42], [12, 512, 25, 16, 46], [1, 464, 30, 15, -50]];
    for (const [y0, rise, n, step, sway] of PUFFS) {
      const puff = piece("mega-smoke.png", 32, 32, "puff");
      const kfs = [];
      for (let f = 0; f <= n; f++) {
        const x = cx + Math.sin((f * step & 255) / 256 * 2 * Math.PI) * sway, y = cy + y0 - (f * rise >> 8);
        kfs.push(Object.assign(at(x, y), { backgroundPositionY: (Math.min(3, Math.floor(f / 3)) * 100 / 3) + "%", offset: f / n }));
      }
      all.push(puff.animate(kfs, { duration: n * FRAME_MS, easing: "steps(" + n + ", end)" }).finished.then(() => puff.remove()));
      await frames(2);
    }
    await Promise.all(all.splice(0));
  }

  // Runs fn(frame) once a GBA frame (60 a second) until it returns false.
  function eachFrame(fn) {
    return new Promise((resolve) => {
      let f = 0, last = performance.now(), acc = 0;
      const step = (t) => {
        acc += t - last; last = t;
        while (acc >= FRAME_MS) { acc -= FRAME_MS; if (fn(f++) === false) { resolve(); return; } }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  // A picture from assets/battle-anims/ on the field, w x h GBA pixels, its
  // middle at GBA (x, y) (the field is 240x112), scaled and turned.
  function animPiece(file, w, h) {
    const d = document.createElement("div");
    d.className = "mega-fx";
    d.style.backgroundImage = "url(assets/battle-anims/" + file + ")";
    d.style.width = (w / 2.4) + "%";
    d.style.height = (h / 1.12) + "%";
    el.field.appendChild(d);
    d.place = (x, y, sx, sy, deg) => {
      d.style.left = (x / 2.4) + "%"; d.style.top = (y / 1.12) + "%";
      d.style.transform = "translate(-50%, -50%) rotate(" + (deg || 0) + "deg) scale(" + (sx == null ? 1 : sx) + ", " + (sy == null ? sx == null ? 1 : sx : sy) + ")";
    };
    return d;
  }
  const gbaCenter = (pos) => { const [x, y] = centerOf(pos); return [x * 2.4, y * 1.12]; };
  // AnimTask_ShakeMon: `amount` GBA pixels to the side and back, `times` times, `delay` frames apart.
  function shakeMon(pos, amount, times, delay) {
    const sprite = el.sides[pos].sprite, gbaPx = el.field.clientWidth / 240, kf = [];
    for (let i = 0; i < times; i++) kf.push({ transform: "translateX(" + (i % 2 ? 0 : amount * gbaPx) + "px)" });
    kf.push({ transform: "translateX(0)" });
    return sprite.animate(kf, { duration: times * (delay + 1) * FRAME_MS, easing: "steps(" + times + ", end)" }).finished;
  }

  // Fly (FireRed's Move_FLY). The first turn, FlySetUp: SE_M_FLY, and the
  // Pokémon becomes a ball of shadow (gFlyBallUpSpriteTemplate) that squashes
  // and stretches (sAffineAnim_FlyBallUp: from 1/16 wide, out to round in 6
  // frames, flattened by 1/8 a frame for 5, then thinner and taller for 10)
  // and, after 13 frames, shoots up faster and faster (336/256 of a pixel a
  // frame more each frame) off the top; the Pokémon is gone until it comes
  // down. The second, FlyUnleash: SE_M_DOUBLE_TEAM, the ball dives in from the
  // top corner behind it (turned: 70° yours, -56° a foe's) through the target
  // in 20 frames and on off the screen; as it arrives, a hit splat on the
  // target (gBasicHitSplatSpriteTemplate, 8 frames, at 12/16), the target
  // shakes (6 pixels, 8 times, every other frame) and SE_M_RAZOR_WIND.
  async function flyUp(pos) {
    outOfSight(pos, true);
    if (!sceneOn()) return;
    sfx("se_m_fly");
    const [x, y0] = gbaCenter(pos);
    const ball = animPiece("round-shadow.png", 64, 64);
    let sx = 16, sy = 256, y = y0, speed = 0;
    await eachFrame((f) => {
      if (f >= 1 && f <= 6) sx += 40;
      else if (f >= 7 && f <= 11) sy -= 32;
      else if (f >= 12 && f <= 21) { sx -= 16; sy += 32; }
      if (f >= 13) { speed += 336; y -= speed >> 8; }
      ball.place(x, y, sx / 256, sy / 256);
      return y >= -32;
    });
    ball.remove();
  }
  async function flyAttack(pos, aim, lands) {
    const sprite = el.sides[pos].sprite;
    if (!sceneOn() || !lands) { outOfSight(pos, false); return; }
    sfx("se_m_double_team");
    const mine = sideOf(pos) === "p1";
    const [x0, y0] = mine ? [-32, -32] : [272, -32];
    const [x1, y1] = gbaCenter(aim);
    const ball = animPiece("round-shadow.png", 64, 64);
    const hits = [];
    await eachFrame((f) => {
      const x = x0 + (x1 - x0) * f / 20, y = y0 + (y1 - y0) * f / 20;
      ball.place(x, y, 1, 1, mine ? 70.3 : -56.25);
      if (f === 20) {
        const splat = animPiece("impact.png", 32, 32);
        splat.style.opacity = 0.75;
        splat.place(x1, y1);
        hits.push(wait(8 * FRAME_MS).then(() => splat.remove()));
        hits.push(shakeMon(aim, 6, 8, 1));
        sfx("se_m_razor_wind");
      }
      return f <= 20 || (x > -32 && x < 272 && y < 112 + 32);
    });
    ball.remove();
    // (Back at once, no fade.)
    sprite.style.transition = "none";
    outOfSight(pos, false);
    void sprite.offsetWidth;
    sprite.style.transition = "";
    await Promise.all(hits);
  }

  // Transform (FireRed's Move_TRANSFORM, AnimTask_TransformMon): SE_M_TELEPORT
  // (SE_M_MINIMIZE 48 frames on), the Pokémon goes to mosaic, one step more
  // every 3 frames up to 16-pixel blocks; it changes into the target's
  // picture; and the mosaic comes back down to nothing the same way.
  // `swap`: changes the picture (and waits for it).
  async function transformAnim(pos, swap) {
    const sprite = el.sides[pos].sprite;
    if (!sceneOn()) { await swap(); return; }
    sfx("se_m_teleport");
    setTimeout(() => sfx("se_m_minimize"), 48 * FRAME_MS);
    const f = el.field.getBoundingClientRect(), r = sprite.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    canvas.className = "mosaic-fx";
    Object.assign(canvas.style, { left: ((r.left - f.left) / f.width * 100) + "%", top: ((r.top - f.top) / f.height * 100) + "%",
      width: (r.width / f.width * 100) + "%", height: (r.height / f.height * 100) + "%" });
    el.field.appendChild(canvas);
    const draw = (level) => {
      const w = sprite.naturalWidth || 96, h = sprite.naturalHeight || 96;
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext("2d");
      g.imageSmoothingEnabled = false;
      // (Blocks of level + 1 GBA pixels; the picture is 96 for the GBA's 64.)
      const block = Math.max(1, Math.round((level + 1) * w / 64));
      const small = document.createElement("canvas");
      small.width = Math.ceil(w / block); small.height = Math.ceil(h / block);
      const sg = small.getContext("2d");
      sg.imageSmoothingEnabled = false;
      sg.drawImage(sprite, 0, 0, small.width, small.height);
      g.drawImage(small, 0, 0, small.width * block, small.height * block);
    };
    draw(0);
    sprite.classList.add("mosaic-hidden");
    for (let level = 1; level <= 15; level++) { await wait(3 * FRAME_MS); draw(level); }
    await swap();
    for (let level = 15; level >= 0; level--) { draw(level); await wait(3 * FRAME_MS); }
    sprite.style.transition = "none";
    sprite.classList.remove("mosaic-hidden");
    void sprite.offsetWidth;
    sprite.style.transition = "";
    canvas.remove();
  }

  // A stat rising (red) or falling (blue) on a Pokémon, with FireRed's sound.
  async function animateStat(side, up) {
    if (!sceneOn()) return;
    sfx(up ? "se_m_stat_increase" : "se_m_stat_decrease");
    const c = up ? "#ff5040" : "#4080ff";
    await el.sides[side].sprite.animate([{ filter: "none" }, { filter: "drop-shadow(0 0 4px " + c + ") brightness(1.2)" }, { filter: "none" },
      { filter: "drop-shadow(0 0 4px " + c + ") brightness(1.2)" }, { filter: "none" }], { duration: 600 }).finished;
  }
  // FireRed puts "A critical hit!" and how effective it was after the hit.
  let hitNotes = [], hitSound = null;
  // (Sturdy, Endure, a Focus Sash keeping it on 1 HP come between those and
  // the hit: held till after it, so the hit still has its sound and the
  // notes come first, as in FireRed: "It's super effective!", then "endured".)
  let heldAfterHit = [];
  const HELD_AFTER_HIT = new Set(["-ability", "-activate", "-enditem"]);

  function flash(id) {
    // BATTLE SCENE: OFF (the Option screen) leaves out the hit animation.
    if (!sceneOn()) return;
    const sprite = el.sides[id].sprite;
    sprite.classList.remove("hit");
    void sprite.offsetWidth; // restart the animation
    sprite.classList.add("hit");
  }

  function setHp(ident, hpStr) {
    const hp = parseHp(hpStr);
    if (!hp) return false;
    const side = posOf(ident);
    const hurt = hp.hp < view[side].hp;
    Object.assign(view[side], hp);
    renderSide(side);
    if (hurt) { flash(side); if (sceneOn()) hb[side].shake = 21; }
    return true;
  }

  // Where your Pokémon `teamIndex` stands, if it's on the field.
  const fieldPos = (teamIndex) => ["p1", "p1b", "p1c"].find((k) => view[k] && view[k].species && view[k].teamIndex === +teamIndex);
  // Updates the experience bar if `teamIndex` is the Pokémon on the field.
  function setExp(teamIndex, pct, level, hpStr) {
    const k = fieldPos(teamIndex);
    if (!k) return;
    const v = view[k];
    if (level != null) v.level = level;
    if (hpStr) Object.assign(v, parseHp(hpStr));
    v.exp = pct === "" ? null : +pct;
    renderSide(k);
  }

  // ---------- Event playback ----------

  // A double battle's move: the positions it aims at, from the "[spread] …"
  // list or its one target (null for none, e.g. the user itself).
  let lastAims = null;
  // (Who just used Substitute: its doll is already there when "-start" comes.)
  let madeSub = null;
  function moveAims(ev) {
    const list = /^\[spread\] (.*)$/.exec(ev[4] || "");
    const ids = list ? list[1].split(/,(?=p\d[a-e]: )/) : /^p\d[a-e]: /.test(ev[3] || "") ? [ev[3]] : [];
    const aims = ids.map(posOf).filter((k) => k !== posOf(ev[1]) && view[k] && view[k].species);
    return aims.length ? aims : null;
  }

  // Whether the move just announced gets as far as its animation: not when the
  // next thing that happens is a miss, "But it failed!", no effect or Protect.
  function moveLands() {
    const events = battle.events;
    let i = cursor;
    while (events[i] && events[i][0] === "-magnitude") i++;
    const next = events[i];
    if (!next) return true;
    // (A double battle's move with no one left to hit: "But there was no target…", and no animation.)
    if (next[0] === "-statlimit") {
      // A spread move can still affect the other opponent.
      while (events[i]?.[0] === "-statlimit") i++;
      return events[i]?.[0] === "-boost" || events[i]?.[0] === "-unboost";
    }
    if (next[0] === "-miss" || next[0] === "-fail" || next[0] === "-immune" || next[0] === "-notarget") return false;
    if (next[0] === "-activate" && /Protect|Quick Guard/.test(String(next[2]))) return false;
    return true;
  }

  const teamName = (index) => {
    const mon = battle.sides.p1.pokemon[+index];
    return mon ? mon.name : "";
  };

  // Applies one engine event to the view and returns what to show:
  // a message string, { pause: ms } for a silent HP change, an async function
  // for anything interactive or animated, or null.
  function applyEvent(ev) {
    const [type, a, b, c] = ev;
    const side = sideOf(a);
    const pos = posOf(a);
    const v = view[pos];
    // (Dynamax ends when it faints or leaves the field: the picture goes back to size.)
    if ((type === "switch" || type === "drag" || type === "faint") && el.sides[pos]) el.sides[pos].sprite.classList.remove("dynamax", "gigantamax");
    // (Up in the air from Fly, under the ground from Dig...: back when it can't move (hurting itself in its
    // confusion too), faints or leaves, and when the Pokémon that took it up with Sky Drop lets go of it.)
    if ((type === "switch" || type === "drag" || type === "faint" || type === "cant" || (type === "-damage" && c === "[from] confusion")
        || (type === "-end" && effectId(b) === "skydrop")) && el.sides[pos]) outOfSight(pos, false);

    switch (type) {
      case "switch":
      case "drag": {
        const m = /^(.*?), L(\d+)/.exec(b) || [];
        const hp = parseHp(c) || { hp: 0, maxhp: 0, status: "" };
        // A Pokémon still standing that's switched out goes back into its ball first.
        const prev = view[pos];
        const back = type === "switch" && prev && prev.species && !prev.fainted && prev.hp > 0
          ? { text: recallText(pos, prev), ball: setOf(side, prev.teamIndex).ball } : null;
        const withdraw = () => (back ? recall(pos, back.text, back.ball) : null);
        const set = setOf(side, +ev[5]);
        view[pos] = { name: nameOf(a), species: m[1] || nameOf(a), level: m[2] || "?",
          hp: hp.hp, maxhp: hp.maxhp, status: hp.status, fainted: false,
          exp: ev[4] === "" || ev[4] == null ? null : +ev[4], teamIndex: +ev[5],
          form: set.form || "", shiny: !!set.shiny, tera: teraShown[side + ":" + ev[5]] || null, item: set.item || null };
        subSwapped[pos] = false;
        const ball = set.ball;
        if (battle.doubles) noteSwitchIn(pos);
        else if (side === "p1") foeHpAtSwitchIn = view.p2.species ? view.p2.hp : null;
        else foeHpAtSwitchIn = hp.hp;   // a new foe: count from its HP now
        // (Who sent it out: a tag battle's switch names its trainer.)
        const sender = ev[6] || trainerName(side, +ev[5]);
        // The foe's first Pokémon: their trainer steps aside, then throws it out.
        if (side === "p2" && foeTrainerOut) {
          foeTrainerOut = false;
          const text = battle.sides.p2.name + " sent out " + nameOf(a) + "!";
          return async () => { await foeTrainerSlide(true); await Promise.all([message(text), sendOut(pos, FOE_THROW_FROM, ball)]); };
        }
        // In the Safari Zone you stay out there yourself, with your box of Safari Balls.
        if (side === "p1" && battle.safari) {
          trainerOut = false;
          showSafariBox(battle.safari.balls);
          return null;
        }
        // The first Pokémon out: your trainer throws its Ball.
        if (side === "p1" && trainerOut) {
          trainerOut = false;
          return async () => {
            await playerThrow([{pos,ball}]);
            await message("Go! " + nameOf(a) + "!");
            if (battle.raidAllies.length) await sendRaidAllies();
          };
        }
        if (type === "drag") { renderSide(pos); return fill("{who} was dragged out!", a); }
        // Later switch-ins: thrown in from off-screen, as in FireRed. (A tag
        // partner's: "Leaf sent out …!")
        if (side === "p1") {
          const text = pos === "p1b" && battle.sides.p1.tag ? sender + " sent out " + nameOf(a) + "!" : "Go! " + nameOf(a) + "!";
          return async () => { await withdraw(); await Promise.all([message(text), sendOut(pos, THROW_FROM_LEFT, ball)]); };
        }
        if (side === "p2" && !battle.wild && !foeAnnounced) {
          const text = (battle.doubles ? sender : battle.sides.p2.name) + " sent out " + nameOf(a) + "!";
          // After one of theirs faints, their party's balls show first.
          const fainted = prev && prev.species && (prev.fainted || prev.hp <= 0);
          return async () => {
            await withdraw();
            if (fainted) await showBar("p2", true);
            await Promise.all([message(text), sendOut(pos, FOE_THROW_FROM, ball).then(hideBars)]);
          };
        }
        renderSide(pos);
        if (side === "p2" && hordeShown.has(pos)) { hordeShown.delete(pos); foeAnnounced = false; return null; }   // (a horde: the opening brought it out)
        if (side === "p2" && foeAnnounced) { foeAnnounced = false; return null; }   // the opening said so
        if (battle.wild) return "A wild " + nameOf(a) + " appeared!";
        return battle.sides.p2.name + " sent out " + nameOf(a) + "!";
      }
      case "detailschange":
        // The engine sends a distinct species ID (e.g. Charizard-Gmax)
        // immediately after its Dynamax growth event. Screen.setSprite
        // resolves that ID to the dedicated front/back G-Max PNG.
        v.species = b;
        v.form = "";
        renderSide(pos);
        if (el.sides[pos]) el.sides[pos].sprite.classList.toggle("gigantamax", /-Gmax$/.test(b));
        return null;
      case "move": {
        hitNotes = []; hitSound = null; heldAfterHit = [];
        const text = fill("{who} used " + b + "!", a);
        // (Magnitude's animation waits for "Magnitude n!"; a move that misses,
        // fails or is blocked has none, as in FireRed.)
        const lands = moveLands();
        // In a double battle it aims at its target, or each of a spread
        // move's ("[spread] p2a: X,p2b: Y").
        lastAims = battle.doubles ? moveAims(ev) : null;
        const aims = lastAims;
        // (Fly: FireRed's own animation for each of its two turns.)
        if (b === "Fly") {
          const setUp = battle.events[cursor] && battle.events[cursor][0] === "-prepare" && battle.events[cursor][1] === a;
          const aim = (aims && aims[0]) || opposite(pos);
          return async () => { await message(text); if (setUp) await flyUp(pos); else await flyAttack(pos, battle.doubles ? aim : otherSide(side), lands); };
        }
        if (b === "Transform") return async () => { outOfSight(pos, false); await message(text); };
        // (Dig, Dive and the like: the first turn's animation takes the user out of sight, and it stays
        // out of sight until it strikes; the strike's animation brings it back.)
        const charging = !!(battle.events[cursor] && battle.events[cursor][0] === "-prepare" && battle.events[cursor][1] === a);
        // (Sky Drop: the Pokémon it takes up, "-prepare"'s, is out of sight with it, and comes down with it.)
        const taken = b === "Sky Drop" ? posOf(charging ? battle.events[cursor][3] : ev[3]) : null;
        if (b === "Substitute" && lands) madeSub = pos;
        return async () => {
          await message(text);
          outOfSight(pos, false);
          if (taken && !charging) outOfSight(taken, false);
          if (b === "Magnitude" || !lands) return;
          if (charging) {
            await animateMove(pos, b, taken ? [taken] : aims, true);
            if (GOES_AWAY.has(b)) { outOfSight(pos, true); if (taken) outOfSight(taken, true); }
            return;
          }
          // (Behind a Substitute: it comes out for its move and goes back
          // behind the doll after, as in FireRed.)
          const behind = v.substitute && !subSwapped[pos];
          if (behind && await tableAnim("special", "SUBSTITUTE_TO_MON", pos)) { subSwapped[pos] = true; placeDoll(pos); }
          await animateMove(pos, b, aims);
          if (subSwapped[pos] && v.substitute) {
            await tableAnim("special", "MON_TO_SUBSTITUTE", pos, { substitute: POSITIONS.map((p) => p !== pos && !!(view[p] && view[p].substitute && !subSwapped[p])) });
            subSwapped[pos] = false;
            placeDoll(pos);
          }
        };
      }
      case "-magnitude": {
        const lands = moveLands(), aims = lastAims;
        return async () => { await message("Magnitude " + b + "!"); if (lands) await animateMove(pos, "Magnitude", aims); };
      }
      case "-notarget": return "But there was no target…";
      case "-withdraw": return null;   // (the switch that follows calls it back)
      case "-trainerout":   // [side, trainer, slot]: a tag team's trainer with no one left
        return b + " is out of\nusable Pokémon!";
      case "rotation-reserve": {
        const info=/^(.*?), L(\d+)/.exec(b)||[],hp=parseHp(c)||{},set=setOf(side,+ev[5]);
        view[pos]={name:nameOf(a),species:info[1]||nameOf(a),level:info[2]||'?',hp:hp.hp,maxhp:hp.maxhp,status:hp.status||'',fainted:false,teamIndex:+ev[5],form:set.form||'',shiny:!!set.shiny};
        renderSide(pos);return null;
      }
      case "swap": {   // Ally Switch: [old identity, new slot]; both come one after the other
        if(battle.triples||battle.rotation){const other=posAt(side,+b),mine=posOf(a),old=view[mine];view[mine]=view[other]||{species:null};view[other]=old;for(const k of [mine,other]){hb[k].key=null;hb[k].layer=null;renderSide(k);}return fill(c==="[from] shift"?"{who} moved to the center!":c==="[from] rotation"?"{who} rotated to the front!":"{who} switched places with its ally!",a);}
        if (+b !== 1) return null;
        const other = posAt(side, 1), mine = posAt(side, 0);
        const t = view[mine];
        view[mine] = view[other]; view[other] = t;
        for (const k of [mine, other]) { hb[k].key = null; hb[k].layer = null; renderSide(k); }
        return fill("{who} and " + label(side, (view[mine] && view[mine].name) || "its ally") + " switched places!", a);
      }
      case "-damage": {
        const changed = setHp(a, b);
        // (A horde: a spread move's hits all go down together, as in X and Y:
        // each of its other targets' first hit, before the next move or turn,
        // starts now; each still says its own notes and faints in turn.)
        if (!c && battle.horde && lastAims && lastAims.length > 1) {
          const seen = new Set([posOf(a)]);
          for (let k = cursor; k < battle.events.length; k++) {
            const e = battle.events[k];
            if (/^(move|turn|cant|switch|drag)$/.test(e[0])) break;
            const at = e[0] === "-damage" && !e[3] ? posOf(e[1]) : null;
            if (at && lastAims.includes(at) && !seen.has(at)) { seen.add(at); setHp(e[1], e[2]); }
          }
        }
        if (!c) {
          // A move's hit: its sound by how effective it was, the HP going down,
          // then "A critical hit!" / "It's super effective!".
          const notes = hitNotes, sound = hitSound || "se_effective", held = heldAfterHit;
          hitNotes = []; hitSound = null; heldAfterHit = [];
          return async () => {
            if (changed) { sfx(sound); await hbSettled(); }
            for (const n of notes) await message(n);
            for (const h of held) await playOut(applyEvent(h));
          };
        }
        const msg = fill(lookup(DAMAGE_FROM, effectId(c), "{who} was hurt by " + effectName(c) + "!"), a);
        // FireRed's animation first: the status's, the trapping move's, or
        // Leech Seed's drain (the seeds' owner draws it in).
        const id = effectId(c), BA = window.BattleAnim;
        const anim = STATUS_ANIM[id] && id !== "confusion" ? () => statusAnim(pos, id)
          : TRAP_MOVES.has(id) && BA ? () => tableAnim("general", "TURN_TRAP", pos, { arg: BA.moveId(effectName(c)) })
          : id === "leechseed" && /^\[of\] /.test(ev[4] || "") && view[posOf(ev[4].slice(5))] && view[posOf(ev[4].slice(5))].species
            ? () => { const src = posOf(ev[4].slice(5)), at = (p) => (battle.horde ? hordeAnimSlots(pos, src) : POSITIONS).indexOf(p);
              return tableAnim("general", "LEECH_SEED_DRAIN", pos, { targetPos: src, arg: at(src) | (at(pos) << 8) }); }
          : null;
        return async () => { if (anim) await anim(); if (changed) await hbSettled(); if (msg) await message(msg); };
      }
      case "-heal": {
        const changed = setHp(a, b);
        let tpl = c ? lookup(HEAL_FROM, effectId(c), "{who} restored HP using its " + effectName(c) + "!") : HEAL_FROM.heal;
        // (A double battle's drain: the one the move hit.)
        const hit = battle.doubles && effectId(c) === "drain" && lastAims && view[lastAims[0]];
        if (hit && tpl) tpl = tpl.replace("{foe}", capitalize(label(sideOf(lastAims[0]), hit.name)));
        const msg = fill(tpl, a);
        const healAnim = { ingrain: "INGRAIN_HEAL", aquaring: "AQUA_RING_HEAL", wish: "WISH_HEAL" }[effectId(c)];
        return async () => { if (healAnim) await tableAnim("general", healAnim, pos); if (changed) await hbSettled(); if (msg) await message(msg); };
      }
      // Revival Blessing: [ident, name]
      case "-revive": return capitalize(label(side, b)) + " was revived and is ready to fight again!";
      case "-sethp": // Pain Split: [user, userHp, target, targetHp]
        setHp(a, b);
        setHp(c, ev[4]);
        return async () => { await hbSettled(); await message("The battlers shared their pain!"); };
      case "faint":
        // (A Tera Raid's Pokémon beaten stays where it is, worn out, to be caught.)
        if (config.raid && side === "p2") {
          if (config.victoryMusic && window.GameAudio) window.GameAudio.music(config.victoryMusic);
          v.hp = 0;
          el.sides[pos].info.classList.add("hidden");
          return "The Tera Raid Pokémon\n" + nameOf(a) + " is worn out!";
        }
        cry(pos, { faint: true });
        setTimeout(() => sfx("se_faint"), 300);
        // The foe's last Pokémon down: the victory theme (over the Exp. messages).
        if (side === "p2" && config.victoryMusic && window.GameAudio && battle.sides.p2.pokemon.every((m) => m.fainted)) {
          window.GameAudio.music(config.victoryMusic);
        }
        v.fainted = true;
        v.hp = 0;
        v.substitute = false;
        renderSide(pos);
        return fill("{who} fainted!", a);
      case "-miss": return fill("{who}'s attack missed!", a);
      case "-crit": hitNotes.push("A critical hit!"); return null;
      case "-supereffective": hitNotes.push("It's super effective!"); hitSound = "se_super_effective"; return null;
      case "-resisted": hitNotes.push("It's not very effective..."); hitSound = "se_not_effective"; return null;
      case "-immune":
        if (/^\[from\] ability: /.test(b || "")) return fill("{who}'s " + effectName(b) + " made the move fail!", a);
        return fill("It doesn't affect {whom}...", a);
      case "-fail": return "But it failed!";
      case "-hitcount": return "Hit " + b + " time" + (b > 1 ? "s" : "") + "!";
      case "-status":
        v.status = b;
        renderSide(pos);
        // (From another Pokémon's Ability, Effect Spore's: "… has been
        // poisoned due to the opposing …'s Effect Spore!")
        {
          let text;
          if (c === "[silent]") text = null;   // (a nap from disobeying: "began to nap!" said already)
          else if (/^\[from\] ability: /.test(c || "") && ev[4]) {
            const owner = fill("{whom}", ev[4]), ability = String(c).replace(/^\[from\] ability: /, "");
            text = fill("{who} has been " + (STATUS_DONE[b] || "afflicted") + " due to\n" + owner + "'s " + ability + "!", a);
          } else text = fill(lookup(STATUS_START, b, "{who} was afflicted by " + b + "!"), a);
          return async () => { await statusAnim(pos, b); if (text) await message(text); };
        }
      case "-curestatus":
        v.status = "";
        renderSide(pos);
        return fill(lookup(STATUS_CURE, b, "{who} was cured!"), a);
      case "-statlimit": return fill("{who}'s " + (STAT_NAMES[b] || b) + " can't go any " + c + "!", a);
      case "-boost":
      case "-unboost": {
        const stat = STAT_NAMES[b] || b;
        const big = (+c || 1) > 1;
        const text = type === "-boost" ? fill("{who}'s " + stat + (big ? " rose sharply!" : " rose!"), a)
          : fill("{who}'s " + stat + (big ? " harshly fell!" : " fell!"), a);
        return async () => { await statAnim(pos, type === "-boost", b, +c || 0); await message(text); };
      }
      case "-setboost": return fill("{who} cut its own HP and maximized its " + (STAT_NAMES[b] || b) + "!", a);
      case "-clearallboost": return "All stat changes were eliminated!";
      case "-clearboost": return fill("{who}'s stat changes were removed!", a);
      // Over the level cap (FireRed's disobedience): "won't obey", or ignoring
      // orders (another move follows), loafing, a nap, or hurting itself.
      // Colosseum's Hyper Mode and CALL (fight_common's words: #30468-#30494).
      case "-hyper": {
        const who = (s) => fill(s, a);
        if (b === "start") return who("{who}'s emotions rose to\na fever pitch!\nIt entered HYPER MODE!");
        if (b === "end") return who("{who} came to its senses\nfrom the trainer's call!");
        if (b === "calm") return who("{who} came to its senses.");
        if (b === "selfish") return who("{who} selfishly used\n" + c + " without orders!");
        const trainer = battle.sides.p1.name;
        return who({ in: "{who} is in HYPER MODE!", self: "{who} is in HYPER MODE!\nIt attacked itself!", confused: "{who} is in HYPER MODE!\nIt's too confused to do anything!",
          foetrainer: "{who} ignored orders and\nattacked the opposing trainer!", trainer: "Unbelievable!\n{who} ignored orders and\nattacked " + trainer + "!",
          ignore: "It's no good!\nIt's ignoring orders!", notlisten: "It's no good!\nIt's not listening!",
          ball: "{who} tried to return to its\nBALL without permission!\nBut it doesn't know how!",
          item: "{who} tried to use its item\nwithout permission!\nBut it didn't know how!", noitem: "{who} tried to use its item\nwithout permission!\nBut it's not holding anything!" }[b] || "{who} is in HYPER MODE!");
      }
      // Pokémon XD's Reverse Mode (its fight_common's words: #20450, #20451, #20489).
      case "-reverse":
        if (b === "start") return fill("{who}'s emotions rose to\na fever pitch!\nIt entered REVERSE MODE!", a);
        if (b === "hurt") return fill("The REVERSE MODE attack hurts\n{who}!", a);
        return fill("{who} is in REVERSE MODE!", a);
      case "-call":
        if (b === "deaf") return fill("{who} failed to hear!", a);
        if (b === "eager") return fill("{who} eagerly responded to\nthe call!", a);
        return fill(battle.sides.p1.name + " called {who}!", a);
      case "-disobey":
        return fill({ ignored: "{who} ignored orders!", nap: "{who} began to nap!", hurt: "{who} won't obey!", loaf: "{who} is loafing around!",
          turnaway: "{who} turned away!", notice: "{who} pretended not to notice!" }[b] || "{who} won't obey!", a);
      case "cant": {
        const id = effectId(b), text = fill(lookup(CANT, id, "{who} can't move!"), a);
        if (!STATUS_ANIM[id]) return text;
        return async () => { await statusAnim(pos, id); if (text) await message(text); };
      }
      case "-start": {
        const id = effectId(b);
        const perish = /^perish(\d)$/.exec(id);
        if (perish) return fill("{who}'s perish count fell to " + perish[1] + ".", a);
        const stock = /^stockpile(\d)$/.exec(id);
        if (stock) return fill("{who} stockpiled " + stock[1] + "!", a);
        if (id === "disable" && c) return fill("{who}'s " + c + " was disabled!", a);
        // (A Ghost's Curse names who laid it: "Gengar cut its own HP and laid a curse on the wild Snorlax!")
        if (id === "curse" && c && /^p\d/.test(c)) return fill("{who}", c) + " cut its own HP and laid a curse on " + fill("{whom}", a) + "!";
        const text = fill(lookup(VOLATILE_START, id, null), a);
        if (id === "substitute") {
          // The doll: dropped in by the move's own animation (or, after Shed
          // Tail's switch, appearing now), then the Pokémon stands behind it.
          const appear = madeSub !== pos;
          madeSub = null;
          return async () => {
            if (appear) await tableAnim("general", "SUBSTITUTE_APPEAR", pos);
            v.substitute = true;
            subSwapped[pos] = false;
            renderSide(pos);
            if (text) await message(text);
          };
        }
        if (STATUS_ANIM[id]) return async () => { await statusAnim(pos, id); if (text) await message(text); };
        if (id === "focuspunch") return async () => { await tableAnim("general", "FOCUS_PUNCH_SETUP", pos); if (text) await message(text); };
        return text;
      }
      case "-end": {
        if (effectId(b) === "commander" && view[pos]) { view[pos].commanding = false; renderSide(pos); return null; }
        const text = fill(lookup(VOLATILE_END, effectId(b), null), a);
        if (effectId(b) === "substitute" && v.substitute) {
          // The doll fades and the Pokémon slides back in (SubstituteFade).
          return async () => {
            await tableAnim("general", "SUBSTITUTE_FADE", pos);
            v.substitute = false;
            subSwapped[pos] = false;
            renderSide(pos);
            if (text) await message(text);
          };
        }
        return text;
      }
      case "-activate":
        if (effectId(b) === "gravity") {
          outOfSight(pos, false);
          return nameOf(a) + " was pulled down by gravity!";
        }
        if (effectId(b) === "naturepower") return "Nature Power turned into " + c + "!";
        // (Commander: Tatsugiri disappears into Dondozo's mouth.)
        if (effectId(b) === "commander" && view[pos]) {
          const msg = fill(ACTIVATE.commander, a);
          return async () => { await message(msg); view[pos].commanding = true; renderSide(pos); };
        }
        {
          const id = effectId(b), text = fill(lookup(ACTIVATE, id, "{who}'s " + effectName(b) + " activated!"), a);
          if (id === "confusion") return async () => { await statusAnim(pos, "confusion"); if (text) await message(text); };
          if (id === "endure") return async () => { await tableAnim("general", "HANGED_ON", pos); if (text) await message(text); };
          return text;
        }
      case "-prepare": return fill(lookup(PREPARE, effectId(b), "{who} is getting ready to use " + b + "!"), a);
      case "-singleturn": {
        const id = effectId(b);
        const setup = { focuspunch: ["FOCUS_PUNCH_SETUP", "{who} is tightening its focus!"], beakblast: ["BEAK_BLAST_SETUP", "{who} started heating up its beak!"],
          shelltrap: ["SHELL_TRAP_SETUP", "{who} set a shell trap!"] }[id];
        if (!setup) return null;
        const text = fill(setup[1], a);
        return async () => { await tableAnim("general", setup[0], pos); await message(text); };
      }
      // (Gen 7: a forme an Ability brought about, Burn Up, Core Enforcer.)
      case "-text": case "-formechange": return fill(b, a);
      // The Battle Arena's referee (engine/battle.js arenaJudge): [what, yours, theirs, ...].
      case "-arena": {
        const mine = nameOf(b), theirs = nameOf(c);
        if (a === "commence") return "REFEREE: " + mine + " VS " + theirs + "!\nCommence battling!";
        if (a === "judge") { const d = JSON.parse(ev[4]); return async () => { await arenaJudgment(mine, theirs, d); }; }
        if (a === "decision") return mine + (ev[4] === "won" ? " defeated the opponent\n" : ev[4] === "lost" ? " lost to the opponent\n" : " tied the opponent\n") + theirs + " in a REFEREE's decision!";
        return null;
      }
      case "-endability": return fill("{who}'s Ability was suppressed!", a);
      case "-ability": return fill(lookup(ABILITY, effectId(b), "{who}'s " + b + "!"), a);
      case "-mega": {
        // pokeemerald-expansion's BattleScript_MegaEvolution: "…'s Charizardite X
        // is reacting to …'s Mega Ring!", its animation (the picture changes
        // in the white), then "… has Mega Evolved into Mega Charizard X!" (the
        // Mega Evolution its stone names).
        const into = /into (Mega [^.]+)\./.exec(((window.ITEMS || {})[c] || {}).effect || "");
        const change = battle.events.slice(cursor).find((e) => e[0] === "detailschange" && e[1] === a);
        const trainer = v.trainer || battle.sides[side].name;
        // (Rayquaza's, with no stone: Omega Ruby and Alpha Sapphire's words for it.)
        const ray = change && change[2] === "Rayquaza-Mega";
        return async () => {
          if (battle.wild && side === "p2") await message(fill("{who} is Mega Evolving!", a));
          else await message(ray ? fill(trainer + "'s fervent wish has\nreached {who}!", a) : fill("{who}'s " + ballName(c) + " is reacting to " + trainer + "'s Mega Ring!", a));
          await megaEvolution(pos, change && change[2]);
          await message(fill("{who} has Mega Evolved into " + (into ? into[1] : "Mega " + b) + "!", a));
        };
      }
      // Ultra Burst (Ultra Sun and Moon): the light, the change, its true power.
      case "-burst": {
        const change = battle.events.slice(cursor).find((e) => e[0] === "detailschange" && e[1] === a);
        return async () => {
          await message(fill("Bright light is about to burst out of {who}!", a));
          await megaEvolution(pos, change && change[2]);
          await message(fill("{who} regained its true power through Ultra Burst!", a));
        };
      }
      // Terastallizing (Scarlet and Violet): pokeemerald-expansion's
      // STRINGID_PKMNTERASTALLIZEDINTO after its animation; Ogerpon and
      // Terapagos change form as they do.
      case "-terastallize": {
        const change = battle.events.slice(cursor).find((e) => e[0] === "detailschange" && e[1] === a);
        teraShown[side + ":" + v.teamIndex] = b;
        return async () => {
          v.tera = b;
          await terastalAnim(pos, change && change[2]);
          await message(fill("{who} terastallized into the " + b + " type!", a));
        };
      }
      // pokeemerald-expansion: gBattleAnimGeneral_DynamaxGrowth
      // (B_ANIM_DYNAMAX_GROWTH in its general animation table).
      // Use the imported GBA animation script/tiles/palette/sound renderer
      // rather than substituting a generic Mega Evolution effect.
      case "-dynamax": {
        const verb = b === "Gmax" ? "Gigantamaxed" : b === "Eternamax" ? "Eternamaxed" : "Dynamaxed";
        return async () => {
          const sprite = el.sides[pos].sprite;
          // Prime the distinct G-Max sprite in the browser cache before the
          // expansion animation finishes. The following detailschange event
          // swaps the actual image without a base-form flash.
          const change = battle.events.slice(cursor).find(e => e[0] === "detailschange" && e[1] === a);
          const species = change && change[2];
          if (species && /-Gmax$/.test(species)) {
            const art = new Image();
            art.src = window.Screen.spriteUrl(species, "", side === "p1", !!v.shiny);
            if (art.decode) art.decode().catch(() => {});
          }
          await message(fill("{who} " + verb + "!", a));
          // The script handles the expansion's growth visuals while the
          // CSS class maintains the enlarged, red-lit battle sprite afterward.
          const played = await tableAnim("general", "DYNAMAX_GROWTH", pos);
          if (played === false && sceneOn()) {
            // Old exports can omit this general script: retain readable
            // growth motion without breaking the battle in that case.
            await sprite.animate([
              { transform: "scale(1)", filter: "brightness(1)" },
              { transform: "scale(1.18)", filter: "brightness(1.5) sepia(1) saturate(5) hue-rotate(310deg)" },
              { transform: "scale(1)", filter: "brightness(1)" }
            ], { duration: 500, easing: "ease-out" }).finished;
          }
          sprite.classList.add("dynamax");
        };
      }
      case "-dynamaxhp": setHp(a, b); return null;
      case "-dynamaxend":
        return async () => {
          const sprite = el.sides[pos].sprite;
          if (sceneOn() && sprite.classList.contains("dynamax")) {
            await sprite.animate([
              { transform: "scale(1)", opacity: 1 },
              { transform: "scale(0.86)", opacity: 0.75 },
              { transform: "scale(1)", opacity: 1 }
            ], { duration: 300, easing: "ease-in-out" }).finished;
          }
          sprite.classList.remove("dynamax", "gigantamax");
          setHp(a, b);
          await message(fill("{who} returned to its normal size!", a));
        };
      // Z-Moves (Sun and Moon).
      case "-zpower": return fill("{who} surrounded itself with its Z-Power!", a);
      case "-zbroken": return fill("{who} couldn't fully protect itself and got hurt!", a);
      case "-clearnegativeboost": return fill("{who} returned its decreased stats to normal using its Z-Power!", a);
      // Transform (and Imposter): the mosaic, the target's picture, then the words.
      case "-transform": {
        const t = view[posOf(b)] || {}, text = fill("{who} transformed into " + nameOf(b) + "!", a);
        return async () => {
          const BA = window.BattleAnim, tpos = posOf(b);
          const swap = () => { v.species = t.species; v.form = t.form || ""; renderSide(pos); };
          if (sceneOn() && BA && BA.has("Transform") && t.species && view[tpos]) {
            // pokeemerald-expansion's: the mosaic over the picture, which
            // changes (loaded first) at its coarsest, then back to clear.
            // (Behind a Substitute: out from behind the doll first, and back after.)
            const pre = new Image();
            pre.src = window.Screen.spriteUrl(t.species, t.form || "", sideOf(pos) === "p1", !!v.shiny);
            await pre.decode().catch(() => {});
            if (v.substitute && !subSwapped[pos] && await tableAnim("special", "SUBSTITUTE_TO_MON", pos)) { subSwapped[pos] = true; placeDoll(pos); }
            await playAnim(Object.assign(animOpts(pos, tpos), { move: "Transform", transform: swap }));
            swap();
            if (subSwapped[pos] && v.substitute) { await tableAnim("special", "MON_TO_SUBSTITUTE", pos); subSwapped[pos] = false; placeDoll(pos); }
          } else await transformAnim(pos, async () => { swap(); await spriteReady(el.sides[pos].sprite); });
          await message(text);
        };
      }
      case "-item": {
        // [ident, item, "[from] move: Thief" | "[from] ability: Pickpocket"..., "[of] ident"]
        v.item = b;
        const Bag = window.Bag, itemName = Bag && Bag.name && Bag.name(b) ? Bag.name(b) : String(b);
        const by = effectId(c || ""), from = /^\[of\] /.test(ev[4] || "") ? posOf(ev[4].slice(5)) : null;
        const fromName = from && view[from] && view[from].species ? label(sideOf(from), view[from].name) : "its target";
        if (/^(thief|covet|pickpocket|magician)$/.test(by))
          return async () => {
            // (The item flies from its holder to the thief: ItemSteal.)
            if (from) await tableAnim("general", "ITEM_STEAL", pos, { targetPos: from, effectBattler: (battle.horde ? hordeAnimSlots(pos, from) : POSITIONS).indexOf(from), itemPicture: itemPicture(b) });
            await message(fill("{who} stole " + fromName + "'s\n" + itemName + "!", a));
          };
        if (/^(trick|switcheroo)$/.test(by)) return fill("{who} obtained one " + itemName + ".", a);
        return null;
      }
      case "-enditem": {
        v.item = null;
        const b = itemText(ev[2]);
        const by = effectId(c || ""), eaten = c === "[eat]" || ev[4] === "[eat]";
        if (/^(knockoff|corrosivegas)$/.test(by)) {
          // (Knocked off: the item flies away: ItemKnockoff.)
          const from = /^\[of\] /.test(ev[4] || "") ? posOf(ev[4].slice(5)) : null;
          const who = from && view[from] && view[from].species ? capitalize(label(sideOf(from), view[from].name)) : "It";
          const text = by === "knockoff" ? fill(who + " knocked off\n{who}'s " + b + "!", a) : fill("{who}'s " + b + " was corroded!", a);
          return async () => {
            if (by === "knockoff") await tableAnim("general", "ITEM_KNOCKOFF", from || pos, { targetPos: pos, itemPicture: itemPicture(b) });
            await message(text);
          };
        }
        const text = fill("{who} used its " + b + "!", a);
        const anim = /^focus ?sash$/i.test(b) ? "HANGED_ON" : eaten ? "HELD_ITEM_BERRY" : /herb$/i.test(b) ? "HELD_ITEM_EFFECT" : null;
        if (!anim) return text;
        return async () => { await tableAnim("general", anim, pos); await message(text); };
      }
      case "-weather": {
        if (a === "none") return "The weather cleared up.";
        const upkeep = b === "[upkeep]";
        const text = upkeep ? WEATHER_UPKEEP[a] || null : WEATHER_START[a] || "The weather became " + a + "!";
        // (The weather going on each turn, and brought by an Ability: its
        // animation; a move's comes with the move.)
        const byAbility = /^\[from\] ability: /.test(b || "");
        if (!WEATHER_ANIM[a] || !(upkeep || byAbility)) return text;
        const who = POSITIONS.find((p) => view[p] && view[p].species && !view[p].fainted) || "p1";
        return async () => { await tableAnim("general", WEATHER_ANIM[a], who); if (text) await message(text); };
      }
      case "-sidestart": {
        const text = fill(lookup(SIDE_START, effectId(b), b + " now protects {team}!"), a);
        if (effectId(b) !== "tailwind") return text;
        const who = POSITIONS.find((p) => sideOf(p) === side && view[p] && view[p].species && !view[p].fainted);
        return async () => { if (who) await tableAnim("general", "TAILWIND", who); if (text) await message(text); };
      }
      case "-sideend": return fill("{Team}'s " + effectName(b) + " wore off!", a);
      case "-fieldstart": {
        const text = lookup(FIELD_START, effectId(a), effectName(a) + " took effect!");
        const room = { trickroom: "TRICK_ROOM", wonderroom: "WONDER_ROOM", magicroom: "MAGIC_ROOM" }[effectId(a)];
        if (!room) return text;
        const who = POSITIONS.find((p) => view[p] && view[p].species && !view[p].fainted) || "p1";
        return async () => { await tableAnim("general", room, who); if (text) await message(text); };
      }
      case "-fieldend": return lookup(FIELD_END, effectId(a), effectName(a) + " wore off.");
      case "-fieldactivate": return effectId(a) === "perishsong" ? VOLATILE_START.perishsong : null;

      // ----- Progression -----
      case "-exp":   // [ident, amount, teamIndex, progress, "share"?]
        // "… gained … Exp. Points!", then the bar fills (SE_EXP while it does).
        return async () => {
          // The Exp. Share's half goes by quietly after one message, as in Gen 6.
          if (ev[5] !== "share") await message(teamName(c) + " gained " + b + " Exp. Points!");
          setExp(c, ev[4]);
          const k = fieldPos(c);
          if (ev[5] !== "share" && k && hb[k].exp !== hb[k].expTo) { sfx("se_exp"); await hbSettled(); }
        };
      case "-expcap":   // [ident, cap, teamIndex] (this game's level caps: at the cap, no Exp. Points, and nothing said)
        return null;
      case "-expshare":
        return "The rest of your team gained Exp. Points thanks to the Exp. Share!";
      case "-levelup":   // [ident, level, hp, teamIndex, progress]
        // The full bar: the box's frame flashes (SE_EXP_MAX), the box shows the
        // new level and HP and an empty bar; "… grew to Lv. …!", then the
        // bar fills with what's left.
        return async () => {
          const k = fieldPos(ev[4]), onField = !!k, box = k ? hb[k] : null;
          if (onField) { sfx("se_exp_max"); box.flash = 0; await hbSettled(); }
          setExp(ev[4], 0, b, c);
          if (onField) { box.hp = box.hpTo; box.exp = box.expTo = 0; box.expDelay = 0; }
          const jingle = window.GameAudio ? window.GameAudio.fanfare("mus_level_up") : null;
          await message(teamName(ev[4]) + " grew to Lv. " + b + "!");
          await jingle;
          setExp(ev[4], ev[5], b, c);
          if (onField && box.exp !== box.expTo) { sfx("se_exp"); await hbSettled(); }
        };
      case "-learnmove":   // [ident, move, teamIndex]
        return teamName(c) + " learned " + b + "!";
      case "-trylearn":    // [ident, move, teamIndex]
        // FireRed's (BattleScript_TryLearnMoveLoop): "Delete a move to make
        // room for …?", the Summary screen to pick it (cfg.forgetMove), "Stop
        // learning …?" if not.
        return async () => {
          const mon = battle.sides.p1.pokemon[+c], name = teamName(c);
          await message(name + " is trying to\nlearn " + b + ".");
          await message("But, " + name + " can't learn\nmore than four moves.");
          for (;;) {
            say("Delete a move to make\nroom for " + b + "?");
            await window.Screen.printed();
            if (await window.GbaMenus.battleYesNo(overlay(), { frame: frame() })) {
              const moves = battle.ownMoves(mon).map((m) => m.name);
              const slot = config.forgetMove ? await config.forgetMove(+c, mon, b)
                : await window.Screen.learnMovePrompt(mon.name, moves, b);
              if (slot != null) {
                battle.replaceMove("p1", +c, slot, b);
                if (config.forgetMove) {
                  await message("1, 2, and… … … Poof!");
                  await message(name + " forgot\n" + moves[slot] + ".");
                  await message("And…");
                  await message(name + " learned\n" + b + "!");
                }
                return;
              }
            }
            say("Stop learning\n" + b + "?");
            await window.Screen.printed();
            if (await window.GbaMenus.battleYesNo(overlay(), { frame: frame() })) { await message(name + " did not learn\n" + b + "."); return; }
          }
        };

      // ----- Pokémon Tower's Ghost -----
      case "-ghostgetout": return "Ghost: Get out…… Get out……";
      case "-ghostdodge":   // [side, ball]
        return async () => {
          await message("You threw " + an(ballName(b)) + "!");
          if (!await ballThrow("p2", b, 0, false, 6)) sfx("se_ball_throw");
          await message("It dodged the thrown Ball!\nThis Pokémon can't be caught!");
        };

      // ----- Wild battles -----
      case "-ball":   // [side, ball, target, shakes, "caught"|"", (Safari Balls left)]
        return async () => {
          if (ev[6] != null) showSafariBox(+ev[6]);
          if (config.oldMan || config.wally) {
            await message((config.wally ? "Wally" : "The old man") + " used\n" + ballName(b) + "!");
          } else await message("You threw " + an(ballName(b)) + "!");
          if (config.oldMan || config.wally || battle.safari) await windUpThrow();
          // (At the foe it's thrown at: a snag in a double battle may be the second.)
          const aimed = posOf(c || "p2");
          if (await ballThrow(aimed, b, +ev[4], ev[5] === "caught")) {
            if (ev[5] !== "caught") await message(BREAK_FREE[+ev[4]] || BREAK_FREE[0]);
            return;
          }
          sfx("se_ball_throw");
          el.ball.src = "assets/sprites/items/ball/" + b.replace(/-ball$/, "") + ".png";
          el.ball.classList.remove("hidden", "shake", "caught");
          view[aimed].inBall = true;
          renderSide(aimed);
          // In it goes (FireRed: SE_BALL_TRADE), then the ball drops and bounces.
          setTimeout(() => sfx("se_ball_trade"), 150);
          setTimeout(() => sfx("se_ball_bounce_1"), 380);
          await pause(500);
          for (let i = 0; i < +ev[4]; i++) {
            el.ball.classList.remove("shake");
            void el.ball.offsetWidth;
            el.ball.classList.add("shake");
            sfx("se_ball");
            await pause(SHAKE_MS);
          }
          if (ev[5] === "caught") { el.ball.classList.add("caught"); return; }
          sfx("se_ball_trade");
          el.ball.classList.add("hidden");
          view[aimed].inBall = false;
          renderSide(aimed);
          await message(BREAK_FREE[+ev[4]] || BREAK_FREE[0]);
        };
      case "caught":   // FireRed's catch jingle, then the caught theme
        // (Snagged from its trainer: the jingle, and it's gone from the field; the battle goes on.)
        if (c === "snag" || c === "continue") return async () => {
          const jingle = window.GameAudio ? window.GameAudio.fanfare("mus_caught_intro") : null;
          await message("Gotcha! " + nameOf(a) + (c === "snag" ? " was snagged!" : " was caught!"));
          v.caught = true;
          await jingle;
          clearCapture();
          el.ball.classList.add("hidden");
          el.ball.classList.remove("caught", "shake");
          v.inBall = false; v.fainted = true; v.hp = 0; v.substitute = false;
          renderSide(pos);
          el.sides[pos].info.classList.add("hidden");
        };
        return async () => {
          const GA = window.GameAudio;
          await nextPaint();   // (the ball on screen before the music's started: starting it can hold things up a moment)
          if (GA) GA.music("mus_caught");
          const jingle = GA ? GA.fanfare("mus_caught_intro") : null;
          await message("Gotcha! " + nameOf(a) + " was caught!");
          await jingle;
        };

      // ----- Items -----
      case "-useitem":   // [side, item, target, teamIndex, hp, healed, cured, "confusion", "revive", pp]
        return async () => {
          const user = side === "p1" ? "You" : battle.sides.p2.name;
          const itemName = ballName(b);
          await message(user + " used " + (/^[AEIOU]/.test(itemName) ? "an " : "a ") + itemName + "!");
          const index = +ev[4];
          if ([side, side + "b"].some((k) => view[k] && view[k].species && view[k].teamIndex === index)) setHp(c, ev[5]);
          const name = battle.sides[side].pokemon[index].name;
          if (ev[9]) await message(name + " was revived!");
          if (+ev[6] > 0) await message(name + "'s HP was restored by " + ev[6] + " point" + (+ev[6] === 1 ? "" : "s") + ".");
          if (ev[7]) await message(fill(lookup(STATUS_CURE, ev[7], "{who} was cured!"), c));
          if (ev[8]) await message(fill("{who} snapped out of its confusion!", c));
          if (+ev[10] > 0) await message(name + "'s PP was restored.");
        };
      // ----- The Safari Zone (FireRed's battle_message.c) -----
      case "-safaribait":
        // (HGSS's: and how it takes it, src/battle's SafariThrowBait script.)
        return async () => {
          await message(battle.sides.p1.name + " threw some Bait\nat the " + nameOf(a) + "!");
          await safariThrow("bait");
          if (b) await message(nameOf(a) + (b === "busy" ? " is busy eating!" : " is eating!"));
        };
      // (HGSS's Mud, in the Rock's place: angry, or beside itself with anger.)
      case "-safarimud":
        return async () => {
          await message(battle.sides.p1.name + " threw Mud\nat the " + nameOf(a) + "!");
          await safariThrow("mud");
          flash("p2");
          await wait(300);
          await message(nameOf(a) + (b === "furious" ? " is beside itself\nwith anger!" : " is angry!"));
        };
      case "-safarirock":
        return async () => {
          await message(battle.sides.p1.name + " threw a Rock\nat the " + nameOf(a) + "!");
          await safariThrow("rock");
          flash("p2");
          await wait(300);
        };
      case "-safariwatch":
        return b === "angry" ? nameOf(a) + " is angry!" : b === "eating" ? nameOf(a) + " is eating!"
          : nameOf(a) + " is watching\ncarefully!";
      // (Emerald's Safari Zone: a Pokéblock thrown, and going near.)
      case "-safaripokeblock":
        return async () => {
          await message(battle.sides.p1.name + " threw a POKéBLOCK\nat the " + nameOf(a) + "!");
          await safariThrow("block");
          await message(nameOf(a) + (b === "enthralled" ? " is enthralled by\nthe " : b === "ignored" ? " completely ignored\nthe " : " is curious about\nthe ") + (c || "POKéBLOCK") + "!");
        };
      case "-safarinear": return b === "closer" ? battle.sides.p1.name + " crept closer to\n" + nameOf(a) + "!" : battle.sides.p1.name + " can't get any closer!";
      case "-safarifled":
        return async () => {
          sfx("se_flee");
          el.sides.p2.sprite.classList.add("hidden");
          el.sides.p2.info.classList.add("hidden");
          await message("Wild " + nameOf(a) + " fled!");
        };
      case "-safariout":
        return async () => {
          sfx("se_ding_dong");
          await message("Announcer: You're out of\nSafari Balls! Game over!");
        };
      case "-run": sfx("se_flee"); return sideOf(a) === "p2" ? "Wild " + nameOf(a) + " fled!" : "Got away safely!";
      case "-runfail": return sideOf(a) === "p2" ? "Wild " + nameOf(a) + " couldn’t escape!" : "You couldn't get away!";

      case "win":
        if (a !== battle.sides.p1.name) return null; // the game layer handles losing
        // (Two trainers: "You defeated … and …!")
        return battle.wild ? null : "You defeated " + (battle.sides.p2.trainers || [battle.sides.p2.name]).join(" and ") + "!";
      case "tie": return "The battle ended in a draw!";
      default: return null; // "turn" and anything purely internal
    }
  }

  async function playEvent(ev) {
    // (A critical hit or effectiveness with no hit after it, e.g. on a Substitute.)
    if (hitNotes.length && HELD_AFTER_HIT.has(ev[0])) { heldAfterHit.push(ev); return; }
    if (hitNotes.length && !["-damage", "-crit", "-supereffective", "-resisted"].includes(ev[0])) {
      const notes = hitNotes, held = heldAfterHit;
      hitNotes = []; hitSound = null; heldAfterHit = [];
      for (const n of notes) await message(n);
      for (const h of held) await playOut(applyEvent(h));
    }
    if (raidViews) await followRaidEvent(ev);
    await playOut(applyEvent(ev));
  }
  async function playOut(out) {
    if (typeof out === "string") await message(out);
    else if (typeof out === "function") await out();
    else if (out && out.pause) await wait(out.pause);
  }
  async function playNewEvents() {
    const events = battle.events;
    while (cursor < events.length) {
      if (playedEarly.has(cursor)) { cursor++; continue; }
      if (doublesOpening && events[cursor][0] === "switch") { await playDoublesOpening(); continue; }
      // As in FireRed, an opposing trainer sends out their Pokémon before you do.
      const ev = events[cursor];
      if (foeTrainerOut && ev[0] === "switch" && sideOf(ev[1]) === "p1") {
        const j = events.findIndex((e, k) => k > cursor && e[0] === "switch" && sideOf(e[1]) === "p2");
        if (j > 0) { playedEarly.add(j); await playEvent(events[j]); }
      }
      cursor++;
      await playEvent(ev);
    }
    if (raidViews) await focusRaid(raidPlayer);
  }

  // ---------- Menus ----------

  const escapeHtml = window.Screen.escapeHtml;

  // FireRed's party screen (ui/party-menu.js): A on a Pokémon opens SHIFT /
  // SUMMARY / CANCEL (cfg.summary shows its Summary screen as it is now in
  // battle). One that's fainted or already out says so; B goes back unless a
  // Pokémon has to be sent out.
  // FireRed's order on the party screen in battle (gBattlePartyCurrentOrder):
  // whoever's in battle comes first (in a double battle, both, by slot), and
  // the one sent in takes the place of the one it replaced. Team indexes, in
  // that order (your own Pokémon only, in a tag battle).
  let partyOrder = null;
  function battleOrder() {
    const side = battle.sides.p1;
    const mine = side.pokemon.map((m, i) => i).filter((i) => !side.tag || side.pokemon[i].owner === 0);
    if (!partyOrder || partyOrder.length !== mine.length) partyOrder = mine.slice();
    side.actives.forEach((m, k) => {
      const idx = m ? side.pokemon.indexOf(m) : -1, at = partyOrder.indexOf(idx);
      if (at < 0 || k >= partyOrder.length || at === k) return;
      [partyOrder[k], partyOrder[at]] = [partyOrder[at], partyOrder[k]];
    });
    return partyOrder;
  }

  // Revival Blessing: which of your fainted Pokémon comes back (the party
  // screen, only a fainted one can be picked; no backing out).
  async function chooseRevive(req) {
    const own = req.team.filter((p) => p.mine !== false);
    const team = battleOrder().map((i) => own.find((p) => p.index === i)).filter(Boolean)
      .concat(own.filter((p) => !battleOrder().includes(p.index)));
    const mons = team.map((p) => ({
      name: p.name, icon: window.Screen.iconUrl(p.species), level: p.level, gender: p.gender,
      hp: p.hp, maxhp: p.maxhp, status: p.status, item: !!p.item
    }));
    let cursor = Math.max(0, team.findIndex((p) => req.revives.includes(p.index)));
    for (;;) {
      say("");
      clearMenu();
      const frame = window.GameOptions ? window.GameOptions.get().frame : 0;
      const r = await window.PartyMenu.open({ mons, cursor, frame, canCancel: false, message: "Revive which Pokémon?",
        actions: () => [{ label: "Revive", value: "revive" }, { label: "Cancel", value: "cancel" }] });
      if (!r || r.action === "cancel") continue;
      cursor = r.cursor;
      const p = team[r.slot];
      if (!req.revives.includes(p.index)) { await message(p.name + " doesn't need reviving!"); continue; }
      window.PartyMenu.close();
      return { type: "revive", index: p.index };
    }
  }

  async function chooseSwitch(req, canCancel, taken) {
    // (A tag battle: only your own Pokémon; in battle order.)
    const own = req.team.filter((p) => p.mine !== false);
    const team = battleOrder().map((i) => own.find((p) => p.index === i)).filter(Boolean)
      .concat(own.filter((p) => !battleOrder().includes(p.index)));
    const mons = team.map((p) => ({
      name: p.name, icon: window.Screen.iconUrl(p.species), level: p.level, gender: p.gender,
      hp: p.hp, maxhp: p.maxhp, status: p.status, item: !!p.item
    }));
    let cursor = 0;
    for (;;) {
      say("");
      clearMenu();
      const frame = window.GameOptions ? window.GameOptions.get().frame : 0;
      const r = await window.PartyMenu.open({ mons, cursor, frame, canCancel,
        actions: () => [{ label: canCancel ? "Shift" : "Send Out", value: "shift" }]
          .concat(config.summary ? [{ label: "Summary", value: "summary" }] : [], [{ label: "Cancel", value: "cancel" }]) });
      if (!r) { window.PartyMenu.close(); return null; }
      cursor = r.cursor;
      const p = team[r.slot];
      if (r.action === "summary") {
        window.PartyMenu.close();
        await config.summary(p.index, battle.sides.p1.pokemon);
        continue;
      }
      if (p.fainted || p.hp <= 0) { await message(p.name + " has no energy left to battle!"); continue; }
      if (p.active) { await message(p.name + " is already in battle!"); continue; }
      // (A double battle: the one your other Pokémon is switching to.)
      if (taken && taken.includes(p.index)) { await message(p.name + " has already been\nselected."); continue; }
      if (!req.switches.includes(p.index)) { await message(p.name + " can't be switched in now!"); continue; }
      window.PartyMenu.close();
      return { type: "switch", index: p.index };
    }
  }

  const itemOption = (id, count) => ({
    html: '<span class="move-name">' + escapeHtml(window.Bag.name(id)) + "</span>" +
      '<span class="move-meta"><span>' + escapeHtml(window.Bag.pocket(id)) + "</span><span>×" + count + "</span></span>",
    value: id
  });
  const back = { label: "Back", value: null, className: "action", wide: true };

  // Bag in battle: balls (wild battles only) and anything usable in battle.
  // Returns a choice, or null to go back. The item leaves the bag once the
  // engine accepts the choice (see loop()).
  // BAG: FireRed's Bag screen (ui/bag-screen.js, cfg.bagPockets). Use is
  // there for what can be used right now; the pocket is remembered.
  let battlePocket = null;
  // (activeIndex: in a double battle, the team index of the Pokémon choosing,
  // for X items.)
  async function chooseBag(activeIndex) {
    const bag = config.bag || {};
    const usableHere = (id) => {
      if (!(bag[id] > 0)) return false;
      if (window.Bag.isBall(id)) return battle.wild || !!battle.snag;   // (or a trainer's, with the Snag Machine)
      const eff = window.ItemUse.effect(id);
      return !!eff && !eff.outOfBattle;
    };
    for (;;) {
      let item;
      if (config.bagPockets && window.BagScreen) {
        say("");
        clearMenu();
        const r = await window.BagScreen.open({
          // Browse every pocket, including items that cannot be used this turn.
          pockets: () => config.bagPockets().filter((p) => window.Bag.BATTLE_POCKETS.includes(p.name)),
          pocketName: battlePocket || "Items", female: !!config.bagFemale,
          frame: window.GameOptions ? window.GameOptions.get().frame : 0,
          actions: (it) => (usableHere(it.id) ? [{ label: "Use", value: "use" }] : [])
        });
        window.BagScreen.close();
        if (!r) return null;
        battlePocket = r.pocket;
        item = r.id;
      } else {
        const items = Object.keys(bag).filter(usableHere);
        if (!items.length) {
          await message("There's nothing in your bag you can use right now.");
          return null;
        }
        item = await ask("Which item will you use?", items.map((id) => itemOption(id, bag[id])).concat([back]));
        if (item == null) return null;
      }
      if (window.Bag.isBall(item)) return { type: "ball", ball: item };

      // (A tag battle: your own Pokémon, the first three.)
      const mons = battle.sides.p1.pokemon.filter((m) => !battle.sides.p1.tag || m.owner === 0);
      // An X item: on the Pokémon in battle.
      if (window.ItemUse.effect(item).boost) {
        const active = activeIndex != null ? activeIndex : mons.indexOf(battle.sides.p1.active);
        if (window.ItemUse.canUse(battle.itemView(mons[active]), item, { inBattle: true })) return { type: "item", item, target: active };
        await message("It won't have any effect.");
        continue;
      }
      // Which Pokémon: FireRed's party screen ("Use on which POKéMON?"), in battle order.
      const order = battleOrder().filter((i) => i < mons.length);
      let target = null;
      for (;;) {
        say("");
        clearMenu();
        const r = await window.PartyMenu.open({ message: "Use on which {PKMN}?", cursor: target != null ? order.indexOf(target) : 0,
          frame: window.GameOptions ? window.GameOptions.get().frame : 0,
          mons: order.map((i) => mons[i]).map((m) => ({ name: m.name, icon: window.Screen.iconUrl(m.species), level: m.level, gender: m.gender,
            hp: m.fainted ? 0 : m.hp, maxhp: m.maxhp, status: m.status, item: !!m.item })) });
        if (!r) { target = null; break; }
        target = order[r.slot];
        if (window.ItemUse.canUse(battle.itemView(mons[target]), item, { inBattle: true })) break;
        await message("It won't have any effect.");
      }
      window.PartyMenu.close();
      if (target == null) continue;

      let move;
      if (window.ItemUse.effect(item).oneMove) {
        // (FireRed's: "Restore which move?" in the text box and the moves in a
        // window at the right, as on the map: ShowMoveSelectWindow; B goes back.)
        say("Restore which move?");
        const own = battle.ownMoves(mons[target]);
        const v = await window.GbaMenus.multichoice(overlay(), { left: 29, top: 5, items: own.map((m) => m.name), frame: frame() });
        say("");
        if (v < 0) continue;
        if (own[v].pp >= own[v].maxpp) { await message("It won't have any effect."); continue; }
        move = v;
      }
      return { type: "item", item, target, move };
    }
  }

  function useUpItem(choice) {
    if (battle.safari) return;   // (Safari Balls aren't in the Bag)
    const bag = config.bag;
    const id = choice.type === "ball" ? choice.ball : choice.type === "item" ? choice.item : null;
    if (!bag || !id) return;
    bag[id]--;
    if (bag[id] <= 0) delete bag[id];
  }
  // (Back in the bag: a double battle's choice taken back.)
  function returnItem(choice) {
    if (battle.safari || !choice) return;
    const bag = config.bag;
    const id = choice.type === "ball" ? choice.ball : choice.type === "item" ? choice.item : null;
    if (!bag || !id) return;
    bag[id] = (bag[id] || 0) + 1;
  }

  // FireRed's battle menus (ui/gba-menus.js) in the bottom panel: FIGHT /
  // BAG / POKéMON / RUN, then the moves with their PP and type. The menu's
  // cursor stays where it was; the moves' starts on the move this Pokémon
  // used last (once it has used one). B goes back from the moves.
  let lastMove = {};   // Pokémon name -> index of the move it used last, this battle
  const overlay = () => document.getElementById("overlay");
  const frame = () => (window.GameOptions ? window.GameOptions.get().frame : 0);
  // The Safari Zone's menu (FireRed's gText_SafariZoneMenu): BALL / BAIT /
  // ROCK / RUN, "What will … throw?" (Johto's, HGSS's: MUD for ROCK).
  async function chooseSafariAction() {
    for (;;) {
      say("");
      clearMenu();
      // (Emerald's Safari Zone: BALL, POKéBLOCK, GO NEAR, RUN; one of the case's blocks is thrown, and the wild
      // Pokémon takes it by its nature: curious, enthralled, or it ignores it (ui/hoenn-pokeblock.js).)
      const hoenn = !!(config.safari && config.safari.hoenn),park=!!config.safari?.park;
      const a = await window.GbaMenus.battleAction(overlay(), { name: battle.sides.p1.name, cursor: safariCursor, frame: frame(),
        enabled:park?[true,false,false,true]:undefined,
        labels: hoenn ? ["BALL", "POKéBLOCK", "GO NEAR", "RUN"] : park?["BALL","","","RUN"]:["BALL", "BAIT", battle.safari.hgss ? "MUD" : "ROCK", "RUN"], prompt: ["What will " + battle.sides.p1.name, hoenn ? "do?" : "throw?"] });
      safariCursor = a.cursor;
      if(park)return{type:a.cursor===0?"ball":"run"};
      if (!hoenn) return { type: ["ball", "bait", "rock", "run"][a.cursor] };
      if (a.cursor === 1) {
        const list = config.safari.pokeblocks();
        if (!list.length) { await message("There are no POKéBLOCKS\nin the case!"); continue; }
        const i = await window.GbaMenus.multichoice(overlay(), { left: 12, top: 1, items: list.concat(["CANCEL"]), frame: frame() });
        if (i < 0 || i >= list.length) continue;
        const block = config.safari.usePokeblock(i), g = window.HoennPokeblock.gain(battle.sides.p2.active.nature, block);
        return { type: "pokeblock", liking: g > 0 ? 1 : g < 0 ? 2 : 0, name: list[i] };
      }
      return { type: ["ball", "pokeblock", "gonear", "run"][a.cursor] };
    }
  }
  let safariCursor = 0;
  // req: the singles request, or (a double battle) the slot's: { active,
  // switches, team, slot, doubles: { back, megaTaken, taken } }. Returns a
  // choice, or "back" (B on your second Pokémon: back to the first).
  async function chooseAction(req) {
    if (req.safari) return chooseSafariAction();
    let active = req.active, rotated = 0;const dbl = req.doubles, pos = dbl ? posAt("p1", req.slot) : "p1";
    // Locked into a move (Outrage, recharging): no menu, as in FireRed.
    if (active.forced && !(battle.rotation && active.rotations?.filter(m=>!m.fainted).length>1)) return { type: "move", move: 0 };
    // Each turn the ▶ starts on FIGHT; the moves' ▶ starts on the first move,
    // then on the one it used last.
    let actionCursor = 0;
    for (;;) {
      say("");
      clearMenu();
      // (Your box bobs while you choose: DoBounceEffect(BOUNCE_HEALTHBOX, 7, 1).)
      hb[pos].bounce = true; hb[pos].bounceIdx = 128;
      // (Colosseum's CALL, for one of your Shadow Pokémon: in a Trainer battle, where RUN does nothing, in its place.)
      const call = !!active.canCall && !battle.wild, shift = !!active.canShift && !battle.wild, rotate = !!battle.rotation && !battle.wild && req.active.rotations?.filter(m=>!m.fainted).length>1;
      const a = await window.GbaMenus.battleAction(overlay(), { name: active.name, cursor: actionCursor, frame: frame(), canBack: !!(dbl && dbl.back),
        labels: call ? ["FIGHT", "BAG", "POKéMON", "CALL"] : shift ? ["FIGHT", "BAG", "POKéMON", "SHIFT"] : rotate ? ["FIGHT", "BAG", "POKéMON", "ROTATE"] : undefined });
      hb[pos].bounce = false;
      actionCursor = a.cursor;
      if (a.action === "back") return "back";
      if (a.action === "run" && shift) return { type: "shift" };
      if(a.action==='run'&&rotate){const choices=req.active.rotations.filter(m=>!m.fainted);say('Choose who rotates to the front.');const picked=await GbaMenus.listMenu(overlay(),{left:8,top:1,width:21,frame:frame(),items:choices.map(m=>m.name+' · '+m.hp+'/'+m.maxhp).concat(['Cancel'])});if(picked&&picked.index>=0&&picked.index<choices.length){rotated=choices[picked.index].slot;active=battle.rotationRequest('p1',rotated).active;actionCursor=0;}continue;}

      if (a.action === "fight") {
        // (The Battle Palace: it picks its own move, by its nature.)
        if (config.palace) return battle.palaceChoice("p1", dbl ? req.slot : 0);
        if(active.forced)return{type:"move",move:0,rotate:rotated};
        if (active.struggle) { await message(active.name + " has no moves left!"); return { type: "move", move: "Struggle", rotate:rotated }; }
        const slots = () => active.moves.map((m) => ({ name: m.name, type: m.type, pp: m.pp, maxpp: m.maxpp, index: m.index, disabled: m.disabled,
          target: m.target, targets: m.targets }));
        let moves = slots();
        const last = lastMove[active.name];
        let at = Math.max(0, moves.findIndex((m) => m.index === last));
        // SELECT swaps two moves, in the battle and on the Pokémon.
        const mon = battle.rotation ? battle.sides.p1.rotationRoster[rotated] : battle.sides.p1.actives[dbl ? req.slot : 0];
        const swap = (a, b) => {
          battle.swapMoves("p1", a, b, dbl ? req.slot : rotated);
          active.moves = battle.getMoveSlots(mon);
          if (dbl) for (const m of active.moves) m.targets = battle.targetLocs(mon, m.target, window.MOVES[m.name]);
          if (lastMove[active.name] === a) lastMove[active.name] = b;
          else if (lastMove[active.name] === b) lastMove[active.name] = a;
          return (moves = slots());
        };
        // Mega Evolution (with the Mega Ring, a Mega Stone held, once a battle;
        // in a double battle, one of your two only). Or, START the same way:
        // Ultra Burst or a Z-Move (with the Z-Ring), or Dynamax (with the
        // Dynamax Band); a Z-Move or Dynamax shows the moves it makes.
        const toggled = () => { if (trigger) Object.assign(trigger, { on: mega.on, altOn: !!(mega.alt && mega.alt.on), focus: mega.focus || 0 }); };
        // In Galar, START should offer Dynamax before Mega Evolution or Z-Moves.
        // Both mechanics already exist in the battle engine, but the former
        // ordering hid Dynamax when a Pokémon held an eligible Mega Stone.
        const canMax = active.canDynamax && config.dynamaxBand && !(dbl && dbl.dynamaxTaken);
        const kind = config.galarDynamax && canMax ? "dynamax"
          : active.canMega && config.megaRing && !(dbl && dbl.megaTaken) ? "mega"
          : active.canUltraBurst && config.zRing ? "ultra"
          : active.zMoves && config.zRing && !(dbl && dbl.zTaken) ? "zmove"
          : canMax ? "dynamax"
          : active.canTera && config.teraOrb && !(dbl && dbl.teraTaken) ? "tera" : null;
        const shown = kind === "zmove" ? active.zMoves : kind === "dynamax" ? active.maxMoves : null;
        // (This game's own: Mega Evolve and Terastallize, the same turn if you like: two triggers.)
        // (And beside a Z-Move, Dynamax or Ultra Burst, so the Tera Orb is always on
        // offer, though only Mega Evolution goes with it in the same turn.)
        const alt = kind && kind !== "tera" && active.canTera && config.teraOrb && !(dbl && dbl.teraTaken) ? { kind: "tera", on: false } : null;
        // (Already Dynamaxed: its Max Moves, always.)
        const mega = kind ? { on: false, toggled, kind, alt, focus: 0, names: shown ? (m) => shown[m.index] || null : null }
          : active.dynamaxed && active.maxMoves ? { on: true, fixed: true, names: (m) => active.maxMoves[m.index] || null } : null;
        if (mega && !mega.fixed) showTrigger(pos, kind, alt && alt.kind);
        // (A double battle: the Pokémon a spread or field move will hit
        // flash, PreviewDeterminativeMoveTargets.)
        const onCursor = dbl ? (c) => previewTargets(pos, moves[c]) : null;
        for (;;) {
          const pick = await window.GbaMenus.battleMoves(overlay(), { moves, cursor: at, frame: frame(), swap, mega, onCursor, keep: !!dbl });
          previewTargets(null);
          if (pick) at = pick.cursor;
          if (!pick) break;
          const m = moves[pick.index];
          if (!m.pp) { overlay().classList.add("hidden"); await message("There's no PP left for\nthis move!"); continue; }
          if (m.disabled) {
            overlay().classList.add("hidden");
            const dis = mon.volatiles.disable;
            await message(dis && m.name.toLowerCase().replace(/[^a-z0-9]/g, "") === dis.moveId ? active.name + "'s " + m.name + " is disabled!" : m.name + " can't be used right now!");
            continue;
          }
          let target;
          if (dbl) {
            target = await chooseTarget(pos, m);
            overlay().classList.add("hidden");
            if (target === null) continue;   // B: back to the moves
          }
          lastMove[active.name] = m.index;
          if (mega && mega.on && mega.kind === "zmove" && !active.zMoves[m.index]) {
            overlay().classList.add("hidden");
            await message("That move can't become a Z-Move!");
            continue;
          }
          if (mega && mega.on && mega.alt && mega.alt.on && mega.kind !== "mega") {
            overlay().classList.add("hidden");
            await message("It can't Terastallize and do that\nin the same turn!");
            continue;
          }
          const choice = { type: "move", move: m.index };
          if (mega && mega.on && mega.kind) choice[mega.kind] = true;
          if (mega && mega.alt && mega.alt.on) choice[mega.alt.kind] = true;
          if (target !== undefined) choice.target = target;
          hideTrigger();
          if(battle.rotation)choice.rotate=rotated;return choice;
        }
        hideTrigger();
        continue;
      }
      if (a.action === "bag") {
        if (!config.bag) { await message("Items can't be used now."); continue; }
        const c = await chooseBag(dbl ? active.teamIndex : undefined);
        if (!c) continue;
        if (dbl && c.type === "ball") {
          if (dbl.ballTaken) { await message("Only one Poké Ball per turn!"); continue; }
          if (!active.canCatch) { await message("You can't catch this Pokémon."); continue; }
          if (active.ballTargets.length > 1) say("Which Pokémon will you catch?");
          c.target = await chooseTarget(pos, {targets:active.ballTargets});
          if (c.target == null) continue;
        }
        return c;
      }
      if (a.action === "pokemon") {
        if (!req.switches.length) { await message("There's no one else to switch in!"); continue; }
        const c = await chooseSwitch(req, true, dbl && dbl.taken); if (c) return c; continue;
      }
      if (a.action === "run" && call) return { type: "call" };
      if (a.action === "run") {
        if (!battle.wild) { await message("No! There's no running\nfrom a Trainer battle!"); continue; }
        if (!active.canRun) { await message("Can't escape!"); continue; }
        return { type: "run" };
      }
    }
  }

  // ---------- Aiming a move (a double battle) ----------
  //
  // FireRed's HandleInputChooseTarget: after a move that aims at one Pokémon,
  // the target's picture blinks (8 frames on, 8 off) and its box bobs;
  // left / up and right / down step round your left, your right, their right
  // and their left Pokémon (skipping any it can't aim at), A picks, B goes
  // back to the moves. The cursor starts on their left Pokémon (their right
  // if that one's gone), or on the user for a move that may aim at itself.
  // With only one Pokémon it could hit, it just goes.
  // Returns the engine's target location (1 / 2 foes, -1 / -2 yours),
  // undefined for a move that needs none, or null (B).
  const TARGET_ORDER = [-1, -2, 2, 1];
  const locPos = (userPos, loc) => posAt(loc > 0 ? otherSide(sideOf(userPos)) : sideOf(userPos), Math.abs(loc) - 1);
  async function chooseTarget(userPos, m) {
    const targets = m.targets || [];
    if (!targets.length) return undefined;
    if (targets.length === 1) return targets[0];
    const self = -(slotOf(userPos) + 1);
    let loc = targets.includes(self) && m.target === "adjacentAllyOrSelf" ? self : targets.includes(1) ? 1 : targets.includes(2) ? 2 : targets[0];
    // (A horde: the cursor goes down the panel's rows, a to e, and round.)
    const order = battle.horde ? [1, 2, 3, 4, 5] : battle.triples ? [1,2,3,-3,-2,-1] : TARGET_ORDER;
    let blink = null, blinking = null;
    const stop = () => {
      clearInterval(blink);
      if (blinking) blinking.style.visibility = "";
      blinking = null;
      for (const k of POSITIONS) hb[k].bounce = false;
      hordeTarget = null;
    };
    const show = () => {
      stop();
      const p = locPos(userPos, loc);
      hb[p].bounce = "target"; hb[p].bounceIdx = 128;
      if (battle.horde) hordeTarget = p;
      blinking = el.sides[p].sprite;
      let on = true;
      blink = setInterval(() => { on = !on; if (blinking) blinking.style.visibility = on ? "" : "hidden"; }, 8 * 1000 / 60);
    };
    show();
    const r = await window.GbaMenus.keys((k) => {
      if (k === "a") { window.GbaMenus.se(); return loc; }
      if (k === "b") { window.GbaMenus.se(); return null; }
      const step = k === "left" || k === "up" ? -1 : k === "right" || k === "down" ? 1 : 0;
      if (!step) return undefined;
      let i = order.indexOf(loc);
      for (let n = 0; n < order.length; n++) {
        i = (i + step + order.length) % order.length;
        if (targets.includes(order[i])) break;
      }
      if (order[i] !== loc) { loc = order[i]; window.GbaMenus.se(); show(); }
      return undefined;
    });
    stop();
    return r;
  }

  // The Pokémon a move will hit, flashing toward white while the move menu's
  // cursor is on it (PreviewDeterminativeMoveTargets: spread moves, moves on
  // your side or the whole field; none for a move you aim). null stops it.
  const FIELD_WIDE = /^(Haze|Sandstorm|Perish Song|Rain Dance|Sunny Day|Hail|Mud Sport|Water Sport)$/;
  // (BeginNormalPaletteFade(targets, 8, 8, 0, white): from 8/16 white back
  // to none, a step every 9 frames, over and over. SVG filters do the blend.)
  let previewTimer = 0, previewLevel = 8;
  {
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    for (let k = 1; k <= 8; k++) {
      const f = document.createElementNS(ns, "filter"), cm = document.createElementNS(ns, "feColorMatrix");
      f.id = "fade-white-" + k;
      f.setAttribute("color-interpolation-filters", "sRGB");
      const a = 1 - k / 16, b = k / 16;
      cm.setAttribute("type", "matrix");
      cm.setAttribute("values", [a, 0, 0, 0, b, 0, a, 0, 0, b, 0, 0, a, 0, b, 0, 0, 0, 1, 0].join(" "));
      f.appendChild(cm);
      svg.appendChild(f);
    }
    el.field.appendChild(svg);
  }
  function previewTick() {
    previewLevel = previewLevel <= 0 ? 8 : previewLevel - 1;
    for (const k of POSITIONS) {
      const sp = el.sides[k].sprite;
      sp.style.filter = sp.classList.contains("preview") && previewLevel ? "url(#fade-white-" + previewLevel + ")" : "";
    }
  }
  function previewTargets(userPos, m) {
    for (const k of POSITIONS) { el.sides[k].sprite.classList.remove("preview"); el.sides[k].sprite.style.filter = ""; }
    clearInterval(previewTimer); previewTimer = 0;
    if (!userPos || !m) return;
    const own = sideOf(userPos), foe = otherSide(own), ally = posAt(own, 1 - slotOf(userPos));
    let hit = [];
    switch (m.target) {
      case "allAdjacentFoes": case "foeSide": hit = battle.horde && own === "p1" ? Object.keys(HORDE_LAYOUT) : [foe, foe + "b"]; break;
      case "allAdjacent": hit = battle.horde && own === "p1" ? Object.keys(HORDE_LAYOUT) : [foe, foe + "b", ally]; break;
      case "allySide": case "allyTeam": case "allies": hit = [userPos, ally]; break;
      case "adjacentAlly": hit = [ally]; break;
      case "all": hit = POSITIONS.slice(); break;
      case "self": hit = FIELD_WIDE.test(m.name) ? POSITIONS.slice() : [userPos]; break;
      default: hit = [];
    }
    if(battle.triples){const mon=battle.sides[own].actives[slotOf(userPos)],data=MOVES[m.name]||m;if(["allAdjacentFoes","allAdjacent"].includes(m.target)){hit=battle.foesOf(mon).concat(m.target==="allAdjacent"?battle.alliesOf(mon,data):[]).filter(p=>battle.adjacent(mon,p,data)).map(p=>posAt(p.side.id,p.slot));}else if(["allySide","allyTeam","allies"].includes(m.target))hit=[0,1,2].map(i=>posAt(own,i));else if(m.target==="adjacentAlly")hit=battle.alliesOf(mon,data).map(p=>posAt(own,p.slot));}
    for (const k of hit) if (view[k] && view[k].species && !view[k].fainted) el.sides[k].sprite.classList.add("preview");
    if (hit.length) { previewLevel = 9; previewTick(); previewTimer = setInterval(previewTick, 9 * 1000 / 60); }
  }

  // ---------- Turn flow ----------

  // Engine bugs shouldn't freeze the screen: report them and end the battle.
  // (A recorded battle, Emerald's: every choice taken, in order, with the engine's seed; played
  // back by feeding them to a battle built the same way: run's cfg.record and cfg.replay.)
  let recording = null;
  const RECORD_KEYS = ["levelUpLearnsets", "p1", "p2", "format", "partnerTrainer", "foeTrainer2", "defeatText2", "ghost", "noCatch", "snag", "wild", "weather", "trickRoom", "levelCap", "arena", "palace",
    "trainer", "foeTrainer", "defeatText", "victoryMusic", "terrain", "friendshipPower", "expMultiplier", "catchContext", "movieRules"];
  function choose(side, choice) {
    try {
      const r = battle.choose(side, choice);
      if (r && r.ok && recording) recording.choices.push([side, JSON.parse(JSON.stringify(choice === undefined ? null : choice))]);
      return r;
    } catch (e) {
      console.error(e);
      return { ok: false, crashed: true };
    }
  }

  let raidAnnounced = -1;   // (the turn a Tera Raid's turns left were last told)
  async function loop() {
    for (;;) {
      await playNewEvents();
      if (battle.ended) return;
      if (battle.doubles) { const r = await doublesStep(); if (r === "crashed") return r; continue; }
      const p1 = battle.getRequest("p1");
      if(p1.phase === "move" && config.beforeChoice)await config.beforeChoice(battle);
      // (A Tera Raid's turn limit, this game's own: config.raidTurns.)
      if (config.raidTurns && p1.phase === "move" && raidAnnounced !== battle.turn) {
        raidAnnounced = battle.turn;
        // (battle.turn: the turn being chosen, from 1; less the turns lost to fainting, battle.raidPenalty.)
        const left = config.raidTurns - battle.turn + 1 - (battle.raidPenalty || 0);
        if (left <= 0) {
          await message("The Tera Raid Pokémon's power\ngrew too strong!");
          await message("You were blown out of the den!");
          battle.raidTimedOut = true;
          return;
        }
        if (battle.turn === 1) await message("You have " + left + " turns to win\nthe Tera Raid!");
        else if (left <= 3) await message(left === 1 ? "This is the last turn!" : left + " turns left!");
      }
      if (p1.phase === "move" || p1.phase === "switch" || p1.phase === "revive") {
        // (The Battle Arena: the next in order comes out, no choosing.)
        const choice = p1.phase === "move" ? await chooseAction(p1) : p1.phase === "revive" ? await chooseRevive(p1)
          : config.arena && p1.switches.length ? { type: "switch", index: p1.switches[0] } : await chooseSwitch(p1, false);
        const r = choose("p1", choice);
        if (r.crashed) return "crashed";
        if (!r.ok) await message(r.error);
        else useUpItem(choice);
        continue;
      }
      const p2 = battle.getRequest("p2");
      if (p2.phase === "move" || p2.phase === "switch" || p2.phase === "revive") {
        let choice;
        try { choice = config.opponent(battle); } catch (e) { console.error(e); return "crashed"; }
        // SHIFT (the Option screen's BATTLE STYLE): "… is about to use …. Will
        // … change Pokémon?", and a free switch first if so.
        if (p2.phase === "switch" && choice && choice.type === "switch" && battle.canShift("p1")
            && !(window.GameOptions && window.GameOptions.get().battleStyle === 1)) {
          const next = battle.sides.p2.pokemon[choice.index];
          await message(battle.sides.p2.name + " is\nabout to use " + next.name + ".");
          say("Will " + battle.sides.p1.name + " change\nPokémon?");
          await window.Screen.printed();
          if (await window.GbaMenus.battleYesNo(overlay(), { frame: frame() })) {
            const req = battle.getRequest("p1");
            req.switches = battle.sides.p1.pokemon.map((m, i) => (!m.fainted && m !== battle.sides.p1.active ? i : -1)).filter((i) => i >= 0);
            const c = await chooseSwitch(req, true);
            if (c && c.type === "switch") { battle.shift("p1", c.index); await playNewEvents(); }
          }
        }
        if (choose("p2", choice).crashed) return "crashed";
        continue;
      }
      await message("Something went wrong: neither side can act.");
      return "crashed";
    }
  }

  // One decision in a double battle: yours (both slots, or in a tag battle
  // your one), then your partner's, the opponent's and their partner's.
  async function doublesStep() {
    const p1 = battle.getRequest("p1");
    if (p1 && p1.phase === "revive") {
      const r = choose("p1", await chooseRevive(p1));
      return r.crashed ? "crashed" : null;
    }
    if (p1 && (p1.phase === "move" || p1.phase === "switch") && p1.open.length) {
      const choices = p1.phase === "move" ? await chooseDoublesMoves(p1) : await chooseDoublesSwitches(p1);
      const r = choose("p1", choices);
      if (r.crashed) return "crashed";
      if (!r.ok) { choices.forEach((c) => c && returnItem(c)); await message(r.error); }
      return null;
    }
    const ais = [["p1b", config.partnerAI], ["p2", config.opponent], ["p2b", config.opponent2]];
    for (const [id, ai] of ais) {
      const req = battle.getRequest(id);
      if (!req || !(req.phase === "revive" || ((req.phase === "move" || req.phase === "switch") && req.open.length))) continue;
      let choice;
      try { choice = ai ? ai(battle) : window.OpponentAI.choose(battle, id); } catch (e) { console.error(e); return "crashed"; }
      if (choose(id, choice).crashed) return "crashed";
      return null;
    }
    await message("Something went wrong: neither side can act.");
    return "crashed";
  }

  // "What will … do?" for each of your Pokémon in turn (FireRed's
  // HandleInputChooseAction): B on the second goes back to the first, unless
  // the first is using an item (B_ACTION_CANCEL_PARTNER). Items leave the bag
  // as they're chosen (and come back if the turn is refused).
  async function chooseDoublesMoves(req) {
    const slots = req.open.slice(), choices = [null, null];
    let k = 0;
    while (k < slots.length) {
      const slot = slots[k], a = req.actives[slot];
      const earlier = slots.slice(0, k).map((s) => choices[s]);
      const prev = k > 0 ? choices[slots[k - 1]] : null;
      const canBack = k > 0 && !req.actives[slots[k - 1]].forced && !(prev && prev.type === "item");
      const taken = earlier.filter((c) => c && c.type === "switch").map((c) => c.index);
      const sub = { active: a, slot, team: req.team, switches: (a.switches || []).filter((i) => !taken.includes(i)),
        doubles: { back: canBack, ballTaken: earlier.some(c => c?.type === "ball"), megaTaken: earlier.some((c) => c && c.mega), zTaken: earlier.some((c) => c && c.zmove),
          dynamaxTaken: earlier.some((c) => c && c.dynamax), teraTaken: earlier.some((c) => c && c.tera), taken } };
      const c = await chooseAction(sub);
      if (c === "back") { k--; returnItem(choices[slots[k]]); choices[slots[k]] = null; continue; }
      if (c.type === "run") {
        // A second-slot Run cancels the first selection, including any
        // item already reserved from the bag.
        earlier.forEach(returnItem);
        choices.fill(null);
        choices[slot] = c;
        return choices;
      }
      choices[slot] = c;
      useUpItem(c);
      k++;
    }
    return choices;
  }

  // A fainted slot's replacement each (FireRed: the party screen for each in
  // turn; one already picked can't be picked again).
  async function chooseDoublesSwitches(req) {
    const choices = [null, null], taken = [];
    for (const slot of req.open) {
      const c = await chooseSwitch({ team: req.team, switches: req.switches.filter((i) => !taken.includes(i)) }, false, taken);
      choices[slot] = c;
      taken.push(c.index);
    }
    return choices;
  }

  // ---------- Opening ----------
  //
  // As in FireRed: the two halves of the background slide in, the foe's (with
  // the wild Pokémon, in shadow) from the left and yours (with your trainer,
  // seen from behind) from the right; the Pokémon lights
  // up and appears; then your trainer throws and slides away as your Pokémon
  // comes out.

  let releasePoint = null;
  let trainerOut = false, foeAnnounced = false, foeTrainerOut = false;
  let playedEarly = new Set();   // events played ahead of their turn (the foe's first send-out)
  let doublesOpening = false;    // a double battle's first send-outs still to come
  let hordeShown = new Set();    // (a horde's positions the opening has brought out: their send-outs are played)
  // The opposing trainer's picture, where their Pokémon will stand. (A
  // second trainer's, cfg.foeTrainer2, beside them: id "foe-trainer-2".)
  function foeTrainerEl(second) {
    const id = second ? "foe-trainer-2" : "foe-trainer";
    let t = document.getElementById(id);
    if (!t) {
      t = document.createElement("img");
      t.id = id;
      t.className = "foe-trainer hidden";
      t.alt = "";
      el.field.insertBefore(t, el.sides.p2b.sprite);
    }
    return t;
  }
  const foeTrainerEls = () => [foeTrainerEl()].concat(config && config.foeTrainer2 ? [foeTrainerEl(true)] : []);
  // Slides the foe's picture off to the right (before their first Pokémon) or
  // back in (when you've won).
  async function foeTrainerSlide(out) {
    for (const t of foeTrainerEls()) {
      if (!out) { t.classList.add("leaving"); t.classList.remove("hidden"); void t.offsetWidth; }
      t.classList.toggle("leaving", out);
    }
    await wait(400);
    if (out) for (const t of foeTrainerEls()) t.classList.add("hidden");
  }
  function frameTrainer(trainer,frame) {
    trainer.classList.toggle("close-up",!!frame);
    if (!frame) return;
    trainer.style.setProperty("--trainer-left",frame.left/2.4+"%");
    trainer.style.setProperty("--trainer-top",frame.top/1.12+"%");
    trainer.style.setProperty("--trainer-size",frame.size/2.4+"%");
    trainer.style.setProperty("--trainer-crop",(64-frame.crop)/64*100+"%");
  }
  function trainerEl(partner) {
    const id = partner ? "partner-back" : "trainer-back";
    let t = document.getElementById(id);
    if (!t) {
      t = document.createElement("div");
      t.id = id;
      t.className = "trainer-back hidden" + (partner ? " partner" : "");
      el.field.appendChild(t);
    }
    return t;
  }
  // Waits (briefly) for a sprite's picture to be ready to show.
  async function spriteReady(img) {
    for (let i = 0; i < 30 && img.style.visibility === "hidden"; i++) await wait(20);
  }

  // The battle background for cfg.terrain (FireRed's battle terrains: "grass",
  // "building", "plain", "cave", ...; see tools/build-battle-bgs.js).
  function setTerrain(terrain) {
    const url = "url(assets/battle/" + (terrain || "plain") + ".png)";
    for (const t of el.field.querySelectorAll(".terrain")) t.style.backgroundImage = url;
    // (The 32 lines over the battle scene: the backdrop's band of stripes, FireRed's top rows; tools/battle-bg-sky.js.)
    const sky = fieldSky();
    if (sky) sky.style.backgroundImage = "url(assets/battle/sky/" + (terrain || "plain") + ".png)";
  }
  const fieldSky = () => document.getElementById("field-sky");

  async function intro(cfg) {
    releasePoint = null;
    trainerOut = false; foeAnnounced = false; foeTrainerOut = false; foeHpAtSwitchIn = null; lastMove = {};
    foeHpAt = {}; lastAims = null;
    playedEarly = new Set();
    doublesOpening = !!battle.doubles && !battle.horde;
    hordeShown = new Set();
    setTerrain(cfg.terrain);
    const foeTrainer = foeTrainerEl(), foeTrainer2 = foeTrainerEl(true);
    for (const t of [foeTrainer, foeTrainer2]) { t.classList.add("hidden"); t.classList.remove("leaving"); }
    const trainer = trainerEl(), partner = trainerEl(true);
    frameTrainer(partner,null);
    // Each half moves by half the background (256 of its 512 pixels), so the
    // platforms start off-screen and plain ground shows where they will be.
    const shift = el.field.clientWidth * 256 / 240;
    const foeTerrain = el.field.querySelector(".terrain.foe"), playerTerrain = el.field.querySelector(".terrain.player");
    const movers = [];
    if (cfg.trainer) {
      const player=window.Game?.player;
      const hand=player?.look==="custom"&&window.RacePortraits?.release(player);
      const custom=cfg.trainer==="player_character"&&hand;
      const frame=custom ? RacePortraits.battleLayout(player,battle.sides.p1.tag,!!cfg.raid)
        : cfg.raid ? RaidTrainers.upperBody(32,32) : null;
      frameTrainer(trainer,frame);
      if(custom) releasePoint=frame.origin;
      const trainerSrc="assets/sprites/trainers/back/" + cfg.trainer + ".png";
      trainer.style.backgroundImage = "url("+(cfg.trainer==="player_character"&&window.CharacterStyle?await CharacterStyle.url(trainerSrc,window.Game?.player):trainerSrc)+")";
      trainer.style.backgroundPositionY = "0%";
      trainer.classList.toggle("four", !!cfg.oldMan || !!cfg.wally);   // (his picture has 4 frames, not 5; Wally's too)
      trainer.classList.remove("hidden", "leaving");
      movers.push([trainer, shift]);
      trainerOut = true;
    } else trainer.classList.add("hidden");
    // A tag battle: your partner beside you (PlayerHandleDrawTrainerPic: you
    // at x 32, them at 90).
    if (battle.sides.p1.tag && cfg.partnerTrainer) {
      partner.style.backgroundImage = "url(assets/sprites/trainers/back/" + cfg.partnerTrainer + ".png)";
      partner.style.backgroundPositionY = "0%";
      partner.classList.remove("hidden", "leaving");
      movers.push([partner, shift]);
    } else partner.classList.add("hidden");
    let mon = null;
    if (cfg.wild) {
      mon = battle.sides.p2.pokemon[0];
      // (A horde, or two wild Pokémon: all of them, each in its slot, sliding in together.)
      // (The battle hasn't started yet: the first of the team, one a slot, as it will send them out.)
      const out = battle.horde || battle.doubles ? battle.sides.p2.pokemon.slice(0, battle.sides.p2.actives.length).map((m, slot) => [posAt("p2", slot), m]) : [["p2", mon]];
      for (const [pos, m] of out) {
        const set = cfg.p2.team[m.teamIndex] || {};
        view[pos] = { name: m.name, species: m.species, level: m.level, hp: m.hp, maxhp: m.maxhp, status: "",
          fainted: false, exp: null, teamIndex: m.teamIndex, form: set.form || "", shiny: !!set.shiny,
          tera: teraShown["p2:" + m.teamIndex] || null };   // (a Tera Raid's Pokémon: Terastallized from the start)
        renderSide(pos);
        el.sides[pos].info.classList.add("hidden");
        el.sides[pos].sprite.classList.add("silhouette");
        movers.push([el.sides[pos].sprite, -shift]);
        if (battle.horde || battle.doubles) hordeShown.add(pos);
      }
    } else if (cfg.foeTrainer) {
      // (Two trainers: the first at x 200, the second at 152, where their
      // Pokémon will stand, as Emerald places them.)
      const pics = [[foeTrainer, cfg.foeTrainer, cfg.foeTrainer2 ? 200 : 176]].concat(cfg.foeTrainer2 ? [[foeTrainer2, cfg.foeTrainer2, 152]] : []);
      for (const [t, pic, cx] of pics) {
        t.src = pic === "prof_oak" ? "assets/intro/oak-speech-oak.png" : "assets/sprites/trainers/front/" + pic + ".png";
        await t.decode().catch(() => {});
        // A wider picture (two trainers) keeps the same scale and centre (x 176 of 240).
        // (Johto's, Gen 4's 80x80, drawn for the DS's bigger screen: shown 64
        // tall, FireRed's size, so Johto's trainers stand as Kanto's do.)
        const h = t.naturalHeight || 64, w = (t.naturalWidth || 64) * Math.min(1, 64 / h);
        t.style.width = (w / 240 * 100) + "%";
        t.style.right = ((240 - cx - w / 2) / 240 * 100) + "%";
        t.style.top = "";
        t.classList.remove("hidden");
        movers.push([t, -shift]);
      }
      foeTrainerOut = true;
    }
    // Jump off-screen instantly (no transition), before anything is painted...
    el.field.classList.add("no-anim");
    foeTerrain.style.backgroundPositionX = -shift + "px";
    playerTerrain.style.backgroundPositionX = shift + "px";
    // (The backdrop above slides in with the foe's half.)
    const sky = fieldSky();
    if (sky) { sky.classList.remove("entering"); sky.style.backgroundPositionX = -shift + "px"; void sky.offsetWidth; }
    for (const [e, dx] of movers) e.style.transform = "translateX(" + dx + "px)";
    void el.field.offsetWidth;
    el.field.classList.remove("no-anim");
    // ...then, once the wild Pokémon's picture is ready, slide in.
    if (mon) await spriteReady(el.sides.p2.sprite);
    el.field.classList.add("entering");
    for (const t of [foeTerrain, playerTerrain]) t.style.backgroundPositionX = "";
    if (sky) { sky.classList.add("entering"); sky.style.backgroundPositionX = ""; }
    for (const [e] of movers) e.style.transform = "";
    await (mon ? pause : wait)(1100);
    el.field.classList.remove("entering");
    if (sky) sky.classList.remove("entering");
    if (mon && (battle.horde || battle.doubles)) {
      // X and Y's: "Whoa! A horde of Zubat appeared!" (of wild Pokémon, when they're not all one kind).
      // Two wild Pokémon (Black and White's): "Wild Patrat and Lillipup appeared!"
      const foes = [...hordeShown];
      for (const pos of foes) { el.sides[pos].sprite.classList.remove("silhouette"); sparkle(pos); }
      cry("p2");
      await pause(350);
      for (const pos of foes) el.sides[pos].info.classList.remove("hidden");
      const kinds = new Set(foes.map((p) => view[p].species));
      if (battle.horde) await message("Whoa! A horde of " + (kinds.size === 1 ? view[foes[0]].name : "wild Pokémon") + "\nappeared!");
      else if (battle.triples) await message("Three wild Pokémon appeared!");
      else await message("Wild " + foes.map((p) => view[p].name).join(" and ") + "\nappeared!");
      foeAnnounced = true;
    } else if (mon) {
      el.sides.p2.sprite.classList.remove("silhouette");
      cry("p2");
      sparkle("p2");
      await pause(350);
      el.sides.p2.info.classList.remove("hidden");
      if (cfg.oldMan) await message("Wild " + mon.name + " appeared!");
      // (A Tera Raid, this game's own: its stars.)
      else if (cfg.raid) await message("The " + cfg.raid + "-star Tera Raid Pokémon,\n" + mon.name + ", appeared!");
      else await message("A wild " + mon.name + " appeared!");
      foeAnnounced = true;
    }
  }

  // A double battle's first send-outs, all at once (as FireRed's
  // BattleIntroOpponentSendsOutMonAnimation / BattleIntroPlayerSendsOutMonAnimation):
  // the trainer steps aside and throws both — "Twins Eli & Anne sent out
  // Clefairy and Jigglypuff!" (two trainers: each sends out their own, one
  // after the other); then you throw yours, "Go! Pikachu and Squirtle!" (a
  // tag partner: "Leaf sent out Pikachu! Go! Squirtle!").
  async function playDoublesOpening() {
    const events = battle.events, evs = [];
    while (cursor < events.length && (events[cursor][0] === "switch" || playedEarly.has(cursor))) {
      if (!playedEarly.has(cursor)) evs.push(events[cursor]);
      cursor++;
    }
    doublesOpening = false;
    const out = { p1: [], p2: [] };
    for (const ev of evs) {
      const pos = posOf(ev[1]), side = sideOf(pos);
      const m = /^(.*?), L(\d+)/.exec(ev[2]) || [];
      const hp = parseHp(ev[3]) || { hp: 0, maxhp: 0, status: "" };
      const set = setOf(side, +ev[5]);
      view[pos] = { name: nameOf(ev[1]), species: m[1] || nameOf(ev[1]), level: m[2] || "?",
        hp: hp.hp, maxhp: hp.maxhp, status: hp.status, fainted: false,
        exp: ev[4] === "" || ev[4] == null ? null : +ev[4], teamIndex: +ev[5], form: set.form || "", shiny: !!set.shiny,
        tera: teraShown[side + ":" + ev[5]] || null };
      out[side].push({ pos, name: nameOf(ev[1]), ball: set.ball, sender: ev[6] || trainerName(side, +ev[5]) });
    }
    for (const k of ["p1", "p1b", "p1c"]) if (view[k].species) noteSwitchIn(k);
    // Theirs. (Two wild Pokémon: already out, from the opening.)
    const foes = out.p2.filter((f) => !hordeShown.delete(f.pos));
    if (out.p2.length && !foes.length) foeAnnounced = false;
    if (foes.length) {
      if (foeTrainerOut) { foeTrainerOut = false; await foeTrainerSlide(true); }
      const two = battle.sides.p2.tag && foes.length > 1 && foes[0].sender !== foes[1].sender;
      if (two) {
        for (const f of foes) await Promise.all([message(f.sender + " sent out " + f.name + "!"), sendOut(f.pos, FOE_THROW_FROM, f.ball)]);
      } else {
        const text = foes[0].sender + " sent out " + foes.map((f) => f.name).join(" and ") + "!";
        await Promise.all([message(text)].concat(foes.map((f) => sendOut(f.pos, FOE_THROW_FROM, f.ball))));
      }
    }
    // Yours.
    const mine = out.p1;
    if (!mine.length) return;
    const tag = battle.sides.p1.tag;
    const own = mine.filter((f) => !tag || f.pos === "p1"), theirs = mine.filter((f) => tag && f.pos === "p1b");
    const text = (theirs.length ? theirs[0].sender + " sent out " + theirs[0].name + "!\n" : "") +
      (own.length ? "Go! " + own.map((f) => f.name).join(" and ") + "!" : "");
    if (trainerOut) {
      trainerOut = false;
      await playerThrow(mine,tag);
      await message(text);
    } else {
      await Promise.all([message(text)].concat(mine.map((f) => sendOut(f.pos, THROW_FROM_LEFT, f.ball))));
    }
  }

  // ---------- Poké Ball throws ----------
  //
  // A ball arcs from `from` (field %, x and y) to where the Pokémon stands,
  // spinning; it pops open and the Pokémon grows out of it in a white flash.
  // (The foe's, FOE_UP higher than FireRed's.)
  const BALL_LANDS = { p1: [21, 80], p2: [73.5, 50 - FOE_UP / 1.12] };
  // A double battle's (sBattlerCoords: yours at x 32 and 90, y 80 and 88;
  // theirs at x 200 and 152, y 40 and 32), placed as the singles ones are.
  const BALL_LANDS_DOUBLES = { p1: [(50.4 - 40) / 2.4, 80], p1b: [(50.4 + 18) / 2.4, 80 + 8 / 1.12],
    p2: [200 / 2.4, 50 - FOE_UP / 1.12], p2b: [152 / 2.4, 50 - (8 + FOE_UP) / 1.12] };
  const ballLand = (pos) => battle && battle.triples ? [TRIPLE_LAYOUT[pos][0]/2.4,TRIPLE_LAYOUT[pos][1]/1.12] : (battle && battle.doubles ? BALL_LANDS_DOUBLES : BALL_LANDS)[pos];
  // Your trainer's throw starts where FireRed's does (pokeball.c: the ball at
  // (32, 80) of the 240x112 scene), behind and left of where your Pokémon
  // comes out, so it flies forward.
  const THROW_FROM_HAND = [32 / 240 * 100, 80 / 112 * 100], THROW_FROM_LEFT = [-6, 40], FOE_THROW_FROM = [106, 8 - FOE_UP / 1.12];
  // (A tag battle: from your hand and your partner's, 48 pixels left of the
  // usual and 10 right of it.)
  const THROW_FROM_TAG = [(32 - 48) / 240 * 100, 80 / 112 * 100], THROW_FROM_PARTNER = [(32 + 10) / 240 * 100, 80 / 112 * 100];
  const THROW_MS = 560, POP_MS = 420;

  // (One for each slot, so a double battle's two can fly at once.)
  function throwBallEl(pos) {
    const id = battle && battle.triples ? "throw-ball-"+pos : pos && pos.length > 2 ? "throw-ball-b" : "throw-ball";
    let b = document.getElementById(id);
    if (!b) {
      b = document.createElement("img");
      b.id = id;
      b.className = "throw-ball hidden";
      b.alt = "";
      el.field.appendChild(b);
    }
    return b;
  }
  const ballUrl = (ball) => "assets/sprites/items/ball/" + (ball || "poke-ball").replace(/-ball$/, "") + ".png";

  async function throwBall(side, from, ball) {
    const b = throwBallEl(side);
    b.src = ballUrl(ball);
    await b.decode().catch(() => {});
    const [x0, y0] = from, [x1, y1] = ballLand(side);
    const frames = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      frames.push({ left: (x0 + (x1 - x0) * t) + "%", top: (y0 + (y1 - y0) * t - 120 * t * (1 - t)) + "%",
        transform: "translate(-50%, -50%) rotate(" + Math.round(t * 720) + "deg)" });
    }
    b.classList.remove("hidden");
    await b.animate(frames, { duration: THROW_MS, easing: "linear" }).finished;
    // Opening: a quick white burst where it landed.
    await b.animate([{ left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(1)", filter: "brightness(1)", opacity: 1 },
      { left: x1 + "%", top: y1 + "%", transform: "translate(-50%, -50%) scale(1.6)", filter: "brightness(4)", opacity: 0 }],
      { duration: 160, easing: "ease-out" }).finished;
    b.classList.add("hidden");
  }

  // Keep the trainer on the field after releasing the projectile.
  async function windUpThrow() {
    const trainer = trainerEl();
    if (!sceneOn() || trainer.classList.contains("hidden")) return;
    const four = trainer.classList.contains("four");
    const poses = four ? [1, 2, 3, 0] : [1, 2, 3, 4, 0];
    const step = four ? 100 / 3 : 25;
    trainer.animate(poses.map(f => ({ backgroundPositionY: f * step + "%" })),
      { duration: four ? 880 : 550, easing: "steps(" + (poses.length - 1) + ", end)" });
    await wait(four ? 440 : 275);
  }

  async function safariThrow(kind) {
    const target = monBox("p2");
    if (sceneOn() && target) {
      await windUpThrow();
      const item = document.createElement("span");
      item.className = "safari-projectile " + kind;
      el.field.appendChild(item);
      const [x,y] = releasePoint ? [releasePoint[0]*2.4, releasePoint[1]*1.12] : [32,80];
      const path = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        return { left: (x + (target.cx - x) * t) / 2.4 + "%",
          top: (y + (target.cy - y) * t - 136 * t * (1 - t)) / 1.12 + "%",
          transform: "translate(-50%, -50%) rotate(" + 540 * t + "deg)" };
      });
      sfx("se_ball_throw");
      try { await item.animate(path, { duration: 450 }).finished; }
      finally { item.remove(); }
    }
    if (kind === "rock" || kind === "mud") sfx("se_m_rock_throw");
  }

  // A ball thrown at the wild Pokémon, pokeemerald-expansion's animation
  // (ui/battle-anim.js, BallThrow): it flies in an arc, the Pokémon shrinks
  // into it in the ball's colour, it drops and bounces, shakes `shakes`
  // times, and either stays shut (caught: the stars) or opens and lets the
  // Pokémon out. `ballCase`: 6 for the Ghost dodging it. False if there's
  // no animation to play (the DOM one below, then).
  // (Once the browser has drawn what's on the page now.)
  const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  let heldCapture = null;
  function clearCapture() {
    if (heldCapture) heldCapture.release();
    heldCapture = null;
  }
  async function ballThrow(pos, ball, shakes, caught, ballCase) {
    const BA = window.BattleAnim;
    if (!sceneOn() || !BA || !BA.hasAnim("special", "BALL_THROW") || !view[pos] || !view[pos].species) return false;
    const box = monBox(pos);
    if (!box) return false;
    const foe = view[pos];
    clearCapture();
    foe.inBall = true;
    renderSide(pos);
    const o = Object.assign(animOpts("p1", pos), { anim: "special", id: "BALL_THROW", ball, ballCase: ballCase != null ? ballCase : caught ? 4 : Math.min(3, shakes),
      shown: animOrder.map((p) => p === pos), hold: caught ? {} : null });
    // (A horde's foe: the ball opens 16 over its base line and drops 40 to rest 24 under it, so a base line
    // 22 over the foe's feet has it come to rest just in front of them, as the GBA's does.)
    if (battle.horde && HORDE_LAYOUT[pos]) o.measuredBase = animOrder.map((p) => (p === pos ? HORDE_LAYOUT[pos][1] - HORDE_BALL_BASE : !!(p && HORDE_LAYOUT[p])));
    const played = await playAnim(o);
    if (caught && played) {
      heldCapture = o.hold;
      return true;
    }
    foe.inBall = false;
    renderSide(pos);
    return played;
  }

  // ---------- Recalling ----------
  //
  // FireRed's words when you call a Pokémon back depend on how much of the
  // foe's HP went while it was out (gBattleStruct->hpScale): none, "that's
  // enough!"; under 30%, "come back!"; under 70%, "OK!"; more, "good!".
  // A trainer "withdrew" theirs.
  let foeHpAtSwitchIn = null;
  // (A double battle: per position of yours, the foes' HP together.)
  let foeHpAt = {};
  const foesHp = () => POSITIONS.filter((k) => sideOf(k) === "p2").reduce((t, k) => (view[k] && view[k].species ? [t[0] + Math.max(0, view[k].hp), t[1] + view[k].maxhp] : t), [0, 0]);
  function noteSwitchIn(pos) {
    if (sideOf(pos) === "p2") { for (const k of ["p1", "p1b", "p1c"]) foeHpAt[k] = foesHp()[0]; return; }
    foeHpAt[pos] = foesHp()[0];
  }
  function recallText(side, prev) {
    // (A tag battle: "Leaf withdrew …!" for your partner's; a trainer "withdrew" theirs.)
    if (sideOf(side) === "p2") return trainerName("p2", prev.teamIndex) + " withdrew " + prev.name + "!";
    if (battle.sides.p1.tag && side === "p1b") return trainerName("p1", prev.teamIndex) + " withdrew " + prev.name + "!";
    let lost;
    if (battle.doubles) {
      const [hp, max] = foesHp();
      lost = max && foeHpAt[side] != null ? (foeHpAt[side] - hp) * 100 / max : 0;
    } else {
      const foe = view.p2;
      lost = foe && foe.maxhp && foeHpAtSwitchIn != null ? (foeHpAtSwitchIn - foe.hp) * 100 / foe.maxhp : 0;
    }
    if (lost <= 0) return prev.name + ", that's enough!\nCome back!";
    if (lost < 30) return prev.name + ", come back!";
    if (lost < 70) return prev.name + ", OK!\nCome back!";
    return prev.name + ", good!\nCome back!";
  }

  // The ball appears where the Pokémon stands; the Pokémon turns red and
  // shrinks into it, and the ball goes.
  const RECALL_RED = "brightness(0.55) sepia(1) saturate(12) hue-rotate(-38deg)";
  async function recall(side, text, ball) {
    const sprite = el.sides[side].sprite, b = throwBallEl(side);
    const BA = window.BattleAnim, special = sideOf(side) === "p1" ? "SWITCH_OUT_PLAYER_MON" : "SWITCH_OUT_OPPONENT_MON";
    if (sceneOn() && BA && BA.hasAnim("special", special) && view[side] && view[side].species && monBox(side)) {
      // pokeemerald-expansion's: the ball's light opens on it, it turns the
      // ball's colour and shrinks away (SwitchOutPlayerMon / OpponentMon).
      el.sides[side].info.classList.add("hidden");
      const said = message(text);
      const o = animOpts(side, side);
      if (o.mons[animBattler(side)]) o.mons[animBattler(side)].ball = ball;
      await playAnim(Object.assign(o, { anim: "special", id: special }));
      sprite.classList.add("in-ball");
      await said;
      return;
    }
    const [x, y] = ballLand(side);
    b.src = ballUrl(ball);
    await b.decode().catch(() => {});
    b.style.left = x + "%";
    b.style.top = y + "%";
    b.classList.remove("hidden");
    el.sides[side].info.classList.add("hidden");
    const said = message(text);
    // Shrink toward the ball, wherever it sits on the sprite.
    const sr = sprite.getBoundingClientRect(), br = b.getBoundingClientRect();
    const origin = sr.width ? ((br.left + br.width / 2 - sr.left) / sr.width * 100).toFixed(1) + "% " +
      ((br.top + br.height / 2 - sr.top) / sr.height * 100).toFixed(1) + "%" : "";
    sprite.style.transformOrigin = origin;
    await sprite.animate([
      { transform: "scale(1)", filter: "none", opacity: 1 },
      { transform: "scale(1)", filter: RECALL_RED, opacity: 1, offset: 0.3 },
      { transform: "scale(0.05)", filter: RECALL_RED, opacity: 0.5 }],
      { duration: 480, easing: "ease-in" }).finished;
    sprite.style.transformOrigin = "";
    sprite.classList.add("in-ball");
    await wait(150);
    await b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished;
    b.classList.add("hidden");
    await said;
  }

  // Throws `side`'s Pokémon out of its ball (after `delay` ms) and shows it.
  // A Pokémon's cry as it comes out (or, lower, as it faints).
  const cry = (side, opts) => {
    if (side === "p2" && config && config.ghost) return;   // (the Ghost makes no sound)
    if (window.GameAudio && view[side] && view[side].species) window.GameAudio.cry(view[side].species, opts);
  };
  // A shiny Pokémon sparkles as it comes out (FireRed's shiny animation).
  function sparkle(side) {
    if (!view[side] || !view[side].shiny) return;
    const sprite = el.sides[side].sprite, box = sprite.getBoundingClientRect(), field = el.field.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const s = document.createElement("span");
      s.className = "shiny-spark";
      s.textContent = "✦";
      const a = (i / 6) * Math.PI * 2;
      s.style.left = (box.left - field.left + box.width / 2 + Math.cos(a) * box.width * 0.3) + "px";
      s.style.top = (box.top - field.top + box.height * 0.55 + Math.sin(a) * box.height * 0.3) + "px";
      s.style.animationDelay = (i * 70) + "ms";
      el.field.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  async function sendOut(side, from, ball, delay) {
    const sprite = el.sides[side].sprite;
    sprite.classList.add("in-ball");   // hidden until the ball opens
    renderSide(side);
    el.sides[side].info.classList.add("hidden");
    if (delay) await wait(delay);
    sfx("se_ball_throw");
    await Promise.all([throwBall(side, from, ball), spriteReady(sprite)]);
    sfx("se_ball_trade");   // out it comes (FireRed's sound for the ball opening)
    const grow = sprite.animate([
      { transform: "scale(0.1)", filter: "brightness(0) invert(1)", opacity: 1 },
      { transform: "scale(1)", filter: "brightness(0) invert(1)", opacity: 1, offset: 0.55 },
      { transform: "scale(1)", filter: "none", opacity: 1 }], { duration: POP_MS, easing: "ease-out" });
    sprite.classList.remove("in-ball");
    cry(side);
    sparkle(side);
    const seals=setOf(sideOf(side),view[side].teamIndex).ballSeals;
    await Promise.all([grow.finished,sceneOn() && window.SinnohCapsules ? SinnohCapsules.burst(el.field,seals,sprite) : null]);
    el.sides[side].info.classList.toggle("hidden", view[side].fainted);
  }

  async function playerThrow(mine,tag=false) {
    const own=mine.filter(f=>!tag||f.pos!=="p1b");
    const launch=()=>Promise.all(own.map(f=>sendOut(f.pos,releasePoint,f.ball)));
    const actions=releasePoint ? [throwOut(null,2,launch)] :
      [throwOut(),...own.map(f=>sendOut(f.pos,tag?THROW_FROM_TAG:config.raid?RaidTrainers.upperBody(32,32).origin:THROW_FROM_HAND,f.ball,210))];
    if(tag){
      if(config.partnerTrainer)actions.push(throwOut(trainerEl(true)));
      for(const f of mine)if(f.pos==="p1b")actions.push(sendOut(f.pos,THROW_FROM_PARTNER,f.ball,210));
    }
    await Promise.all(actions);
  }

  // Your trainer's throw (frames 1-4 of the back sprite), then off to the left.
  // (`t`: a tag partner's picture instead.)
  async function throwOut(t, release, launch) {
    t = t || trainerEl();
    let flight;
    for (const f of [1, 2, 3, 4]) {
      t.style.backgroundPositionY = (f * 25) + "%";
      if (f === release) flight = launch();
      await wait(70);
    }
    t.classList.add("leaving");
    await wait(350);
    t.classList.add("hidden");
    await flight;
  }

  // FireRed's catching demo in Viridian City (StartOldManTutorialBattle and
  // the old man's battle controller): a wild Lv. 5 Weedle, the old man from
  // behind with no Pokémon of his own; after 64 frames his ▶ goes to BAG and
  // after 64 more it opens; in his bag (a Potion and a Poké Ball, InitOldManBag)
  // the pockets turn every 102 frames to the Poké Balls, the ball is chosen
  // and used (Task_Bag_OldManTutorial); it shakes three times and the Weedle's
  // caught, but it's not his to keep. Nothing here needs a key.
  // cfg: { mon: { name, species, level, hp, maxhp }, terrain, bagFemale }
  async function oldManTutorial(cfg) {
    config = Object.assign({ oldMan: true, wild: true, p2: { team: [cfg.mon] } }, cfg);
    partyOrder = null;
    const mon = cfg.mon;
    battle = { wild: true, doubles: false, events: [], sides: { p1: { tag: false, pokemon: [] }, p2: { pokemon: [mon] } } };
    cursor = 0;
    hbStop();
    doublesLayout = false;
    el.field.classList.remove("doubles", "tag");
    layoutTriples(false);
    layoutHorde(false);
    view = Object.fromEntries(POSITIONS.map((k) => [k, { species: null }]));
    teraShown = {};
    // (A Tera Raid's Pokémon comes out already Terastallized: no animation, just its look.)
    for (const m of battle.sides.p2.pokemon) {
      if (!m.teraStart || !battle.canTera(m)) continue;
      const n = battle.events.length;
      battle.terastallize(m);
      battle.events.splice(n);
      teraShown["p2:" + m.teamIndex] = m.terastallized;
    }
    el.ball.classList.add("hidden");
    for (const k of POSITIONS) renderSide(k);
    await intro(Object.assign({}, config, { trainer: "old_man", p2: { team: [{}] } }));
    say("");
    clearMenu();
    const chose = window.GbaMenus.battleAction(overlay(), { name: "", prompt: ["What will the", "old man do?"], cursor: 0, frame: frame() });
    await window.GbaMenus.simulate([[64, "right"], [64, "a"]]);
    await chose;
    const item = (id) => ({ id, name: window.Bag.name(id), icon: window.Bag.sprite(id), qty: 1, desc: window.Bag.description(id) });
    const bag = window.BagScreen.open({
      fresh: true, female: !!cfg.bagFemale, frame: frame(),
      pockets: () => [{ name: "Items", items: [item("potion")] }, { name: "Key Items", items: [] }, { name: "Poké Balls", items: [item("poke-ball")] }],
      actions: () => [{ label: "Use", value: "use" }]
    });
    await window.GbaMenus.simulate([[102, "right"], [102, "right"], [102, "a"], [102, "a"]]);
    await bag;
    window.BagScreen.close();
    await applyEvent(["-ball", "p1", "poke-ball", "p2a: " + mon.name, "3", "caught"])();
    const GA = window.GameAudio;
    if (GA) GA.music("mus_caught");
    const jingle = GA ? GA.fanfare("mus_caught_intro") : null;
    await message("Gotcha! " + mon.name + " was caught!");
    await jingle;
    await wait(500);
    hbStop();
    clearCapture();
    el.ball.classList.add("hidden");
    trainerEl().classList.remove("four");
    config = null;
  }

  // Raids share a single foreground slot. Each trainer keeps a playback
  // snapshot because the engine resolves the entire turn before we draw it.
  let raidViews = null, raidPlayer = null;
  async function focusRaid(next, throwing = false) {
    if (!next || next === view.p1) return;
    const sprite = el.sides.p1.sprite;
    for (const cls of ["flying", "dynamax", "gigantamax"]) {
      view.p1[cls] = sprite.classList.contains(cls);
      sprite.classList.toggle(cls, !!next[cls]);
    }
    view.p1 = next;
    if (throwing) return; // sendOut renders it inside the ball
    renderSide("p1");
    await spriteReady(sprite);
  }
  async function sendRaidAllies() {
    raidPlayer = view.p1;
    raidViews = new Map();
    for (const mon of battle.raidAllies) {
      const {set, identity} = config.raidAllies[raidViews.size];
      const { name, species, level, hp, maxhp, status, teamIndex } = mon;
      const snapshot = { name, species, level, hp, maxhp, status, teamIndex,
        form: set.form || "", shiny: !!set.shiny, item: mon.item, fainted: false,
        trainer: mon.raidAlly.trainer || "Ally" };
      raidViews.set(teamIndex, { mon, set, snapshot });
      const trainer = trainerEl(true);
      const img = new Image();
      const pose = RaidTrainers.pose(identity || snapshot.trainer);
      img.src = pose.sheet;
      await img.decode();
      el.sides.p1.sprite.classList.add("hidden");
      el.sides.p1.info.classList.add("hidden");
      el.sides.p1.sprite.classList.add("in-ball");
      await focusRaid(snapshot, true);
      frameTrainer(trainer,pose.frame);
      trainer.style.backgroundImage = "url(" + img.src + ")";
      trainer.style.backgroundPositionY = "0%";
      trainer.classList.remove("hidden", "leaving");
      await wait(550);
      await Promise.all([message(snapshot.trainer + " sent out\n" + name + "!"),
        throwOut(trainer, pose.release, () => sendOut("p1", pose.frame.origin, set.ball))]);
    }
    await focusRaid(raidPlayer);
  }
  async function followRaidEvent([type, actor, , target]) {
    // Read the resolved target even for misses and bonus moves. A boss-only
    // follow-up (e.g. a recoil message) leaves the last POV in place.
    const ident = type === "move" && sideOf(actor) === "p2" ? target : actor;
    const ally = /^p1r(\d): /.exec(ident);
    if (ally) {
      const mon = battle.raidAllies[+ally[1]];
      await focusRaid(raidViews.get(mon.teamIndex)?.snapshot);
    } else if (/^p1a?: /.test(ident) || type === "move" || type === "turn") {
      await focusRaid(raidPlayer);
    }
  }
  const raidPanel = document.createElement("canvas");
  raidPanel.width = 240; raidPanel.height = 192;
  raidPanel.className = "horde-panel raid-panel hidden";
  {
    const gbaEl = document.querySelector(".gba");
    if (gbaEl) gbaEl.parentNode.insertBefore(raidPanel, gbaEl);
  }
  let raidText = null, raidTextKey = null;
  // FireRed's HP bar colours (green, yellow under half, red under a fifth): [fill, shade].
  const HP_COLOURS = [["rgb(112,248,168)", "rgb(88,208,128)"], ["rgb(248,224,56)", "rgb(200,168,8)"], ["rgb(248,88,56)", "rgb(168,64,72)"]];
  function raidBar(g, x, y, w, f) {
    g.fillStyle = HP_BORDER; g.fillRect(x - 1, y - 1, w + 2, 6);
    g.fillStyle = "rgb(80,104,88)"; g.fillRect(x, y, w, 4);
    const [fill, shade] = HP_COLOURS[f > 0.5 ? 0 : f > 0.2 ? 1 : 2], n = f > 0 ? Math.max(1, Math.round(w * f)) : 0;
    g.fillStyle = shade; g.fillRect(x, y, n, 4);
    g.fillStyle = fill; g.fillRect(x, y + 1, n, 2);
  }
  function drawRaidPanel() {
    const b = hb.p2, d = b && b.data;
    const boss = !!(battle && config && config.raid && b.shown && d && d.name);
    raidPanel.classList.toggle("hidden", !boss);
    if (!boss) return;
    const g = raidPanel.getContext("2d");
    g.clearRect(0, 0, 240, 192);
    g.imageSmoothingEnabled = false;
    const P = { x: 4, y: 2, w: 232, h: 25 };
    g.fillStyle = HP_SHADOW; g.fillRect(P.x + 2, P.y + 2, P.w, P.h);
    g.fillStyle = HP_BORDER; g.fillRect(P.x, P.y, P.w, P.h);
    g.fillStyle = HP_CREAM; g.fillRect(P.x + 1, P.y + 1, P.w - 2, P.h - 2);
    // (The words: drawn again only when they change.)
    const trainer = raidViews && view.p1.trainer;
    const key = [d.name, d.gender, d.level, trainer].join("|");
    if (key !== raidTextKey) {
      raidTextKey = key;
      const surf = window.GbaMenus.Surface();
      const w = surf.text(d.name, P.x + 6, P.y + 2, HB_TEXT, HB_SHADOW);
      let x = P.x + 6 + w;
      if (d.gender === "M" || d.gender === "F") x += surf.text(d.gender === "M" ? "♂" : "♀", x, P.y + 2, d.gender === "M" ? HB_MALE : HB_FEMALE, HB_SHADOW);
      surf.text(" Lv" + d.level, x + 2, P.y + 2, HB_TEXT, HB_SHADOW, "small");
      if (trainer) {
        surf.fill(4, 30, surf.textWidth(trainer, "small") + 9, 14, [40, 56, 72]);
        surf.text(trainer, 8, 30, [255, 255, 255], [16, 24, 40], "small");
      }
      raidText = surf.canvas();
    }
    for (let i = 0; i < config.raid; i++) drawStar(g, P.x + P.w - 10 - 9 * i, P.y + 3);
    // (Its kind caught before: the healthbox's Poké Ball, left of the stars, as a wild Pokémon's box shows it.)
    const ballX = P.x + P.w - 20 - 9 * config.raid;
    if (d.caught && hbBar.complete) hbTile(g, hbBar, 70, ballX, P.y + 3);
    // Draw from the current event view, outside the cached name layer, so
    // applying or curing a condition updates the badge without changing HP.
    const teraX = ballX - 12, type = TERA_TYPES.indexOf(d.tera);
    if (type >= 0 && hbTera.naturalWidth)
      g.drawImage(hbTera, type * 8, 0, 8, 16, teraX, P.y - 2, 8, 16);
    const status = HB_STATUS[d.status];
    if (status != null && hbStatus.naturalWidth)
      g.drawImage(hbStatus, 0, (5 + status) * 8, 24, 8, teraX - 28, P.y + 5, 24, 8);
    raidBar(g, P.x + 6, P.y + 17, P.w - 12, Math.max(0, b.hp / (b.maxhp || 1)));
    if (raidText) g.drawImage(raidText, 0, 0);
  }
  // The Battle Arena's judgment (BattleArena_ShowJudgmentWindow): the referee's words in the text box, and a
  // window over the field with the two Pokémon's names, the three categories, a mark for each as it's judged
  // (a circle for the better, a triangle for a tie, a cross for the worse) and the totals under a line.
  async function arenaJudgment(mine, theirs, d) {
    const canvas = overlay(), S = window.GbaMenus.Surface;
    const FG = [72, 72, 72], SH = [208, 208, 200], BG = [248, 248, 248], RED = [224, 48, 48], GOLD = [216, 160, 0], BLUE = [64, 96, 224];
    const mark = (s, x, y, mineBetter, tie) => {
      if (tie) { for (let i = 0; i <= 6; i++) { s.put(x - i, y + 6, GOLD); s.put(x + i, y + 6, GOLD); s.put(x - i, y + 6 - i, GOLD); s.put(x + i, y + 6 - i, GOLD); } }
      else if (mineBetter) { for (let t = 0; t < 40; t++) { const r = t * Math.PI / 20; s.put(Math.round(x + 5.5 * Math.cos(r)), Math.round(y + 5.5 * Math.sin(r)), RED); } }
      else for (let i = -5; i <= 5; i++) { s.put(x + i, y + i, BLUE); s.put(x + i, y - i, BLUE); }
    };
    const draw = (upTo) => {
      const s = S();
      s.fill(40, 0, 192, 104, FG); s.fill(42, 2, 188, 100, BG);
      s.text(mine, 48, 8, FG, SH); s.text("VS", 128 - Math.floor(s.textWidth("VS") / 2), 8, FG, SH); s.text(theirs, 224 - s.textWidth(theirs), 8, FG, SH);
      ["Mind", "Skill", "Body"].forEach((cat, i) => {
        s.text(cat, 48, 32 + i * 16, FG, SH);
        if (i < upTo) { const [x, y] = d.cats[i]; mark(s, 112, 32 + i * 16 + 5, x > y, x === y); mark(s, 184, 32 + i * 16 + 5, y > x, x === y); }
      });
      for (let x = 64; x < 192; x++) s.put(x, 84, FG);
      if (upTo >= 3) { s.text(String(d.score[0]), 108, 88, FG, SH); s.text(String(d.score[1]), 180, 88, FG, SH); }
      s.show(canvas);
      canvas.classList.remove("hidden");
    };
    await message("REFEREE: That's it! We will now go to\njudging to determine the winner!");
    draw(0);
    await message("REFEREE: Judging category 1, Mind!\nThe POKéMON showing the most guts!");
    draw(1);
    await message("REFEREE: Judging category 2, Skill!\nThe POKéMON using moves the best!");
    draw(2);
    await message("REFEREE: Judging category 3, Body!\nThe POKéMON with the most vitality!");
    draw(3);
    if (d.result === "tie") await message("REFEREE: Judgment: 3 to 3!\nWe have a draw!");
    else await message("REFEREE: Judgment: " + d.score[0] + " to " + d.score[1] + "!\nThe winner is " + (d.result === "won" ? battle.sides.p1.name + "'s " + mine : battle.sides.p2.name + "'s " + theirs) + "!");
    canvas.classList.add("hidden");
  }

  // Runs one battle to the end. See the header for `cfg`.
  async function run(cfg) {
    config = cfg;
    partyOrder = null;
    battle = new Battle(Object.assign({
      p1: cfg.p1, p2: cfg.p2, wild: !!cfg.wild, ghost: !!cfg.ghost, noCatch: !!cfg.noCatch, snag: cfg.snag || null, exp: !!cfg.exp, expShare: !!cfg.expShare, expMultiplier:cfg.expMultiplier, friendshipPower:cfg.friendshipPower, catchContext: cfg.catchContext,
      safari: cfg.safari, raid: cfg.raid || 0, raidAllies: cfg.raidAllies || undefined,
      levelUpLearnsets: cfg.levelUpLearnsets,
      levelCap: cfg.levelCap,   // (the level cap, Player.levelCap: no Exp. past it, and a Pokémon over it may not obey)
      seed: cfg.seed,   // (a recorded battle played back: the seed it was fought with)
      arena: !!cfg.arena, palace: !!cfg.palace   // (the Battle Arena's judging; the Battle Palace, where Pokémon choose their own moves: engine/battle.js)
    }, ["doubles","triples","rotation","horde"].includes(cfg.format) ? { format: cfg.format } : {}));
    if(cfg.movieRules)UnovaMovies.attach(battle,cfg.movieRules);
    recording = cfg.record && !cfg.replay ? { seed: battle.seed, choices: [], cfg: JSON.parse(JSON.stringify(Object.fromEntries(RECORD_KEYS.filter((k) => cfg[k] !== undefined).map((k) => [k, cfg[k]])))) } : null;
    // (The Palace: the opponents' Pokémon choose by their natures too.)
    if (cfg.palace) {
      const byNature = (id) => (b) => { const r = b.getRequest(id); return r && r.phase === "move" ? b.palaceChoice(id) : window.OpponentAI.choose(b, id); };
      config = Object.assign({}, cfg, { opponent: byNature("p2"), opponent2: byNature("p2b") });
    }
    safariCursor = 0;
    cursor = 0;
    hbStop();
    doublesLayout = !!(battle.doubles || battle.rotation) && !battle.horde;
    el.field.classList.toggle("doubles", doublesLayout);
    layoutTriples(false);
    layoutHorde(battle.horde);
    if(battle.triples||battle.rotation){layoutTriples(true);if(battle.rotation){el.field.classList.remove("triples");el.field.classList.add("rotation");}}
    hordeTarget = null; hordeTextKey = null;
    el.field.classList.toggle("tag", !!battle.sides.p1.tag);
    el.field.classList.toggle("raid", !!cfg.raid);
    view = Object.fromEntries(POSITIONS.map((k) => [k, { species: null }]));
    teraShown = {};
    raidViews = raidPlayer = raidTextKey = null;
    // (A Tera Raid's Pokémon comes out already Terastallized: no animation, just its look.
    // A wild Tera Pokémon Terastallizes once you're both out: wildTera below.)
    const wildTera = cfg.wild && !cfg.raid ? battle.sides.p2.pokemon.filter((m) => m.teraStart && battle.canTera(m)) : [];
    for (const m of battle.sides.p2.pokemon) {
      if (!m.teraStart || !battle.canTera(m) || wildTera.includes(m)) continue;
      const n = battle.events.length;
      battle.terastallize(m);
      battle.events.splice(n);
      teraShown["p2:" + m.teamIndex] = m.terastallized;
    }
    el.ball.classList.add("hidden");
    for (const k of POSITIONS) renderSide(k);
    await intro(cfg);
    if (!cfg.wild) {
      showBar("p2"); showBar("p1");
      // (Two trainers: "… and … would like to battle!")
      const names = battle.sides.p2.tag ? battle.sides.p2.trainers : [cfg.p2.name];
      await message(names.join(" and ") + (names.length > 1 ? "\nwould like to battle!" : " would like to battle!"));
      hideBars();
    }
    battle.start();
    // (A legendary's weather, Groudon's and Kyogre's and Rayquaza's: for good, over any its own Ability brought.)
    if (cfg.weather) battle.setWeather(cfg.weather, null, null, Infinity);
    if (cfg.trickRoom) { battle.field.pseudo.trickroom = { turns: 5 }; battle.add("-fieldstart", "trickroom"); }
    raidAnnounced = -1;
    // A wild Tera Pokémon (this game's own): "The wild … is Terastallizing!",
    // then the Terastallizing, animation and all, before the first turn.
    if (cfg.wild && cfg.wildMega) {
      await playNewEvents();
      const side = battle.sides.p2, mon = side.active;
      if (mon && !mon.fainted) {
        battle.runAction({ type: "mega", side, mon, wildMega: cfg.wildMega });
        await playNewEvents();
      }
    } else if (wildTera.length) {
      await playNewEvents();
      for (const m of wildTera) {
        if (!m.isActive || m.fainted) continue;
        await message("The wild " + m.name + " is\nTerastallizing!");
        battle.terastallize(m);
        await playNewEvents();
      }
    }
    const status = cfg.wally ? await wallyLoop() : cfg.replay ? await replayLoop(cfg.replay) : await loop();
    // (A Tera Raid won: the battle goes on, to catch it if you like.)
    const raidBall = status !== "crashed" && cfg.raid && battle.winner === "p1" ? await raidCatch() : null;
    let outcome;
    if (status === "crashed") {
      await message("The battle engine hit an error (details in the browser console).");
      outcome = "crashed";
    } else if (battle.caught) outcome = "caught";
    else if (battle.escaped) outcome = "ran";
    else if (battle.raidTimedOut) outcome = "timeout";
    else if (battle.safari && battle.safariOut) outcome = "noballs";
    else if (battle.safari && battle.fled) outcome = "fled";
    else if (battle.winner === "p1") {
      outcome = "won";
      // The trainer comes back out to say their piece.
      if (cfg.foeTrainer && !cfg.wild) {
        await foeTrainerSlide(false);
        for (const page of [].concat(cfg.defeatText || [], cfg.defeatText2 || [])) await message(page);
      }
    }
    else if (battle.winner === "p2") outcome = "lost";
    else outcome = "draw";
    hbStop();
    clearCapture();
    raidViews = raidPlayer = null;
    const record = recording;
    recording = null;
    return { outcome, battle, raidBall, record };
  }

  // A recorded battle played back (Emerald's PlayRecordedBattle): the choices as they were made, each
  // side's in turn, the engine doing the rest the same way from the same seed.
  async function replayLoop(choices) {
    let at = 0;
    for (;;) {
      await playNewEvents();
      if (battle.ended) return;
      if (at >= choices.length) { await message("The recording ends here."); return "ended"; }
      const [side, choice] = choices[at++];
      const r = choose(side, choice);
      if (r.crashed) return "crashed";
      if (!r.ok) { console.error("replay: " + side + " refused " + JSON.stringify(choice) + ": " + r.error); return "ended"; }
    }
  }

  // Wally's catching lesson (Emerald's battle_controller_wally.c, StartWallyTutorialBattle): Wally from behind,
  // with Norman's Zigzagoon, and no keys needed. After a pause his ▶ chooses FIGHT and the first move, Tackle; the
  // wild Ralts does as it likes; then BAG, a Poké Ball, thrown as the old man throws his, and the Ralts is caught
  // (the lesson's Ball always catches).
  async function wallyLoop() {
    const ask = async (keys) => {
      say("");
      clearMenu();
      const chose = window.GbaMenus.battleAction(overlay(), { name: "", prompt: ["What will", "Wally do?"], cursor: 0, frame: frame() });
      await window.GbaMenus.simulate(keys);
      await chose;
      say("");
      clearMenu();
    };
    await playNewEvents();
    if (battle.ended) return "ended";
    await ask([[64, "a"]]);
    if (choose("p1", { type: "move", index: 0 }).crashed) return "crashed";
    let foe;
    try { foe = config.opponent(battle); } catch (e) { console.error(e); return "crashed"; }
    if (choose("p2", foe).crashed) return "crashed";
    await playNewEvents();
    if (battle.ended) return "ended";
    await ask([[64, "right"], [64, "a"]]);
    const mon = battle.sides.p2.active, ident = "p2a: " + mon.name;
    battle.events.push(["-ball", "p1", "poke-ball", ident, "3", "caught"], ["caught", ident, "poke-ball"]);
    Object.assign(battle, { caught: mon, ended: true, phase: "ended", winner: "p1" });
    await playNewEvents();
    return "ended";
  }

  // After a Tera Raid's Pokémon is beaten (this game's own): still there, worn
  // out (the "faint" event leaves it be); YES / NO to catch it, then which Ball (cfg.raidBalls(): [{ id, name }]
  // of yours), and the Ball's throw and catch as FireRed's (it can't miss).
  // -> the Ball used, or null.
  async function raidCatch() {
    const mon = battle.sides.p2.pokemon[0];
    el.sides.p2.info.classList.add("hidden");
    say("Will you catch " + mon.name + "?");
    await window.Screen.printed();
    if (!(await window.GbaMenus.battleYesNo(overlay(), { frame: frame() }))) { say(""); return null; }
    const balls = config.raidBalls ? config.raidBalls() : [];
    if (!balls.length) { await message("You don't have any Poké Balls…"); return null; }
    say("Which Ball will you use?");
    await window.Screen.printed();
    const pick = await window.GbaMenus.listMenu(overlay(), { left: 19, top: 1, width: 10, frame: frame(),
      items: balls.map((b) => b.name).concat(["Cancel"]) });
    overlay().classList.add("hidden");
    say("");
    if (!pick || pick.index == null || pick.index < 0 || pick.index >= balls.length) return null;
    const ball = balls[pick.index].id;
    battle.events.push(["-ball", "p1", ball, mon.ident, 3, "caught"], ["caught", mon.ident, ball]);
    await playNewEvents();
    return ball;
  }

  window.BattleScreen = { run, oldManTutorial, ballName,
    // (for the browser tests: the animations on their own)
    _test: { tableAnim, ballThrow, recall, get view() { return view; }, get battle() { return battle; } } };
})();
