# Alefgard

The two supplied DQ1 HD-2D map references guide the coastlines, passes and
landmark placement. The source PNGs come from the supplied DQIV DS archive.
Buildings are adapted from its town illustrations. The ocean and bridges
are drawn in code. This is a hand-traced approximation for the overworld.

Use Alefgard.png as a 2608 × 2608 background. In map.json each row is a
string of 163 terrain IDs, one per 16 × 16 tile, with (0, 0) at the top
left. Index the terrain list with each digit. Sea and peaks block walking.
The Quagmire Cave passage connects the mainland to the east. The rainbow
bridge is shown completed. Western Isle and Weeping Isle require separate
travel. The game loads the same grid through data/alefgard-map.js.
The map and the west Realm Hub portal are registered by data/alefgard.js.
Press A at any of the 26 landmark markers and choose Enter. Gold arrows
lead farther in, blue arrows lead back. Walk onto them or face them and
press A. Use A on tablets, springs and chests. The atlas shows the parent
landmark when opened inside a room.

The 57 playable maps are original layouts. Both Quagmire Cave entrances
connect to the same first floor. The supplied DS field textures (DQIV
field.png, DQV evil.png and DQVI stage_fieldm.png) are layered with custom
walls, furniture, buildings and lighting. The floor plans and collision
grid live in data/alefgard-interiors.js. Rebuild the room and border PNGs
with the same canvas dependency as the overworld.

    node tools/build-alefgard-rooms.js
    node tests/alefgard-interiors-test.js

The monster images use the supplied DS graphics. Slime, Healslime,
Golden Imp and Fire Spirit use DQIV sheets m000, m012, m006 and m011.
Dracky, Hammerhood, Yeti and Toadstool use DQV sheets m003, m004,
m017 and m029. The Slime combines a body and face from m000 and m012.

To regenerate, install @napi-rs/canvas version 0.1.100 in your Node build
environment and use the DejaVu Sans font for the labels. From the root run

    node tools/build-alefgard.js /path/to/output
    node tests/alefgard-test.js

The first command rebuilds the PNG and JSON here and exports the labeled
atlas and self-contained HTML viewer to the chosen output folder.

The Hero uses DQ1_Hero_Ref_Match.png from the supplied DQ1 reference
archive. Each 128-pixel block holds three 24 × 32 poses. The follower
sheet uses the middle pose for standing and the outside poses for walking.
Frames 9–11 preserve the separate right-facing art. The front standing
pose doubles as the party portrait.

See the [encounter and sprite audit](encounters.md) for the active roster,
regional pools, missing sprites and guide coverage. The earlier Fire Spirit,
Golden Imp, Hammerhood, Yeti and Toadstool files are unused by this roster.
