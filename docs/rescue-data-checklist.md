# Red Rescue Team data still needed after the four Item 6 follow-ups

## Highest priority for the next export

1. **Floor parameters.** Send the dungeon and floor IDs, layout, room bounds, terrain flags, category and item weights, buried item tables, trap IDs and weights, shop and Monster House chances, stock lists, entity limits and exceptions. A decoded sample of a single dungeon would help.
2. **Map pins.** All 57 supplied `assigned_marker_index` values are null. A CSV with `friend_area_id,marker_index` would settle the mapping. A few confirmed pairs are useful too. The existing inferred pins are still in use. No need to resend the raw coordinates.
3. **Trap and shop behavior.** Examples showing damage, immunity, durations, item counts, shopkeeper stats and reinforcement timing would help verify the effects. Please include any special rules for allies, forced movement and escaping without paying.

## What the follow-ups supplied

Extract all four archives into one directory and run `node tools/build-rescue-followups.js DIRECTORY`. It validates the 64 dungeon restrictions, 57 area records and 64 map points against earlier exports. It also imports the 424 speaker assignments, 22 special recruitment records and 20 trap and tile descriptions.

The species file contains custom speaker groups. The player and partner take their current roles. Other starter candidates use the partner voice. The game keeps the earlier species type chart because the newer labels disagree with it, for example Gardevoir is labeled Bug. For recruitment rates, the event table selected duplicate Rayquaza and alternate Deoxys records. The base species IDs 412 and 414 both have a raw rate of −100 and remain in use.

Gardevoir joins at level 25 after Murky Cave. Magnemite joins at level 7 after Thunderwave Cave. The west path still opens through Wigglytuff. Marill uses ordinary recruitment at a base rate of −19%. Older saves retain Marill and active rescue requests. Spinda remains a guest during the Clear Wing story. Deep-water entry checks the roster for a Water type so a third team member does not prevent recruiting Lugia.

## Dungeon implementation and assumptions

New runs use the expanded generator. Existing saves finish their current floor with its prior layout. Tiny Woods and Meteor Cave retain their special layouts. The new templates include grid, giant room, ring, crossroads and two-room boss maps. Terrain assignments and layout frequencies are provisional.

- On eligible floors the generator draws 3–8 loose items from nine categories, adds a buried item and places 2–6 traps. Shop and Monster House placement each use a provisional 15% roll when eligible rooms exist. The active enemy limit is 20. These numbers are configurable implementation choices where the archive lacks exact data.
- Use **START → Swing** to check the tile ahead. Goggle Specs show traps, Trap Seer reveals a hidden trap safely and Trap Avoider currently skips a visible trap 80% of the time. The game handles all 20 tile IDs for leader steps. Ally and enemy trap interactions remain incomplete.
- On the red carpet, select **Buy now** or **Carry unpaid**. Settle the bill with Kecleon before leaving. Unpaid goods stay in a separate basket until paid for or stolen. Theft currently calls up to four fast level 90 Kecleon, including the shopkeeper. Dungeon stock uses the Square general list pending shop tables.
- Monster Houses spawn 8–15 foes as room space and the cap permit. The HUD displays warnings for ambushes and theft. No special music cues were added.

## Scripted recruits, resident dialogue and map markers

Run `node tools/build-rescue-scripted.js ITEM_6_DIRECTORY` to rebuild the tables. The 19 records cover 20 roles or species because Latias and Latios share one record. Existing saved levels take priority. Boss encounter levels and the EXP awarded for defeating them stay separate from the level a recruit joins at.

| Event | Starting level |
| --- | ---: |
| New player and partner | 5 |
| Magnemite after Thunderwave Cave | 7 |
| Absol after Frosty Forest, Smeargle after Howling Forest | 20 |
| Latias and Latios together after Pitfall Valley, Kyogre, Gardevoir | 25 |
| Lugia | 30 |
| Deoxys | 35 |
| Groudon | 37 |
| Mew, Mewtwo, Jirachi | 40 |
| Zapdos, Rayquaza, Celebi | 45 |
| Ho-Oh | 50 |
| Moltres | 52 |
| Articuno | 53 |

Latias and Latios now join together after the rescue. Earlier saves keep Latios if already recruited. Smeargle's bulletin request no longer counts as a completed rescue.

All 64 coordinates match the existing map. All 57 area names, capacities, prices and background dimensions also match. The shop treats unlock type 1 as postgame, including Turtleshell Pond. Wild Plains, Mist-Rise Forest and Power Plant retain their story grants. The exact pin assignments remain unverified.

