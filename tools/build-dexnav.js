// Convert ghoulslash / RHH's indexed DexNav graphics to a browser sprite sheet.
"use strict";
const {readPng,readPal,writePng}=require("./lib/png");
const fs=require("node:fs"), path=require("node:path");
const dir=path.join(__dirname,"../assets/dexnav");
const source=name=>path.join(dir,"source",name);
const tiles=readPng(source("gui_tiles.png")),palette=readPal(source("gui.pal"));
const map=fs.readFileSync(source("gui_tilemap.bin"));
const rgba=new Uint8Array(240*192*4);
function pixel(x,y,color){rgba.set([...color,255],4*(y*240+x));}
// GBA screen block with 32 entries per row, including flip flags.
for(let y=0;y<160;y++)for(let x=0;x<240;x++){
  const cell=map.readUInt16LE(2*((y>>3)*32+(x>>3))),tile=cell&1023;
  const u=tile%16*8+((x&7)^(cell&1024?7:0));
  const v=(tile>>4)*8+((y&7)^(cell&2048?7:0));
  pixel(x,y,palette[tiles.px[v*tiles.width+u]]);
}
for(const [name,left] of Object.entries({cursor:0,no_data:32,owned_icon:64,captured_all:72,star:80,vision:88,hidden:104,hidden_search:112})){
  const img=readPng(source(name+".png"));
  for(let i=0;i<img.px.length;i++)if(img.px[i])
    pixel(left+i%img.width,160+Math.floor(i/img.width),img.palette[img.px[i]]);
}
writePng(path.join(dir,"sheet.png"),240,192,rgba);
