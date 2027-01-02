"use strict";
const assert=require("node:assert/strict");
global.window=global;
for(const file of ["cards","anime","manga","video-games","toei","game-prints","puzzles","wct06","wc07","gx","spirit","links"])require("../data/duel-"+file);
for(const file of ["engine","anime","manga","video-games","puzzles"])require("../game/duel-"+file);
require("../game/duel");
require("../game/kame-game");
const DM=DuelMonsters;
// Controller inputs only. "+" answers a response window, arrays select
// multiple cards, and -1 stops sending cards for Emergency Provisions.
// Timing cross-check: https://gamefaqs.gamespot.com/ds/920752-yu-gi-oh-nightmare-troubadour/faqs/38994
// Ultimate Masters: https://gamefaqs.gamespot.com/gba/930982-yu-gi-oh-ultimate-masters-world-championship-tournament-2006/faqs/41738
// WC07 original solutions: https://gamefaqs.gamespot.com/ds/937148-yu-gi-oh-world-championship-2007/faqs/47598
const solutions={
  // Reconstructed Duel Links quizzes
  dl_1:["Summon Axe Raider", "Battle Phase", "Axe Raider attacks"],
  dl_2:["Summon Judge Man", "Saggi the Dark Clown", "Battle Phase", "Judge Man attacks", "Curse of Dragon"],
  dl_3:["Summon Gaia The Fierce Knight", [0, 1], "Battle Phase", "Gaia The Fierce Knight attacks", "Battle Ox"],
  dl_4:["Flip Summon Feral Imp", "Battle Phase", "Feral Imp attacks", "Rock Ogre Grotto #1"],
  dl_5:["Battle Phase", "Axe Raider attacks", "Beautiful Headhuntress", "Celtic Guardian attacks", "Hero of the East", "Roboyarou attacks"],
  dl_6:["Activate Block Attack", "Axe Raider", "Summon Baby Dragon", "Battle Phase", "Baby Dragon attacks", "Axe Raider", "Battle Warrior attacks"],
  dl_7:["Activate Banner of Courage", "Battle Phase", "Trakodon attacks", "Cyber Falcon"],
  dl_8:["Activate Reinforcements", "Silver Fang", "Battle Phase", "Silver Fang attacks", "The Snake Hair"],
  dl_9:["Activate Order to Charge", "Mammoth Graveyard", "Blue-Eyes Ultimate Dragon", "Summon Blackland Fire Dragon", "Battle Phase", "Blackland Fire Dragon attacks"],
  dl_10:["Activate De-Spell", "Dark Energy", "Battle Phase", "Lady of Faith attacks", "Ryu-Kishin"],
  dl_11:["Activate Remove Trap", "Mirror Wall", "Battle Phase", "Blue-Eyes White Dragon attacks", "Dark Magician"],
  dl_12:["Use Karate Man", "Battle Phase", "Karate Man attacks", "Faith Bird"],
  dl_13:["Flip Summon Hane-Hane", "King of Yamimakai", "Summon Claw Reacher", "Battle Phase", "Hane-Hane attacks", "Claw Reacher attacks"],
  dl_14:["Activate Mountain", "Battle Phase", "Crawling Dragon attacks", "Bottom Dweller", "Baby Dragon attacks"],
  dl_15:["Activate Polymerization", "Blue-Eyes Ultimate Dragon", "Attack Position", "Battle Phase", "Blue-Eyes Ultimate Dragon attacks", "Perfectly Ultimate Great Moth"],
  dl_16:["Summon Enchanting Mermaid", "Activate Turtle Oath", "Crab Turtle", "Judge Man", "Enchanting Mermaid", "Attack Position", "Battle Phase", "Crab Turtle attacks", "Judge Man"],
  dl_21:["Summon Faith Bird", "Battle Phase", "Element Magician attacks", "M-Warrior #2", "Element Magician attacks", "Faith Bird attacks"],
  dl_23:["Summon Hercules Beetle", "Saggi the Dark Clown", "Activate Shield & Sword", "Battle Phase", "Hercules Beetle attacks", "Wolf Axwielder"],
  dl_24:["Summon Sealmaster Meisei", "Activate Talisman of Trap Sealing", "Battle Phase", "Silver Fang attacks", "Gravekeeper's Vassal", "Sealmaster Meisei attacks"],
  dl_25:["Use Thunder Dragon", [0, 1], "Activate Polymerization", "Twin-Headed Thunder Dragon", "Attack Position", "Battle Phase", "Twin-Headed Thunder Dragon attacks", "Flame Swordsman"],
  dl_31:["Activate Warrior Elimination", "Summon The Hunter with 7 Weapons", "Dragon", "Battle Phase", "The Hunter with 7 Weapons attacks", "Koumori Dragon", "Alligator's Sword attacks"],
  dl_32:["Activate The Flute of Summoning Dragon", [0, 1], "Attack Position", "Attack Position", "Summon Curse of Dragon", "Lord of D.", "Battle Phase", "Seiyaryu attacks", "Thousand Dragon", "Serpent Night Dragon attacks", "Judge Man", "Curse of Dragon attacks", "Battle Ox"],
  dl_33:["Set Nuvia the Wicked", "Activate Book of Taiyou", "Nuvia the Wicked", "Battle Phase", "Ancient Elf attacks", "Sonic Maid", "Nuvia the Wicked attacks"],
  dl_UR1:["Summon Goblin Calligrapher", "Flip Summon Summoner of Illusions", "Goblin Calligrapher", "Blue-Eyes Ultimate Dragon", "Attack Position", "Battle Phase", "Blue-Eyes Ultimate Dragon attacks", "Horn Imp", "Summoner of Illusions attacks"],
  dl_UR2:["Set Wynn the Wind Charmer", "Activate Book of Taiyou", "Wynn the Wind Charmer", "Harpie Lady Sisters", "Battle Phase", "Wynn the Wind Charmer attacks", "Harpie Lady Sisters attacks"],
  dl_AD1:["Battle Phase", "Yomi Ship attacks", "Dark Magician", "+Michizure", "Blue-Eyes White Dragon", "Levia-Dragon - Daedalus attacks"],
  dl_AD2:["Flip Summon Arsenal Summoner", "Guardian of the Throne Room", "Summon Guardian of the Throne Room", "Battle Phase", "Arsenal Summoner attacks", "Guardian of the Throne Room attacks"],
  dl_AD3:["Battle Phase", "Gyaku-Gire Panda attacks", "Battle Warrior", "Gora Turtle of Illusion attacks"],
  dl_NI2:["Activate Doriado's Blessing", "Elemental Mistress Doriado", "Guardian Ceal", "Attack Position", "Activate Fuh-Rin-Ka-Zan", "Destroy all their monsters", "Activate Autonomous Action Unit", "Don Turtle", "Battle Phase", "Elemental Mistress Doriado attacks", "Don Turtle attacks"],
  dl_NI3:["Activate Shooting Star Bow - Ceal", "Feral Imp", "Summon Guardian Ceal", "Activate Gravity Axe - Grarl", "Guardian Ceal", "Special Summon Guardian Grarl", "Attack Position", "Battle Phase", "Guardian Ceal attacks", "Feral Imp", "Guardian Grarl attacks"],
  dl_FT1:["Summon The Agent of Creation - Venus", "Use The Agent of Creation - Venus", "Mystical Shine Ball", "Attack Position", "Use The Agent of Creation - Venus", "Mystical Shine Ball", "Attack Position", "Activate Sword of the Soul-Eater", "Mystical Shine Ball", "Use The Agent of Creation - Venus", "Mystical Shine Ball", "Attack Position", "Battle Phase", "Mystical Shine Ball attacks", "Mystical Shine Ball attacks"],
  dl_FT2:["Summon Infernal Flame Emperor (Flame Ruler as 2 Tributes)", "Flame Ruler", "Yes", "Flame Ruler", "Face-down card", "Battle Phase", "The Thing in the Crater attacks", "Pinch Hopper", "Twin-Headed Fire Dragon", "Attack Position", "Twin-Headed Fire Dragon attacks", "Empress Mantis", "Infernal Flame Emperor attacks"],
  dl_VR1:["Battle Phase", "Masked Sorcerer attacks", "Mystical Shine Ball", "Tailor of the Fickle", "Fairy Meteor Crush", "Asura Priest", "Asura Priest attacks", "The Agent of Creation - Venus", "Asura Priest attacks", "Mystical Shine Ball"],
  dl_VR2:["Summon Gradius", "Activate Cyclon Laser", "Gradius", "Special Summon Gradius' Option", "Gradius", "Attack Position", "Special Summon Gradius' Option", "Gradius", "Attack Position", "Battle Phase", "Gradius attacks", "Celtic Guardian", "Gradius' Option attacks", "Gradius' Option attacks"],
  dl_M2:["Summon Woodland Sprite", "Activate Black Pendant", "Woodland Sprite", "Use Woodland Sprite", "Battle Phase", "Woodland Sprite attacks"],
  dl_M5:["Summon Legion the Fiend Jester", "Use Legion the Fiend Jester", "Summon Cosmo Queen", [0, 2], "Flip Summon Rigorous Reaver", "Battle Phase", "Rigorous Reaver attacks", "Warrior Dai Grepher", "Cosmo Queen attacks", "Warrior Dai Grepher"],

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
  // Duel Academy Timed Duels, numbered as in the GBA table.
  gx_1: [
    "Activate Autonomous Action Unit", "Exodia the Forbidden One", "Summon Piranha Army", "Battle Phase",
    "Piranha Army attacks", "Exodia the Forbidden One attacks"
  ],
  gx_2: [
    "Special Summon Gilasaurus", "Attack Position", "Summon Dark Dust Spirit", "Gilasaurus",
    "Activate Autonomous Action Unit", "Invader of Darkness", "Battle Phase", "Dark Dust Spirit attacks",
    "Invader of Darkness attacks"
  ],
  gx_4: [
    "Summon Magical Scientist", "Use Magical Scientist", "Thousand-Eyes Restrict", "Attack Position",
    "Use Thousand-Eyes Restrict", "Spell Canceller", "Activate Fusion Weapon", "Thousand-Eyes Restrict",
    "Battle Phase", "Thousand-Eyes Restrict attacks", "The Fiend Megacyber"
  ],
  gx_5: [
    "Activate Call of the Haunted", "Cannon Soldier", "Summon Gearfried the Iron Knight", "Use Cannon Soldier",
    "Gearfried the Iron Knight", "Use Cannon Soldier", "Cannon Soldier"
  ],
  gx_6: [
    "Summon Marauding Captain", "Granadora", "Activate Ultra Evolution Pill", "Granadora",
    "Dark Driceratops", "Attack Position", "Battle Phase", "Marauding Captain attacks",
    "Gravekeeper's Spy", "Dark Driceratops attacks", "The Portrait's Secret"
  ],
  gx_7: [
    "Activate Book of Taiyou", "Face-down card", "Activate Change of Heart", "Balloon Lizard",
    "Activate Ultra Evolution Pill", "Balloon Lizard", "Dark Driceratops", "Attack Position",
    "Summon Man-Eater Bug", "Battle Phase", "Man-Eater Bug attacks", "Dark Driceratops attacks"
  ],
  gx_9: [
    "Summon Jinzo", "Blue-Eyes White Dragon", "Activate Back to Square One", "Kaiser Glider",
    "Face-down card", "Battle Phase", "Jinzo attacks"
  ],
  gx_12: [
    "Activate Order to Charge", "Mad Dog of Darkness", "Blue-Eyes Ultimate Dragon", "Activate Premature Burial",
    "Mad Dog of Darkness", "Attack Position", "Activate Megamorph", "Mad Dog of Darkness",
    "Activate Axe of Despair", "Mad Dog of Darkness", "Battle Phase", "Mad Dog of Darkness attacks"
  ],
  gx_15: [
    "Summon Gearfried the Iron Knight", "Activate Release Restraint", "Gearfried the Iron Knight", "Gearfried the Swordmaster",
    "Attack Position", "Activate Lightning Blade", "Gearfried the Swordmaster", "Maiden of the Aqua",
    "Battle Phase", "Gearfried the Swordmaster attacks", "Crab Turtle"
  ],
  gx_16: [
    "Summon Amphibious Bugroth MK-3", "Activate Premature Burial", "Dark Elf", "Attack Position",
    "Activate Megamorph", "Amphibious Bugroth MK-3", "Battle Phase", "Dark Elf attacks",
    "Empress Mantis", "Amphibious Bugroth MK-3 attacks", "Attack directly"
  ],
  gx_17: [
    "Summon Tribe-Infecting Virus", "Attack Position: Crass Clown", "Jinzo", "Activate DNA Surgery",
    "Beast-Warrior", "Use Tribe-Infecting Virus", "Mage Power", "Beast-Warrior",
    "Activate Call of the Haunted", "Tribe-Infecting Virus", "Battle Phase", "Tribe-Infecting Virus attacks"
  ],
  gx_18: [
    "Activate Offerings to the Doomed", "Marauding Captain", "Activate Mystic Plasma Zone", "Summon Drillago",
    "Battle Phase", "Drillago attacks", "Attack directly"
  ],
  gx_19: [
    "Activate Temple of the Kings", "Summon Mystical Beast of Serket", "Vorse Raider", "Use Temple of the Kings",
    "+Call of the Haunted", "Vorse Raider", "Blue-Eyes Ultimate Dragon", "Attack Position",
    "Battle Phase", "Blue-Eyes Ultimate Dragon attacks", "St. Joan", "Vorse Raider attacks"
  ],
  gx_23: [
    "Flip Summon Guardian Sphinx", "Activate Delinquent Duo", "Summon Don Zaloog", "Battle Phase",
    "Don Zaloog attacks", "Guardian Sphinx attacks"
  ],
  gx_24: [
    "Activate Scapegoat", "Activate United We Stand", "Cannon Soldier", "Activate Limiter Removal",
    "Battle Phase", "Cannon Soldier attacks", "Dragon Master Knight", "End Battle Phase",
    "Use Cannon Soldier", "Sheep Token", "Use Cannon Soldier", "Sheep Token",
    "Use Cannon Soldier", "Sheep Token", "Use Cannon Soldier", "Sheep Token",
    "Use Cannon Soldier", "Cannon Soldier"
  ],
  gx_25: [
    "Activate Call of the Haunted", "Mystic Tomato", "Summon Darklord Marie", "Mystic Tomato",
    "Activate Black Pendant", "Newdoria", "Battle Phase", "Newdoria attacks",
    "Blowback Dragon", "Blowback Dragon", "Darklord Marie attacks"
  ],
  gx_29: [
    "Activate Giant Trunade", "Battle Phase", "Giant Rat attacks", "Dark Magician Girl",
    "Yes", "Enraged Muka Muka", "Enraged Muka Muka attacks", "Dark Magician Girl"
  ],
  gx_33: [
    "Special Summon The Tricky", "Premature Burial", "Attack Position", "Battle Phase",
    "UFO Turtle attacks", "Hibikime", "Yes", "Masked Dragon",
    "Masked Dragon attacks", "Hibikime", "Yes", "Element Dragon",
    "Attack Position", "Element Dragon attacks", "Hibikime", "Element Dragon attacks",
    "The Tricky attacks"
  ],
  gx_37: [
    "Flip Summon Mysterious Puppeteer", "Summon Granadora", "Flip Summon Cyber-Stein", "Flip Summon Hade-Hane",
    [1, 2, 3], "Activate Emergency Provisions", "Spring of Rebirth", "Use Cyber-Stein",
    "Blue-Eyes Ultimate Dragon", "Battle Phase", "Blue-Eyes Ultimate Dragon attacks", "Cyber-Stein attacks"
  ],
  gx_38: [
    "Activate DNA Transplant", "LIGHT", "Activate Axe of Despair", "Penumbral Soldier Lady",
    "Summon Amazoness Swords Woman", "Battle Phase", "Amazoness Swords Woman attacks", "Penumbral Soldier Lady"
  ],
  gx_43: [
    "Activate Book of Moon", "Meteor Black Dragon", "Summon Mad Dog of Darkness", "Activate Snatch Steal",
    "Black Skull Dragon", "Defense Position: Black Skull Dragon", "Activate Shinato's Ark", "Shinato, King of a Higher Plane",
    "Black Skull Dragon", "Attack Position", "Battle Phase", "Shinato, King of a Higher Plane attacks",
    "Face-down monster", "Mad Dog of Darkness attacks"
  ],
  gx_44: [
    "Activate Swords of Revealing Light", "Special Summon Gilasaurus", "Attack Position", "Summon Dark Dust Spirit",
    "Gilasaurus", "Battle Phase", "Dark Dust Spirit attacks"
  ],
  gx_45: [
    "Summon Pitch-Dark Dragon", "Use Pitch-Dark Dragon", "Dark Blade", "Use Man-Thro' Tro'",
    1, "Battle Phase", "Dark Blade attacks", "Gyaku-Gire Panda",
    "End Battle Phase", "Use Man-Thro' Tro'", "Dark Blade"
  ],
  gx_46: [
    "Activate Salvage", [0, 1], "Summon Amphibious Bugroth MK-3", "Activate Axe of Despair",
    "Amphibious Bugroth MK-3", "Battle Phase", "Mother Grizzly attacks", "Blue-Eyes White Dragon",
    "Yes", "Maiden of the Aqua", "Amphibious Bugroth MK-3 attacks", "Attack directly"
  ],
  gx_47: [
    "Activate Black Illusion Ritual", "Relinquished", "Zombyra the Dark", "Attack Position",
    "Use Relinquished", "Jinzo", "Activate Ritual Weapon", "Relinquished",
    "Activate Call of the Haunted", "Zombyra the Dark", "Battle Phase", "Zombyra the Dark attacks",
    "Spear Dragon", "Relinquished attacks"
  ],
  gx_51: [
    "Summon Decayed Commander", "Yes", "Attack Position", "Use Zombie Tiger",
    "Decayed Commander", "Battle Phase", "Giant Rat attacks", "Vorse Raider",
    "Yes", "Milus Radiant", "Decayed Commander attacks", "Vorse Raider",
    "Milus Radiant attacks"
  ],
  gx_53: [
    "Summon Marauding Captain", "Mataza the Zapper", "Activate Curse of Aging", "Vorse Raider",
    "Activate Lightning Blade", "Mataza the Zapper", "Battle Phase", "Mataza the Zapper attacks",
    "Dragon Zombie", "Mataza the Zapper attacks", "Dragon Zombie", "Marauding Captain attacks"
  ],
  gx_56: [
    "Flip Summon Iron Blacksmith Kotetsu", "Black Pendant", "Summon Gearfried the Iron Knight", "Activate Black Pendant",
    "Gearfried the Iron Knight", "Activate Black Pendant", "Gearfried the Iron Knight", "Activate Black Pendant",
    "Gearfried the Iron Knight"
  ],
  gx_57: [
    "Activate Tribute to the Doomed", "Marauding Captain", "Summoned Skull", "Activate Scapegoat",
    "Use Amazoness Archer", [1, 2], "Use Amazoness Archer", [1, 2]
  ],
  gx_58: [
    "Summon Copycat", "Luminous Soldier", "Battle Phase", "Archfiend Soldier attacks",
    "Mystical Elf", "Copycat attacks", "Luminous Soldier", "Giant Orc attacks"
  ],
  gx_60: [
    "Set Book of Taiyou", "Set Penguin Soldier", "Activate Card Destruction", "Flip Summon Hane-Hane",
    "Exodia the Forbidden One", "Activate Book of Taiyou", "Penguin Soldier", [0, 1]
  ],
  gx_61: [
    "Summon The Creator Incarnate", "Use The Creator Incarnate", "The Creator", "Attack Position",
    "Special Summon The Tricky", "Dark Driceratops", "Attack Position", "Use The Creator",
    "Dark Driceratops", "Monster Reincarnation", "Attack Position", "Battle Phase",
    "Dark Driceratops attacks", "Gear Golem the Moving Fortress", "The Tricky attacks", "The Creator attacks"
  ],
  gx_62: [
    "Summon Magical Scientist", "Use Magical Scientist", "Thousand-Eyes Restrict", "Attack Position",
    "Use Thousand-Eyes Restrict", "Blue-Eyes White Dragon", "Activate Black Illusion Ritual", "Relinquished",
    "Thousand-Eyes Restrict", "Attack Position", "Use Relinquished", "Blue-Eyes White Dragon",
    "Battle Phase", "Relinquished attacks", "Magical Scientist attacks"
  ],
  gx_65: [
    "Summon Pinch Hopper", "Activate Multiplication of Ants", "Pinch Hopper", "Arsenal Bug",
    "Battle Phase", "Mystic Tomato attacks", "Gemini Elf", "Yes",
    "Cannon Soldier", "Arsenal Bug attacks", "Gemini Elf", "Cannon Soldier attacks",
    "Army Ant Token attacks", "Army Ant Token attacks", "End Battle Phase", "Use Cannon Soldier",
    "Army Ant Token", "Use Cannon Soldier", "Army Ant Token", "Use Cannon Soldier",
    "Arsenal Bug", "Use Cannon Soldier", "Cannon Soldier"
  ],
  gx_66: [
    "Activate Back to Square One", "Total Defense Shogun", "Jinzo", "Activate The Shallow Grave",
    "Total Defense Shogun", "Summon Mataza the Zapper", "Activate Ceasefire", "Battle Phase",
    "Total Defense Shogun attacks", "Penumbral Soldier Lady", "Mataza the Zapper attacks", "Mataza the Zapper attacks"
  ],
  gx_67: [
    "Flip Summon Granadora", "Activate Back to Square One", "Monster Reincarnation", "Granadora",
    "Activate Premature Burial", "Sacred Crane", "Attack Position", "Summon Granadora",
    "Flip Summon Cyber-Stein", "Use Cyber-Stein", "Blue-Eyes Ultimate Dragon", "Battle Phase",
    "Cyber-Stein attacks", "Des Lacooda", "Blue-Eyes Ultimate Dragon attacks", "Sacred Crane attacks",
    "Granadora attacks"
  ],
  gx_68: [
    "Use Thunder Dragon", [0, 1], "Activate The Shallow Grave", "X-Head Cannon",
    "Summon Z-Metal Tank", "Special Summon XYZ-Dragon Cannon", "Attack Position", "Use XYZ-Dragon Cannon",
    "Face-down card", "Z-Metal Tank", "Use XYZ-Dragon Cannon", "Five-Headed Dragon",
    "Thunder Dragon", "Use XYZ-Dragon Cannon", "Swords of Revealing Light", "Thunder Dragon",
    "Battle Phase", "XYZ-Dragon Cannon attacks"
  ],
  gx_69: [
    "Summon Marauding Captain", "Throwstone Unit", "Activate Rush Recklessly", "Throwstone Unit",
    "Use Throwstone Unit", "Marauding Captain", "Jinzo", "Activate Call of the Haunted",
    "Dark Driceratops", "Battle Phase", "Dark Driceratops attacks", "Throwstone Unit attacks"
  ],
  gx_72: [
    "Activate Monster Reincarnation", "Summoned Skull", "Mataza the Zapper", "Flip Summon Magician of Faith",
    "Axe of Despair", "Summon Mataza the Zapper", "Activate Axe of Despair", "Mataza the Zapper",
    "Battle Phase", "Mataza the Zapper attacks", "Giant Orc", "Mataza the Zapper attacks",
    "Magician of Faith attacks"
  ],
  gx_73: [
    "Summon Tsukuyomi", "Des Koala", "Activate Premature Burial", "Sasuke Samurai #3",
    "Attack Position", "Battle Phase", "Tsukuyomi attacks", "Gora Turtle",
    "Sasuke Samurai #3 attacks", "End Battle Phase", "Flip Summon Des Koala"
  ],
  gx_84: [
    "Activate Premature Burial", "Exiled Force", "Attack Position", "Use Exiled Force",
    "Giant Germ", "Activate The Warrior Returning Alive", "Marauding Captain", "Summon Marauding Captain",
    "Mataza the Zapper", "Activate Axe of Despair", "Mataza the Zapper", "Battle Phase",
    "Mataza the Zapper attacks", "Face-down monster", "Mataza the Zapper attacks", "Marauding Captain attacks"
  ],
  gx_85: [
    "Summon Tsukuyomi", "Spell Canceller", "Activate Monster Reincarnation", "United Resistance",
    "Bokoichi the Freightening Car", "Activate Call of the Haunted", "People Running About", "Activate Premature Burial",
    "United Resistance", "Attack Position", "Activate Huge Revolution", "Attack Position: Oppressed People",
    "Battle Phase", "Tsukuyomi attacks", "People Running About attacks", "United Resistance attacks",
    "Oppressed People attacks"
  ],
  gx_86: [
    "Summon Pyramid Turtle", "Battle Phase", "Giant Germ attacks", "White Magical Hat",
    "Yes", "Yes", "Pyramid Turtle attacks", "Shining Angel",
    "Yes", "Pyramid Turtle", "Attack Position", "Pyramid Turtle attacks",
    "Shining Angel", "Yes", "Pyramid Turtle", "Attack Position",
    "Pyramid Turtle attacks", "Shining Angel", "Yes", "Shadow Ghoul",
    "Attack Position", "Offerings to the Doomed", "Shining Angel", "Shadow Ghoul attacks",
    "Giant Germ attacks", "Giant Germ attacks"
  ],
  gx_87: [
    "Summon Theban Nightmare", "Activate Premature Burial", "Theban Nightmare", "Attack Position",
    "Special Summon Gilasaurus", "Attack Position", "Activate Emergency Provisions", "Premature Burial",
    "Activate Smashing Ground", "Metal Armored Bug", "Battle Phase", "Injection Fairy Lily attacks",
    "Metal Armored Bug", "Yes", "Theban Nightmare attacks", "Metal Armored Bug",
    "Theban Nightmare attacks", "Gilasaurus attacks"
  ],
  gx_88: [
    "Battle Phase", "Mystic Tomato attacks", "Blue-Eyes White Dragon", "Yes",
    "Exodia the Forbidden One", "Exodia the Forbidden One attacks", "Wall of Illusion", "End Battle Phase",
    // Mystic Tomato shuffles the limbs. Pick three regardless of their order.
    "Activate Painful Choice", [0, 1, 2, 3, 4], "Activate Backup Soldier",
    (labels,steps)=>{
      const limbs=labels.flatMap((name,i)=>name.includes("Forbidden One")?[i]:[]);
      // If the opponent gave us Skull Servant, trade it for the fourth limb.
      if(limbs.length===4)steps.push("Activate Monster Reincarnation","Skull Servant",
        options=>options.find(name=>name.includes("Forbidden One")));
      return limbs.slice(0,3);
    }
  ],
  gx_89: [
    "Activate The Shallow Grave", "Gravekeeper's Spy", "Activate Book of Taiyou", "Gravekeeper's Spy",
    "Gravekeeper's Spear Soldier", "Attack Position", "Summon Mystic Tomato", "Activate Nobleman of Crossout",
    1, "Battle Phase", "Mystic Tomato attacks", "Don Zaloog",
    "Yes", "Gravekeeper's Cannonholder", "Gravekeeper's Spear Soldier attacks", "Face-down monster",
    "Gravekeeper's Spy attacks", "Gravekeeper's Cannonholder attacks", "End Battle Phase", "Use Gravekeeper's Cannonholder",
    "Gravekeeper's Spy", "Use Gravekeeper's Cannonholder", "Gravekeeper's Spear Soldier"
  ],
  gx_90: [
    "Activate Graceful Charity", "Total Defense Shogun", "Mataza the Zapper", "Summon Marauding Captain",
    "Exiled Force", "Use Exiled Force", "Millennium Shield", "Activate Premature Burial",
    "Mataza the Zapper", "Attack Position", "Activate Mage Power", "Mataza the Zapper",
    "Activate Big Bang Shot", "Mataza the Zapper", "Battle Phase", "Mataza the Zapper attacks",
    "Millennium Shield", "Mataza the Zapper attacks", "Millennium Shield", "Marauding Captain attacks"
  ],
  gx_94: [
    "Activate Dark Hole", "+Emergency Provisions", "Dark Hole", -1,
    "Yes", "Theinen the Great Sphinx", "Attack Position", "Yes",
    "Activate Big Bang Shot", "Theinen the Great Sphinx", "Battle Phase", "Theinen the Great Sphinx attacks"
  ],
  gx_95: [
    "Activate Dark Hole", "+Emergency Provisions", "Snatch Steal", "Dark Hole",
    "Summon Injection Fairy Lily", "Battle Phase", "Injection Fairy Lily attacks", "Yes"
  ],
  gx_98: [
    "Summon Sonic Bird", "Yes", "Incandescent Ordeal", "Activate Incandescent Ordeal",
    "Legendary Flame Lord", "Sonic Bird", "Mother Grizzly", "Attack Position",
    "Activate Graceful Charity", "Autonomous Action Unit", "Fenrir", "Activate Mystical Space Typhoon",
    "Swords of Revealing Light", "Activate Salvage", [0, 3], "Use Legendary Flame Lord",
    "Special Summon Fenrir", [0, 1], "Attack Position", "Battle Phase",
    "Legendary Flame Lord attacks", "Fenrir attacks"
  ],
  gx_100: [
    "Summon Spell Canceller", "Invader of Darkness", "+Don't respond", "+Torrential Tribute",
    "Activate Monster Reborn", "Invader of Darkness", "Attack Position", "Activate Call of the Haunted",
    "Spell Canceller", "Battle Phase", "Invader of Darkness attacks", "Spell Canceller attacks"
  ],
  // GX Spirit Caller
  sc_puzzle17: [
    "Activate Interdimensional Matter Transporter", "Blue-Eyes White Dragon",
    "Summon Curse of Dragon", "Blue-Eyes White Dragon", "+Torrential Tribute",
    "Activate Dimension Fusion", 0, "Attack Position", 0, "Attack Position", "Battle Phase",
    "Blue-Eyes White Dragon attacks", "Blue-Eyes White Dragon", "Blue-Eyes White Dragon attacks"
  ],
  sc_puzzle24: [
    "Activate Call of the Haunted", "Man-Eating Treasure Chest", "Battle Phase",
    "Giant Germ attacks", "Twin-Headed Behemoth", "+Rope of Life", "Attack Position",
    "Giant Germ attacks", "Twin-Headed Behemoth", "Man-Eating Treasure Chest attacks"
  ],
  sc_puzzle41: [
    "Summon Fire Princess", "Use Ultimate Offering", "Summon Granadora", "Use Ultimate Offering",
    "Summon Skull-Mark Ladybug", "Use Ultimate Offering", "Summon Skull-Mark Ladybug",
    "Use Ultimate Offering", "Summon Gilford the Lightning (3 Tributes)", [1, 2, 3], "Battle Phase",
    "Gilford the Lightning attacks", "+Seven Tools of the Bandit", "Fire Princess attacks"
  ],
  sc_puzzle03: [
    "Battle Phase", "Mystic Swordsman LV6 attacks", "Goblin Attack Force", "+Don't respond", "+Michizure",
    "Tsukuyomi", "Call of the Haunted", "Mystic Swordsman LV6", "Mystic Swordsman LV6 attacks",
    "Tsukuyomi", "Panther Warrior attacks", "Mystic Swordsman LV6"
  ],
  sc_puzzle05: [
    "Summon Fusilier Dragon, the Dual-Mode Beast (no Tributes, half ATK/DEF)",
    "Activate Tribute to the Doomed", "Fusilier Dragon, the Dual-Mode Beast",
    "Fairy Meteor Crush", "Activate Premature Burial", "Fusilier Dragon, the Dual-Mode Beast",
    "Attack Position", "Battle Phase", "Red-Eyes Black Dragon attacks",
    "Horus the Black Flame Dragon LV6", "Two-Headed King Rex attacks",
    "Fusilier Dragon, the Dual-Mode Beast attacks", "End Battle Phase", "Activate Thunder Crash"
  ],
  sc_puzzle10: [
    "Activate Tribute to the Doomed", "Gyaku-Gire Panda", "Fusilier Dragon, the Dual-Mode Beast",
    "Yes", "Attack Position", "Summon Banisher of the Light", "Activate Soul Absorption",
    "Activate Forest", "Activate Premature Burial", "Fusilier Dragon, the Dual-Mode Beast",
    "Attack Position", "Battle Phase", "Fusilier Dragon, the Dual-Mode Beast attacks",
    "Horus the Black Flame Dragon LV6", "Banisher of the Light attacks",
    "Green Baboon, Defender of the Forest attacks"
  ],
  sc_puzzle09: [
    "Summon Zanki", "La Jinn the Mystical Genie of the Lamp", "Activate Raigeki Break",
    "Dark Jeroid", "Night Assailant", "Activate Back to Square One", "Lava Golem", "Dark Jeroid",
    "Activate Monster Reincarnation", "Upstart Goblin", "Dark Necrofear",
    "Special Summon Dark Necrofear", [0, 1, 2], "Attack Position", "Battle Phase",
    "Zanki attacks", "Dark Necrofear attacks"
  ],
  sc_puzzle16: [
    "Activate Raigeki Break", "Royal Command", "Fusilier Dragon, the Dual-Mode Beast",
    "Flip Summon Penguin Soldier", [2, 3], "Summon Exodia the Forbidden One",
    "Flip Summon Magician of Faith", "Activate Soul Release", 0, "Activate Dimension Fusion", 0,
    "Attack Position", 0, "Attack Position", "Battle Phase",
    "Right Leg of the Forbidden One attacks", "Right Arm of the Forbidden One",
    "Exodia the Forbidden One attacks", "Fusilier Dragon, the Dual-Mode Beast attacks",
    "Penguin Soldier attacks", "Magician of Faith attacks"
  ],
  sc_puzzle18: [
    "Summon Fusilier Dragon, the Dual-Mode Beast (no Tributes, half ATK/DEF)",
    "Activate The Emperor's Holiday", "Activate Creature Swap", "Berserk Gorilla",
    "Activate Block Attack", "Berserk Gorilla", "Activate Skill Drain", "Battle Phase",
    "Fusilier Dragon, the Dual-Mode Beast attacks", "St. Joan attacks", "Granadora attacks",
    "Berserk Gorilla attacks", "End Battle Phase", "Activate Remove Trap", "Skill Drain",
    "Activate Earthquake"
  ],
  sc_puzzle19: [
    "Special Summon Lava Golem", [0, 1], "Activate Tribute to the Doomed", "Lava Golem",
    "Gearfried the Iron Knight", "Special Summon Gigantes", "Gearfried the Iron Knight",
    "Attack Position", "Activate Return from the Different Dimension",
    "Gearfried the Iron Knight", "Attack Position", "Battle Phase",
    "Gearfried the Iron Knight attacks", "Gigantes attacks"
  ],
  sc_puzzle23: [
    "Summon Fire Princess", "Use Ultimate Offering", "Summon Granadora", "Use Ultimate Offering",
    "Summon Skull-Mark Ladybug", "Use Ultimate Offering", "Summon Skull-Mark Ladybug",
    "Use Ultimate Offering", "Summon Gilford the Lightning", [2, 3], "Battle Phase",
    "Gilford the Lightning attacks", "Silent Swordsman LV3", "Granadora attacks",
    "Silent Swordsman LV3"
  ],
  sc_puzzle07: [
    "Activate Flint", "Spirit Reaper", "Wall of Illusion", "Use Relinquished", "Marshmallon",
    "Battle Phase", "Cannon Soldier attacks", "Wall of Illusion", "A Cat of Ill Omen",
    "The Unhappy Girl attacks", "A Cat of Ill Omen", 1, "The Unhappy Girl attacks",
    "Relinquished attacks", "End Battle Phase", "Summon Cannon Soldier", "Use Cannon Soldier",
    "Relinquished", "Use Cannon Soldier", "The Unhappy Girl", "Use Cannon Soldier",
    "The Unhappy Girl", "Use Cannon Soldier", "Cannon Soldier"
  ],
  sc_medama: [
    "Activate Raigeki Break", "Stumbling", "Exiled Force", "Flip Summon Big Eye", 2, 1, 0, 0, 0,
    "Activate Monster Gate", "D.D. Warrior", "Attack Position", "Flip Summon Magician of Faith",
    "Smashing Ground", "Activate Smashing Ground", "Activate Backup Soldier", [0, 1, 2],
    "Activate Magical Stone Excavation", "Beaver Warrior", "Illusionist Faceless Mage",
    "Smashing Ground", "Activate Skill Drain", "Activate Smashing Ground", "Summon Ryu-Kishin",
    "Activate Royal Decree", "Battle Phase", "Winged Dragon, Guardian of the Fortress #1 attacks",
    "Ryu-Kishin attacks", "Magician of Faith attacks", "Big Eye attacks", "Bladefly attacks"
  ],
  sc_puzzle15: [
    "Activate Amplifier", 1, "Activate Heavy Storm", "Summon Exiled Force",
    "Activate Tribute to the Doomed", 3, "Book of Moon", "Battle Phase", "Jinzo attacks",
    "Red-Eyes Black Dragon attacks", "Exiled Force attacks"
  ],
  sc_puzzle21: [
    "Activate Book of Moon", "Jinzo", "Summon Servant of Catabolism",
    "Flip Summon Magician of Faith", "Book of Moon", "Activate Raigeki Break",
    "Bad Reaction to Simochi", "Sebek's Blessing", "Battle Phase", "Servant of Catabolism attacks",
    "Attack directly", "End Battle Phase", "Activate The Spell Absorbing Life",
    "Activate Book of Moon", "Jinzo", "Activate Destruction Ring", "Servant of Catabolism"
  ],
  sc_puzzle12: [
    "Summon Makyura the Destructor", "Activate Raigeki Break", "Makyura the Destructor",
    "Tribute to the Doomed", "Reverse Trap", "Activate Reverse Trap",
    "Activate Twin Swords of Flashing Light - Tryce", "The Wicked Dreadroot", "Lightning Blade",
    "Battle Phase", "The Wicked Dreadroot attacks", "The Wicked Dreadroot attacks",
    "End Battle Phase", "Use Catapult Turtle", "The Wicked Dreadroot"
  ],
  sc_puzzle22: [
    "Summon Dream Clown", "Jinzo", "Defense Position: Black Skull Dragon", "Flip Summon Armed Ninja",
    "Megamorph", "Use Ultimate Offering", "Summon Amphibian Beast", "Dream Clown",
    "Activate Zero Gravity", "Activate Curse of Anubis", "+Tragedy", "Battle Phase",
    "Black Skull Dragon attacks", "Amphibian Beast attacks"
  ],
  sc_ninja: [
    "Activate Ballista of Rampart Smashing", "Spirit Reaper", "Summon Ninja Grandmaster Sasuke",
    "Activate The Shallow Grave", "Ninja Grandmaster Sasuke", "Activate Book of Taiyou",
    "Face-down card", "Flip Summon Magician of Faith", "Book of Taiyou", "Activate Book of Taiyou",
    "Ninja Grandmaster Sasuke", "Activate Fuhma Shuriken", "Ninja Grandmaster Sasuke",
    "Battle Phase", "Ninja Grandmaster Sasuke attacks", "Spirit Reaper", "Strike Ninja attacks",
    "Spirit Reaper", "End Turn", "Ninja Grandmaster Sasuke"
  ],
  sc_genei: [
    "Activate Spiritualism", "Royal Decree", "Attack Position: Wall of Illusion",
    "Activate Graverobber", "Umi", "Activate Snatch Steal", "Abyss Soldier", "Use Abyss Soldier",
    "Great White", "Stumbling", "Activate The Shallow Grave", "Skull-Mark Ladybug",
    "Summon Byser Shock", "Skull-Mark Ladybug", "Activate Creature Swap", "Byser Shock",
    "Activate Umi", "Use Ultimate Offering", "Set Des Koala", "Activate Book of Taiyou",
    "Des Koala", "Battle Phase", "Dark Scorpion - Chick the Yellow attacks", "Byser Shock",
    "Return a card on the field to the hand", "The Dark Door", "Abyss Soldier attacks",
    "Wall of Illusion attacks", "Des Koala attacks"
  ]
};
function attempt(row,steps){
  let count=0;
  const ctrl={choose(d,r){
    assert(++count<100,row.id);
    if(r.type==="respond" && !String(steps?.[0]).startsWith("+"))return r.options.length-1;
    const labels=r.options.map(o=>o.label??(o.zone?d.name(o.zone.card):o.card?d.name(o.card):"?"));
    const input=steps?steps.shift():r.type==="main"?"End Turn":0;
    const next=typeof input==="function"?input(labels,steps):input;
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
  assert.equal(DUEL_PUZZLES.length,161);
  assert.deepEqual(DuelPuzzles.tiers,["Beginner","Intermediate","Advanced"]);
  const burn=["Activate Ookazi","Activate Tremendous Fire"];
  const third=DUEL_PUZZLES[2];
  for(const puzzle of [true,false]){
    const d=attempt(third,burn.slice());
    d.opts.puzzle=puzzle;
    d.beginTurn=async()=>true;
    await d.playTurn();
    assert.deepEqual(d.players.map(p=>p.lp),[0,0]);
    assert.deepEqual(d.over,{winner:-1,reason:"lp"});
  }
  const groups=DuelPuzzles.groups();
  const player={flags:{},realms:{dp:40,exp:0}};
  for(const [tier,rows] of groups.entries()){
    for(const row of rows){
      for(const winner of [-1,1])assert.equal(DuelPuzzles.reward(player,row,{winner}),null);
      const before={...player.realms};
      const progress=DuelPuzzles.reward(player,row,{winner:0});
      assert.equal(progress.dp,1000*(tier+1));
      assert.equal(progress.exp,100*(tier+1));
      assert.equal(DuelPuzzles.reward(player,row,{winner:0}),null);
      assert.equal(player.realms.dp,before.dp+progress.dp);
      assert.equal(player.realms.exp,before.exp+progress.exp);
    }
  }
  assert.deepEqual(groups.map(g=>g.length),[59, 62, 40]);
  for(const [tier,rows] of groups.entries()){
    assert.deepEqual(rows.slice(0,12),DUEL_PUZZLES.slice(tier*12,tier*12+12));
  }
  assert.deepEqual(groups.map(rows=>rows.slice(12).filter(row=>!/^(gx|sc|dl)_/.test(row.id)).map(row=>row.id)),
    [
      ["wct06_18", "wc07_15", "wc07_02", "wc07_06", "wc07_14"],
      ["wct06_16", "wct06_29", "wc07_01", "wc07_25", "wc07_35", "wc07_40", "wc07_56", "wc07_s002"],
      ["wct06_22", "wc07_37", "wc07_39", "wc07_47", "wc07_s001", "wc07_s004"]
    ]);
  // Compare against every earlier board, ignoring hand order and empty slots.
  const boards=new Set();
  const pool=new Set(Object.values(YUGIOH_SETS).flatMap(set=>
    ["common","rare","super","ultra","secret"].flatMap(key=>set[key])));
  for(const [i,row] of DUEL_PUZZLES.entries()){
    const signature=JSON.stringify(row.players.map(p=>[
      p.lp,p.hand.slice().sort(),p.zones.map(z=>z.slice(1)).sort(),p.deck,p.grave,p.banished,p.fusion
    ]));
    if(row.id.startsWith("dl_")){
      assert(!boards.has(signature),row.id+" repeats an earlier board");
      for(const p of row.players)for(const no of [...p.hand,...p.deck,...p.grave,...p.fusion,...p.zones.map(z=>z[1])])
        assert(DM.playable(no),row.id+" unavailable card "+DM.card.name(no));
    }
    if(row.id.startsWith("sc_")){
      assert(!boards.has(signature),row.id+" repeats an earlier board");
      for(const p of row.players){
        for(const no of [...p.hand,...p.deck,...p.grave,...p.banished,...p.fusion,...p.zones.map(z=>z[1])])
          assert(no===DM.numberOf("The Wicked Dreadroot") || pool.has(DM.card.name(no)),row.id+" outside card pool: "+DM.card.name(no));
      }
    }
    boards.add(signature);
    if(i>=125)assert(row.id.startsWith("dl_"));
    else if(i>=106)assert(row.id.startsWith("sc_"));
    else if(i>=55)assert(row.id.startsWith("gx_"));
    else if(i>=40)assert(row.id.startsWith("wc07_"));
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
      for(const [slot,no,up,def,owner=p] of src.zones){
        const z=pl.zones[slot];
        assert.equal(z.card.owner,owner);
        assert.deepEqual([z.card.no,+z.faceUp,+z.defense],[no,up,def]);
        if(no===0){
          assert.equal(z.card.token.name,"Sheep Token");
          assert(z.data.noTributeSummon);
        }else cards.push(no);
      }
    }
    if(row.continuous){
      const [p,a,q,b]=row.continuous;
      const source=d.players[p].zones[a],target=d.players[q].zones[b];
      assert.equal(target.data.boundBy,source);
      assert.equal(source.data.bound,target);
      assert(!d.canAttack(target,q));
    }
    for(const [p,a,q,b] of row.equips){
      const eq=d.players[p].zones[a],target=d.players[q].zones[b];
      assert.equal(eq.equippedTo,target);
      if(DM.card.name(eq.card.no)==="Snatch Steal"){
        assert.equal(target.data.returnTo,target.card.owner);
        assert.equal(target.data.stolenBy,eq);
      }else if(DM.effectOf(eq.card.no).equipShield)assert.equal(target.data.shield,eq);
      else if(DM.card.name(eq.card.no)==="Fairy Meteor Crush")assert(d.pierces(target,q));
      else if(DM.effectOf(eq.card.no).megamorph)assert(d.hasEquip(target,"megamorph"));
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
  assert.equal(cards.length,4021);
  assert.equal(new Set(cards).size,731);


  // Check the precise deltas against the USA ROM, including the untouched Ninja board.
  for(const original of require("./fixtures/spirit-original.json")){
    const row=DUEL_PUZZLES.find(r=>r.id===original.id);
    const expected=structuredClone(original);
    expected.tier=original.id==="sc_puzzle21"?"inter":"advance";
    if(original.id==="sc_puzzle12")expected.players[1].lp=11250;
    if(original.id==="sc_puzzle21")expected.players[0].zones.find(z=>z[0]===8)[1]=DM.numberOf("Destruction Ring");
    if(original.id==="sc_puzzle22")expected.players[0].zones.find(z=>z[0]===9)[1]=DM.numberOf("Curse of Anubis");
    assert.deepEqual(row,expected);
  }
  assert.equal(JSON.stringify(DUEL_PUZZLES),snapshot);
  console.log("All 161 setups and turn limits checked. All solutions won in both puzzle and regular duel modes.");
})();
