// node tools/build-rescue-sprites.js path/to/RedRescueTeam.gba
// B24E monster archive. Structure names follow pret/pmd-red's structs/axdata.h.
// Convert the AX tile runs, OAM pieces and 60 Hz tracks to one lazy atlas per actor.
"use strict";
const fs=require("node:fs"),zlib=require("node:zlib"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const rom=fs.readFileSync(process.argv[2]);
assert.equal(crypto.createHash("sha1").update(rom).digest("hex"),"9f4cfc5b5f4859d17169a485462e977c7aac2b89");
const u=p=>rom.readUInt32LE(p),h=p=>rom.readUInt16LE(p),s=p=>rom.readInt16LE(p);
const ptr=p=>u(p)-0x8000000,entry=i=>ptr(0x510018+i*8+4),palette=entry(496);
const dir="assets/world/rescue/actors";
fs.mkdirSync(dir,{recursive:true});
const shapes=[[[8,8],[16,16],[32,32],[64,64]],[[16,8],[32,8],[32,16],[64,32]],[[8,16],[8,32],[16,32],[32,64]]];
function decodePose(p,sprites,tiles,sharedPalette){
  const pieces=[],runs=[];
  while(u(p)!==0xffffffff){
    const id=s(p),a=h(p+4),b=h(p+6),c=h(p+8);
    if(id>=0){
      for(let q=ptr(sprites+id*4);u(q+4);q+=8){
        const n=u(q+4);
        assert(n<=32768);
        runs.push(u(q)?rom.subarray(ptr(q),ptr(q)+n):Buffer.alloc(n));
      }
    }
    const [w,height]=shapes[a>>>14][b>>>14];
    pieces.push({x:(b&511)-256,y:(a&1023)-512,w,height,flip:b>>12&3,tile:c&1023,pal:c>>>12});
    p+=10;
  }
  const bytes=tiles||Buffer.concat(runs),pixels=new Map();
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const {x,y,w,height,flip,tile,pal} of pieces.reverse()){
    assert(tile*32+w*height/2<=bytes.length);
    for(let j=0;j<height;j++)for(let i=0;i<w;i++){
      const offset=tile*32+((j>>3)*(w>>3)+(i>>3))*32+(j&7)*4+((i&7)>>1);
      const color=bytes[offset]>>((i&1)*4)&15;
      if(!color)continue;
      const px=x+(flip&1?w-i-1:i),py=y+(flip&2?height-j-1:j);
      left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px);bottom=Math.max(bottom,py);
      pixels.set((py+512)*1024+px+512,(sharedPalette?pal*16:0)+color);
    }
  }
  if(!pixels.size)return [0,0,1,1,Buffer.alloc(1)];
  const w=right-left+1,height=bottom-top+1,buf=Buffer.alloc(w*height);
  for(const [pos,c] of pixels)buf[((pos>>10)-512-top)*w+(pos&1023)-512-left]=c;
  return [left,top,w,height,buf];
}
function word(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;}
function chunk(type,data=Buffer.alloc(0)){
  const body=Buffer.concat([Buffer.from(type),data]);
  return Buffer.concat([word(data.length),body,word(zlib.crc32(body))]);
}
const colors=(palette,count)=>Buffer.from(Array.from({length:count*3},(_,i)=>rom[palette+Math.floor(i/3)*4+i%3]));
function png(w,height,data,pal){
  return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),
    chunk("IHDR",Buffer.concat([word(w),word(height),Buffer.from([8,3,0,0,0])])),
    chunk("PLTE",pal),chunk("tRNS",Buffer.from([0])),chunk("IDAT",zlib.deflateSync(data)),chunk("IEND")]);
}
function build(id,effect=false){
  // wmapspr uses the shared monster palette and one common tile block.
  const map=id==="map";
  const main=ptr((map?ptr(0x3800a4):effect?ptr(0x174005c+id*8):entry(id-1))+4);
  // The type-2 object archive (including all four Wings) has an all-cyan
  // local palette. Its OAM bank numbers address the shared actor palette.
  const sharedPalette=map||!effect||id===1;
  const tiles=effect?rom.subarray(ptr(main+20),ptr(main+20)+32*u(main+28)):null;
  const poses=ptr(main),animations=ptr(main+4),count=u(main+8),sprites=ptr(main+12);
  const cells=[],tracks=[],lookup=new Map(),frames=new Map();
  for(let a=0;a<count;a++){
    const group=ptr(animations+a*4),dirs=[];
    for(let d=0;d<(effect?1:8);d++){
      const start=ptr(group+4*d);
      if(!lookup.has(start)){
        const steps=[];
        for(let q=start;rom[q];q+=12){
          const pose=h(q+2);
          if(!frames.has(pose))frames.set(pose,decodePose(ptr(poses+pose*4),sprites,tiles,sharedPalette));
          const [x,y,w,height,buf]=frames.get(pose),key=w+":"+buf.toString("base64");
          if(!lookup.has(key)){lookup.set(key,cells.length);cells.push([w,height,buf]);}
          steps.push(rom[q],lookup.get(key),x+s(q+4),y+s(q+6),rom[q+1]);
        }
        lookup.set(start,steps);
      }
      dirs.push(lookup.get(start));
    }
    tracks.push(dirs);
  }
  const rects=[],width=Math.max(256,...cells.map(c=>c[0]));
  let x=0,y=0,row=0;
  for(const [w,height] of cells){
    if(x+w>width){y+=row;x=row=0;}
    rects.push([x,y,w,height]);x+=w;row=Math.max(row,height);
  }
  const data=Buffer.alloc((y+row)*(width+1));
  cells.forEach(([w,height,buf],i)=>{
    const [x,y]=rects[i];
    for(let j=0;j<height;j++)buf.copy(data,(y+j)*(width+1)+1+x,j*w,(j+1)*w);
  });
  const image=png(width,y+row,data,!sharedPalette?colors(ptr(main+24),16):colors(palette,256));
  if(effect)id="fx"+id;
  fs.writeFileSync(dir+"/"+id+".js","RescueSprites.register("+JSON.stringify(id)+","+JSON.stringify(rects)+","+JSON.stringify(tracks)+',"'+image.toString("base64")+'");\n');
}
if(process.argv.includes("--map-only")){
  build("map",true);
  process.exit(0);
}
build("map",true);
for(let id=1;id<=423;id++){
  try{build(id);}catch(error){console.error("AX",id);throw error;}
}

// EFO sprite archives use one shared tile block instead of per-pose runs.
for(let i=0;i<139;i++)build(i,true);
// sub_800EA44: defaults in the move table with per-species animation overrides.
const moves=Array.from({length:413},(_,i)=>{
  const p=0xbdbc4+i*36,exceptions={};
  for(let j=0;j<u(p+28);j++){
    const q=0xc183c+12*(u(p+32)+j);
    if(h(q+2)!==u(p+16))exceptions[h(q)]=h(q+2);
  }
  const effects=[2,4,6].map(offset=>{
    const id=h(p+offset),q=0xb9cc4+36*id;
    if(!id||u(q)===4)return null; // full-screen background
    const file=u(q+4),index=u(q+12),main=ptr(ptr(0x174005c+file*8)+4);
    return [file,index,u(main+8)%8===0];
  });
  return [u(p+16),exceptions,...effects];
});
fs.writeFileSync(dir+"/moves.js","// Generated by tools/build-rescue-sprites.js\nwindow.RescuePoseMoves="+JSON.stringify(moves)+";\n");
