// node tools/extract-gx-scenes.js <USA Duel Academy.gba> <output directory>
// Requires pngjs. No ROM or external assets are needed by the game at runtime.
"use strict";
const fs = require("node:fs"), path = require("node:path"), { PNG } = require("pngjs");
const rom = fs.readFileSync(process.argv[2]), output = process.argv[3];
if (rom.toString("ascii", 172, 176) !== "BYGE") throw Error("Expected Duel Academy USA");
const address = i => rom.readUInt32LE(i) - 0x08000000;
const block = i => rom.subarray(i + 4, i + 4 + rom.readUInt32LE(i));
const periods = ["day", "sunset", "night"];
const locations = [
  "entrance", "arena", "arena", "lecture-hall", "duel-field",
  "shop", "lobby", "lounge", "blue-towers", "blue-hall", "forest-house",
  "dorm-exterior", "cathedral", "grand-hall", "reception", "reception",
  "meeting-room", "infirmary", "classroom", "shared-room", "bedroom",
  "bunk-room", "pier", "volcano", "shore"
];
const seen = new Set();
const gallery = new PNG({width: 6 * 240, height: 10 * 160});
function write(name, data) {
  const file = path.join(output, name);
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, data);
}
function render(name, tiles, palette, map, island = false) {
  const width = island ? 512 : 240, height = island ? 256 : 160;
  const image = new PNG({width, height});
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const col = x >> 3, row = y >> 3;
    const cell = map.readUInt16LE(2 * (row * (island ? 64 : 32) + col));
    // Island tiles stream one vertical strip at a time. Its high tile
    // index bits are not the horizontal and vertical flips used indoors.
    const tile = island ? col * 32 + row : (cell & 1023) - 1;
    const u = (x & 7) ^ (!island && (cell & 1024) ? 7 : 0);
    const v = (y & 7) ^ (!island && (cell & 2048) ? 7 : 0);
    const packed = tiles.readUInt8(tile * 32 + v * 4 + (u >> 1));
    const color = palette.readUInt16LE(2 * ((cell >> 12) * 16 + ((packed >> ((u & 1) * 4)) & 15)));
    const offset = 4 * (y * width + x);
    for (let c = 0; c < 3; c++) image.data[offset+c] = Math.round(((color >> (c * 5)) & 31) * 255 / 31);
    image.data[offset+3] = 255;
  }
  const png = PNG.sync.write(image);
  const key = png.toString("base64");
  if (seen.has(key)) return;
  if (!island) image.bitblt(gallery, 0, 0, width, height, (seen.size % 6) * width, Math.floor(seen.size / 6) * height);
  seen.add(key);
  write((island ? "maps/" : "scenes/") + name + ".png", png);
  write("raw/" + name + ".4bpp", tiles);
  write("raw/" + name + ".map", map);
  write("raw/" + name + ".bgr555", palette);
}
for (const [i, location] of locations.entries()) {
  for (const [j, time] of periods.entries()) {
    const base = 0x12a4708 + i * 36 + j * 4;
    const palette = address(base + 12);
    const variant = j === 0 && address(base) === address(base + 8) ? "interior" : time;
    const name = String(seen.size + 1).padStart(2, "0") + "-" + location + "-" + variant;
    render(name, block(address(base)), rom.subarray(palette, palette + 256), block(address(base + 24)));
  }
}
write("gallery.png", PNG.sync.write(gallery));
for (const [i, time] of periods.entries()) {
  const strips = address(0x173e920 + i * 4);
  const palette = address(0x173e92c + i * 4);
  const tiles = Buffer.concat(Array.from({length:64}, (_, j) => block(address(strips + j * 4))));
  render("island-" + time, tiles, rom.subarray(palette, palette + 480), block(address(0x173e938 + i * 4)), true);
}
console.log("Exported", seen.size, "distinct backgrounds.");
