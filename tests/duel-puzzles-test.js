"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["cards","anime","manga","video-games","toei","game-prints","puzzles"])require("../data/duel-"+file);
for(const file of ["engine","anime","manga","video-games","puzzles"])require("../game/duel-"+file);
const DM=DuelMonsters;
// Controller inputs only. "+" answers a response window, arrays select
// multiple cards, and -1 stops sending cards for Emergency Provisions.
// Timing cross-check: https://gamefaqs.gamespot.com/ds/920752-yu-gi-oh-nightmare-troubadour/faqs/38994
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
    "Battle Phase","Zombyra the Dark attacks","Panther Warrior","Ring of Destruction","Zombyra the Dark"
  ],
  7:[
    "Flip Summon Penguin Soldier",[3, 4],"Summon Steel Ogre Grotto #2","Penguin Soldier","Battle Phase",
    "Steel Ogre Grotto #2 attacks","Wall of Illusion","Muka Muka attacks","Mushroom Man attacks"
  ],
  8:[
    "Activate Shield & Sword","Summon Star Boy","Attack Position: Mystical Elf",
    "Attack Position: Toon Alligator","Battle Phase","Toon Alligator attacks","King of Yamimakai",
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
    "Activate Contract with the Abyss","Relinquished","Dark Magician","Attack Position","Use Relinquished",
    "Labyrinth Wall","Activate Contract with the Abyss","The Masked Beast","Magician of Black Chaos",
    "Attack Position","Activate Contract with the Abyss","Magician of Black Chaos",
    "Magician of Black Chaos","Attack Position","Summon Dark Magician Girl","Magician of Black Chaos",
    "Battle Phase","Relinquished attacks","Blue-Eyes White Dragon","The Masked Beast attacks",
    "Blue-Eyes White Dragon","Dark Magician Girl attacks"
  ],
  17:[
    "Use Thousand-Eyes Restrict","Blue-Eyes White Dragon","Activate Book of Moon","Thousand-Eyes Restrict",
    "Flip Summon Thousand-Eyes Restrict","Use Thousand-Eyes Restrict","Blue-Eyes White Dragon",
    "Summon Tsukuyomi","Thousand-Eyes Restrict","Flip Summon Thousand-Eyes Restrict",
    "Use Thousand-Eyes Restrict","Blue-Eyes White Dragon","Battle Phase","Thousand-Eyes Restrict attacks"
  ],
  18:[
    "Use Relinquished","Blue-Eyes White Dragon","Activate Book of Moon","Relinquished",
    "Flip Summon Relinquished","Use Relinquished","Blue-Eyes White Dragon","Summon Tsukuyomi",
    "Relinquished","Flip Summon Relinquished","Use Relinquished","Blue-Eyes White Dragon","Battle Phase",
    "Relinquished attacks"
  ],
  19:[
    "Activate A Legendary Ocean","Summon Suijin","Mushroom Man","Activate Metamorphosis","Suijin",
    "Mokey Mokey King","Attack Position","Flip Summon Hane-Hane","Mokey Mokey King","Yes","Attack Position",
    "Activate Metamorphosis","Mokey Mokey","Thousand-Eyes Restrict","Attack Position",
    "Activate Mystic Plasma Zone","Use Thousand-Eyes Restrict","Blue-Eyes Ultimate Dragon","Battle Phase",
    "Thousand-Eyes Restrict attacks","Master of Oz"
  ],
  20:[
    "Activate Book of Moon","Blue-Eyes White Dragon","Set Toon Gemini Elf","Activate Book of Taiyou",
    "Toon Gemini Elf","Activate Toon World","Battle Phase","Toon Gemini Elf attacks","Attack directly",
    "End Battle Phase","Activate Ultimate Offering","Use Ultimate Offering","Summon Magician of Faith",
    "Use Ultimate Offering","Summon Catapult Turtle","Magician of Faith","Use Catapult Turtle",
    "Toon Gemini Elf","Use Catapult Turtle","Catapult Turtle"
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
    "Summon Makyura the Destructor","Set Call of the Haunted","Battle Phase",
    "Makyura the Destructor attacks","Beautiful Headhuntress","Byser Shock attacks",
    "Beautiful Headhuntress","+Rope of Life","Attack Position","Byser Shock attacks",
    "Beautiful Headhuntress","Call of the Haunted","Dark Scorpion - Chick the Yellow",
    "Dark Scorpion - Chick the Yellow attacks","Return a card on the field to the hand",
    "Call of the Haunted","Call of the Haunted","Dark Scorpion - Chick the Yellow",
    "Dark Scorpion - Chick the Yellow attacks","Return a card on the field to the hand",
    "Call of the Haunted","Call of the Haunted","Makyura the Destructor","Makyura the Destructor attacks"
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
    "Flip Summon Swarm of Locusts","Begone, Knave!","Flip Summon Dark Jeroid","Swarm of Locusts",
    "Activate Rush Recklessly","Swarm of Locusts","Activate Ring of Destruction","Swarm of Locusts",
    "End Turn","Dark Jeroid"
  ],
  34:[
    "Summon Archfiend of Gilfer","Banisher of the Light","Activate Book of Moon","Jinzo",
    "Activate Graverobber","Invigoration","Activate Graverobber","Lightning Vortex","Activate Graverobber",
    "Nitro Unit","Activate Lightning Vortex","Woodland Sprite","Activate Dimension Distortion",
    "Woodland Sprite","Attack Position","Set The Spell Absorbing Life","Activate The Spell Absorbing Life",
    "Activate Invigoration","Woodland Sprite","Activate Nitro Unit","Jinzo",
    "Attack Position: Man-Eater Bug","Battle Phase","Archfiend of Gilfer attacks","Jinzo",
    "Woodland Sprite attacks","Man-Eater Bug attacks","End Battle Phase","Use Woodland Sprite",
    "Set Cemetary Bomb","Activate Cemetary Bomb"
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
  // These solutions need NT-era errata, custom Toon exceptions or a
  // second manual Flip Summon. All others also work under regular rules.
  const legacy=new Set([6,8,16,17,18,20,31,33,34]);
  const snapshot=JSON.stringify(DUEL_PUZZLES),cards=[];
  assert.equal(DUEL_PUZZLES.length,36);
  for(const [i,row] of DUEL_PUZZLES.entries()){
    assert.equal(row.id,["begin","inter","advance"][Math.floor(i/12)]+"_"+String(i%12+1).padStart(2,"0"));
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
        cards.push(no);
      }
    }
    for(const [p,a,q,b] of row.equips){
      const eq=d.players[p].zones[a],target=d.players[q].zones[b];
      assert.equal(eq.equippedTo,target);
      assert(target.links.some(l=>l.from===eq&&l.stats));
    }
    if(row.id==="begin_06"){
      const ring=()=>d.mainActions(0).some(o=>o.label==="Activate Ring of Destruction");
      assert(ring());
      d.opts.puzzle=false;
      assert(!ring());
      d.opts.puzzle=true;
    }
    const end=await d.run();
    // Toll makes the attack optional. Ectoplasmer can tribute Berserk
    // Gorilla for exactly 1000 damage before the turn limit is checked.
    if(row.id==="advance_09")assert.deepEqual(end,{winner:0,reason:"lp"});
    else assert.equal(end.reason,"turn-limit",row.id);
    const steps=solutions[i+1].slice();
    const fresh=attempt(row,steps);
    assert.notEqual(fresh.players[0].zones,d.players[0].zones);
    assert.equal((await fresh.run()).winner,0,row.id);
    assert.equal(steps.length,0,row.id+" unused steps "+steps);
    if(!legacy.has(i+1)){
      const inputs=solutions[i+1].slice();
      const standard=attempt(row,inputs);
      standard.opts.puzzle=false;
      // Fixtures already start at Main Phase 1, after Draw and Standby.
      standard.beginTurn=async()=>true;
      await standard.playTurn();
      assert.equal(standard.over?.winner,0,row.id+" regular duel");
      assert.equal(inputs.length,0,row.id+" unused regular duel steps");
    }
  }
  assert.equal(cards.length,2945);
  assert.equal(new Set(cards).size,451);
  assert.equal(JSON.stringify(DUEL_PUZZLES),snapshot);
  console.log("36 puzzle setups and turn limits checked, 36 puzzles cleared.");
})();
