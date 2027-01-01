// node tools/build-rescue-presentation.js path/to/B24E.gba
// Layouts correspond to pret/pmd-red's graphics_memory, dungeon_tilemap,
// dungeon_pokemon_sprites, effect_main and ground_lives.
"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),{writePng}=require("./lib/png");
const rom=fs.readFileSync(process.argv[2]);
assert.equal(require("node:crypto").createHash("sha1").update(rom).digest("hex"),"9f4cfc5b5f4859d17169a485462e977c7aac2b89");
const u=p=>rom.readUInt32LE(p),h=p=>rom.readUInt16LE(p),s=p=>rom.readInt16LE(p),ptr=p=>u(p)-0x8000000;
const dir="assets/world/rescue/presentation/";
fs.mkdirSync(dir,{recursive:true});
const data={poses:Array.from({length:53},(_,i)=>h(0x117f64+i*2)),backgrounds:[],moves:{},statuses:[null]};
const rgb=p=>[...rom.subarray(p,p+3)];
// B24E zmappat. Each 4x4 symbol occupies one quadrant of an 8x8
// tile. The first quadrant stores alternating mask and pixel words.
const map=ptr(ptr(0x3b0e4c)+4),mapPatterns=ptr(map),mapPalette=ptr(map+4);
data.mapColors=Array.from({length:16},(_,i)=>i===14?"#204868":
  "#"+rgb(mapPalette+i*4).map(c=>(c&248).toString(16).padStart(2,"0")).join(""));
data.mapTiles=Array.from({length:112},(_,i)=>{
  const p=ptr(mapPatterns+i*16);
  return Array.from({length:16},(_,n)=>(u(p+4+(n>>2)*8)>>>((n&3)*4)&15).toString(16)).join("");
});
data.tacticLevels=Array.from({length:12},(_,i)=>h(0x10a378+2*i));
data.trapDescriptions=Array.from({length:20},(_,i)=>{
  const start=ptr(0xf8130+i*4);
  return rom.toString("latin1",start,rom.indexOf(0,start)).replace(/#c.|#r/g,"")
    .replace(/~([0-9a-f]{2})/gi,(_,v)=>String.fromCharCode(parseInt(v,16)));
});
function tile(buf,width,x,y,start,pal,flags=0){
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
    const n=(flags&1024?7-i:i)+(flags&2048?7-j:j)*8;
    const c=rom[start+(n>>1)]>>((n&1)*4)&15;
    if(c)buf.set([...rgb(pal+c*4),255],4*((y+j)*width+x+i));
  }
}
// B24E floating numbers (OBJ 534) and the three mirrored facing arrow
// shapes (530-532). Use the displayed 5-bit OBJ colours from banks 3 and 0.
const marks=Buffer.alloc(16*8*8*4);
assert.equal(u(0x4a05ec),16);
for(let i=0;i<15;i++){
  const address=i<12?0x4a05f0+i*32:0x49de34+(i-12)*32;
  const palette=i<12?{1:0,8:0xa06800,10:0xf0e800,15:0xf0f0f0}:{1:0,7:0xf0e800};
  for(let j=0;j<64;j++){
    const n=rom[address+(j>>1)]>>((j&1)*4)&15;
    if(!n)continue;
    const c=palette[n];
    assert.notEqual(c,undefined);
    marks.set([c>>16,c>>8&255,c&255,255],((j>>3)*128+8*i+(j&7))*4);
  }
}
writePng(dir+"marks.png",128,8,marks);
// Dungeon font begins at VRAM tile 0x278. Palette rows 2 and 3 flash
// during low HP and hunger. Rows 4 and 6 are alternate HUD colors.
const font=ptr(0x30051c)+4,pal=ptr(0x30052c),hud=Buffer.alloc(84*8*8*8*4);
for(let row=0;row<8;row++)for(let i=0;i<84;i++)
  tile(hud,672,i*8,row*8,font+i*32,pal+64*row);
