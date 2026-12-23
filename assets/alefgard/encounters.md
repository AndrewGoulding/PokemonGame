# Alefgard encounter and sprite audit

The [Gamer Guides bestiary](https://www.gamerguides.com/dragon-quest-i-and-ii-hd-2d-remake/database/dragon-quest-i/monsters)
provides English names, primary habitats and boss flags. [GameWith](https://gamewith.jp/dq1-2/478902)
adds regional and dungeon floor sightings. The table combines their listings.
Numbers follow English bestiary order. The playable roster covers 102 regular
species. The 14 separate chest and boss entries are listed below.

## Limits of the match

* Neither source provides random encounter probabilities or formation weights.
  Alefgard keeps its 7.5% battle roll starting on eligible step ten after a
  battle. Bridges and the three-tile landmark margin do not count.
  Each enemy slot currently draws uniformly and independently from its pool.
  For example, Metal Slime has one slot in a six-species Southern Damdara
  pool, including the Citadel of the Medals area. Rare encounters may be
  more common than in the remake.
* The 21 overworld regions follow walking distance from map landmarks and
  selected coordinates. Their borders approximate the guide areas. Galenholm
  uses Galen's Grave as its anchor. Ten landmark challenges share pools with
  the floors at each site. Weirdwood uses the surrounding region’s pool. Both ends of Quagmire Cave share one pool.
* [Dragon Zombie](https://gamewith.jp/dq1-2/527899) and
  [Umbra](https://gamewith.jp/dq1-2/527900) have additional field
  sightings in GameWith. They can appear from the start here, including
  near Tantegel. Story conditions could not be verified. Combat uses
  local Ultimax scaling, elements and skills.

## Sprite sources

**All 116 entries have art, including 102 regular monsters, two chests and 12 bosses.**

The nine remaining boss images come from the supplied
`DQ1_9_Bosses_DS_Style.zip` archive. They use the transparent
`sprites_ds_128px` PNGs unchanged. Scripted IDs 105–107, 109–110,
112 and 114–116 use these files. The two Dragonlord forms have separate images.

Rows marked “Supplied” use the 32 transparent PNGs from the
`sprites_ds_96px` directory of `DQ1_32_Missing_Monsters_DS_Style.zip`.
The PNGs are unchanged. Filenames use lowercase and hyphens to match the roster.

The 11 existing or extracted DS frames use DQIV Slime and Healslime,
DQV Dracky, Fat Rat (m010), Imp (m049), Chimaera (m094), Minidemon (m119),
Hocus Chimaera (m121), Restless Armour (m128), Infernal Armour (m150) and
Cosmic Chimaera (m165). Colors and poses can differ from HD-2D.

Seven local palette variants use Slime for She-Slime and Metal Slime,
Fat Rat for Ratscal, Dracky for Drackolyte and Drackyma, and Healslime
for Cureslime and Man O' War.

The first DQVI pass adds 23 regular sprites and three scripted sprites.


* DQVI m012, m046 and m119 supply the cloud family. m014 and m137
  supply the two bubbling slimes. m031 supplies Shade and the adapted
  palettes for Shadow, Silhouette and Umbra.
* DQVI m051 and m120 provide the assembled walking corpses and Ghoul
  variant. m105 and m125 provide the assembled Troll and Great Troll
  variant. m085 and m103 supply the hands, m050 supplies Goodybag,
  m092 supplies Shell Slime and m032 and m057 supply the two chests.
* DQV m039 supplies Bag O' Laughs. m048 supplies Funghoul and its
  Morphean Mushroom variant. m140 and m118 supply the assembled Golem,
  Gold Golem and Stone Golem with adapted colors.
The DQIV and DQV recheck added 29 regular sprites and two boss sprites.

* DQIV m019 and m043 supply the scorpion bodies and tails. m076 and
  m108 supply the skeleton family. The multi-blade poses adapt the
  DS single-sword pose. Vis Mager uses m132.
* The three winged dragons use DQIV m141. Dragon Zombie and Skelegon
  use DQV m160. The dragon poses and silhouettes differ from HD-2D.
* DQV m006 supplies the caterpillars and m025 supplies Ghost and its
  variants. Spirit and Mean Spirit share the hat-wearing Ghost design.
  DQV m018 and m057 supply Prestidigitator and Legerdeman. The three
  Lump variants use the raised-arm robe pose in place of a staff pose.
* DQV m037 and m063 provide the reoriented Eyelasher and Heyedra.
  Gargoyle uses m151 wing, body, face, limb and weapon pieces.
  Goregoyle uses a palette variant of this assembled pose.
* To rebuild both passes with @napi-rs/canvas, use the extracted directories
  in game order. The script reads only from the supplied PNGs.

```
node tools/build-alefgard-monsters.js /path/to/DQ4/monsters /path/to/DQ5/monsters /path/to/DQ6/monsters
```

## Regular encounters

| ID | Monster | Sprite | Overworld regions | Landmark challenges |
|---:|---|---|---|---|
| 1 | Slime | DS | Tantegel, Erdrick's Hollow | Erdrick's Hollow |
| 2 | She-Slime | Palette | Tantegel, Erdrick's Hollow | Erdrick's Hollow |
| 3 | Dracky | DS | Tantegel, Erdrick's Hollow, Eastern Tantegel | Erdrick's Hollow |
| 4 | Batterfly | Supplied | Tantegel, Erdrick's Hollow | — |
| 5 | Prestidigitator | Palette | Tantegel, Erdrick's Hollow | — |
| 6 | Ghost | DS | Tantegel, Erdrick's Hollow | Erdrick's Hollow |
| 7 | Ratscal | Palette | Erdrick's Hollow, Galenholm | — |
| 8 | Bubble Slime | Assembled | Galenholm | Erdrick's Hollow |
| 9 | Lunatick | Supplied | Quagmire Cave | Erdrick's Hollow, Quagmire Cave |
| 10 | Toxic Toad | Supplied | Galenholm | — |
| 11 | Cumaulus | DS | Galenholm | — |
| 12 | Spirit | Adapted | Galenholm, Eastern Tantegel, Southern Kol, Quagmire Cave | Erdrick's Hollow |
| 13 | Healslime | DS | Eastern Tantegel, Craggy Cave | Craggy Cave |
| 14 | Funghoul | DS | Eastern Tantegel | — |
| 15 | Putrefido | Supplied | Eastern Tantegel, Southern Kol, Quagmire Cave | — |
| 16 | Bag O' Laughs | DS | Kol, Southern Kol, Quagmire Cave | Quagmire Cave |
| 17 | Dragonfry | Supplied | Kol, Southern Kol, Quagmire Cave | — |
| 18 | Scorpion | Assembled | Kol, Southern Kol, Quagmire Cave | — |
| 19 | Corpse Corporal | Assembled | Kol, Southern Kol | — |
| 20 | Illerpillar | Palette | Kol, Southern Kol | — |
| 21 | Crabid | Supplied | Kol | — |
| 22 | Drackolyte | Palette | Kol | — |
| 23 | Shade | DS | Craggy Cave, Rimuldar, Western Rimuldar | Galen's Grave |
| 24 | Antgobbler | Supplied | Craggy Cave | — |
| 25 | Betterfly | Supplied | Craggy Cave | — |
| 26 | Legerdeman | Palette | Craggy Cave | Galen's Grave, Craggy Cave |
| 27 | Skeleton | Palette | Craggy Cave | Galen's Grave, Craggy Cave |
| 28 | Drohl Drone | Supplied | — | Galen's Grave, Craggy Cave |
| 29 | Fightgeist | Palette | — | Galen's Grave, Craggy Cave |
| 30 | Morphean Mushroom | Palette | — | Galen's Grave, Craggy Cave |
| 31 | Drackyma | Palette | — | Craggy Cave |
| 32 | Vladdy | Supplied | — | Galen's Grave, Quagmire Cave |
| 33 | Fat Rat | DS | Rimuldar | Quagmire Cave |
| 35 | Bullmustiff | Supplied | Rimuldar, Cave of the Dwarves | — |
| 36 | Imp | DS | Rimuldar, Western Rimuldar | — |
| 37 | Bewarewolf | Supplied | Rimuldar, Western Rimuldar | — |
| 38 | Skeleton Scrapper | Palette | Rimuldar, Cave of the Dwarves | — |
| 39 | Restless Armour | DS | Rimuldar, Western Rimuldar, Cave of the Dwarves | — |
| 40 | Lump Wizard | Adapted | Western Rimuldar | Cave of the Dwarves |
| 41 | Skeleton Soldier | Palette | Western Rimuldar | Quagmire Cave, Cave of the Dwarves |
| 42 | Madusa | Supplied | Cave of the Dwarves | Quagmire Cave, Cave of the Dwarves |
| 43 | Chimaera | DS | Cave of the Dwarves | — |
| 44 | Scarewolf | Supplied | Cave of the Dwarves | Cave of the Dwarves |
| 45 | Iron Scorpion | Assembled | Cave of the Dwarves | Cave of the Dwarves |
| 46 | Antguzzler | Supplied | — | Cave of the Dwarves |
| 47 | Rumble Bee | Supplied | Northern Damdara | — |
| 48 | Hell Niño | DS | Northern Damdara, Damdara | — |
| 49 | Walking Corpse | Assembled | Northern Damdara, Damdara | — |
| 50 | Knight Errant | Supplied | Northern Damdara, Damdara | Damdara |
| 51 | Dark Skeleton | Palette | Northern Damdara, Damdara | Damdara |
| 52 | Mean Spirit | Adapted | Northern Damdara, Damdara | — |
| 53 | Muddy Hand | DS | — | Quagmire Cave |
| 54 | Drohl Diabolist | Supplied | — | Quagmire Cave |
| 55 | Raving Lunatick | Supplied | — | Quagmire Cave |
| 56 | Grillerpillar | Palette | Damdara | — |
| 57 | Death Scorpion | Palette | Damdara, Southern Damdara | Damdara |
| 58 | Goodybag | DS | Sanctum | Damdara |
| 59 | Rottenweiler | Supplied | Eastern Damdara | Damdara |
| 60 | Shell Slime | DS | Eastern Damdara | — |
| 61 | Hocus Chimaera | DS | Southern Damdara, Eastern Damdara, Weirdwood | — |
| 62 | Ram Raider | Supplied | Southern Damdara, Eastern Damdara | — |
| 63 | Shadow | Palette | Southern Damdara, Eastern Damdara | — |
| 64 | Metal Slime | Palette | Southern Damdara, Weeping Isle | — |
| 65 | Lump Mage | Adapted | Southern Damdara, Weirdwood | — |
| 66 | Goregon | Supplied | Weirdwood | — |
| 67 | Treeface | Supplied | Weirdwood, Cantlin | — |
| 68 | Dread Admiral | Supplied | Cantlin | — |
| 69 | Cureslime | Palette | Cantlin | — |
| 70 | Infernal Armour | DS | Weeping Isle, Cantlin, Shrine of the Spirit | — |
| 71 | Deadnaut | Supplied | Weeping Isle, Cantlin | — |
| 72 | Gold Golem | Palette | Weeping Isle, Cantlin, Sanctum | — |
| 73 | Rampage | Supplied | Weeping Isle | — |
| 74 | Lump Shaman | Adapted | Weeping Isle | — |
| 75 | Dragonfly | Supplied | Weeping Isle | Weeping Isle |
| 76 | Handsome Crab | Supplied | — | Weeping Isle |
| 77 | Man O' War | Palette | — | Weeping Isle |
| 78 | Minidemon | DS | — | Weeping Isle |
| 79 | Heyedra | Reoriented | — | Weeping Isle |
| 80 | Vis Mager | DS | — | Weeping Isle |
| 81 | Gargoyle | Assembled | — | Weeping Isle |
| 83 | Skeleton Swordsman | Adapted | — | Galen's Grave |
| 84 | Spitegeist | Palette | — | Galen's Grave |
| 85 | Ghoul | Palette | — | Galen's Grave |
| 86 | Silhouette | Palette | Shrine of the Spirit | Galen's Grave |
| 87 | Dragon Zombie | Palette | Tantegel, Erdrick's Hollow, Western Rimuldar | Dragonlord's Castle |
| 88 | Umbra | Palette | Tantegel, Erdrick's Hollow, Rimuldar | Galen's Grave |
| 89 | Skelegon | Adapted | — | Galen's Grave, Shrine of Rain |
| 90 | Freezing Fog | DS | — | Shrine of Rain |
| 91 | Stone Golem | Palette | — | Shrine of Rain |
| 92 | Cosmic Chimaera | DS | Sanctum | Shrine of Rain |
| 93 | Bloody Hand | DS | Shrine of the Spirit | — |
| 94 | Troll | Assembled | Shrine of the Spirit | — |
| 95 | Blue Dragon | Adapted | Shrine of the Spirit | Dragonlord's Castle |
| 96 | Chasmonaut | Supplied | Sanctum, Dragonlord's Castle | — |
| 97 | Treevil | Supplied | Sanctum, Dragonlord's Castle | — |
| 98 | Tearwolf | Supplied | Dragonlord's Castle | Dragonlord's Castle |
| 99 | Great Troll | Palette | Dragonlord's Castle | Dragonlord's Castle |
| 100 | One-Man Army | Adapted | — | Dragonlord's Castle |
| 101 | Liquid Metal Slime | Assembled | — | Dragonlord's Castle |
| 102 | Eyelasher | Reoriented | — | Dragonlord's Castle |
| 103 | Knight Abhorrent | Supplied | — | Dragonlord's Castle |
| 104 | Dread Dragon | Adapted | — | Dragonlord's Castle |

## Special encounters

The [GameWith boss guide](https://gamewith.jp/dq1-2/478901) and linked
location guides inform these 13 scripted battles. Two additional chests
trigger fights when inspected. Victories persist in the save. Escaping or
losing leaves the encounter available. Defeat returns the party to Tantegel.

| Location | Trigger and opponents |
| --- | --- |
| Craggy Cave | Enter B1F for Robbin' 'Ood and two Oodlums. Defeat them before challenging the Sorcerer on B2F. |
| Faerie Village | Enter for Knight Errant and four Dark Skeletons. Return after defeating the Weeping Isle swarm for two Dragon Zombies. |
| Quagmire Cave | Approach the Green Dragon in southeast B1F. Inspect the chest on B2F for Cannibox. |
| Weirdwood | Approach the three Mirages in the Mist Glade. |
| Cantlin | Enter for Golem. |
| Weeping Isle | Inspect the 2F chest for Mimic. Follow the cliffs to the South Chamber for six Dragonflies. |
| Kol | Approach Spiketail, who calls two Dragonflies on turns 4 and 11 if space permits. |
| Shrine of Rain | Enter 5F for Goregoyle. |
| Shrine of the Spirit | Enter for Armageddon. |
| Damdara | Approach Knight Aberrant in the northeast ruins. |
| Dragonlord’s Castle | Challenge the Dragonlord on B6F. His true form follows in the same fight. |

Ultimax fields up to four enemies at once, with extra enemies in reserve.
Locations follow the guide at the landmark level. Room geometry, exact
trigger tiles, dialogue and combat balance are original. The overworld
remains open, without the remake’s full item and quest progression.

### Special bestiary entries

- #34 Cannibox — Quagmire Cave (chest)
- #82 Mimic — Weeping Isle (chest)
- #105 Robbin' 'Ood — Craggy Cave (boss)
- #106 Robbin' 'Oodlum — Craggy Cave (boss)
- #107 Sorcerer — Craggy Cave (boss)
- #108 Green Dragon — Quagmire Cave (boss)
- #109 Knight Aberrant — Damdara (boss)
- #110 Mirage — Weirdwood (boss)
- #111 Golem — Cantlin (boss)
- #112 Spiketail — Kol (boss)
- #113 Goregoyle — Shrine of Rain (boss)
- #114 Armageddon — Shrine of the Spirit (boss)
- #115 Dragonlord — Dragonlord’s Castle (boss)
- #116 Dragonlord's True Form — Dragonlord’s Castle (boss)

GameWith also lists special fights involving Knight Errant and Dark Skeleton together, Dragon Zombie, and Dragonfly. These reuse names already counted in the regular roster.
