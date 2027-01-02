# Duel Monsters card audit

The nine boosters contain **2,590 distinct cards**. The three Egyptian Gods, The Winged Dragon of Ra - Immortal Phoenix, the three Wicked Gods, Holactie, Pyramid of Light, Andro Sphinx, Sphinx Teleia and Theinen the Great Sphinx retain their save IDs and have blank booster fields. Existing copies remain playable. The [printed card list](duel-card-audit.csv) covers 1,968 original cards and 143 Duel Memories additions. The [anime tracker](duel-anime.csv) lists 255 playable cards with their booster and rarity. The [manga tracker](duel-manga.csv) covers 82 more printed cards from Duelist, Millennium World and Yu-Gi-Oh! R. Eight reuse existing IDs and 74 use IDs 2563–2636. Seven original manga adaptations use IDs 2641–2647. Another 81 Yu-Gi-Oh! R adaptations use IDs 2648–2728. The Set column uses the booster save key.

Printed stats and effect text follow the local YGOPRODeck snapshot. The tracker links to Konami where the snapshot includes an ID. Card of Last Will is a non-tournament promo. Lycanthrope can be Ritual Summoned with Earth Chant. The tracker also includes four Pyramid of Light cards with IDs 2637–2640. Each movie row links to the card reference and notes how the film’s rules were applied. Run `node tests/duel-manga-test.js` and `node tests/duel-memories-simulation.js --manga` for the manga and movie batches. See the [shop guide](../README.md#duel-monsters) for levels, prices and sizes.

Each of the nine sets mixes monsters, spells and traps. Each booster card belongs to one set and retains its previous rarity. The card lists distribute low-level monsters, tribute monsters, Rituals and Fusions across the levels. The [shop guide](../README.md#duel-monsters) lists exact counts. Standalone removal, draw effects and named combinations influence placement, with exceptions for the nine cover cards. Draft and Sealed use the same lists.

The balance test weights the eight Common slots and the premium slot by their actual odds. At each unlock, average ATK increases for monsters summonable without tribute on an empty board. Combined printed ATK and DEF per draw rises at least 5% per step. Those checks measure raw strength. Individual combos, effects and matchups can still favor an earlier set. Run `node tools/compare-duel-boosters.js` for 40 AI duels per adjacent pair with fresh Sealed pools and alternating seats.

In the [per-card results](duel-card-audit.csv), filter Status by **added** to see the new cards with their game IDs, print dates and episode references. **Existing** marks cards that were already obtainable. Availability checks cover every booster card. The tests exercise selected printed effects and interactions. They do not certify every ruling or verify the complete behavior of all legacy cards.

## Early video games and Toei

The [video game list](duel-video-games.csv) covers 40 cards, IDs 2729–2764 and 2787–2790. The [Toei list](duel-toei.csv) adds 22 monsters from the series and film, IDs 2765–2786. Use the suggested filenames with the [art importer](../tools/import-duel-art.js). All 40 video game cards and 22 Toei monsters have artwork. The renderer selects illustration panels from the supplied screenshots by ID and source dimensions. Square replacements bypass those settings.

* The 26 Normal Monsters use the levels, types and stats from Dark Duel Stories and Duel Monsters 4. Their descriptions are original. Forest maps to EARTH, Thunder to LIGHT, and Shadow and Fiend to DARK. The two Dreams monsters use LIGHT for Legend Nymph and DARK for Beauty Lip.
* Winged Trumpeter, Fiend Castle and Hightide are single-target Equip Spells with a 500 ATK/DEF bonus. Bear Trap and Invisible Wire use the Forbidden Memories attack limits of 1500 and 2000. Beckon to Darkness follows Duel Monsters 4 and compares current ATK among face-up opposing monsters.
* Psycho-Puppet and Mask of Shine & Dark use their Ritual classification from The Sacred Cards and DARK attribute from The Duelists of the Roses. Contract of Mask summons Mask of Shine & Dark with at least six Levels. Contract with the Abyss can summon either using their exact Level total.
* The English name check against the [printed catalog](https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes) excluded [Puppet Ritual](https://yugipedia.com/wiki/Puppet_Ritual), a later Gimmick Puppet Spell. The eight alternate rituals for existing monsters, including Tri-Horned Dragon, are outside this import.

* [Carat Idol](https://yugipedia.com/wiki/Carat_Idol) uses its Duelists of the Roses stats and the Spellcaster type from Capsule Monster Coliseum. Our field has five columns. During its controller’s Standby Phase, the face-up defending Idol draws cards one space toward its column within each row. Battle destruction applies Crush once to adjacent face-up monsters with at least 1500 ATK, including diagonals across the field.
* The [Toei cards](https://yugipedia.com/wiki/List_of_Yu-Gi-Oh!_(Toei)_cards) use the documented Levels, ATK and DEF. Types and attributes are adaptations. [Chimera](https://yugipedia.com/wiki/Chimera_(Toei)) leaves Wasteland in the opposing monster’s zone after damage calculation. The amber outline marks where Dinosaurs, Zombies and Rocks gain 200 ATK and DEF for the rest of the duel. The other 21 are Normal Monsters.
* The final four use official printed stats and effects for Talons of Shurilane, Soul Scissors, Soulicer Crystal and Light Law Medium. Zombie Master also conflicts with a printed name. [Gremlin](https://yugipedia.com/wiki/Gremlin) shares Feral Imp’s Japanese name. Eight Toei entries with incomplete stats remain outside the pool.

Run `node tests/duel-video-games-test.js` to check the new cards.

## How the list was checked

* Compared normalized booster names with [YGOPRODeck release data](https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes). Used the earlier available OCG or TCG date through the Japanese finale on September 29, 2004. All 1,952 named matches in that date range already had a booster. Excluded tokens, skills and an unnamed placeholder. Dates are reported as supplied and can reflect reprints.
* The other 16 original entries include three prize cards without database matches (Masahiro, Tomohiro and Yasushi), three Rise of Destiny cards with later recorded dates (The Creator, Mokey Mokey King and Ballista of Rampart Smashing), and ten with original-series episode links.
* Scanned links and deck lists across [episode 1](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Episode_001) through [episode 224](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Episode_224). Followed anime pages to their main card pages for additional names. For example, Absorb Spell maps to Spell Absorption. Checked Silent Swordsman LV5 and LV7 and Holactie separately. Spider Web, Card Guard and Dark Illusion have misleading same-name matches. Black Illusion is the relevant printing for the last one.
* Episode references are leads. A link may be a cameo or mention, and missing links or alternate names can hide cards. Phantom Gryphon appears as a character in episode 147 and was not counted as a duel card. Excluded unprinted anime effects, movies and spin-offs. The Konami ID can be used to look up a [printed rule](https://www.db.yugioh-card.com/yugiohdb/card_search.action?request_locale=en).
* Duel Memories reuses three catalog IDs for Spell Absorption and both Silent Swordsmen. New IDs are appended to preserve saves. Run `node tests/duel-memories-test.js` and `node tests/duel-pack-balance-test.js` to verify pack integration.

## Anime-only count

The [episode cross-check](duel-anime-only.csv) found **263 distinct card pages** among original-series episodes 1–224 that Yugipedia classifies as [anime cards with no OCG/TCG counterpart](https://yugipedia.com/wiki/Category:Anime_cards_with_no_OCG/TCG_counterpart). These include 76 Monsters, 125 Spells and 62 Traps. Every included page also lists a Yu-Gi-Oh! episode appearance.

Of 295 matching links after deduplication by page, 22 were Monster Tokens (including Stone Giant), 5 were Dungeon Dice Monsters pieces, 2 were tickets and 3 were non-game cards. Those 32 entries are excluded. The count includes cameos and cards also seen in other media. A card with different printed effects still has a printed counterpart. This is a count from the linked pages, which can change as new cards are printed or missing links are added.

## Duel Memories illustrations

The [artwork checklist](duel-art-checklist.csv) lists the 140 supplied illustrations, suggested filenames and direct links to the printed cards in Konami’s database. The original GX Duel Academy sheets already cover Silent Swordsman LV5, Silent Swordsman LV7 and Spell Absorption.

For anime screenshots, `data/duel-scenes.js` maps the four illustration corners within each original file in `assets/yugioh/cards/scenes/`. The renderer caches the 80×80 panel on first use. A square illustration imported for the same ID takes priority over the screenshot.

Use square illustration panels without borders or card text. The game displays them at up to 80×80 pixels. Save PNG, JPEG or WebP files named by game ID or card name in a folder, then run `node tools/import-duel-art.js <folder>` from the repository root. The importer copies supplied files to `assets/yugioh/cards/individual/` and updates `data/duel-art.js`. Commit both together. Missing artwork retains the monogram crest in the shop, trunk, duel and story views.

## Using the new effects

Select your Graveyard with A to use eligible Main Phase effects. Response prompts cover triggers such as Electromagnetic Turtle. For a Special Summon from the Extra Deck using a monster on the field, select that monster and choose the summon in its menu.

The engine resolves some triggered effects directly and handles grouped summons one monster at a time. Response ordering, simultaneous triggers, copying effects and unusual immunity combinations may differ from tournament rulings.

## Verification

* `node tests/duel-memories-test.js` checks every CSV entry against its game ID, booster and playability, then exercises selected effects, including multi-card sequences and end conditions.
* `node tests/duel-battle-timing-test.js` checks Battle Phase menus and response timing. `node tests/duel-pack-balance-test.js` checks unlocks, rarity and pack behavior.
* `node tests/duel-memories-simulation.js` runs 100 seeded AI duels using the 143 Duel Memories cards. This is a crash and loop check. It cannot prove that every possible ruling is correct.


## Original series anime cards

The [anime import tracker](duel-anime.csv) matches episode links from the
original 224 episodes with Yugipedia’s [anime cards without a printed
counterpart](https://yugipedia.com/wiki/Category:Anime_cards_with_no_OCG/TCG_counterpart).
It records 295 candidates. Episode links can be mentions or cameos. Alternate
names, new printings and missing links can affect coverage. A blank stat
means it was not identified. The same title can describe two different
cards. For example, the Ancient Dragon in episode 188 has a different
effect from the printed Ancient Dragon.

* **Playable** marks 255 cards. IDs 2306 through 2562, except retired IDs 2416 and 2521, are saved
  with the regular collection. Booster rarity also determines sorting and sale
  value. Duel wins award three cards drawn from the opponent's deck.
* **Excluded** marks Death Hand, Dragon Revival Ritual, Spider Web and Quick Attack.
  Loading a save removes Spider Web and Quick Attack from the trunk and decks without
  changing any other card ID. Five-Headed Dragon retains its Fusion summon. No entries
  in this tracker remain under review.
* **Token** covers 22 effect-generated objects. **Non-deck** covers nine
  props, tickets and other entries outside normal play. **Other game**
  covers five Dungeon Dice Monsters pieces.

The second batch adds 12 monsters, 23 Spells and 20 Traps. Energy Drain
(DM) has a separate ID from the printed Energy Drain. Effects generate
tokens such as Tank and Shield during duels. Tokens never drop as rewards.

The third batch adds 3 monsters, 13 Spells and 6 Traps. Blocken can
redirect a battle and call Lengard when it leaves the field. The Spirit
Token created by Vessel of Illusion uses the destroyed Spirit’s original
stats.

The fourth batch adds 11 Armor monsters, 3 Spells and 1 Trap from episodes
165–172. Only one Armor monster may attack per turn, even if it leaves the
field. When an Armor monster is attacked, its controller may redirect to
another face-up Armor monster with a different name. Armored Gravitation
and Phoenix Gravitation send their summons to the GY in the End Phase.
Magnet Armor destroys its summon instead.

The fifth batch adds 8 monsters, 18 Spells and 10 Traps. It includes
the Ninja summons from episode 80, Fire Whip and Gorlag, the Dragon Lady
and Thorn Princess summon chains, and delayed revivals. The engine checks
Spinning Wheel Spindle during the third subsequent Standby Phase. Taking
the target out of the GY cancels its scheduled revival.

Some episode details are incomplete. The game treats Ninja Soldier Katana
and Ninja Commando Kabuki as DARK Warriors like Ikusa and Shogun. Kabuki
also uses Ikusa’s Level 3. Katana is a Normal Monster. Star Blaster does
nothing further when the roll misses. Nightmare Mirror negates the attack
and inflicts 1,000 damage after a discard. Ancient Tome allows repeated hand exchanges
during your Main Phase. Backup Gardna can move eligible equipment
more than once, including compatible Union monsters. Ancient Key and its two Stone Giants can be offered for Ancient
Gate once both tokens have switched to Defense Position and back.

IDs 2478–2517 add 11 monsters, 22 Spells and seven Traps. Where the episode
references leave details unclear, the game uses the following interpretations.

* Heavy Metal King is a Level 5 DARK Machine. Gigas is an EARTH Rock,
  Kyutora a LIGHT Rock, Malevolence a DARK Fiend and Mirror Knight Calling
  a DARK Spellcaster. Clone Dragon starts at 0/0 before copying stats.
* Cup and Seal stay on the field until all three Serket pieces are present.
  Ancient City uses Gate, Giant and Tome to summon Ancient Dragon from the
  hand, Deck or Graveyard. The Mirror ritual uses the Deck and fills up to
  four available monster zones with shielded tokens.
* Cursebreaker negates pending opposing Spells, clears face-up opposing
  Spells and removes temporary opposing Spell modifiers
  on your monsters. Magical Alms asks for a prediction on activation and
  each Standby Phase. Use More and Back to choose any prediction in groups of six.
  Ground Erosion lasts while its target stays in that zone. Impact Revive
  offers one extra Battle Phase from Main Phase 2.

The final batch in this tracker adds six monsters, 25 Spells and 13 Traps
at IDs 2518–2562. It completes the three Orichalcos Fields, adds both arms
of Shunoros and extends the Armor rules to Trap Buster. The following
choices adapt incomplete episode information to this game.

* Glassman uses the supplied 1100 ATK and 1000 DEF. Its Level 3, LIGHT
  attribute and Rock type are provisional. Both arms of Shunoros use
  Level 4, LIGHT, Machine and 0/0 before battle modifiers. Shunoros can
  call each arm from the hand or Deck when summoned.
* Deuteros and Tritos replace the preceding Field. Deuteros adds healing
  and attack cancellation. Tritos may negate Spell and Trap effects
  targeting your monsters. Non-targeting destruction still works.
* Recycling Plant banishes its Machine
  materials. Extinction Fist destroys the attacker and recovers
  recorded materials still in the GY.
* The Claw of Hermos uses Big Bang Blow from hand or field to equip Big
  Bang Dragon Blow from hand, Deck or a Set copy to a face-up ally. It
  stays in the main deck for compatibility with saved decks. Landstar
  Shot lowers one opposing monster’s ATK by 400 when its wearer is destroyed.
  Reckless Parasite puts removable Equip Tokens in available slots on the
  affected side. Removing a token frees that monster. Removing the Spell or
  the Paracide it summoned clears all tokens created by that copy.
* Magical Neutralizing Force Field lasts one turn. Transfers redirect the
  pending chain link. Turn Jump runs six turn boundaries, including End
  and Standby Phase effects, without normal draws or player actions. The Legendary Gambler contests die rolls during effect
  resolution. Mirage Spell replaces an impending ATK or DEF modifier before
  follow-up checks such as Slifer’s destruction check. Divine Wind interrupts
  the damaging monster effect, including triggered effects. Costs remain paid.

The [artwork checklist](duel-anime-art.csv) lists the 255 playable
cards by ID, with episode references and suggested filenames. Use square
illustrations you have permission to use. The existing panels are 80×80.
The importer also accepts larger square PNG, JPEG and WebP files.

The effects use the episode cards as interpreted for the existing engine.
For example, Roll of Fate banishes from the top after drawing, and Deepest
Impact rounds odd remaining LP up. Run `node tests/duel-anime-test.js`
for effect and reward checks and `node tests/duel-memories-simulation.js --anime`
for simulated duels. These checks do not cover every possible chain.

## Original manga review

The [tracker](duel-manga.csv) records each playable adaptation and its English chapter numbers. [Half-Fish Man](https://yugipedia.com/wiki/Half-Fish_Man_(Toei)) and [Zombie](https://yugipedia.com/wiki/Zombie_(card)) use the Toei versions to fill gaps. Zombie retains the manga’s 1000 ATK. [Aqua Serpent](https://yugipedia.com/wiki/Aqua_Serpent) and [Space Megatron](https://yugipedia.com/wiki/Space_Megatron_(ROD)) use earlier video game classifications. Space Megatron retains the [manga stats](https://yugipedia.com/wiki/Space_Megatron_(manga)).

[Deja Vu](https://yugipedia.com/wiki/Deja_Vu) tracks individual cards. It can bring back monsters from the hand, Deck and Graveyard, subject to normal summoning restrictions. It leaves spent Spells and Traps alone. [Magic Barrier](https://yugipedia.com/wiki/Magic_Barrier) follows the protection shown against Gandora in Millennium World 49. [Trap Charm](https://yugipedia.com/wiki/Trap_Charm) uses the Equip icon to represent the lasting effect seen in Millennium World 47.

These 13 candidates remain outside the boosters until more information is available.

| Candidate | English chapter | Missing information |
| --- | --- | --- |
| [Doppel-ganger](https://yugipedia.com/wiki/Doppel-ganger) | [Yu-Gi-Oh! 27](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_027) | Monster with no confirmed stats. Distinct from the Trap Doppelganger. |
| [Goose-Faced Ogre](https://yugipedia.com/wiki/Goose-Faced_Ogre) | [Yu-Gi-Oh! 36](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_036) | Level, ATK and DEF are unknown. |
| [Hobbit](https://yugipedia.com/wiki/Hobbit) | [Yu-Gi-Oh! 27](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_027) | Deals 500 damage after a Spell is played. Base ATK and DEF are unknown. |
| [Jellome](https://yugipedia.com/wiki/Jellome) | [Yu-Gi-Oh! 10, 27](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_010) | Level, ATK and DEF are unknown. |
| [Lion](https://yugipedia.com/wiki/Lion) | [Yu-Gi-Oh! 10](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_010) | Level, ATK and DEF are unknown. |
| [Mameda](https://yugipedia.com/wiki/Mameda) | [Yu-Gi-Oh! 10, 27](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_010) | Level, ATK and DEF are unknown. |
| [Barrieroid Garman](https://yugipedia.com/wiki/Barrieroid_Garman) | [Duelist 94](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_153) | Level 4. ATK and DEF are unknown. |
| [Blonde Wave](https://yugipedia.com/wiki/Blonde_Wave) | [Duelist 5](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_064) | Mai mentions the name. No card type or effect is given. |
| [Dragon Knight](https://yugipedia.com/wiki/Dragon_Knight) | [Duelist 1](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_060) | Mentioned in a proposed combination. No verified stats. |
| [Slime King](https://yugipedia.com/wiki/Slime_King) | [Duelist 114](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_173) | Level 5. ATK and DEF are unknown. |
| [Warrior of Gardna](https://yugipedia.com/wiki/Warrior_of_Gardna) | [Duelist 11](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_070) | Level 5. The battle involves terrain bonuses and DEF is unknown. |
| [Whirlpool](https://yugipedia.com/wiki/Whirlpool) | [Duelist 64](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_123) | Shown in a hand. Card type and effect are unknown. |
| [White Knight (card)](https://yugipedia.com/wiki/White_Knight_(card)) | [Duelist 3](https://yugipedia.com/wiki/Yu-Gi-Oh!_-_Duel_062) | White Magic example. No verified stats. |

## Phase 5 · Yu-Gi-Oh! R

Of 82 candidates, 22 monsters, 36 Spells and 23 Traps entered the nine existing boosters. [Booby Trap](https://yugipedia.com/wiki/Booby_Trap) opens a physical trapdoor in [Round 5](https://yugipedia.com/wiki/Yu-Gi-Oh!_R_-_Duel_Round_005). There is no identified duel effect to implement.

The [tracker](duel-manga.csv) links each card to an appearance. Its Notes column gives the in-game rule. Where the manga leaves a Type, Attribute or activation window unspecified, the game assigns one, including Quick-Play timing for reactive Spells. The following rulings adapt mechanics to the duel engine.

- **Cosmic Space** gives each face-up monster Life Stars equal to its Level. Each End Phase removes one, and reaching zero destroys the monster. Under this field Greed Quasar uses its remaining Life Stars. Otherwise its printed rule applies.
- **Alpha-Wave Emission** uses a Field Spell for the field virus. Vaccination protects its host from Virus effects and transfers on a Tribute Summon. The controller’s hand, Deck and draws are protected while the Equip is active. Other monsters remain vulnerable. This covers Crush Card Virus, Deck Devastation Virus, Deck Destruction Virus, Virus Cannon, Doom Virus Dragon and Tribe-Infecting Virus. It leaves activation costs and ordinary battles intact.
- **Damage to monsters** from Grenadier, Flames of the Archfiend, Power Collapse and Polarizing Prism becomes a lasting ATK reduction, including in Defense Position. ATK stops at zero. The reduction cannot destroy a monster. Ordinary combat still applies.
- **Deep Forest** allows Level 4 or lower EARTH monsters and Level 4 or lower Beasts, Plants and Insects of any Attribute to hide.
- **[Sacrifice of Grave Goods](https://yugipedia.com/wiki/Sacrifice_of_Grave_Goods)** is listed as a Normal Spell. In [Round 26](https://yugipedia.com/wiki/Yu-Gi-Oh!_R_-_Duel_Round_026), Gekko uses Wonderbeat Elf and Shield Reflector together for a Tribute Summon. The game limits this benefit to the activation turn. The scene does not establish a recurring benefit.
- **Mirage** protects against direct attacks and opposing Spell and Trap damage for three turns. **Dazzling Radiance** handles consecutive attacks by redirecting the second or a later attack to another monster taken from the opponent.
- **Chronic Déjà Vu** and **Refracting Prism** create Tokens with the source monster’s effects. Prism divides ATK and DEF evenly for the turn, rounding down. The copies are Special Summoned as Tokens, so restrictions on Special Summons apply. They vanish on leaving the field and cannot pay costs or trigger effects that require reaching the Graveyard. Copying a Fusion or Ritual Monster does not count as properly summoning the original.
- **Synchronic Ability** and **Medicine Eater** copy on-field abilities. Existing abilities take precedence when they share a trigger. Summoning conditions and effects in hidden zones stay with the original card.
- **Probability Change** changes a coin or die result before resolution, including Roulette Spider. **Cross Counter Trap** grants one Trap activation from the hand that turn when an opposing effect sends it to the Graveyard.