writePng(dir+"hud.png",672,64,hud);
// B24E trappat. Each map feature occupies nine 4bpp tiles. Entries
// 22/23 are down/up stairs, independent of the dungeon ground palette.
const trap=ptr(ptr(0x3b0e44)+4),patterns=ptr(trap),colors=ptr(trap+4);
assert.equal(u(patterns),29*9);
const features=Buffer.alloc(24*29*24*4);
for(let i=0;i<29;i++){
  const bank=h(0xf5f70+i*2)-12;
  assert(bank===0||bank===1);
  for(let j=0;j<9;j++)tile(features,24*29,i*24+j%3*8,Math.floor(j/3)*8,
    patterns+4+(9*i+j)*32,colors+64*bank);
}
writePng(dir+"features.png",24*29,24,features);
// WINDOW_TYPE_NORMAL uses font tiles 2D8–2DB with mirrored corners.
const frame=Buffer.alloc(24*24*4);
for(let y=0;y<3;y++)for(let x=0;x<3;x++){
  const id=0x2d8+(x===1?1:0)+(y===1?2:0);
  tile(frame,24,x*8,y*8,font+(id-0x278)*32,pal,(x===2?1024:0)|(y===2?2048:0));
}
writePng(dir+"window.png",24,24,frame);
// AddMenuCursorSprite uses OBJ 0x3F4, palette 15, from fontsp/fontsppa.
const arrows=Buffer.alloc(128*8*4),sprites=ptr(0x300534),spritePal=ptr(0x30053c);
assert.equal(u(sprites),16);
for(let i=0;i<16;i++)tile(arrows,128,i*8,0,sprites+4+i*32,spritePal);
writePng(dir+"cursors.png",128,8,arrows);
data.colors=[2,4,5,7].map(i=>"#"+rom.toString("hex",pal+i*4,pal+i*4+3));
// Each status entry selects a graphic and a monster palette, including
// different palettes for regular and toxic poison and the shield variants.
const icons=Buffer.alloc(512*32*29*4);
for(let id=1;id<=29;id++){
  const p=0xd3474+id*8,t=0xce79c+u(p)*24,w=u(t)*8,height=u(t+4)*8,count=u(t+16);
  const colors=ptr(0x510018+496*8+4)+u(p+4)*64;
  const base=0xce934+u(t+20);
  data.statuses.push([w,height,count]);
  for(let frame=0;frame<count;frame++)for(let j=0;j<height;j+=8)for(let i=0;i<w;i+=8){
    tile(icons,512,frame*w+i,(id-1)*32+j,base+(frame*w*height+j*w+i*8)/2,colors);
  }
}
writePng(dir+"status.png",512,32*29,icons);
// Team row of the dungeon shadow table. etcfont is loaded at OBJ tile
// 0x200, etcfonta replaces tiles 0x220..0x231 every four frames.
const team=Buffer.alloc(96*6*16*4),bank=ptr(0x510018+496*8+4);
data.shadowSizes=Array.from({length:424},(_,i)=>rom[0x357b98+i*72+0x19]);
data.shadows=Array.from({length:6},(_,i)=>{
  const entry=0xf621c+(6+i)*12,pos=0xf61ec+(6+i)*4;
  const [w,height]=[[[8,8]],[[16,8],[32,8],[32,16]]][u(entry)][u(entry+4)];
  const n=u(entry+8),water=n>=0x220;
  for(let frame=0;frame<(water?3:1);frame++){
    const base=water?ptr(ptr(0x3b0b5c)+4)+frame*0x240+(n-0x220)*32:ptr(0x3b0b54)+4+(n-0x200)*32;
    for(let y=0;y<height;y+=8)for(let x=0;x<w;x+=8)
      tile(team,96,32*frame+x,16*i+y,base+(y*w+x*8)/2,bank);
  }
  return [s(pos),s(pos+2),w,height];
});
writePng(dir+"team.png",96,96,team);
// AX positions 0 and 3 anchor overhead symbols and ice respectively.
// Keep one offset stream per distinct animation, in the AX track order.
let groupData={};
for(let id=1;id<=423;id++){
  const main=ptr(ptr(0x510018+(id-1)*8+4)+4),positions=ptr(main+16);
  const seen=new Map(),tracks=[],bytes=[],shadows=[];
  for(let action=0;action<u(main+8);action++){
    const group=ptr(ptr(main+4)+action*4);
    for(let d=0;d<8;d++){
      const start=ptr(group+4*d);
      if(!seen.has(start)){
        seen.set(start,bytes.length);
        for(let q=start;rom[q];q+=12){
          shadows.push(s(q+8),s(q+10));
          const pose=positions+16*h(q+2);
          for(const offset of [0,12]){
            const x=s(pose+offset),y=s(pose+offset+2);
            if(x===99&&y===99)bytes.push(0,-10);
            else bytes.push(x+s(q+4),y+s(q+6));
          }
        }
      }
      tracks.push(seen.get(start));
    }
  }
  groupData[id]=[tracks,Buffer.from(bytes).toString("base64"),Buffer.from(shadows).toString("base64")];
  if(id%32===0||id===423){
    const group=(id-1)>>5;
    fs.writeFileSync(dir+"anchors"+group+".js","RescueVisuals.register("+JSON.stringify(groupData)+");\n");
    groupData={};
  }
}
// EFB frames are sparse 33x27 tilemaps. Only the first 30x20 tiles
// reach the GBA display. Zero palette entries encode runs of blanks.
for(let file=0;file<8;file++){
  const p=ptr(ptr(0x174001c+file*8)+4),n=u(p),maps=ptr(p+4),tiles=ptr(p+12),colors=ptr(p+16);
  const pixels=Buffer.alloc(960*160*Math.ceil(n/4)*4),frames=[];
  let brightness=3100,delta=0;
  for(let f=0;f<n;f++){
    const header=ptr(maps+f*4),width=h(header+4),duration=h(header+8),fade=s(header+12);
    if(h(header+10)){brightness=delta=0;}
    if(fade===99){brightness=3100;delta=0;}
    else if(fade){delta=Math.trunc(3100/fade);brightness=fade>0?delta:3100;}
    frames.push([duration,Math.floor(brightness/100)]);
    brightness=Math.max(0,Math.min(3100,brightness+delta));
    for(let k=0,q=header+20;k<width*Math.min(20,h(header+6));q+=2){
      const word=h(q);
      if(!(word&0xf000)){k+=Math.max(1,word&1023);continue;}
      // VRAM starts at tile 120. Tile zero is blank and animCount is inclusive.
      const index=(word&1023)-120,x=k%width,y=Math.floor(k/width);
      assert(index>=0&&index<=u(p+8));
      if(x<30)tile(pixels,960,f%4*240+x*8,(f>>2)*160+y*8,tiles+index*32,colors+(word>>12)*64,word);
      k++;
    }
  }
  data.backgrounds.push(frames);
  writePng(dir+"bg"+file+".png",960,160*Math.ceil(n/4),pixels);
}
// The weather change table references both EFB backgrounds and EFO objects.
data.weather={};
for(const [i,sky] of ["clear","sun","sand","cloudy","rain","hail","fog","snow"].entries()){
  const id=rom.readInt32LE(0xf67ec+i*4);
  if(id<0)continue;
  const p=0xb9cc4+id*36;
  data.weather[sky]=[u(p),u(p+4),u(p+12)];
}
for(let i=0;i<413;i++)for(let slot=0;slot<4;slot++){
  const effect=h(0xbdbc4+i*36+slot*2),p=0xb9cc4+effect*36;
  if(u(p)===4)data.moves[i]=[u(p+4),slot];
}
fs.writeFileSync(dir+"tables.js","// Generated by tools/build-rescue-presentation.js\nwindow.RescuePresentation="+JSON.stringify(data)+";\n");
