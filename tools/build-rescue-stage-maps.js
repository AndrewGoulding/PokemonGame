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
const biomes={183:2,185:3,187:4,196:8,197:8,199:9,200:9,202:10,203:10};
// Checkpoint masks also appear before Magma Cavern Pit and Sky Tower Summit.
// Use the same floor tiles and neighbour masks as the playable dungeon.
function mountain(id,grid,w,h){
  const zone={179:0,181:1,190:6,196:10,197:10,199:12,200:12,202:14,203:14,205:16,206:16,208:18,209:18,212:34,213:37,214:35,217:29}[id];
  const summit=[190,197,200,203,206,209,217].includes(id);
  const floors=window.RescueVerified.floors[zone];
  const theme=floors.at(summit?-1:0)[window.RescueVerified.fields.indexOf("tileset")];
  const sheet=readPng(dir+"/../cells/"+theme+".png");
  const pixels=new Uint8Array(w*h*4);
  if(summit){
    // Align the arena centre with the ground actors. At Mt. Freeze
    // retain the southern passage where the team enters from below.
    const dx=(sheet.width-w)/2,dy=id===203?12:id===209?84:(sheet.height-h)/2;
    for(let y=0;y<h;y++){
      // The Sky Tower platform sits below centre in the atlas. Extend the sky at its edge.
      const at=4*(Math.min(y+dy,sheet.height-1)*sheet.width+dx);
      pixels.set(sheet.rgba.subarray(at,at+4*w),4*y*w);
    }
  }else{
    const cells=window.RescueCells[theme],open=(x,y)=>grid[y]?.[x]===1;
    for(let y=0;y<h/24;y++)for(let x=0;x<w/24;x++){
      const floor=open(x,y);
      let mask=0;
      for(const [bit,[dx,dy]] of window.RescueResidents.directions.entries())
        if(open(x+dx,y+dy)===floor)mask|=1<<bit;
      // Tiny Woods' rescue clearing uses the plain dirt and grass variants.
      const variant=id===179?0:(x+2*y)%3;
      const n=cells[((floor?512:0)+mask)*3+variant];
      for(let j=0;j<24;j++){
        const at=4*((Math.floor(n/20)*24+j)*sheet.width+n%20*24);
        pixels.set(sheet.rgba.subarray(at,at+96),4*((y*24+j)*w+x*24));
      }
    }
  }
  return {w,h,pixels};
}
function extract(id,frame,plane){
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
  if([179,181,190,196,197,199,200,202,203,205,206,208,209,212,213,214,217].includes(id))return mountain(id,layers[0],w*8,h*8);
  const pixels=new Uint8Array(w*h*64*4);
  layers.reverse();
  if(plane!=null){assert.equal(layers.length,2);layers.splice(1-plane,1);}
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
      if(plane!=null){pixels[(y*8+j)*w*8+x*8+i]=idx;continue;}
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

// GS223. Keep palette indices for the two independently scrolling planes.
const planes=[0,1].map(plane=>{
  const {w,h,pixels}=extract(223,0,plane);
  assert.equal(w,480);assert.equal(h,384);
  const runs=[];
  for(let i=0;i<w*h;){
    let end=i+1;
    while(end<w*h&&pixels[end]===pixels[i])end++;
    runs.push((end-i)*16+pixels[i]);i=end;
  }
  return runs;
});
const pal=files.get("S01"),delay=u(pal+64);
assert.equal(u(pal),1);assert.equal(u(pal+66),63);
const palettes=Array.from({length:u(pal+66)},(_,frame)=>Array.from({length:15},(_,i)=>
  rom.readUIntLE(pal+68+frame*60+i*4,3)));
// Pokemon Mail status icons, table 0xE8B94.
const mailIcons={};
for(const [index,icon] of [[1,"✉"],[6,"📰"]])mailIcons[rom.readUInt16BE(ptr(0xe8b94+4*index))]=icon;
const symbol=c=>({...mailIcons,0x8742:"★",0x8160:"～",0x81f4:"♪",133:"⋯",145:"‘",146:"’",147:"“",148:"”",189:"♂",190:"♀"}[c]||String.fromCharCode(c));
const text=p=>rom.toString("latin1",p,rom.indexOf(0,p)).replace(/#\+/g,"")
  .replace(/~([\da-f]{2})/gi,(_,n)=>symbol(parseInt(n,16)));
const intro=Array.from({length:6},(_,i)=>{
  const op=0x26e028+i*16;
  assert.equal(rom[op],0x37);
  return text(ptr(op+12));
});
// Keep the page breaks and mid-page pauses lost by the plain-text quiz.
const questions=Array.from({length:56},(_,i)=>text(ptr(ptr(0xf2624+4*i))));
const descriptions=Array.from({length:13},(_,i)=>text(ptr(0xf28f4+4*i)).split("#P"));
const prompts=[0xdb5c0,0xdb5d4,0xdb5f8,0xdb61c].map(text);
const keys=Array.from({length:84},(_,i)=>{
  const p=0xdb0f8+i*12;
  return [...rom.subarray(p,p+6),i<6?"":symbol(u(p+8))];
});
assert.equal(keys[6][6],"a");
assert.equal(keys[83][6]," ");
const glyphs={},font=ptr(ptr(0x30054c)+4),table=ptr(font+4);
for(let i=0;i<rom.readUInt32LE(font);i++){
  const p=table+i*12,c=u(p+4);
  if(c<32||(c>255&&!mailIcons[c]&&c!==0x8742&&c!==0x8160&&c!==0x81f4))continue;
  glyphs[symbol(c)]=[u(p+6),...Array.from({length:12},(_,y)=>{
    let row=0;
    for(let x=0;x<12;x++){
      const pixel=(rom[ptr(p)+y*6+(x>>1)]>>(x%2*4))&15;
      // The two mail glyphs have opaque outlines and internal ink.
      if(mailIcons[c]?pixel===7:pixel)row|=1<<x;
    }
    return row;
  })];
}
// PersonalityTest_DisplayStarterSprite uses the flipped happy expression.
const expand=require("./lib/at4px"),happy=Buffer.alloc(40*40*4*16);
const starters=[1,4,7,25,52,54,66,104,133,152,155,158,277,280,283,325];
const faces=new Map();
for(let p=0x510d50;p<=0x510d50+56*8;p+=8)faces.set(name(p),ptr(p+4));
function face(file,expression,sheet,stride,left,top,flip){
  const entry=ptr(file+4)+expression*8;
  const colors=ptr(entry),tiles=expand(rom,ptr(entry+4),800);
  for(let y=0;y<40;y++)for(let x=0;x<40;x++){
    const at=((y>>3)*5+(x>>3))*64+(y%8)*8+x%8;
    const color=colors+4*((tiles[at>>1]>>(4*(at%2)))&15);
    const out=((top+y)*stride+left+(flip?39-x:x))*4;
    sheet.set(rom.subarray(color,color+3),out);sheet[out+3]=255;
  }
}
starters.forEach((id,i)=>face(faces.get("kao"+String(id).padStart(3,"0")),1,happy,40,0,i*40,true));
// Post Office clients use unflipped expression zero in kao archive order.
const clients=Buffer.alloc(320*320*4);
[...faces.values()].forEach((file,i)=>face(file,0,clients,320,(i%8)*40,(i>>3)*40,false));
// Use spare cells after the 57 mail clients for both shopkeepers.
const shopFile=0x510d50+61*8;
assert.equal(name(shopFile),"kao380");
[0,1,6,7].forEach((expression,i)=>face(ptr(shopFile+4),expression,clients,320,(i+1)*40,280,false));
// Gulpin uses expression zero in the next spare cell.
assert.equal(name(0x510f20),"kao341");
face(ptr(0x510f24),0,clients,320,200,280,false);
writePng(dir+"/clients.png",320,320,clients);
// Ground dialogue uses the whole kao directory, including non-mail NPCs.
// Missing expressions have null pointers. Keep their original indices.
const portraitSlots={},cells=[];
for(let i=0;i<73;i++){
  const row=0x510d50+i*8,file=ptr(row+4),table=ptr(file+4);
  assert.match(name(row),/^kao[0-9]{3}$/);
  const slots=portraitSlots[Number(name(row).slice(3))]={};
  for(let e=0;e<13;e++){
    const palette=ptr(table+8*e);
    if(palette<file||palette>=table)continue;
    slots[e]=cells.length;
    cells.push([file,e]);
  }
}
const height=40*Math.ceil(cells.length/16),atlas=Buffer.alloc(640*height*4);
cells.forEach(([file,e],i)=>face(file,e,atlas,640,(i%16)*40,(i>>4)*40,false));
writePng(dir+"/portraits.png",640,height,atlas);
const portraitPath=dir+"/starter-reveal.png";
writePng(portraitPath,40,640,happy);
const revealImage="data:image/png;base64,"+fs.readFileSync(portraitPath).toString("base64");
const reveal=text(0xf27c4).trim();
fs.writeFileSync(__dirname+"/../data/rescue-opening.js","// Generated by tools/build-rescue-stage-maps.js from B24E.\nwindow.RescueOpeningData="+
  JSON.stringify({portraitSlots,intro,questions,descriptions,reveal,revealImage,prompts,keys,glyphs,delay,palettes,planes})+";\n");
