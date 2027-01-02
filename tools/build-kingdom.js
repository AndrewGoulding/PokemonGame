// node tools/build-kingdom.js <Classic NES Series SMB.gba> <SMB3 USA Rev 1.nes>
// Supply the unpacked files. The generated game runs offline, including on file://.
"use strict";
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const { NES } = require("./vendor/jsnes/jsnes.min.js");
const { writePng } = require("./lib/png");
function source(file, hash) {
  const b = fs.readFileSync(file);
  if (crypto.createHash("sha256").update(b).digest("hex") !== hash) throw Error("Unexpected release: " + file);
  return b;
}
const gba = source(process.argv[2], "23e247be81422f29dfc0e48c152d670292c304a8f9f35fe05e4dcb1b02a1a6c3");
const mapGame = source(process.argv[3], "4377a7f5e6eb50bdd2ac6f249bf1a7085500aca8eb41f38545c3a2731c51a579");
const dir = path.join(__dirname,"../data");

// The GBA port packs the program and graphics in one LZ stream.
const rom = Buffer.alloc(16 + 32768 + 8192);
rom.set([78,69,83,26,2,1,1]);
let src = 0x17c58, dst = 16;
while (dst < rom.length) {
  const flags = gba[src++];
  for (let mask=128; mask && dst<rom.length; mask>>=1) {
    if (flags & mask) rom[dst++] = gba[src++];
    else {
      const token = gba.readUInt16BE(src);
      src += 2;
      const distance = (token & 4095) + 1;
      const length = token >> 12 ? (token >> 12) + 2 : 18 + gba[src++];
      for (let k=0; k<length; k++,dst++) rom[dst] = rom[dst-distance];
    }
  }
}
// The GBA renderer uses an empty timing sprite. Restore the NES status
// bar's sprite-zero overlap so the scroll split fires on a real PPU.
rom.set([24,255],4059);
// Omit the audio driver and score. Keep interrupt vectors and return from the sound call.
rom.fill(0,16+0x72d0,16+0x7ffa);
rom[16+0x72d0] = 0x60;

// Render the map without roaming actors. Use a solid key color behind
// the player in a second render to preserve black outlines.
function frame(sprites, world=0) {
  let pixels;
  const nes = new NES({emulateSound:false,onFrame:f=>{pixels=f;}});
  nes.loadROM(mapGame);
  const draw = nes.ppu.renderSpritesPartially.bind(nes.ppu);
  nes.ppu.renderSpritesPartially = (row,count,priority) => {
    if (!sprites) return;
    if (!priority) nes.ppu.buffer.fill(0x123456,row*256,(row+count)*256);
    draw(row,count,priority);
  };
  for (let i=0; i<=600; i++) {
    if (i===180 || i===270) nes.buttonDown(1,3);
    if (i===186 || i===276) nes.buttonUp(1,3);
    if (i>=275) nes.cpu.mem[0x727]=world; // World_Num during map initialization
    nes.frame();
  }
  return pixels;
}
const grass = frame(false), actors = frame(true);
let base = grass;
const pixels = new Uint32Array(256*192);
for (let i=256*28; i<256*190; i++) pixels[i]=base[i]|0xff000000;
for (let y=55; y<83; y++) for (let x=28; x<52; x++) {
  const i=y*256+x;
  if (actors[i]!==0x123456) pixels[(y-55)*256+x-28+232]=actors[i]|0xff000000;
}
// Retire stages 5 and 6 and the extra forks. Keep the southern bridge to Kart.
function tile(x,y,sx,sy,w=16,h=16) {
  for(let v=0;v<h;v++) for(let u=0;u<w;u++)
    pixels[(y+v)*256+x+u]=base[(sy+v)*256+sx+u]|0xff000000;
}
function sand(x,y,w,h) {
  for(let v=0;v<h;v++) pixels.fill(base[119*256+35]|0xff000000,(y+v)*256+x,(y+v)*256+x+w);
}
sand(64,145,80,35);
sand(128,81,16,48);
sand(80,97,48,16);
tile(128,81,16,49);
tile(128,97,16,49);
tile(96,97,16,49);
tile(112,97,16,49);
tile(80,129,80,33);
tile(96,129,80,33,16,16);
tile(64,161,48,161);
tile(112,161,48,161);
tile(128,161,48,161);
sand(64,81,16,16);
tile(72,81,72,113,8,16);

