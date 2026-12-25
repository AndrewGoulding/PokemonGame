// Run with node tools/build-rescue-evolution.js B24E.gba
"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict");
const rom=fs.readFileSync(process.argv[2]);
assert.equal(require("node:crypto").createHash("sha256").update(rom).digest("hex"),
  "ad316814c77ed083734d816ebcde2ece390efae8d15bcb6c66d7c2862d82eb68");
const rows=[];
for(let id=1;id<424;id++){
  const p=0x357b98+72*id+0x34;
  const [from,type,main,extra]=[0,2,4,6].map(i=>rom.readUInt16LE(p+i));
  if(type)rows.push([from,id,type,main,extra]);
}
assert.equal(rows.length,184);
fs.writeFileSync(require("node:path").join(__dirname,"../data/rescue-evolution.js"),
  "// B24E monster parameters. Source, target, type, main and additional requirement.\nwindow.RescueEvolutionData="+JSON.stringify(rows)+";\n");

// T01P07 palette, 4bpp tiles and XOR-compressed pairs of 12-bit chunk IDs.
const pal=0x1cf183c,pc=0x1cf3fac,ma=0x1cf6a30;
const word=p=>rom.readUInt16LE(p),size=word(pc),tiles=word(pc+4);
const width=rom[ma]*8,height=rom[ma+1]*8,out=Buffer.alloc(width*height*4);
let cursor=ma+12,previous=[];
for(let y=0;y<rom[ma+5];y++){
  const line=[];
  while(line.length<rom[ma+4]){
    const cmd=rom[cursor++],count=(cmd<128?cmd:cmd&63)+1;
    let pair=0;
    for(let i=0;i<count;i++){
      if(cmd>=192||(!i&&cmd>=128)){pair=rom.readUIntLE(cursor,3);cursor+=3;}
      for(const value of [pair&4095,pair>>>12])line.push(value^(previous[line.length]||0));
    }
  }
  for(let x=0;x<rom[ma+4];x++){
    const chunk=line[x];
    assert(chunk<word(pc+14));
    for(let j=0;j<size*8;j++)for(let i=0;i<size*8;i++){
      const cell=(chunk-1)*size*size+(j>>3)*size+(i>>3);
      const entry=chunk?word(pc+16+32*(tiles-1)+2*cell):0;
      const tile=entry&1023,px=(i&7)^(entry&1024?7:0),py=(j&7)^(entry&2048?7:0);
      const byte=rom[pc+16+32*(tile-1)+py*4+(px>>1)];
      const color=tile?(byte>>((px&1)*4))&15:0;
      const src=pal+4+4*((entry>>>12)*15+color-1);
      const dst=4*((y*size*8+j)*width+x*size*8+i);
      if(color)rom.copy(out,dst,src,src+3);
      out[dst+3]=255;
    }
  }
  previous=line;
}
require("./lib/png").writePng(require("node:path").join(__dirname,"../assets/world/rescue/luminous-cave.png"),width,height,out);
