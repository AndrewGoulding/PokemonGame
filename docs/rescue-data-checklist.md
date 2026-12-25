# Red Rescue Team data still needed after the damage formula update

The supplied logarithmic damage formula and five worked examples are now covered by automated tests. The next priority is the battle effect routines. Please keep the original numeric IDs, units, game version and rounding order. Only the missing information below is needed. The existing species, growth, EXP, learnset, area, ability-name, status-name and item tables are already in the project.

## 1. Damage and turn resolution

- For exact GBA rounding, the fixed-point logarithm table or routine, intermediate truncation order and damage caps. The documented equation is already implemented.
- The stage tables for Attack, Defense, Sp. Atk, Sp. Def, accuracy and evasion. Include the rules for both accuracy fields, critical hits, sure hits, regular attacks, variance rolls and the order of random draws.
- Additional in-game traces with the attacker and defender species, forms, levels, current HP, stats and stages, move ID, abilities, equipment, weather, screens, status, rolls and final HP. Useful examples include a regular attack, dual-type resistance, a screened hit, a miss, a linked move, a knockout with a Reviver Seed and a poison knockout.
- Individual move, ability and status handlers keyed by ID. Include targets and range, triggering conditions, activation chances, conflicting effects, duration, tick timing, curing and floor transitions. Include recoil, draining, knockback, multi-hit and multi-turn moves.
- Enemy and teammate action selection, target priorities, turn order, movement, attack ranges, partner participation and rules for spending PP when a target is no longer eligible. Include any floor-specific moveset overrides.

The game uses the supplied type split, modifiers and turn intervals. It evaluates the documented logarithm in floating point and rounds once after variance to match the supplied examples. Stage ratios remain estimates. It uses the second accuracy field, a simplified selection of effects, and one opponent at a time. Enemy moves cycle through available PP and return attacks rotate through the leader and temporary recruits. The game uses its existing type chart with the older Steel resistances restored.

## 2. Items, hunger and IQ

- Item handlers keyed by item ID, including exact HP and Belly restoration, projectile damage and range, held-item modifiers, Orb scope and duration, throwing and consumption rules. Please include the category ID definitions. For example, item 19 is a Power Band even though the supplied category summary labels its group as food.
- Dungeon and floor item pools, weights, shop stock and placement rules. Include the Friend Bow room, key requirements and acquisition script, along with the other HM and locked-room conditions.
- Initial and maximum Belly, drain and regeneration modifiers, fractional counters and revival behavior. The current default is 100 Belly. The normal 10-turn drain, 6-turn recovery and 1 HP per empty turn use Step 7. Slower drain, food amounts and revival refill still need verification.
- Starting IQ, Gummi points and Belly gain by type combination and location, individual skill unlock thresholds, default toggles, effects and reset rules. Star thresholds and conflicting toggle groups are already available.

The shop currently offers a selection of usable items to exercise their effects. The full 240-item catalog is imported. The available equipment, food, projectiles and Orbs cover only part of it. Shop availability, stat bonuses, Gummi gains and several healing amounts are provisional.

## 3. Recruits, Friend Areas and dialogue

- Scripted join records for story gifts without an encounter, including level, EXP, moves, PP, IQ, starting equipment and protection flags. Examples include Latias, Celebi, Magnemite and Absol. Include any exceptions to using the last four distinct level-up moves.
- The mapping from 57 Friend Area IDs to the 64 world-map point indices, plus original marker selection, camera bounds, scrolling speed, timing and easing. Current marker choices were inferred geographically.
- Original entrance, exit and station scripts. The collision-derived points required a reachable entrance at Rub-a-Dub River and 19 fallback resident positions in the full-capacity test. Include initial facing, footprint and collision exceptions if known.
- Dialogue text keyed to the Step 5 profiles and slots, with selection conditions. The project currently uses original placeholder lines. Diagonal sprite frames and timing would allow eight-direction facing to match the movement vectors.

## Suggested next delivery

Move, ability and status handlers keyed by numeric ID would fill the largest remaining gap in combat. Small JSON or CSV samples with expected intermediate values are useful even before the remaining handlers are available.
