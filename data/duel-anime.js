// Original series, episodes 1–224. Source pages and cross-checks in docs/duel-anime.csv.
// IDs are saved in decks and trunks. Append new rows without renumbering old ones.
(() => {
  "use strict";
  const catalog=window.YUGIOH_CARDS;
  const rows=[
    [2306, "Negative Energy Generator", "spell", "Normal", "Target a face-up DARK monster and triple its current ATK."],
    [2307, "Sun Shower", "trap", "Normal", "Destroy all face-up Zombies on both fields."],
    [2308, "Great White Terror", "normal", "Aqua", "WATER", 5, 1500, 1200, "Normal Monster. Appears in Duel Monsters episode 7."],
    [2309, "Seven-Armed Fiend", "normal", "Fiend", "DARK", 1, 666, 666, "Normal Monster. Appears in Duel Monsters episode 13."],
    [2310, "Rose Whip", "spell", "Equip", "Equip to Harpie Lady to give her 300 ATK."],
    [2311, "Negative Energy", "spell", "Normal", "Double the current ATK of every face-up DARK monster on the field."],
    [2312, "Pillager", "spell", "Normal", "Look at your opponent’s hand. You may take one of those cards."],
    [2313, "Judgment Blaster", "spell", "Normal", "Discard 5 cards to destroy every monster on the field."],
    [2314, "Doll of Demise", "normal", "Fiend", "DARK", 4, 1600, 1700, "Normal Monster. Appears in Duel Monsters episode 60."],
    [2315, "Soldier Ant", "normal", "Insect", "EARTH", 4, 500, 1200, "Normal Monster. Appears in Duel Monsters episode 64."],
    [2316, "Card Exchange", "spell", "Normal", "Swap the entire contents of your hand with your opponent’s hand."],
    [2317, "Grave Arm", "spell", "Normal", "Target a monster on either field and send it to the GY."],
    [2318, "Kunoichi Ayame the Ninja Girl", "normal", "Warrior", "WATER", 2, 300, 300, "Normal Monster. Appears in Duel Monsters episode 80."],
    [2319, "Ninja Smoke Ball", "trap", "Normal", "End the opposing Battle Phase immediately."],
    [2320, "Fearful Earthbound", "trap", "Continuous", "Whenever your opponent declares an attack, deal 500 damage to them."],
    [2321, "Ashingray", "effect", "Winged Beast", "WIND", 3, 500, 500, "FLIP: Your opponent discards a card. You may then Special Summon another Ashingray from your Deck in face-down Defense Position."],
    [2322, "Rainbow Snake Eingana", "effect", "Sea Serpent", "WATER", 7, 2200, 2400, "When sent to the GY, destroy all opposing monsters."],
    [2323, "Rare Metal Soul", "spell", "Quick-Play", "Target a face-up Fusion Monster. It gains 1000 ATK for this turn."],
    [2324, "Watch Tranquilizer", "spell", "Normal", "Target a face-up opposing monster. It loses 100 ATK per Level."],
    [2325, "Aeris", "normal", "Fairy", "LIGHT", 4, 1800, 1400, "Normal Monster. Appears in Duel Monsters episode 114."],
    [2326, "Giant Flood", "spell", "Normal", "Main Phase 1 only. Send every monster in both hands and on both fields to the GY."],
    [2327, "Deepest Impact", "spell", "Normal", "Destroy all monsters on the field, then halve both players’ LP."],
    [2328, "Ice Age Panic", "spell", "Normal", "If you control no monsters, Special Summon an EARTH monster from your Deck."],
    [2329, "Ground Breaking", "trap", "Normal", "Return one Spirit monster from your GY to your hand."],
    [2330, "Pump Up", "spell", "Normal", "Target a face-up monster. Double its ATK for this turn."],
    [2331, "Armored Centipede", "effect", "Insect", "EARTH", 5, 1600, 1600, "Gains 500 ATK each time it destroys an Insect in battle."],
    [2332, "Infestation", "trap", "Normal", "All face-up monsters lose 100 ATK. Each player takes 100 damage per monster they control."],
    [2333, "Poison Butterfly", "effect", "Insect", "WIND", 7, 2700, 1800, "During your End Phase, take 500 damage."],
    [2334, "Brigadier of Landstar", "normal", "Warrior", "EARTH", 3, 900, 1200, "Normal Monster. Appears in Duel Monsters episode 170."],
    [2335, "Roll of Fate", "spell", "Normal", "Roll a die and draw that many cards. Then banish that many cards from the top of your Deck."],
    [2336, "Altar of Restoration", "spell", "Normal", "Banish the top 2 cards of your Deck to recover any card from your GY."],
    [2337, "Ancient Dragon", "effect", "Dragon", "DARK", 8, 2800, 2100, "After this defeats an opposing monster in battle, destroy every opposing Defense Position monster."],
    [2338, "Grappler of Landstar", "normal", "Warrior", "EARTH", 3, 1000, 500, "Normal Monster. Appears in Duel Monsters episode 188."],
    [2339, "Knight of Landstar", "normal", "Warrior", "EARTH", 3, 1000, 1200, "Normal Monster. Appears in Duel Monsters episode 188."],
    [2340, "Landstar Forces", "spell", "Normal", "Special Summon as many Level 3 or lower Landstar monsters from your hand in Attack Position as you can."],
    [2341, "Hyper Refresh", "spell", "Quick-Play", "If you control no monsters and the opposing face-up monsters have more combined ATK than your LP, double your LP."],
    [2342, "Swan Maiden", "spell", "Normal", "Special Summon a Valkyrie from your hand."],
    [2343, "Ruby Dragon", "normal", "Dragon", "WIND", 4, 1600, 1300, "Normal Monster. Appears in Duel Monsters episode 193."],
    [2344, "Tom Thumb", "normal", "Spellcaster", "EARTH", 1, 100, 100, "Normal Monster. Appears in Duel Monsters episode 193."],
    [2345, "Forest Hunter", "effect", "Warrior", "EARTH", 3, 1200, 800, "On Normal or Special Summon, banish a face-up Beast or Beast-Warrior from either field."],
    [2346, "Little Red Riding Hood", "effect", "Fairy", "EARTH", 3, 800, 1200, "When destroyed in battle, you may Special Summon a Level 4 or lower Warrior from your Deck."],
    [2347, "Necro Soldier", "effect", "Zombie", "DARK", 4, 0, 0, "During the opposing Standby Phase you may Special Summon another Necro Soldier from your hand or Deck."],
    [2348, "Necro Mannequin", "normal", "Zombie", "DARK", 3, 500, 500, "Normal Monster. Appears in Duel Monsters episode 217."],
    [2349, "Awakening from Beyond", "spell", "Normal", "Return a monster from your GY to your hand. Your opponent may draw 2 cards."],
  ];
  catalog.anime=[];
  for(const [id,name,kind,property,...rest] of rows){
    const spellTrap=kind==="spell"||kind==="trap";
    const [attribute,level,atk,def]=rest;
    const type=spellTrap?0:catalog.types.indexOf(property);
    const attr=spellTrap?0:catalog.attributes.indexOf(attribute);
    const icon=spellTrap && property!=="Normal"?catalog.icons.indexOf(property):0;
    if(id!==catalog.cards.length || Math.min(type,attr,icon)<0)throw Error("Invalid anime card: "+name);
    catalog.cards.push([name,rest.at(-1),kind,type,attr,level||0,atk??-1,def??-1,icon]);
    catalog.anime.push(id);
    window.YUGIOH_RARITY+=kind==="normal"?"c":"r";
  }
})();
