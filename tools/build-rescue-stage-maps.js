// Extract every tile-animation frame of each scripted ground map from the US B24E cartridge.
// node tools/build-rescue-stage-maps.js B24E.gba
"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),{writePng,readPng}=require("./lib/png");
const rom=fs.readFileSync(process.argv[2]);
assert.equal(require("node:crypto").createHash("sha256").update(rom).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68");
global.window={};
require("../data/rescue-scenes");
require("../data/rescue-verified");
require("../data/rescue-cells");
require("../data/rescue-residents");
const dir=__dirname+"/../assets/world/rescue/scenes";
fs.mkdirSync(dir,{recursive:true});
const ptr=i=>rom.readUInt32LE(i)-0x8000000,u=i=>rom.readUInt16LE(i);
const name=i=>rom.toString("ascii",ptr(i),ptr(i)+8).split("\0")[0];
const files=new Map();
for(let i=0x1890018;i<=0x1891538;i+=8)files.set(name(i),ptr(i+4));

// Dungeon stages with a floor mask use the game terrain atlas for the
// surrounding walls. Keep the cutscene's original grid and floor tiles.
const terrain=readPng(dir+"/../terrain.png");
const biomes={179:0,181:1,183:2,185:3,187:4,190:5,196:8,197:8,199:9,200:9,202:10,203:10,206:11,209:12};
// Checkpoint masks also appear before Magma Cavern Pit and Sky Tower Summit.
// Use the same floor tiles and neighbour masks as the playable dungeon.
function mountain(id,grid,w,h){
  const zone={196:10,197:10,199:12,200:12,202:14,203:14,205:16,208:18,212:34,213:37,214:35,217:29}[id];
  const summit=[197,200,203,217].includes(id);
  const floors=window.RescueVerified.floors[zone];
  const theme=floors.at(summit?-1:0)[window.RescueVerified.fields.indexOf("tileset")];
  const sheet=readPng(dir+"/../cells/"+theme+".png");
  const pixels=new Uint8Array(w*h*4);
  if(summit){
    // Align the arena centre with the ground actors. At Mt. Freeze
    // retain the southern passage where the team enters from below.
    const dx=(sheet.width-w)/2,dy=id===203?12:(sheet.height-h)/2;
    for(let y=0;y<h;y++){
      const at=4*((y+dy)*sheet.width+dx);
      pixels.set(sheet.rgba.subarray(at,at+4*w),4*y*w);
    }
  }else{
    const cells=window.RescueCells[theme],open=(x,y)=>grid[y]?.[x]===1;
    for(let y=0;y<h/24;y++)for(let x=0;x<w/24;x++){
      const floor=open(x,y);
      let mask=0;
      for(const [bit,[dx,dy]] of window.RescueResidents.directions.entries())
        if(open(x+dx,y+dy)===floor)mask|=1<<bit;
      const n=cells[((floor?512:0)+mask)*3+(x+2*y)%3];
      for(let j=0;j<24;j++){
        const at=4*((Math.floor(n/20)*24+j)*sheet.width+n%20*24);
        pixels.set(sheet.rgba.subarray(at,at+96),4*((y*24+j)*w+x*24));
      }
    }
  }
  return {w,h,pixels};
}
function extract(id,frame){
  const entry=0x1188f0+28*u(0x11baf4+12*id+4);
  const [pal,c,m,...animations]=Array.from({length:7},(_,i)=>files.get(name(entry+i*4)));
  const [w,h,cw,ch,cols,rows]=rom.subarray(m,m+6);
  assert.equal(cw,u(c));assert.equal(ch,u(c+2));
  const tiles=[null];
  for(let i=1;i<u(c+4);i++)tiles.push(c+16+(i-1)*32);
  const chunks=c+16+(tiles.length-1)*32;
  animations.forEach((p,i)=>{
    const count=u(c+6+i*2);
    if(!count)return;
    assert.equal(count,u(p));
    assert.equal(u(p+2),window.RescueDirection.cycles[id].length);
    for(let j=0;j<count;j++)tiles.push(p+4+4*u(p+2)+(frame*count+j)*32);
  });
  // BMA encodes pairs of 12-bit chunk differences, padded to even width.
  let pos=m+12;
  const pair=()=>{const v=rom.readUIntLE(pos,3);pos+=3;return v;};
  const layers=[];
  for(let l=0;l<u(m+6);l++){
    const grid=[];
    for(let y=0;y<rows;y++){
      const row=[];
      while(row.length<cols){
        const cmd=rom[pos++],literal=cmd>=192;
        const value=!literal&&cmd>=128?pair():0;
        for(let i=0;i<=(cmd&(cmd<128?127:63));i++){
          const v=literal?pair():value;
          row.push(v&4095,v>>12);
        }
      }
      assert.equal(row.length,cols+(cols%2));
      grid.push(row.map((v,x)=>v^(grid[y-1]?.[x]||0)));
    }
    layers.push(grid);
  }
  if([196,197,199,200,202,203,205,208,212,213,214,217].includes(id))return mountain(id,layers[0],w*8,h*8);
  const pixels=new Uint8Array(w*h*64*4);
  layers.reverse();
  for(const grid of layers)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const chunk=grid[Math.floor(y/ch)][Math.floor(x/cw)];
    if(!chunk)continue;
    assert(chunk<u(c+14));
    const code=u(chunks+2*((chunk-1)*cw*ch+y%ch*cw+x%cw)),tile=tiles[code&1023];
    if(!tile)continue;
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const k=(code&2048?7-j:j)*8+(code&1024?7-i:i);
      const idx=(rom[tile+(k>>1)]>>(4*(k%2)))&15;
      if(!idx)continue;
      const rgb=pal+4*((code>>12)*15+idx),out=4*((y*8+j)*w*8+x*8+i);
      // D05P01's foreground is a mist layer with an opaque black
      // backdrop. Approximate the hardware blend over the cliff.
      if(id===186&&grid===layers[1]){
        for(let channel=0;channel<3;channel++)
          pixels[out+channel]=Math.min(255,pixels[out+channel]+(rom[rgb+channel]>>2));
      }else{
        pixels.set(rom.subarray(rgb,rgb+3),out);pixels[out+3]=255;
      }
    }
  }
  if(id in biomes){
    for(let y=0;y<h*8;y++)for(let x=0;x<w*8;x++){
      const out=4*(y*w*8+x);
      if(pixels[out+3])continue;
      const variant=(Math.floor(y/24)*3+Math.floor(x/24))%4;
      const at=4*((biomes[id]*24+y%24)*terrain.width+variant*24+x%24);
      pixels.set(terrain.rgba.subarray(at,at+4),out);
    }
  }
  return {w:w*8,h:h*8,pixels};
}
for(const id of new Set(Object.keys(window.RescueDirection.sets).concat(window.RescueDirection.panoramas).map(k=>+k.split("/")[0]))){
  if(id===101||id===104)continue; // Hero-specific team base.
  const count=window.RescueDirection.cycles[id]?.length||1;
  const {w,h,pixels}=extract(id,0);
  const sheet=new Uint8Array(pixels.length*count);
  sheet.set(pixels);
  for(let i=1;i<count;i++)sheet.set(extract(id,i).pixels,pixels.length*i);
  writePng(dir+"/"+id+".png",w,h*count,sheet);
}