const temp = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"kingdom-"));
const file = path.join(temp,"map.png");
const maps = [];
function saveMap() {
  writePng(file,256,192,pixels);
  maps.push("data:image/png;base64,"+fs.readFileSync(file).toString("base64"));
}
saveMap();
function region(world) {
  base=frame(false,world-1);
  tile(0,28,0,28,256,162);
}
function number(stage,x,y) {
  const [sx,sy]=[[64,33],[128,33],[160,33],[160,65]][stage-1];
  const regionMap=base;
  base=grass;
  tile(x,y,sx,sy);
  base=regionMap;
}
// Desert Land. Finish at the crossroads south of 3.
region(2);
number(4,192,97);
tile(80,33,16,81);
tile(64,33,32,65);
tile(16,161,80,145);
for(let x=80;x<=128;x+=16) tile(x,161,16,81);
tile(128,145,160,113);
tile(128,129,48,129);
tile(112,129,16,81);
for(let y=113;y<=129;y+=16) tile(192,y,16,81);
tile(224,129,32,65);
tile(224,145,16,81);
tile(208,65,16,81);
tile(224,65,32,65);
tile(208,97,16,81);
tile(224,97,48,129);
saveMap();
// Water Land. End at the fourth island and remove the route to 5.
region(3);
function beach(x,y,w,h) {
  for(let v=y;v<y+h;v++) pixels.fill(base[165*256+50]|0xff000000,v*256+x,v*256+x+w);
}
beach(16,161,16,16);
beach(64,161,16,16);
tile(72,161,136,113,8,16);
tile(64,169,48,169,8,8);
tile(72,169,136,169,8,8);
tile(192,113,32,81);
tile(192,129,32,81);
// Mirror the shore to close the eastern edge of the last island.
for(let x=208;x<224;x++) tile(x,33,399-x,33,1,64);
for(let y=33;y<=129;y+=16) tile(224,y,32,81);
for(let y=97;y<=129;y+=16) tile(208,y,32,81);
saveMap();
// Giant Land. Bridge the strait to connect the two halves of the map.
region(4);
for(let x=48;x<=112;x+=16) tile(x,129,48,65);
tile(128,129,176,129);
tile(144,129,176,129);
number(1,32,129);
number(2,160,129);
number(3,192,129);
number(4,192,65);
for(const y of [65,129]) {
  tile(208,y,144,113);
  tile(224,y,144,81);
}
saveMap();
// Offline extraction only. Snapshot the original tile maps, collision
// columns and actor records. Never ship executable cartridge data.
function extract(world,stage,area) {
  const nes=new NES({emulateSound:false});
  nes.loadROM(rom);
  const m=nes.cpu.mem;
  for(let i=0;i<45;i++) nes.frame();
  m[0x77a]=0;
  nes.buttonDown(1,3);nes.frame();nes.buttonUp(1,3);
  m[0x75f]=world-1;
  m[0x75c]=stage-1;
  m[0x760]=world===3?stage-1:[0,2,3,4][stage-1];
  m[0x750]=area ?? m[0x9cbc+m[0x9cb4+world-1]+m[0x760]];
  for(let i=0;i<230;i++) nes.frame();
  const p=nes.ppu, tiles=[], blocks=[], enemies=[];
  const bg=Array.from(p.imgPalette), fg=Array.from(p.sprPalette);
  let page=0;
  for(let i=m[0xe9]+256*m[0xea];m[i]!==255 && i<65535;) {
    const a=m[i++],b=m[i++],row=a&15;
    if(b&128) page++;
    if(row===15) page=b&63;
    else if(row===14) i++;
    else enemies.push([page*16+(a>>4),row,b&63,b&64?1:0]);
  }
  function collect(x) {
    const side=(x>>4)&1, col=x&15, t=p.nameTable[side];
    const b=[], art=[];
    for(let y=0;y<13;y++) {
      b.push(m[0x500+208*side+y*16+col]);
      const offset=128+y*64+col*2;
      art.push([t.tile[offset],t.tile[offset+1],t.tile[offset+32],t.tile[offset+33],t.attrib[offset]]);
    }
    blocks.push(b);tiles.push(art);
  }
  nes.buttonDown(1,7);nes.buttonDown(1,1);
  let stop=0;
  for(let tick=0;tick<3400 && blocks.length<(area?16:244);tick++) {
    const left=m[0x71a]*256+m[0x71c];
    while(blocks.length<Math.floor(left/16)+16) collect(blocks.length);
    m[0x6d]=(left+144)>>8;m[0x86]=(left+144)&255;
    m[0x57]=40;m[0x79f]=5;m[0x9f]=0;m[0xb5]=1;
    // Keep the survey moving through ceilings, scroll locks and castle loops.
    // Only clear collision cells already collected behind the right edge.
    m[0x0e]=8;
    m[0x745]=0;m[0x723]=0;m[0x785]=0;m[0xce]=112;
    for(let c=(left>>4)+7;c<=(left>>4)+11;c++) for(let r=0;r<13;r++) m[0x500+208*((c>>4)&1)+r*16+(c&15)]=0;
    nes.frame();
    if(left===m[0x71a]*256+m[0x71c]) {if(++stop>30) break;} else stop=0;
  }
  // The third player palette in the supplied cartridge is the fire suit.
  const fire=Array.from(m.slice(0x85df,0x85e3),color=>p.palTable.getEntry(color));
  return {world,stage,blocks,tiles,enemies,bg,fg,fire};
}
// Bake the palettes and 8px artwork into a shared PNG. The top 160px are
// sprites, followed by unique 16px terrain tiles in rows of 32.
const atlas=new Uint32Array(512*1024), ids=new Map();
function paint(tile,x,y,palette,bank,transparent) {
  for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
    const i=32784+16*tile+row;
    const color=((rom[i]>>(7-col))&1)+2*((rom[i+8]>>(7-col))&1);
    if(color || !transparent) atlas[(y+row)*512+x+col]=0xff000000|palette[color?bank+color:0];
  }
}
function terrain(cell,palette) {
  const key=cell.join()+":"+palette.join();
  if(!ids.has(key)) {
    const id=ids.size;
    ids.set(key,id);
    for(let i=0;i<4;i++) paint(256+cell[i],(id%32)*16+(i%2)*8,160+(id>>5)*16+(i>>1)*8,palette,cell[4],false);
  }
  return ids.get(key);
}
function pack(raw,room=false) {
  const {world,stage,blocks,tiles,bg,enemies}=raw;
  const pipe=room || (stage===2 && world!==3);
  const goal=blocks.findIndex(c=>c.includes(stage===4?197:pipe?(world===2?107:28):36));
  if(goal<0) throw Error("Missing goal "+world+"-"+stage);
  const width=room?16:goal+(pipe?4:stage===4?7:12);
  const cells=[];
  for(let x=0;x<width;x++) for(let y=0;y<13;y++) {
    cells.push(terrain(tiles[x][y],bg)*256+blocks[x][y]);
  }
  const actors=enemies.filter(([x,,type,hard])=>x<width && (!hard || world===4 && stage>=3) && type!==52 && type!==53)
    .map(([x,y,type])=>[x,y,type]);
  return {cells,actors,goal,sky:bg[0],used:terrain([87,88,89,90,12],bg)};
}
const levels=[];
for(let w=1;w<=4;w++) for(let s=1;s<=4;s++) {
  const raw=extract(w,s);
  if(w===1 && s===1) {
    const palette=raw.fg.concat(raw.fire);
    for(let i=0;i<1280;i++) paint(i%256,i%64*8,(i>>6)*8,palette,(i>>8)*4,true);
  }
  levels.push(pack(raw));
}
const bonus=pack(extract(1,1,0x42),true);
const height=160+16*Math.ceil(ids.size/32);
if(height>1024) throw Error("Tile atlas overflow");
writePng(file,512,height,atlas.subarray(0,height*512));
const sheet="data:image/png;base64,"+fs.readFileSync(file).toString("base64");
fs.writeFileSync(path.join(dir,"kingdom.js"),"// Generated by tools/build-kingdom.js\nwindow.KINGDOM_DATA = "+JSON.stringify({
  maps, levels, bonus, sheet
})+";\n");
fs.unlinkSync(file);
fs.rmdirSync(temp);