The seven supplied dialogue triggers now use original lines across the seven speaker groups. The four follow-ups supply the speaker assignments. Gummi reactions use the best affinity for a dual-type resident. The archive did not include individual speaker assignments or reaction thresholds.

## IQ skills and Gummis

The Item 5 importer checks 24 skill records, including the unused ID 0, and all 17 Gummis against the earlier catalog. Run `node tools/build-rescue-iq.js ITEM_5_DIRECTORY` to rebuild the tables. The archive identifies point thresholds and affinities as documented values. The names and descriptions come from the ROM.

Use **START → Tactics** in a dungeon, or choose **IQ skills** at Gulpin's shop or with a resident. Select **Give Gummi** at a resident's home to feed them without adding them to the team. IQ caps at 999. Favorite, weak, neutral, resistant and immune matchups give 7, 4, 3, 2 and 1 point per type.

### Highest priority for verification

- **Feeding examples.** Include species and form, both types, Gummi ID, location, starting and ending IQ, stars, Belly and all four combat stats. A Grass Gummi for Bulbasaur currently gives 9 points from 7 for Grass plus 2 for Poison. The export mentions adding, averaging and capping without a precise rule. A second example with two weaknesses would help confirm rounding and caps.
- **Stat and Belly rules.** Favorite Gummis currently give a resident +1 to each combat stat in their Friend Area, up to 255. Please confirm the odds for a random stat versus all stats and any nonfavorite bonuses. The dungeon leader currently gains 20 Belly for a favorite or 15 otherwise. Feeding teammates leaves the leader's Belly unchanged.
- **Starting IQ and resets.** New members start at 1 IQ with Item Catcher, Course Checker, Nontraitor, Dedicated Traveler and Item Master on. A level-reset run uses a temporary IQ record. Confirm those choices for starters, ordinary recruits, gifts and reset dungeons.
- **Stars.** Unlocks use Item 5 point thresholds. The display uses the earlier 12-star table. Five entries disagree. The following table gives the stars at the unlock point.

| Skill | IQ | Item 5 stars | Earlier table |
| --- | ---: | ---: | ---: |
| Status Checker | 40 | 2 | 1 |
| Exp. Go-Getter | 70 | 3 | 2 |
| Trap Avoider | 300 | 6 | 7 |
| House Avoider | 400 | 8 | 9 |
| Self-Curer | 600 | 11 | 10 |

### Skill behavior still needed

Type-Advantage Master currently doubles the critical chance on a super-effective move. Quick Dodger scales accuracy by 0.9 and Self-Curer halves timed status duration, rounding up. Please supply the original modifiers, trigger conditions, handling of persistent ailments, target priority ties and any additional mutually exclusive skill groups. Trap Avoider, Trap Seer and House Avoider need exact activation rules. Item Catcher and the full Item Master behavior need incoming projectile, held item and automatic use rules. The Item Master toggle already controls Reviver Seed use.

## Item 4 coverage and limits

Run `node tools/build-rescue-items.js ITEM_4_DIRECTORY` to rebuild the item data. The importer verifies prices, categories and descriptions for all 240 item IDs and checks the 64 dungeon restriction records against the earlier tables. It preserves the sprite IDs, action types, effect groups and raw dungeon restriction bytes. Use numeric item IDs for behavior. The exported category labels put Link Box (232) under used TMs.

Kecleon Market uses all 30 general entries and 12 of the 15 listed Orb examples. Please confirm the Red Rescue Team IDs for Foe-Hold Orb, Foe-Fear Orb and All-Protect Orb, or whether to omit them. None matches a name in the 240-item table. The existing Joy Seed, TM and extra supplies menus remain available separately. The shop sells from fixed lists. Selling one item pays the supplied sell price.

The archive has no per-floor spawn weights, dungeon shop lists or stock rotation algorithm. For the next item export, include floor ranges, item ID weights, quantity ranges, shop spawn odds, inventory sizes, story gates, rotation rules and dungeon shop theft behavior. A few worked examples with starting and ending inventory, HP, Belly and status would help verify individual effects.

The current Warp Scarf uses a 5% chance on an empty step, Blast Seed deals 45 damage, Chesto Berry grants five turns of sleeplessness and Quick Orb uses the existing six-turn speed timer. These are provisional. Trawl directly collects available pickups within bag limits. Cleanse clears Sticky Trap effects. Reviver Seeds turn into Plain Seeds. Held-only revival still needs verification.

## AI, targeting and turn order

