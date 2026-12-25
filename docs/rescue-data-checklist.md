# Red Rescue Team data still needed after Item 4

## Item 4 coverage and limits

Run `node tools/build-rescue-items.js ITEM_4_DIRECTORY` to rebuild the item data. The importer verifies prices, categories and descriptions for all 240 item IDs and checks the 64 dungeon restriction records against the earlier tables. It preserves the sprite IDs, action types, effect groups and raw dungeon restriction bytes. Use numeric item IDs for behavior. The exported category labels put Link Box (232) under used TMs.

Kecleon Market uses all 30 general entries and 12 of the 15 listed Orb examples. Please confirm the Red Rescue Team IDs for Foe-Hold Orb, Foe-Fear Orb and All-Protect Orb, or whether to omit them. None matches a name in the 240-item table. The existing Joy Seed, TM and extra supplies menus remain available separately. The shop sells from fixed lists. Selling one item pays the supplied sell price.

The archive has no per-floor spawn weights, dungeon shop lists or stock rotation algorithm. Floor pickups remain Oran Berries and Poké. For the next item export, include floor ranges, item ID weights, quantity ranges, shop spawn odds, inventory sizes, story gates, rotation rules and dungeon shop theft behavior. A few worked examples with starting and ending inventory, HP, Belly and status would help verify individual effects.

The current Warp Scarf uses a 5% chance on an empty step, Blast Seed deals 45 damage, Chesto Berry grants five turns of sleeplessness and Quick Orb uses the existing six-turn speed timer. These are provisional. Trawl directly collects available pickups within bag limits. Cleanse supports recorded sticky items, but the trap that makes them sticky is still missing. Reviver Seeds turn into Plain Seeds. Held-only revival and the Item Master requirement still need IQ rules.

## AI, targeting and turn order

Item 3 supplied 12 tactic records, including one unused slot, 53 targeting profiles covering 412 active move IDs, and terrain permissions for 424 species records. All targeting triples agree with the earlier battle tables. The importer is `node tools/build-rescue-ai.js ITEM_3_DIRECTORY`.

In a dungeon, use **START → Tactics** to choose a teammate, set a tactic or toggle moves. Walking and combat use leader, party and wild spawn order. Slow actors skip alternate rounds. Faster actors receive extra actions before the normal slot. Hunger and status timers advance at the end of a full round. The save tracks roaming enemies by original spawn tile, along with their current position, HP, PP and effects.

The supplied decision flow describes the runtime without the full routines. The encounter menu still focuses on one adjacent foe. Other actors can move and participate. Room and line targeting use generated floor geometry. Tactic unlock levels, exact tie breaks, low-HP thresholds, special targeting flags, move weights, weather expiry and enemy respawn timing still need confirmation. The current generator has water and walls. Magma and chasm permissions are imported for future terrain support.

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
- Starting IQ, Gummi points and Belly gain by type combination and location, individual skill unlock thresholds, default toggles, effects and reset rules. Star thresholds and conflicting toggle groups are already available.

## 3. Recruits, Friend Areas and dialogue

- Scripted join records for story gifts without an encounter, including level, EXP, moves, PP, IQ, starting equipment and protection flags. Examples include Latias, Celebi, Magnemite and Absol. Include any exceptions to using the last four distinct level-up moves.
- The mapping from 57 Friend Area IDs to the 64 world-map point indices, plus original marker selection, camera bounds, scrolling speed, timing and easing. Current marker choices were inferred geographically.
- Original entrance, exit and station scripts. The collision-derived points required a reachable entrance at Rub-a-Dub River and 19 fallback resident positions in the full-capacity test. Include initial facing, footprint and collision exceptions if known.
- Dialogue text keyed to the Step 5 profiles and slots, with selection conditions. The project currently uses original placeholder lines. Diagonal sprite frames and timing would allow eight-direction facing to match the movement vectors.

## Suggested next delivery

**Item 5 — IQ skills and Gummis.** Please include unlock thresholds, default toggles, gain tables and any restrictions on tactics. The existing item names, prices, move profiles and tactic descriptions are already available.
