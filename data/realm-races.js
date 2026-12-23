// Race identities and growth from the last pre-828f0f65 creator.
// Each race starts with its own progression before shared martial training.
window.REALM_RACES = {
  human: {name:"Human", home:"Universal", color:"#d07830", elements:["Neutral"],
    base:{"hp":28,"mp":14,"str":13,"def":10,"int":12,"wis":11,"spd":13}, growth:{"hp":4.8,"mp":2.4,"str":1.9,"def":1.5,"int":1.6,"wis":1.6,"spd":1.8},
    abilities:[
      {"level":1,"name":"Wolf Fang Fist","mp":3,"element":"Neutral","kind":"phys","power":65,"target":"one"},
      {"level":3,"name":"Solar Flare","mp":3,"element":"Light","kind":"status","status":"paralysis","chance":0.7,"target":"one"},
      {"level":5,"name":"Afterimage","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":7,"name":"Kamehameha","mp":8,"element":"Neutral","kind":"magic","power":80,"target":"one"}
    ]},
  hylian: {name:"Hylian", home:"Hyrule", color:"#d8b030", elements:["Light"],
    base:{"hp":30,"mp":13,"str":13,"def":11,"int":13,"wis":12,"spd":10}, growth:{"hp":5,"mp":2.2,"str":2,"def":1.7,"int":1.8,"wis":1.8,"spd":1.4},
    abilities:[
      {"level":1,"name":"Spin Attack","mp":4,"element":"Neutral","kind":"phys","power":45,"target":"all"},
      {"level":3,"name":"Hylian Shield","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":5,"name":"Fairy's Blessing","mp":5,"element":"Light","kind":"heal","power":[30,40],"target":"ally"},
      {"level":8,"name":"Din's Fire","mp":8,"element":"Fire","kind":"magic","power":40,"target":"all"}
    ]},
  kokiri: {name:"Kokiri", home:"Hyrule", color:"#40a040", elements:["Grass"],
    base:{"hp":24,"mp":14,"str":11,"def":8,"int":13,"wis":10,"spd":16}, growth:{"hp":4,"mp":2.4,"str":1.7,"def":1.3,"int":1.8,"wis":1.6,"spd":2.2},
    abilities:[
      {"level":1,"name":"Fairy Slingshot","mp":2,"element":"Grass","kind":"phys","power":55,"target":"one"},
      {"level":2,"name":"Fairy Companion","mp":4,"element":"Neutral","kind":"heal","power":[25,35],"target":"ally"},
      {"level":4,"name":"Deku Nut","mp":3,"element":"Light","kind":"status","status":"paralysis","chance":0.6,"target":"one"},
      {"level":7,"name":"Deku Seed Volley","mp":6,"element":"Grass","kind":"phys","power":50,"target":"all"}
    ]},
  zora: {name:"Zora", home:"Hyrule", color:"#3880d0", elements:["Water"],
    base:{"hp":28,"mp":16,"str":11,"def":10,"int":16,"wis":13,"spd":12}, growth:{"hp":4.6,"mp":2.8,"str":1.6,"def":1.5,"int":2.2,"wis":1.9,"spd":1.6},
    abilities:[
      {"level":1,"name":"Boomerang Fins","mp":3,"element":"Water","kind":"phys","power":60,"target":"one"},
      {"level":2,"name":"Healing Waters","mp":4,"element":"Water","kind":"heal","power":[30,40],"target":"ally"},
      {"level":4,"name":"Zora Scale","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":7,"name":"Electric Barrier","mp":8,"element":"Electric","kind":"magic","power":35,"target":"all"}
    ]},
  gerudo: {name:"Gerudo", home:"Hyrule", color:"#c84830", elements:["Earth","Dark"],
    base:{"hp":32,"mp":10,"str":16,"def":11,"int":9,"wis":10,"spd":12}, growth:{"hp":5.4,"mp":1.8,"str":2.5,"def":1.6,"int":1.2,"wis":1.4,"spd":1.6},
    abilities:[
      {"level":1,"name":"Scimitar Slash","mp":3,"element":"Steel","kind":"phys","power":65,"target":"one"},
      {"level":3,"name":"Desert Stance","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":5,"name":"Twin Scimitars","mp":6,"element":"Steel","kind":"phys","power":50,"target":"all"},
      {"level":8,"name":"Sandstorm","mp":7,"element":"Earth","kind":"magic","power":60,"target":"all"}
    ]},
  sheikah: {name:"Sheikah", home:"Hyrule", color:"#5a4a8a", elements:["Dark"],
    base:{"hp":27,"mp":14,"str":12,"def":9,"int":14,"wis":12,"spd":15}, growth:{"hp":4.6,"mp":2.2,"str":1.9,"def":1.4,"int":2,"wis":1.8,"spd":2.2},
    abilities:[
      {"level":1,"name":"Shadow Step","mp":0,"element":"Dark","kind":"phys","power":50,"target":"one"},
      {"level":3,"name":"Smoke Veil","mp":4,"element":"Dark","kind":"heal","power":[30,40],"target":"self"},
      {"level":5,"name":"Needle Volley","mp":6,"element":"Steel","kind":"phys","power":45,"target":"all"},
      {"level":8,"name":"Shade Lash","mp":8,"element":"Dark","kind":"magic","power":85,"target":"one"}
    ]},
  majin: {name:"Majin", home:"Dragon World", color:"#e070a0", elements:["Psychic"],
    base:{"hp":42,"mp":12,"str":13,"def":13,"int":11,"wis":12,"spd":6}, growth:{"hp":7,"mp":2,"str":2,"def":2,"int":1.5,"wis":1.8,"spd":0.9},
    abilities:[
      {"level":1,"name":"Rubber Punch","mp":3,"element":"Neutral","kind":"phys","power":60,"target":"one"},
      {"level":2,"name":"Regeneration","mp":4,"element":"Psychic","kind":"heal","power":[30,40],"target":"self"},
      {"level":4,"name":"Belly Bounce","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":6,"name":"Candy Beam","mp":6,"element":"Psychic","kind":"magic","power":80,"target":"one"}
    ]},
  saiyan: {name:"Saiyan", home:"Dragon World", color:"#e0c040", elements:["Light"],
    base:{"hp":32,"mp":10,"str":17,"def":10,"int":8,"wis":9,"spd":12}, growth:{"hp":5.4,"mp":1.8,"str":2.7,"def":1.5,"int":1.1,"wis":1.3,"spd":1.7},
    abilities:[
      {"level":1,"name":"Ki Blast","mp":2,"element":"Light","kind":"magic","power":80,"target":"one"},
      {"level":3,"name":"Meteor Smash","mp":4,"element":"Neutral","kind":"phys","power":70,"target":"one"},
      {"level":5,"name":"Saiyan Pride","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":8,"name":"Galick Gun","mp":9,"element":"Dark","kind":"magic","power":125,"target":"one"}
    ]},
  // Keep the original race key and growth curve for existing saves.
  namekian: {name:"Warrior Clan Namekian", home:"Dragon World", color:"#48a028", elements:["Grass"],
    base:{"hp":34,"mp":13,"str":14,"def":12,"int":12,"wis":12,"spd":11}, growth:{"hp":5.8,"mp":2.2,"str":2.1,"def":1.8,"int":1.6,"wis":1.7,"spd":1.5},
    abilities:[
      {"level":1,"name":"Demon Hand","mp":3,"element":"Grass","kind":"phys","power":65,"target":"one"},
      {"level":2,"name":"Namekian Healing","mp":4,"element":"Grass","kind":"heal","power":[30,40],"target":"ally"},
      {"level":4,"name":"Weighted Cape","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":6,"name":"Evil Containment Wave","mp":4,"element":"Psychic","kind":"status","status":"paralysis","chance":0.6,"target":"one"}
    ]},
  dragonNamekian: {name:"Dragon Clan Namekian", home:"Dragon World", color:"#e8c86c", elements:["Light"],
    base:{"hp":30,"mp":18,"str":9,"def":10,"int":15,"wis":16,"spd":10}, growth:{"hp":5,"mp":3,"str":1.2,"def":1.5,"int":2.2,"wis":2.4,"spd":1.4},
    abilities:[
      {"level":1,"name":"Radiant Pulse","mp":3,"element":"Light","kind":"magic","power":65,"target":"one"},
      {"level":2,"name":"Namekian Healing","mp":4,"element":"Light","kind":"heal","power":[30,40],"target":"ally"},
      {"level":4,"name":"Sacred Focus","mp":2,"element":"Light","kind":"boost","target":"self","boosts":{"int":1,"will":1}},
      {"level":6,"name":"Healing Light","mp":8,"element":"Light","kind":"heal","power":[18,24],"target":"party"}
    ]},
  android: {name:"Android", home:"Dragon World", color:"#7888a0", elements:["Steel"],
    base:{"hp":34,"mp":16,"str":16,"def":15,"int":8,"wis":12,"spd":11}, growth:{"hp":5.6,"mp":2.8,"str":2.4,"def":2.2,"int":1.1,"wis":1.7,"spd":1.5},
    abilities:[
      {"level":1,"name":"Rocket Punch","mp":3,"element":"Steel","kind":"phys","power":65,"target":"one"},
      {"level":3,"name":"Android Barrier","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":5,"name":"Photon Flash","mp":6,"element":"Electric","kind":"magic","power":125,"target":"one"},
      {"level":7,"name":"Energy Absorption","mp":5,"element":"Steel","kind":"heal","power":[40,50],"target":"self"}
    ]},
  arcosian: {name:"Arcosian", home:"Dragon World", color:"#8858c0", elements:["Dark","Psychic"],
    base:{"hp":30,"mp":13,"str":15,"def":12,"int":13,"wis":12,"spd":15}, growth:{"hp":5,"mp":2.2,"str":2.3,"def":1.7,"int":1.7,"wis":1.7,"spd":2},
    abilities:[
      {"level":1,"name":"Death Beam","mp":2,"element":"Dark","kind":"magic","power":45,"target":"one"},
      {"level":3,"name":"Tail Whip","mp":4,"element":"Neutral","kind":"phys","power":70,"target":"one"},
      {"level":5,"name":"Transformation","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":7,"name":"Psychokinesis","mp":4,"element":"Psychic","kind":"status","status":"paralysis","chance":0.65,"target":"one"}
    ]},
  kai: {name:"Kai", home:"Dragon World", color:"#a060d0", elements:["Light"],
    base:{"hp":26,"mp":18,"str":10,"def":10,"int":17,"wis":14,"spd":13}, growth:{"hp":4.2,"mp":3,"str":1.5,"def":1.5,"int":2.4,"wis":1.9,"spd":1.7},
    abilities:[
      {"level":1,"name":"Telekinesis","mp":2,"element":"Psychic","kind":"magic","power":30,"target":"one"},
      {"level":2,"name":"Restoration","mp":4,"element":"Light","kind":"heal","power":[34,44],"target":"ally"},
      {"level":4,"name":"Kai Kai","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":6,"name":"Divine Paralysis","mp":4,"element":"Psychic","kind":"status","status":"paralysis","chance":0.7,"target":"one"}
    ]},
  toad: {name:"Mushroom Person", home:"Mushroom Kingdom", color:"#e05858", elements:["Grass"],
    base:{"hp":24,"mp":16,"str":10,"def":9,"int":15,"wis":12,"spd":14}, growth:{"hp":4.2,"mp":2.7,"str":1.5,"def":1.4,"int":2.1,"wis":1.8,"spd":2},
    abilities:[
      {"level":1,"name":"Turnip Toss","mp":2,"element":"Grass","kind":"phys","power":55,"target":"one"},
      {"level":2,"name":"Super Mushroom","mp":4,"element":"Grass","kind":"heal","power":[35,45],"target":"ally"},
      {"level":4,"name":"Sleepy Spores","mp":4,"element":"Grass","kind":"status","status":"sleep","chance":0.6,"target":"one"},
      {"level":7,"name":"Toad Dash","mp":6,"element":"Neutral","kind":"phys","power":80,"target":"one"}
    ]},
  pianta: {name:"Pianta", home:"Mushroom Kingdom", color:"#3898c8", elements:["Grass"],
    base:{"hp":44,"mp":10,"str":16,"def":12,"int":9,"wis":10,"spd":6}, growth:{"hp":7.2,"mp":1.8,"str":2.4,"def":1.9,"int":1.3,"wis":1.6,"spd":0.9},
    abilities:[
      {"level":1,"name":"Chuckster Toss","mp":3,"element":"Neutral","kind":"phys","power":65,"target":"one"},
      {"level":3,"name":"Sturdy Belly","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":5,"name":"Squirt Nozzle","mp":6,"element":"Water","kind":"magic","power":90,"target":"one"},
      {"level":8,"name":"Durian Drop","mp":8,"element":"Grass","kind":"phys","power":90,"target":"one"}
    ]},
  goomba: {name:"Goomba", home:"Mushroom Kingdom", color:"#a86830", elements:["Earth"],
    base:{"hp":26,"mp":10,"str":13,"def":9,"int":10,"wis":10,"spd":15}, growth:{"hp":4.6,"mp":1.8,"str":2.2,"def":1.4,"int":1.3,"wis":1.4,"spd":2.1},
    abilities:[
      {"level":1,"name":"Headbonk","mp":3,"element":"Neutral","kind":"phys","power":60,"target":"one"},
      {"level":3,"name":"Goomba Huddle","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":5,"name":"Multibonk","mp":6,"element":"Neutral","kind":"phys","power":80,"target":"one"},
      {"level":8,"name":"Goomba Tower","mp":8,"element":"Earth","kind":"phys","power":55,"target":"all"}
    ]},
  koopa: {name:"Koopa", home:"Mushroom Kingdom", color:"#40a048", elements:["Earth"],
    base:{"hp":32,"mp":11,"str":12,"def":16,"int":10,"wis":13,"spd":8}, growth:{"hp":5.4,"mp":1.9,"str":1.8,"def":2.4,"int":1.4,"wis":1.9,"spd":1.2},
    abilities:[
      {"level":1,"name":"Shell Toss","mp":3,"element":"Earth","kind":"phys","power":60,"target":"one"},
      {"level":3,"name":"Shell Shield","mp":2,"element":"Neutral","kind":"boost","target":"self","boosts":{"def":1,"spd":1}},
      {"level":5,"name":"Shell Spin","mp":6,"element":"Earth","kind":"phys","power":50,"target":"all"},
      {"level":7,"name":"Dizzy Shell","mp":5,"element":"Psychic","kind":"status","status":"paralysis","chance":0.6,"target":"one"}
    ]},
};
