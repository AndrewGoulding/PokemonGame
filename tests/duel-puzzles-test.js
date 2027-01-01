"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["cards","anime","manga","video-games","toei","game-prints","puzzles","wct06","wc07"])require("../data/duel-"+file);
for(const file of ["engine","anime","manga","video-games","puzzles"])require("../game/duel-"+file);
const DM=DuelMonsters;
// Controller inputs only. "+" answers a response window, arrays select
// multiple cards, and -1 stops sending cards for Emergency Provisions.
// Timing cross-check: https://gamefaqs.gamespot.com/ds/920752-yu-gi-oh-nightmare-troubadour/faqs/38994
// Ultimate Masters: https://gamefaqs.gamespot.com/gba/930982-yu-gi-oh-ultimate-masters-world-championship-tournament-2006/faqs/41738
// WC07 original solutions: https://gamefaqs.gamespot.com/ds/937148-yu-gi-oh-world-championship-2007/faqs/47598
const solutions={
  // Beginner
  1:[
    "Battle Phase","Ryu-Ran attacks","Giant Soldier of Stone","Beautiful Headhuntress attacks",1,
    "Illusionist Faceless Mage attacks","Rogue Doll","Mystical Elf attacks"
  ],
  2:[
    "Summon La Jinn the Mystical Genie of the Lamp","Battle Phase",
    "La Jinn the Mystical Genie of the Lamp attacks","Kuriboh attacks"
  ],
  3:[
    "Activate Mooyan Curry","You","Activate Mooyan Curry","You","Activate Ookazi",
    "Activate Tremendous Fire"
  ],
  4:[
    "Summon The Bistro Butcher","Battle Phase","The Bistro Butcher attacks"
  ],
  5:[
    "Summon Panther Warrior","Activate Raigeki","Battle Phase","Kuriboh attacks","Panther Warrior attacks",
    "Kuriboh"
  ],
  6:[
    "Summon Panther Warrior","Activate Gift of the Martyr","Panther Warrior","Zombyra the Dark",
    "Battle Phase","Zombyra the Dark attacks","Panther Warrior"
  ],
  7:[
    "Flip Summon Penguin Soldier",[4, 5],"Summon Steel Ogre Grotto #2","Penguin Soldier","Battle Phase",
    "Steel Ogre Grotto #2 attacks","Wall of Illusion","Muka Muka attacks","Mushroom Man attacks"
  ],
  8:[
    "Activate Shield & Sword","Summon Star Boy","Attack Position: Mystical Elf",
    "Attack Position: Unshaven Angler","Battle Phase","Unshaven Angler attacks","King of Yamimakai",
    "Mystical Elf attacks","Giant Soldier of Stone","Ryu-Kishin Powered attacks","Dark Rabbit",
    "Star Boy attacks"
  ],
  9:[
    "Battle Phase","Sasuke Samurai #3 attacks","Sinister Serpent","The Bistro Butcher attacks",
    "End Battle Phase","Flip Summon Des Koala","End Turn"
  ],
  10:[
    "Activate Creature Swap","Master of Oz","Summon Copycat","Master of Oz","Activate Spell Reproduction",
    "Tribute to the Doomed","Shield & Sword","Opti-Camouflage Armor","Activate Opti-Camouflage Armor",
    "Copycat","Battle Phase","Copycat attacks","Attack directly"
  ],
  11:[
    "Activate Shield & Sword","Activate Polymerization","Gaia the Dragon Champion","Attack Position",
    "Battle Phase","Gemini Elf attacks","Blue-Eyes White Dragon","+Time Machine",
    "Gaia the Dragon Champion attacks","Blue-Eyes White Dragon","Gemini Elf attacks"
  ],
  12:[
    "Activate Polymerization","Black Skull Dragon","Attack Position","Battle Phase",
    "Black Skull Dragon attacks","De-Fusion","Black Skull Dragon","Yes","Attack Position","Attack Position",
    "Summoned Skull attacks","Red-Eyes Black Dragon attacks"
  ],
  // Intermediate
  13:[
    "Flip Summon Swarm of Locusts","Stumbling","Flip Summon Stealth Bird","Flip Summon Stealth Bird",
    "Activate Shield & Sword","Summon Enraged Battle Ox","Flip Summon Swarm of Locusts",
    "Vengeful Bog Spirit","Activate Block Attack","Aqua Madoor","Battle Phase","Enraged Battle Ox attacks",
    "Garoozis","Stealth Bird attacks","Giant Soldier of Stone","Stealth Bird attacks","Aqua Madoor",
    "Swarm of Locusts attacks","Swarm of Locusts attacks"
  ],
  14:[
    "Activate Blue Medicine","Activate Blue Medicine","Activate Mystik Wok","The Unhappy Maiden","ATK (0)",
    "Activate Mystical Space Typhoon","Curse of Darkness","Activate Megamorph","Shadow Ghoul",
    "Activate Fairy Meteor Crush","Shadow Ghoul","Battle Phase","Shadow Ghoul attacks","Dark Sage"
  ],
  15:[
    "Activate Mystic Plasma Zone","Activate Axe of Despair","Ryu-Kishin Powered",
    "Activate Tailor of the Fickle","Sword of Deep-Seated","Ryu-Kishin Powered","Activate DNA Surgery",
    "Machine","Activate Limiter Removal","Activate DNA Surgery","Warrior","Activate Sogen",
    "Activate Sword of Dragon's Soul","Thunder Dragon","Battle Phase","Thunder Dragon attacks",
    "Valkyrion the Magna Warrior","Tailor of the Fickle","Sword of Dragon's Soul","Ryu-Kishin Powered",
    "Ryu-Kishin Powered attacks"
  ],
  16:[
    "Activate Contract with the Abyss","Relinquished","Copycat",
    "Attack Position","Use Relinquished","Labyrinth Wall",
    "Activate Contract with the Abyss","The Masked Beast","Magician of Black Chaos",
    "Attack Position","Activate Contract with the Abyss","Magician of Black Chaos",
    "Magician of Black Chaos","Attack Position","Summon Dark Magician Girl",
    "Magician of Black Chaos","Battle Phase","Relinquished attacks",
    "Blue-Eyes White Dragon","The Masked Beast attacks","Blue-Eyes White Dragon",
    "Dark Magician Girl attacks"
  ],
  17:[
    "Use Thousand-Eyes Restrict","Blue-Eyes White Dragon","Summon Tsukuyomi",
    "Thousand-Eyes Restrict","Flip Summon Thousand-Eyes Restrict","Use Thousand-Eyes Restrict",
    "Blue-Eyes White Dragon","Battle Phase","Thousand-Eyes Restrict attacks",
    "Blue-Eyes White Dragon","Book of Moon","Thousand-Eyes Restrict",
    "Tsukuyomi attacks"
  ],
  18:[
    "Activate Book of Moon","Blue-Eyes White Dragon","Use Relinquished",
    "Face-down card","Battle Phase","Relinquished attacks",
    "Blue-Eyes White Dragon"
  ],
  19:[
    "Activate A Legendary Ocean","Summon Suijin","Mushroom Man","Activate Metamorphosis","Suijin",
    "Mokey Mokey King","Attack Position","Flip Summon Hane-Hane","Mokey Mokey King","Yes","Attack Position",
    "Activate Metamorphosis","Mokey Mokey","Thousand-Eyes Restrict","Attack Position",
    "Activate Mystic Plasma Zone","Use Thousand-Eyes Restrict","Blue-Eyes Ultimate Dragon","Battle Phase",
    "Thousand-Eyes Restrict attacks","Master of Oz"
  ],
  20:[
    "Activate Book of Moon","Blue-Eyes White Dragon","Activate Book of Taiyou","Toon Gemini Elf",
    "Battle Phase","Toon Gemini Elf attacks","Attack directly","End Battle Phase",
    "Summon Magician of Faith","Activate Ultimate Offering","Use Ultimate Offering","Summon Man-Eater Bug",
    "Use Ultimate Offering","Summon Blue-Eyes White Dragon",[0, 1],"Use Ultimate Offering",
    "Summon Catapult Turtle","Toon Gemini Elf","Use Catapult Turtle","Blue-Eyes White Dragon"
  ],
  21:[
    "Summon Yata-Garasu","Activate Mystic Box","Timeater","Yata-Garasu","Activate Sword of Deep-Seated",
    "Celtic Guardian","Activate Sword of Deep-Seated","Celtic Guardian","Battle Phase",
    "Celtic Guardian attacks","Gradius","Book of Moon","Celtic Guardian","Legacy of Yata-Garasu",
    "Draw 2 cards","Muka Muka attacks","Yata-Garasu"
  ],
  22:[
    "Summon Slot Machine",[0, 2],"Activate Butterfly Dagger - Elma","Gearfried the Iron Knight","Yes",
    "+Gust","Spell Absorption","Activate Butterfly Dagger - Elma","Gearfried the Iron Knight","Yes","+Gust",
    "Mirror Wall","Activate Premature Burial","Blue-Eyes White Dragon","Attack Position",
    "Activate Butterfly Dagger - Elma","Zolga","Battle Phase","Slot Machine attacks",
    "Gearfried the Iron Knight","Zolga attacks","Blue-Eyes White Dragon attacks"
  ],
  23:[
    "Summon Gravekeeper's Assailant","Activate Spell Reproduction","Banner of Courage",
    "Tailor of the Fickle","Heart of Clear Water","Activate Ojama Trio","Activate Heart of Clear Water",
    "Ojama Token","Activate Necrovalley","Battle Phase","Gravekeeper's Assailant attacks","Ojama Token",
    "Ojama Token","Zombyra the Dark attacks","Ojama Token","Zombyra the Dark attacks","Ojama Token"
  ],
  24:[
    "Activate Megamorph","Giant Red Seasnake","Activate Megamorph","Great White","Battle Phase",
    "Mystical Elf attacks","Blue-Eyes White Dragon","Great White attacks","Blue-Eyes White Dragon",
    "Giant Red Seasnake attacks","Giant Red Seasnake"
  ],
  // Advanced
  25:[
    "Activate Megamorph","Giant Red Seasnake","Activate Megamorph","Harpie Lady","Activate Megamorph",
    "Ryu-Kishin","Battle Phase","Giant Red Seasnake attacks","Celtic Guardian","Ryu-Kishin attacks",
    "Giant Red Seasnake","Harpie Lady attacks","Robotic Knight"
  ],
  26:[
    "Activate Big Bang Shot","Mystical Elf","Activate Giant Trunade","Activate Big Bang Shot",
    "D.D. Warrior","Battle Phase","D.D. Warrior attacks","Spirit Reaper","Maha Vailo attacks"
  ],
  27:[
    "Activate Temple of the Kings","Set Divine Wrath","Flip Summon Ameba","Activate Mystic Box",
    "Wall of Illusion","Ameba","+Divine Wrath","Creature Swap","Activate Autonomous Action Unit",
    "Wall of Illusion","Activate Monster Reincarnation","Reinforcements","Ameba","Use Abyss Soldier",
    "Ameba","Messenger of Peace","Battle Phase","Abyss Soldier attacks","Wall of Illusion attacks",
    "The Fiend Megacyber attacks"
  ],
  28:[
    "Activate Twin Swords of Flashing Light - Tryce","Wattkid","Rod of Silence - Kay'est",
    "Activate Shooting Star Bow - Ceal","Slate Warrior","Activate Wicked-Breaking Flamberge - Baou",
    "Wattkid","Butterfly Dagger - Elma","Activate Gravity Axe - Grarl","Wattkid","Battle Phase",
    "Wattkid attacks","Slate Warrior","Wattkid attacks"
  ],
  29:[
    "Activate Dark Room of Nightmare","Activate Black Pendant","Sasuke Samurai","Activate Black Pendant",
    "Sasuke Samurai","Activate Darkness Approaches","Summoned Skull","Blue-Eyes White Dragon",
    "Blue-Eyes White Dragon","Summon Panther Warrior","Battle Phase",2,"Face-down monster",
    "Sasuke Samurai attacks","Panther Warrior attacks","Sasuke Samurai"
  ],
  30:[
    "Activate Dark Room of Nightmare","Activate Book of Moon","Summoned Skull","Summon Great White",
    "Activate Black Pendant","Great White","Activate Black Pendant","Great White","Battle Phase",
    "Cannon Soldier attacks","Face-down monster","Magician of Faith attacks","Great White attacks",
    "End Battle Phase","Use Cannon Soldier","Magician of Faith","Use Cannon Soldier","Great White",
    "Use Cannon Soldier","Cannon Soldier"
  ],
  31:[
    "Summon Makyura the Destructor","Battle Phase","Makyura the Destructor attacks",
    "Beautiful Headhuntress","Rope of Life","Call of the Haunted","Makyura the Destructor",
    "Makyura the Destructor attacks","Beautiful Headhuntress","+Rope of Life","Attack Position",
    "Call of the Haunted","Dark Scorpion - Chick the Yellow","Makyura the Destructor attacks",
    "Byser Shock attacks","Dark Scorpion - Chick the Yellow attacks","None"
  ],
  32:[
    "Activate Premature Burial","Exiled Force","Attack Position","Use Exiled Force","Dark Magician",
    "Activate Fairy of the Spring","Premature Burial","Activate Miracle Restoring","Tower of Babel",
    "Tower of Babel","Dark Magician","Attack Position","Activate Tower of Babel",
    "Activate Tribute to the Doomed","Dark Magician","Premature Burial","Use Royal Magical Library",
    "Activate Miracle Restoring","Tower of Babel","Tower of Babel","Dark Magician","Attack Position",
    "Activate Soul Reversal","+Emergency Provisions","Soul Reversal",-1,"Man-Eater Bug",
    "Activate Toon World","Summon Breaker the Magical Warrior","Activate Mega Ton Magical Cannon",
    "Breaker the Magical Warrior","Royal Magical Library","Royal Magical Library","Royal Magical Library",
    "Tower of Babel","Tower of Babel","Tower of Babel","Tower of Babel","Tower of Babel","Tower of Babel",
    "Battle Phase","Breaker the Magical Warrior attacks","Dark Magician attacks"
  ],
  33:[
    "End Turn","Berserk Gorilla"
  ],
  34:[
    "Summon Archfiend of Gilfer","Banisher of the Light","Activate Book of Moon",
    "Jinzo","Activate Graverobber","Invigoration",
    "Activate Graverobber","Lightning Vortex","Activate Graverobber",
    "Nitro Unit","Activate Lightning Vortex","Woodland Sprite",
    "Activate Dimension Distortion","Woodland Sprite","Attack Position",
    "Activate Temple of the Kings","Set The Spell Absorbing Life","Activate The Spell Absorbing Life",
    "Activate Invigoration","Woodland Sprite","Activate Nitro Unit",
    "Jinzo","Attack Position: Man-Eater Bug","Battle Phase",
    "Archfiend of Gilfer attacks","Jinzo","Woodland Sprite attacks",
    "Man-Eater Bug attacks","End Battle Phase","Use Woodland Sprite",
    "Activate Cemetary Bomb"
  ],
  35:[
    "Activate Polymerization","Blue-Eyes Ultimate Dragon","Yes","Attack Position",
    "Flip Summon Magician of Faith","Polymerization","Activate Monster Reincarnation","Baby Dragon",
    "Mystical Sheep #1","Activate Polymerization","Dark Paladin","Attack Position",
    "Summon Blue-Eyes White Dragon",[1, 2],"Activate Stop Defense","Obnoxious Celtic Guard",
    "Activate Fairy Meteor Crush","Blue-Eyes Ultimate Dragon","Battle Phase",
    "Blue-Eyes White Dragon attacks","Obnoxious Celtic Guard","Dark Paladin attacks",
    "Obnoxious Celtic Guard","Blue-Eyes Ultimate Dragon attacks","The Unhappy Maiden"
  ],
  36:[
    "Activate Shinato's Ark","Shinato, King of a Higher Plane","Judge Man","Night Assailant",
    "Penguin Soldier","Defense Position","Summon Penguin Soldier","Activate The Shallow Grave",
    "Kycoo the Ghost Destroyer","Activate Ceasefire","Battle Phase","Penguin Soldier attacks","Jirai Gumo",
    "Blue-Eyes White Dragon attacks","Des Kangaroo","Zero Gravity",
    "Shinato, King of a Higher Plane attacks","Reflect Bounder","Kycoo the Ghost Destroyer attacks",[0, 1]
  ],
  // Ultimate Masters, original numbers 16, 18, 22 and 29.
  37:[
    "Summon Emissary of the Afterlife","Activate Axe of Despair","Mystic Tomato","Battle Phase",
    "Emissary of the Afterlife attacks","Mine Golem","Mystic Tomato attacks","Summoned Skull",
    "Yes","Emissary of the Afterlife",0,"End Battle Phase","Activate Backup Soldier",[0,1,2]
  ],
  38:[
    "Battle Phase","Amazoness Chain Master attacks","Gadget Soldier","Yes","Kuriboh","Kuriboh",
    "End Battle Phase","Summon Kuriboh","Activate Multiply","Kuriboh",
    ...Array(4).fill(["Use Cannon Soldier","Kuriboh Token"]).flat(),"Use Cannon Soldier","Cannon Soldier"
  ],
  39:[
    "Activate Mystical Space Typhoon","Skill Drain","Flip Summon Apprentice Magician","Apprentice Magician",
    "Flip Summon Lady Ninja Yae","Battle Phase","Apprentice Magician attacks","Troop Dragon","Yes",
    "Magician of Faith","Desert Sunlight","Mystical Space Typhoon","Troop Dragon",
    "Mystical Space Typhoon","Face-down card","Lady Ninja Yae attacks","Troop Dragon attacks",
    "Magician of Faith attacks","Wynn the Wind Charmer attacks"
  ],
  40:[
    "Activate Lightning Vortex","Makyura the Destructor","Activate Ultimate Offering",
    "Activate Monster Reincarnation","Maju Garzett","Makyura the Destructor",
    "Summon Makyura the Destructor","Attack Position: Gear Golem the Moving Fortress","Battle Phase",
    "Gear Golem the Moving Fortress attacks","Servant of Catabolism attacks","Makyura the Destructor attacks",
    "End Battle Phase","Activate Ojama Trio","Use Ultimate Offering",
    "Summon Gandora the Dragon of Destruction",[0, 1],"Use Gandora the Dragon of Destruction"
  ],
  wc07_15: [
    "Summon Luster Dragon #2","Goblin Attack Force","Activate Demotion",
    "Spirit Reaper","Battle Phase","Luster Dragon #2 attacks",
    "End Battle Phase","Activate The Shallow Grave","Goblin Attack Force",
    "Activate Thunder Crash"
  ],
  wc07_02: [
    "Activate Creature Swap","Van'Dalgyon the Dark Dragon Lord","Summon Summoned Skull",
    "Spirit Reaper","Activate Owner's Seal","Activate Megamorph",
    "Van'Dalgyon the Dark Dragon Lord","Battle Phase","Van'Dalgyon the Dark Dragon Lord attacks",
    "Summoned Skull attacks"
  ],
  wc07_06: [
    "Activate Metal Reflect Slime","Activate Metal Reflect Slime","Activate Confiscation",
    "Blue-Eyes White Dragon","Summon The Wicked Eraser",[0, 1, 2],
    "Activate Creature Swap","The Wicked Eraser","Activate The Shallow Grave",
    "Big Koala","Activate Book of Taiyou","Big Koala",
    "Activate Book of Taiyou","Face-down card","Battle Phase",
    "Blue-Eyes White Dragon attacks","Blue-Eyes White Dragon","Big Koala attacks",
    "The Wicked Eraser"
  ],
  wc07_14: [
    "Activate Autonomous Action Unit","Granadora","Battle Phase",
    "Granadora attacks","Berserk Gorilla","Summoned Skull attacks",
    "Sea Serpent Warrior of Darkness","End Battle Phase","Activate Tremendous Fire"
  ],
  wc07_01: [
    "Activate Autonomous Action Unit","Gren Maju Da Eiza","Summon Blue-Eyes White Dragon",
    [0, 1],"Activate Call of the Haunted","Summoned Skull",
    "Activate Change of Heart","Guardian Sphinx","Activate Megamorph",
    "Blue-Eyes White Dragon","Activate Mage Power","Blue-Eyes White Dragon",
    "Battle Phase","Blue-Eyes White Dragon attacks","Summoned Skull attacks"
  ],
  wc07_25: [
    "Activate Mind Control","Cannon Soldier","Activate Windstorm of Etaqua",
    "+Tragedy","Activate Monster Reborn","Perfect Machine King",
    "Attack Position","Battle Phase","Perfect Machine King attacks",
    "Spirit Reaper","Cyber-Stein attacks","Spirit Reaper",
    "End Battle Phase","Use Cannon Soldier","Cyber-Stein",
    "Use Cannon Soldier","Perfect Machine King"
  ],
  wc07_35: [
    "Activate Mystic Box","Serpentine Princess","Despair from the Dark",
    "Use Call of the Mummy","Ryu Kokki","Attack Position",
    "Summon Castle of Dark Illusions","Activate Offerings to the Doomed","Despair from the Dark",
    "Activate Book of Life","Despair from the Dark","Serpentine Princess",
    "Attack Position","Battle Phase","Ryu Kokki attacks",
    "Magician of Black Chaos","Despair from the Dark attacks","Castle of Dark Illusions attacks"
  ],
  wc07_40: [
    "Activate Book of Moon","Penguin Soldier","Summon Tsukuyomi",
    "Man-Eater Bug","Flip Summon Penguin Soldier",[0, 1],
    "Activate Swords of Revealing Light","Activate The Shallow Grave","Gemini Elf",
    "Activate Nobleman of Crossout","Face-down card","Activate Book of Taiyou",
    "Gemini Elf","Battle Phase","Gemini Elf attacks"
  ],
  wc07_56: [
    "Summon Pinch Hopper","Battle Phase","Pinch Hopper attacks",
    "Sasuke Samurai","Des Counterblow","Insect Knight attacks",
    "Call of the Haunted","Insect Knight","Insect Knight attacks",
    "End Battle Phase","Activate Thunder Crash","Drill Bug",
    "Activate Sparks"
  ],
  wc07_s002: [
    "Activate Demotion","Cyber-Tech Alligator","Activate Gift of the Martyr",
    "Dark Magician","Cyber-Tech Alligator","Summon Thousand-Eyes Idol",
    "Set Thousand Knives","Activate Mage Power","Cyber-Tech Alligator",
    "Activate Sword of the Soul-Eater","Cyber-Tech Alligator","Battle Phase",
    "Cyber-Tech Alligator attacks","Gate Guardian"
  ],
  wc07_37: [
    "Activate Mystical Space Typhoon","Face-down card","Flip Summon Copycat",
    "Patrician of Darkness","Flip Summon Guardian Sphinx","Activate Dust Tornado",
    "Face-down card","Flip Summon Penguin Soldier",[],
    "Activate United We Stand","Copycat","Activate Megamorph",
    "Guardian Sphinx","Battle Phase","Copycat attacks",
    "Guardian Sphinx attacks","Penguin Soldier attacks"
  ],
  wc07_39: [
    "Activate Mask of Restrict","Activate Skill Drain","Flip Summon Man-Eater Bug",
    "Activate Creature Swap","Man-Eater Bug","Activate Emergency Provisions",
    "Skill Drain",-1,"Summon Breaker the Magical Warrior",
    "Use Breaker the Magical Warrior","Swords of Revealing Light","Battle Phase",
    "Doomcaliber Knight attacks","Man-Eater Bug","Breaker the Magical Warrior attacks"
  ],
  wc07_47: [
    "Flip Summon Hane-Hane","Night Assailant","Activate Malice Dispersion",
    "Night Assailant","Dekoichi the Battlechanted Locomotive","Set Dekoichi the Battlechanted Locomotive",
    "Activate Acid Trap Hole","Dekoichi the Battlechanted Locomotive","Flip Summon Hane-Hane",
    "Night Assailant","Activate Silver Bow and Arrow","Hoshiningen",
    "+Magic Jammer","Night Assailant","Dekoichi the Battlechanted Locomotive",
    "Activate Ultimate Offering","Use Ultimate Offering","Set Dekoichi the Battlechanted Locomotive",
    "Activate Book of Taiyou","Dekoichi the Battlechanted Locomotive","Use Ultimate Offering",
    "Summon Gilford the Lightning (3 Tributes)",[0, 1, 3],"Battle Phase",
    "Gilford the Lightning attacks","Hoshiningen attacks"
  ],
  wc07_s001: [
    "Activate Soul Reversal","Dragon Piper","Activate Pot of Greed",
    "Summon Judge Man","Gravekeeper's Spy","Activate Ring of Magnetism",
    "Judge Man","Activate Book of Moon","Needle Worm",
    "Battle Phase","Skelengel attacks","Face-down monster",
    "Judge Man attacks","The Bistro Butcher","Book of Moon",
    "Needle Worm","Rush Recklessly","Skelengel",
    "Skelengel attacks","Face-down monster","Attack Position",
    "Attack Position","Attack Position","Tailor of the Fickle",
    "Twin Swords of Flashing Light - Tryce","Spirit Reaper","Call of the Haunted",
    "Blue-Eyes White Dragon","Despair from the Dark attacks","The Bistro Butcher",
    "Despair from the Dark attacks","Despair from the Dark attacks","Blue-Eyes White Dragon attacks"
  ],
  wc07_s004: [
    "Activate Raigeki","Activate Black Pendant","Big Koala",
    "Flip Summon Man-Eater Bug","Big Koala","Yes",
    "Attack Position","Activate Butterfly Dagger - Elma","Archfiend of Gilfer",
    "Battle Phase","Archfiend of Gilfer attacks","Green Baboon, Defender of the Forest attacks",
    "Green Baboon, Defender of the Forest attacks","Green Baboon, Defender of the Forest attacks","Man-Eater Bug attacks"
  ],
};
function attempt(row,steps){
  let count=0;
  const ctrl={choose(d,r){
    assert(++count<100,row.id);
    if(r.type==="respond" && !String(steps?.[0]).startsWith("+"))return r.options.length-1;
    const labels=r.options.map(o=>o.label??(o.zone?d.name(o.zone.card):o.card?d.name(o.card):"?"));
    const next=steps?steps.shift():r.type==="main"?"End Turn":0;
    if(Array.isArray(next)){
      assert(next.length>=r.min && next.length<=r.max && new Set(next).size===next.length);
      assert(next.every(i=>i>=0 && i<labels.length));
      return next;
    }
    if(next===-1){assert(r.cancel && r.min===0);return -1;}
    assert.notEqual(next,undefined,row.id+" unexpected choice "+r.prompt);
    if(String(next).startsWith("+"))assert.equal(r.type,"respond");
    const label=String(next).replace(/^\+/,"");
    const i=typeof next==="number"?next:labels.indexOf(label);
    assert(i>=0&&i<labels.length,row.id+" "+next+" in "+labels.join("|"));
    return r.max>1?[i]:i;
  }};
  return DuelPuzzles.create(row,{controllers:[ctrl,DM.ai()]});
}
(async()=>{
  const snapshot=JSON.stringify(DUEL_PUZZLES),cards=[];
  assert.equal(DUEL_PUZZLES.length,55);
  assert.deepEqual(DuelPuzzles.tiers,["Beginner","Intermediate","Advanced"]);
  const groups=DuelPuzzles.groups();
  for(const [tier,rows] of groups.entries()){
    assert.deepEqual(rows.slice(0,12),DUEL_PUZZLES.slice(tier*12,tier*12+12));
  }
  assert.deepEqual(groups.map(rows=>rows.slice(12).map(row=>row.id)),
    [
      ["wct06_18", "wc07_15", "wc07_02", "wc07_06", "wc07_14"],
      ["wct06_16", "wct06_29", "wc07_01", "wc07_25", "wc07_35", "wc07_40", "wc07_56", "wc07_s002"],
      ["wct06_22", "wc07_37", "wc07_39", "wc07_47", "wc07_s001", "wc07_s004"]
    ]);
  for(const [i,row] of DUEL_PUZZLES.entries()){
    if(i>=40)assert(row.id.startsWith("wc07_"));
    else if(i>=36)assert.equal(row.id,"wct06_"+[16,18,22,29][i-36]);
    else assert.equal(row.id,["begin","inter","advance"][Math.floor(i/12)]+"_"+String(i%12+1).padStart(2,"0"));
    const d=attempt(row);
    assert.equal(d.turnPlayer,0);
    assert.equal(d.phase,"main1");
    for(const [p,src] of row.players.entries()){
      const pl=d.players[p];
      assert.equal(pl.lp,src.lp);
      for(const k of ["hand","deck","fusion","grave","banished"]){
        assert.deepEqual(pl[k].map(c=>c.no),src[k]);
        cards.push(...src[k]);
      }
      assert.equal(pl.zones.filter(Boolean).length,src.zones.length);
      for(const [slot,no,up,def] of src.zones){
        const z=pl.zones[slot];
        assert.deepEqual([z.card.no,+z.faceUp,+z.defense],[no,up,def]);
        if(no===0){
          assert.equal(z.card.token.name,"Sheep Token");
          assert(z.data.cannotTribute);
        }else cards.push(no);
      }
    }
    for(const [p,a,q,b] of row.equips){
      const eq=d.players[p].zones[a],target=d.players[q].zones[b];
      assert.equal(eq.equippedTo,target);
      if(DM.effectOf(eq.card.no).equipShield)assert.equal(target.data.shield,eq);
      else assert(target.links.some(l=>l.from===eq&&l.stats));
    }
    if(row.id==="advance_09"){
      assert(!d.mainActions(0).some(o=>o.label==="Activate Ring of Destruction"));
    }
    const end=await d.run();
    // Toll makes the attack optional. Ectoplasmer can tribute Berserk
    // Gorilla for exactly 1000 damage before the turn limit is checked.
    if(row.id==="advance_09")assert.deepEqual(end,{winner:0,reason:"lp"});
    else assert.equal(end.reason,"turn-limit",row.id);
    const steps=(solutions[row.id]??solutions[i+1]).slice();
    const fresh=attempt(row,steps);
    assert.notEqual(fresh.players[0].zones,d.players[0].zones);
    assert.equal((await fresh.run()).winner,0,row.id);
    assert.equal(steps.length,0,row.id+" unused steps "+steps);
    const inputs=(solutions[row.id]??solutions[i+1]).slice();
    const standard=attempt(row,inputs);
    standard.opts.puzzle=false;
    // Fixtures already start at Main Phase 1, after Draw and Standby.
    standard.beginTurn=async()=>true;
    await standard.playTurn();
    assert.equal(standard.over?.winner,0,row.id+" regular duel");
    assert.equal(inputs.length,0,row.id+" unused regular duel steps");
  }
  assert.equal(cards.length,3195);
  assert.equal(new Set(cards).size,526);


  assert.equal(JSON.stringify(DUEL_PUZZLES),snapshot);
  console.log("All 55 setups and turn limits checked. All solutions won in both puzzle and regular duel modes.");
})();
