// node tools/build-rescue-terrain.js <unpacked Complete Data> <unpacked town_and_ground_graphics>
"use strict";
const fs=require("node:fs"),path=require("node:path"),{writePng}=require("./lib/png");
const read=file=>JSON.parse(fs.readFileSync(path.join(process.argv[2],"dungeon_tilemaps_and_palettes",file+".json")));
const maps=read("dungeon_cell_tilemaps"),pals=read("dungeon_palettes");
const raw=path.join(process.argv[3],"raw_bin");
const files=fs.readdirSync(raw).filter(f=>f.endsWith(".bin")).sort();
// Four solid variants, three traversable variants, one secondary terrain tile.
const rows={
  1:[2,3,20,21,40,41,55,89],
  2:[2,3,4,7,48,48,48,100],
  3:[2,3,4,7,9,9,9,65],
  4:[2,3,4,7,26,17,14,89],
  5:[2,3,4,7,1,1,1,48],
  6:[2,3,4,7,27,35,74,87],
  7:[2,3,4,7,27,61,44,110],
  8:[2,3,4,7,122,28,9,114],
  9:[2,3,4,7,16,57,34,75],
  10:[2,3,4,7,27,87,110,26],
  11:[2,3,4,7,24,9,61,75],
  12:[2,3,4,7,113,119,120,85],
  13:[2,3,4,7,9,15,27,101],
  18:[2,3,4,7,28,97,94,81],
  19:[2,3,4,7,1,1,1,89],
  21:[2,3,4,7,1,13,28,60],
  23:[2,3,4,7,1,119,1,84],
  24:[2,3,4,7,1,28,10,98],
  25:[2,3,4,7,38,96,1,72],
  41:[2,3,4,7,1,1,1,88],
  42:[2,3,4,7,1,1,1,31]
};
const width=8*24,height=Object.keys(rows).length*24,out=new Uint8Array(width*height*4);
Object.entries(rows).forEach(([id,cells],row)=>{
  const key="b"+id.padStart(2,"0"),words=maps[key].tilemap_words,palette=pals[key];
  const tiles=fs.readFileSync(path.join(raw,files[9+Object.keys(maps).indexOf(key)]));
  cells.forEach((cell,col)=>{
    for(let y=0;y<24;y++)for(let x=0;x<24;x++){
      const word=words[cell*9+(y>>3)*3+(x>>3)];
      const pixel=(word&1023)*64+((y&7)^(word&2048?7:0))*8+((x&7)^(word&1024?7:0));
      const color=palette[word>>12][(tiles[pixel>>1]>>(4*(pixel%2)))&15];
      out.set([...color,255],((row*24+y)*width+col*24+x)*4);
    }
  });
});
writePng("assets/world/rescue/terrain.png",width,height,out);