Item 3 supplied 12 tactic records, including one unused slot, 53 targeting profiles covering 412 active move IDs, and terrain permissions for 424 species records. All targeting triples agree with the earlier battle tables. The importer is `node tools/build-rescue-ai.js ITEM_3_DIRECTORY`.

In a dungeon, use **START → Tactics** to choose a teammate, set a tactic or toggle moves. Walking and combat use leader, party and wild spawn order. Slow actors skip alternate rounds. Faster actors receive extra actions before the normal slot. Hunger and status timers advance at the end of a full round. The save tracks roaming enemies by original spawn tile, along with their current position, HP, PP and effects.

The supplied decision flow describes the runtime without the full routines. The encounter menu still focuses on one adjacent foe. Other actors can move and participate. Room and line targeting use generated floor geometry. Tactic unlock levels, exact tie breaks, low-HP thresholds, special targeting flags, move weights, weather expiry and enemy respawn timing still need confirmation. The generator now supports water, walls, magma and chasms.

For closer parity, please include short turn traces with starting positions, terrain, speeds, tactics, visible targets, available moves, PP, chosen action and final positions. Particularly useful cases include equal-distance targets, a speed change mid-round, darkness, a blocked shot, a decoy and a teammate delivering the final hit.

## What the effects archive settled

The importer checks move IDs, powers, PP, both accuracy fields and critical rates against the earlier battle tables. The latest type labels are shifted by one. For example, Tackle is labeled Fire. The importer uses the numeric ID and the earlier type table, where ID 1 is Normal. The two additional status names are Sped up attacks and Can locate stairs.

The game uses the supplied strike counts, interception flags, type split and damage modifiers. It checks both accuracy fields, rolls successive hits independently, and tracks effects such as delayed sleep, trapping and Perish Song.

## 1. Damage and turn resolution

- For exact GBA rounding, the fixed-point logarithm table or routine, intermediate truncation order and damage caps. The documented equation is already implemented.
- The stage tables for Attack, Defense, Sp. Atk, Sp. Def, accuracy and evasion. Include the rules for both accuracy fields, critical hits, sure hits, regular attacks, variance rolls and the order of random draws.
- Additional in-game traces with the attacker and defender species, forms, levels, current HP, stats and stages, move ID, abilities, equipment, weather, screens, status, rolls and final HP. Useful examples include a regular attack, dual-type resistance, a screened hit, a miss, a linked move, a knockout with a Reviver Seed and a poison knockout.
- For exact effect behavior, execution rules or recorded turn traces for individual moves, abilities and statuses. The archive gives inferred hook categories. It does not include the actual handler code, duration distributions or activation odds. Useful examples include a blocked or reflected move, an interrupted charge, Shield Dust, a variable strike count and a status ending across floor transitions.
- Special targeting exceptions, knockback, switching, position changes, dungeon-specific moveset overrides and PP costs when a target becomes ineligible.

The game evaluates the documented logarithm in floating point and rounds once after variance. Stage ratios, many effect chances and timers, the order of accuracy checks, and the distribution of two-to-five strikes still need verification. Some abilities and special moves have data only.

## 2. Items, hunger and IQ

- Item handlers keyed by item ID, including exact HP and Belly restoration, projectile damage and range, held-item modifiers, Orb scope and duration, throwing and consumption rules. Please confirm the category ID definitions where labels conflict with item names.
- The Friend Bow room, key requirements and acquisition script, along with the other HM and locked-room conditions.
- Initial and maximum Belly, drain and regeneration modifiers, fractional counters and revival behavior. The current default is 100 Belly. The normal 10-turn drain, 6-turn recovery and 1 HP per empty turn use Step 7. Slower drain, food amounts and revival refill still need verification.

## 3. Remaining recruit and Friend Area data

- A table of Friend Area ID to world-map marker index, including shared markers. Please include the camera bounds, scrolling speed, timing and easing if known. The 64 coordinates and 57 area properties do not need to be resent.
- For each recruit event, include the trigger flags, EXP, moves, PP, starting IQ, equipment and protection rules. The game uses the level's EXP minimum and normal learnset when the event has no override. Recruits whose level changes on joining receive the new level's moves and full PP.
- Exceptions for forms and rules for choosing a Gummi reaction. No dialogue text is needed.
- Original entrance, exit and station scripts. The collision-derived points required a reachable entrance at Rub-a-Dub River and 19 fallback resident positions in the full-capacity test. Include initial facing, footprint and collision exceptions if known. Diagonal sprite frames and timing would allow eight-direction facing to match the movement vectors.
