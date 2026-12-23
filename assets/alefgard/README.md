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
travel. This asset does not implement a portal, interiors or story triggers.

To regenerate, install @napi-rs/canvas version 0.1.100 in your Node build
environment and use the DejaVu Sans font for the labels. From the root run

    node tools/build-alefgard.js /path/to/output
    node tests/alefgard-test.js

The first command rebuilds the PNG and JSON here and exports the labeled
atlas and self-contained HTML viewer to the chosen output folder.
