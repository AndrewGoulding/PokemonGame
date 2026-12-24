// Run from the project root. The forest atlas is b01 assembled from tileset 010,
// the supplied 3x3 cell words (including flips) and their per-tile palettes.
"use strict";
const {readPng,writePng}=require("./lib/png");
global.window=global;
global.WORLD_MAPS={RealmHub:{}};
require("../game/rescue");
const dir="assets/world/maps/",forest=readPng("assets/world/rescue/forest.png"),trees=readPng(dir+"PalletTown-border.png");
const w=29*16,h=23*16,buf=new Uint8Array(w*h*4);
function stamp(src,sx,sy,width,height,x,y){
  for(let i=0;i<height;i++)for(let j=0;j<width;j++){
    const k=((sy+i)*src.width+sx+j)*4;
    if(src.rgba[k+3]&&x+j>=0&&x+j<w&&y+i>=0&&y+i<h)buf.set(src.rgba.subarray(k,k+4),((y+i)*w+x+j)*4);
  }
}
const colors={};
function box(x,y,a,b,c){
  const rgb=colors[c] ||= [...Buffer.from(c,"hex"),255];
  for(let i=y;i<y+b;i++)for(let j=x;j<x+a;j++)if(j>=0&&j<w&&i>=0&&i<h)buf.set(rgb,(i*w+j)*4);
}
function oval(x,y,a,b,c){
  for(let i=-b;i<=b;i++){
    const r=Math.round(a*Math.sqrt(1-i*i/(b*b)));
    box(x-r,y+i,r*2+1,1,c);
  }
}
const font={R:'65355',E:'74647',G:'34553',I:'72227',O:'25552',N:'57775',S:'34216',D:'65556',U:'55557',B:'65656',A:'25755',C:'34443',K:'55655',H:'55755',M:'57555',T:'72222',L:'44447',J:'11152',Y:'55222',W:'55575',' ':'00000'};
const ink="452735",gold="ffc65c",wood="914634",cream="fff4cb";
function label(x,y,str){
  const r=2*str.length+4;
  box(x-r,y-6,2*r+1,13,ink);box(x-r+1,y-5,2*r-1,11,gold);box(x-r+2,y-4,2*r-3,9,"593345");
  [...str].forEach((c,a)=>[...font[c]].forEach((v,b)=>{
    for(let j=0;j<3;j++)if(v&(4>>j))box(x-2*str.length+a*4+j+1,y+b-2,1,1,cream);
  }));
}
for(let y=0;y<h;y+=24)for(let x=0;x<w;x+=24)stamp(forest,0,48,24,24,x,y);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=x-232,dy=y-182;
  const d=Math.min(Math.hypot(dx,dy)-56,Math.abs(dx)-19,Math.max(Math.abs((y+12)%96-48)-13,Math.abs(dx)-159));
  if(d<3)box(x,y,1,1,(x*89+y*271+x*y)%47<2?"e7bf87":"efd79f");
  if(d>=0&&d<3)box(x,y,1,1,"ddaa65");
}
for(let y=-16;y<h;y+=28)for(let x=-16;x<w;x+=32){
  if(x<48||x>=400||y<64&&Math.abs(x+16-232)>34||y>=320)stamp(trees,0,0,32,32,x,y);
}
for(let i=0;i<110;i++){
  const x=53+i*83%351,y=84+i*47%231;
  if(Math.abs(x-232)<28||Math.abs((y+12)%96-48)<20||Math.hypot(x-232,y-182)<64)continue;
  box(x-2,y,5,2,"36884b");box(x,y-2,2,4,cream);box(x-1,y-1,4,2,i%2?"ff6970":gold);
}
for(let r of [44,40,28,25])oval(232,182,r,r,r%4===0&&r!==40?"d49867":"f7dfaa");
box(204,180,56,4,"d49867");oval(232,182,10,10,"d49867");oval(232,182,7,7,cream);
function post(x,y){
  box(x-4,y,9,33,ink);box(x-3,y,7,32,wood);box(x-2,y,2,30,"de8747");
  for(let a of [5,25])box(x-4,y+a,9,2,gold);
}
const roofs=[
  ["237455","53bf5e","cbec5b"],["ae6329","f2bc63","fff1b6"],
  ["77402f","bc6e44","ffbd76"],["bb4981","f490ae","ffe1c5"],
  ["437557","8ac953","deec5a"],["3b4469","5678a7","83d8e8"]
];
Rescue.stalls.forEach(([tx,ty,name,title],i)=>{
  const x=tx*16+8,y=ty*16+12,[dark,mid,light]=roofs[i];
  oval(x,y-4,40,7,"699439");
  box(x-33,y-35,67,34,ink);box(x-30,y-30,61,27,wood);
  for(let j=-29;j<30;j+=6)box(x+j,y-29,4,24,"c07942");
  oval(x,y-15,17,17,ink);box(x-17,y-15,35,14,ink);
  for(const s of [-1,1]){
    post(x+29*s,y-34);
    if([1,2,3].includes(i)){
      oval(x+21*s,y-53,9,13,ink);oval(x+21*s,y-53,7,11,mid);oval(x+21*s,y-53,4,9,dark);
    }
  }
  for(const [r,c] of [[0,ink],[2,dark],[4,mid],[8,light]])oval(x,y-39-r/2,37-r,23-r,c);
  for(let j=-4;j<=4;j++){
    oval(x+j*8,y-31,6,6,ink);oval(x+j*8,y-33,5,6,j%2?mid:light);
  }
  for(const s of [-1,1]){
    oval(x+s*14,y-45,5,6,cream);oval(x+s*14,y-45,3,5,ink);box(x+s*14-2,y-48,2,2,cream);
  }
  oval(x,y-40,4,2,ink);
  if(i===1){oval(x,y-53,5,6,ink);oval(x,y-53,4,5,"ed3547");box(x-2,y-56,2,2,cream);}
  if(i===4||i===5)for(let a=0;a<8;a++)box(x+a-3,y-58-a,7,5,gold);
  for(let a of [-21,21]){box(x+a-6,y-11,13,10,ink);box(x+a-5,y-10,11,8,"db8142");oval(x+a,y-12,5,4,i%2?gold:"ee5351");}
  label(x,y-29,title);
});
for(let y of [104,296]){
  for(let s of [-1,1])post(232+s*24,y-30);
  box(201,y-34,63,7,ink);box(202,y-33,61,4,wood);box(204,y-33,57,1,gold);
  label(232,y-31,y===104?"TINY WOODS":"HUB");
}
for(let i=0;i<3;i++)box(215+i*4,289+i*5,35-i*8,4,"905533");
writePng(dir+"MysteryDungeon.png",w,h,buf);
