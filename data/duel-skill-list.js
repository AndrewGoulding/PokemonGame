// Live skills. The first regular skill for each duelist is their default in battle.
// A win teaches their regular skills. Item abilities follow possession instead.
window.DuelSkills = (() => {
  "use strict";
  const owners = {
    yugi:"Yugi", joey:"Joey", tea:"Téa", tristan:"Tristan", kaiba:"Seto Kaiba",
    ishizu:"Ishizu", mai:"Mai", bonz:"Bonz", mako:"Mako", pegasus:"Pegasus",
    bakura:"Bakura", shadi:"Shadi", marik:"Marik", weevil:"Weevil", rex:"Rex Raptor",
    keith:"Bandit Keith", masks:"Lumis & Umbra", paradox:"Paradox Brothers",
    odion:"Odion", espa:"Espa Roba", arkana:"Arkana", duke:"Duke Devlin"
  };
  const list = [];
  function add(id, owner, name, effect, item=false) {
    list.push({id, owner, name, effect, item});
  }
  add("dark","yugi","Power of Dark","All Spellcasters on both fields gain 400 ATK.");
  add("grave","ishizu","Gravekeeper's Lot","Once per duel, replace your normal draw with a revealed Gravekeeper's card from your deck.");
  add("peak","kaiba","Peak Performance","All Dragons on both fields gain 400 ATK.");
  add("caller","kaiba","Dragon Caller","Once, Normal Summon Lord of D. to find the Flute, or reveal the Flute to find Lord of D. Search deck or graveyard.");
  add("grit","joey","Grit","All Warriors and Beast-Warriors on both fields gain 400 ATK.");
  add("pal","joey","Pal-O’Mine-zation!","Once, reveal a Normal Monster in hand. It can replace one named Fusion material this turn. The rest must match.");
  add("aroma","mai","Aroma Strategy","Inspect the top card of your deck at any time.");
  add("harpie","mai","Flight of the Harpies","Once per duel, replace your normal draw with a revealed Harpie card from your deck.");
  add("zombie","bonz","Straight to the Grave","All Zombies on both fields gain 400 ATK and DEF.");
  add("haunted","bonz","Call of the Haunted","Once, Special Summon a Zombie from your graveyard in Attack Position.");
  add("depths","mako","Mystic Depths","Start with Umi added to your hand from your deck.");
  add("catch","mako","Catch of the Day","With The Legendary Fisherman, activate Umi from deck or grave once. His battle wins or damage can recruit a small WATER monster in defense once per turn.");
  add("lucky","joey","It's My Lucky Day!","Once, pay 1000 LP to choose the result of one die or coin for a card effect.");
  add("toon","pegasus","Toon World","Start with Toon World added to your hand from your deck.");

  add("magnet","yugi","Magnetic Attraction","Once per turn, Normal Summon a Magnet Warrior to find a different Magnet Warrior in your deck.");
  add("ritual","pegasus","Master of Rituals","Once, reveal a Ritual Monster or Ritual Spell in hand to find a matching partner in your deck.");
  add("insect","weevil","Insect Uprising","Your Insects gain 400 ATK.");
  add("moth","weevil","Metamorphosis","Cocoon of Evolution advances two turns each of your Standby Phases.");
  add("dino","rex","Dinosaur Kingdom","Your Dinosaurs gain 400 ATK and DEF.");
  add("machine","keith","Heavy Metal Raiders","Your Machines gain 400 ATK.");
  add("amazon","mai","Amazoness Village","Once per turn, replace an Amazoness lost in battle with one of equal or lower Level from your deck.");
  add("fiend","bakura","Master of Darkness","Your Fiends gain 400 ATK.");
  add("destiny","bakura","Destiny Board","Start with Destiny Board added from your deck. Prevent its destruction once.");
  add("mask","masks","The Masked Beast","Once, find a Mask Spell or Trap or a Masked Beast monster in your deck.");
  add("gate","paradox","Gate Guardian","Suijin, Kazejin and Sanga of the Thunder need one fewer tribute.");
  add("union","kaiba","Union Combination","Once, Special Summon a Level 4 LIGHT Machine Union monster from your deck.");
  add("red","joey","Red-Eyes Spirit","Once, revive Red-Eyes Black Dragon from your graveyard.");
  add("magic","yugi","Dark Magic Mastery","Once, reveal Dark Magician in hand to find a spell or trap that names it in your deck.");
  add("blue","kaiba","Blue-Eyes Supremacy","Once, Normal Summon Blue-Eyes White Dragon with one tribute.");
  add("trap","odion","Trap Master","Once, activate a Normal Trap on the turn you set it.");
  add("psychic","espa","Psychic Awakening","Once, tribute a Machine to Special Summon Jinzo from hand or deck.");
  add("scorpion",null,"Dark Scorpion Gang","Once, with Don Zaloog, discard one card to summon two different Dark Scorpions from your deck.");
  add("heart","yugi","Heart of the Underdog","Once per turn, reveal a Normal Monster drawn for your normal draw to draw another card.");
  add("united","tea","United We Stand","Your Level 3 and lower monsters gain 500 ATK.");
  add("defense","tristan","Master of Defense","Your monsters gain 500 DEF.");
  add("tribute","kaiba","Tribute Master","Once, Normal Summon a Level 7 or higher monster with one fewer tribute.");
  add("fusion","pegasus","Fusion Specialist","Start with Polymerization added to your hand from your deck.");
  add("counter","arkana","Spell Counter Mastery","Once per turn, place a Spell Counter on an eligible monster.");
  add("spirit","bakura","Spirit Realm","Once per turn, keep a Spirit on the field instead of returning it to hand.");
  add("gemini","duke","Gemini Strike","Once, let an Attack Position Normal Monster attack twice this turn.");
  add("gamble","joey","Last Gamble","From turn five, once, reduce your LP to 100 and discard two cards. Roll a die and draw that many cards.");

  add("puzzle","yugi","Millennium Puzzle","Once at 6000 LP or less, replace your normal draw with any card in your deck. Reveal it.",true);
  add("eye","pegasus","Millennium Eye","See the opposing hand throughout the duel.",true);
  add("ring","bakura","Millennium Ring","Once, banish three cards from your deck face-down. Add them to your hand five turns later.",true);
  add("scale","shadi","Millennium Scale","Once, set both players’ LP to their average, rounded down.",true);
  add("key","shadi","Millennium Key","Once, look at the opposing hand and send one card from it to the graveyard.",true);
  add("rod","marik","Millennium Rod","Once, take control of an opposing monster.",true);
  add("necklace","ishizu","Millennium Necklace","Once, reorder the top five cards of your deck, then the top five of your opponent’s deck.",true);

  const byId = new Map(list.map(s=>[s.id,s]));
  const regular = list.filter(s=>!s.item), items = list.filter(s=>s.item);
  function holder(r,id) { return r.itemHolders?.[id] ?? byId.get(id).owner; }
  function won(r,s) { return !s.item && s.owner!=null && !!r.skillWins?.includes(s.owner); }
  function win(r,id) {
    if (!id || !regular.some(s=>s.owner===id) || r.skillWins?.includes(id)) return [];
    (r.skillWins ||= []).push(id);
    return regular.filter(s=>s.owner===id);
  }
  function migrate(r,flags) {
    for (const id of ["yugi","joey","tristan","tea"]) if (flags?.duelSchoolWins?.[id] || flags?.duelInvited) win(r,id);
  }
  function restore(r,raw) {
    if (Array.isArray(raw?.skillWins)) for (const id of raw.skillWins) win(r,id);
    for (const s of items) {
      const id=raw?.itemHolders?.[s.id];
      if (id==="player" || Object.hasOwn(owners,id)) (r.itemHolders ||= {})[s.id]=id;
    }
  }
  function loadout(r,id,skill) {
    const regularSkill=id==="player" ? regular.find(s=>s.id===skill && won(r,s)) : regular.find(s=>s.owner!=null && s.owner===id);
    return [regularSkill,...items.filter(s=>holder(r,s.id)===id)].filter(Boolean).map(s=>s.id);
  }
  return {list,regular,items,owners,byId,holder,won,win,migrate,restore,loadout};
})();
