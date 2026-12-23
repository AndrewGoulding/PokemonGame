// Run with Node and pngjs. The game loads the baked maps without a build step.
"use strict";
const fs=require("fs"),{PNG}=require("pngjs");
global.window=global;
global.WORLD_MAPS={RealmHub:{signs:[]}};
require("../data/bikini-bottom.js");
const root=__dirname+"/../assets/",read=n=>fs.readFileSync(root+"bikini-bottom/"+n);
const sheet=PNG.sync.read(read("source/fg_01_65914C_3324tiles_8bpp.png"));
const blocks=read("source/tilemap_070_5A7D20.bin");
const palette=read("source/pal_19_4C4F4C.pal").toString().trim().split(/\r?\n/).slice(3)
  .map(s=>s.trim().split(/\s+/).map(Number));
const scenes={};
for(const n of [28,29,31,34,38])scenes[n]=PNG.sync.read(read("scene-"+n+".png"));
const ink="263452",gold="ffc657",sea="19739c";
let seed=42,im;
const rand=n=>Math.floor(n*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296));
const pixel=(x,y,c)=>{
  x=Math.round(x);y=Math.round(y);
  if(x<0||x>=im.width||y<0||y>=im.height)return;
  const i=4*(x+y*im.width);
  if(typeof c==="string")im.data.writeUInt32BE(parseInt(c+"ff",16),i);
  else{im.data.set(c,i);im.data[i+3]=255;}
};
function rect(x,y,w,h,c){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixel(x+i,y+j,c);
}
function oval(x,y,a,b,c){
  for(let j=-b;j<=b;j++){
    const w=Math.round(a*Math.sqrt(1-j*j/(b*b)));
    rect(x-w,y+j,2*w+1,1,c);
  }
}
function line(x,y,u,v,c,w=1){
  const n=Math.max(1,Math.abs(x-u),Math.abs(y-v));
  for(let i=0;i<=n;i++)rect(x+(u-x)*i/n,y+(v-y)*i/n,w,w,c);
}
function start(name,bg){
  const {width,height}=WORLD_MAPS[name];
  im=new PNG({width:width*16,height:height*16});rect(0,0,im.width,im.height,bg);
}
function save(name,bg){
  const write=n=>fs.writeFileSync(root+"world/maps/"+n+".png",PNG.sync.write(im));
  write(name);im=new PNG({width:32,height:32});rect(0,0,32,32,bg);write(name+"-border");
}
// Four 8x8 GBA tiles per block. Bits 12 and 13 flip its individual cells.
function sand(x,y,id){
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const word=blocks.readUInt16LE(id*8+2*((i>>3)+2*(j>>3))),t=word&4095;
    const u=(t%32)*8+((i^(word&4096?7:0))&7);
    const v=(t>>5)*8+((j^(word&8192?7:0))&7);
    const n=sheet.data[(u+v*sheet.width)*4];
    pixel(x+i,y+j,n===142?"d6bd8c":palette[n]);
  }
}
// Bind scene fragments to silhouettes in source coordinates.
function stamp(n,ox,oy,outline,scale=1){
  const src=scenes[n],ys=outline.map(p=>p[1]);
  for(let y=Math.min(...ys);y<Math.max(...ys);y++){
    const spans=[];
    outline.forEach(([u,v],i)=>{
      const [a,b]=outline[(i+1)%outline.length];
      if((v<=y)!==(b<=y))spans.push(Math.round(u+(a-u)*(y-v)/(b-v)));
    });
    spans.sort((a,b)=>a-b);
    for(let k=0;k<spans.length;k+=2)for(let x=spans[k];x<spans[k+1];x++){
      const p=(x+y*src.width)*4;
      pixel(ox+x*scale,oy+y*scale,src.data.subarray(p,p+3));
    }
  }
}
function port(x,y,r){
  for(const [d,c] of [[0,ink],[1,"8a9bbf"],[2,"e3ffff"],[3,"394883"],[4,"267fbe"]])
    oval(x,y,r-d,r-d,c);
  line(x-r+4,y+1,x,y-r+5,"92f9ff",2);
  pixel(x+2,y+1,"fafffe");
}
function door(x,y){
  for(const [r,c] of [[10,ink],[9,"e8b168"],[7,"733f3c"],[6,"a95b34"]]){
    oval(x,y-12,r,r,c);rect(x-r,y-12,2*r+1,13,c);
  }
  for(let i=-4;i<=4;i+=4)rect(x+i,y-16,1,17,"643647");
  oval(x+4,y-7,2,2,ink);oval(x+4,y-8,1,1,gold);
}
function rock(x,y){
  line(x,y-37,x,y-54,ink,2);
  line(x-11,y-51,x+11,y-51,ink,3);line(x-10,y-50,x+10,y-50,gold);
  for(let i=0;i<7;i++)line(x-11+i,y-51-i/2,x-11+i,y-51+i/2,gold);
  rect(x+7,y-54,5,9,"cb7639");rect(x+8,y-54,3,7,gold);
  for(const [a,b,c] of [[37,41,ink],[35,40,"773e36"],[33,39,"a55d42"],[30,38,"c17b52"]]){
    for(let j=0;j<b;j++){
      const w=Math.round(a*Math.sqrt(1-(j/b)**2));
      rect(x-w-(37-a)/2,y-j,2*w+1,1,c);
    }
  }
  for(let i=0;i<55;i++){
    const dx=rand(58)-29,dy=rand(31)+3;
    if(dx*dx+dy*dy<1080)rect(x+dx,y-dy,1+rand(3),2,rand(2)?"aa6044":"d99764");
  }
  oval(x-16,y-29,6,2,"edab76");
  rect(x-36,y-2,73,4,ink);rect(x-34,y-2,69,1,"ec955b");
  oval(x,y,9,2,"482d3d");
}
function moai(x,y){
  for(let j=0;j<84;j++){
    const w=26-Math.floor(j/13);
    rect(x-w,y-j,2*w+1,1,ink);
    rect(x-w+2,y-j,2*w-3,1,"37486f");
    rect(x-w+4,y-j,2*w-11,1,"546894");
    rect(x-w+4,y-j,3,1,"8294b1");
  }
  for(let i=0;i<140;i++)rect(x-17+rand(33),y-82+rand(80),1+rand(3),1,rand(2)?"7281a2":"37486f");
  for(const d of [-1,1]){
    const u=x+d*27;
    rect(u-5,y-57,11,29,ink);rect(u-3,y-55,7,24,"637398");rect(u-3,y-55,6,3,"94a6ba");
    port(x+d*11,y-51,9);
  }
  rect(x-22,y-85,45,3,ink);rect(x-19,y-83,38,2,"a0aec3");
  rect(x-22,y-70,45,10,ink);rect(x-20,y-68,41,6,"697da4");rect(x-20,y-68,40,2,"94a6ba");
  rect(x-5,y-60,11,32,ink);rect(x-4,y-61,8,31,"6c83a8");rect(x-4,y-60,2,28,"9fb2c3");
  rect(x-7,y-36,15,7,ink);rect(x-6,y-36,12,5,"788cb0");
  door(x,y);
}
function coral(x,y){
  const c=["ee6887","935ecc","28b9a4","f59550"][rand(4)];
  for(const [w,t] of [[5,ink],[3,c]]){
    line(x,y,x,y-17,t,w);
    for(const d of [-1,1]){
      line(x,y-3,x+d*6,y-8,t,w);line(x+d*6,y-8,x+d*6,y-12+d*2,t,w);
    }
  }
}
function town(){
  start("BikiniBottom",sea);
  for(let y=0;y<116;y++)rect(0,y,592,1,[24,224-y,240-Math.floor(y/2)]);
  for(let i=0;i<12;i++){
    const x=rand(590),y=rand(72);
    for(let a=0;a<6.29;a+=.018){
      const r=14+6*Math.sin(5*a);
      rect(x+r*Math.cos(a),y+r*Math.sin(a),2,2,"64e7dd");
    }
    oval(x,y,3,3,"64e7dd");
  }
  for(let x=0;x<592;x+=18){
    const h=rand(45)+16;
    oval(x,112-h,10,7,"266fa1");rect(x-10,112-h,21,h,"266fa1");
    for(let i=0;i<h-7;i+=9)rect(x-4,112-h+i,3,4,"69bfd0");
  }
  for(let y=112;y<320;y+=16)for(let x=32;x<560;x+=16)sand(x,y,1299+rand(21));
  // Conch Street and its southern pedestrian loop.
  for(let y=144;y<184;y++){
    rect(32,y,528,1,y===144||y===183?"574562":y<147||y>180?"b3adb1":"64627a");
  }
  for(let i=0;i<650;i++)rect(32+rand(526),148+rand(32),2,1,rand(2)?"81788a":"565769");
  for(let x=40;x<549;x+=24)rect(x,163,13,2,"ffe998");
  for(const x of [88,184,280,392,504]){
    oval(x,123,48,8,"ccb483");
    for(let y=129;y<145;y+=5)oval(x+rand(5)-2,y,8,2,"bf956c");
  }
  rock(88,124);moai(184,124);
  stamp(28,177,25,[[46,98],[46,55],[53,33],[64,21],[74,15],[61,12],[59,0],[104,0],[100,12],[93,15],[112,24],[118,35],[120,22],[127,22],[124,39],[119,40],[124,58],[123,94],[114,100],[95,100],[83,104],[52,102]]);
  stamp(29,266,23,[[84,80],[84,64],[90,46],[99,34],[124,32],[124,27],[133,27],[133,33],[175,33],[186,43],[190,67],[185,80]]);
  for(let i=-4;i<=4;i++){
    const x=259+i*4,u=259+i*7,v=6+Math.abs(i)*4;
    line(x,35,u,v,"164f31",4);
    line(x+1,34,u+1,v+3,i%2?"7fa720":"abcf36",2);
  }
  // The original shot has a crowd in front of the restaurant.
  rect(341,94,114,27,ink);
  rect(344,96,108,22,"894a2c");
  for(const x of [347,406,428]){
    const w=x===347?32:19;
    rect(x,97,w,19,"3acdd6");
    line(x,114,x+w-2,97,"fff5aa");line(x,97,x+w-2,114,"fff5aa");
    rect(x,97,w,2,"ffbc54");
  }
  rect(341,118,114,4,"643344");
  for(let i=0;i<6;i++){
    const x=352+i*13;rect(x,86,10,8,ink);rect(x+1,87,8,6,["ff6653","ffe777","50cfea"][i%3]);
    rect(x+4,87,2,6,"fffce9");
  }
  door(392,124);
  stamp(31,384,48,[[76,57],[77,48],[89,26],[103,15],[121,8],[140,13],[156,24],[167,49],[169,75],[123,78],[103,62],[97,55]]);
  rect(462,104,20,17,"69cb9e");
  rect(483,112,66,8,"75ac2a");
  for(let i=0;i<18;i++)oval(467+rand(28),112+rand(9),5,4,rand(2)?"669f24":"9cc835");
  port(504,112,12);rect(493,114,23,11,"47668b");rect(495,114,19,10,"9bdbeb");
  // Mooring posts, the restaurant sign and a pair of coral beds.
  for(const x of [333,454]){
    rect(x,96,4,31,"663d34");rect(x,99,2,22,"c7824f");
    rect(x-1,101,6,2,"f5e6ac");rect(x-1,106,6,2,"f5e6ac");
  }
  for(let j=-2;j<=2;j++){
    oval(334+j*5,83+Math.abs(j)*3,6,10,ink);
    oval(334+j*5,83+Math.abs(j)*3,5,9,"ffbdd2");
  }
  rect(321,83,27,11,"ffe4cb");
  for(const x of [327,336]){
    rect(x,85,2,7,"c62942");line(x+5,85,x+2,88,"c62942",2);line(x+2,88,x+5,90,"c62942",2);
  }
  for(const x of [46,133,221,311,457,548]){
    oval(x,121,9,4,"85b459");coral(x,120);
  }
  for(let x=26;x<580;x+=18){
    oval(x,322+rand(5),15,7,"329ea4");
    if(rand(3))coral(x,325+rand(9));
  }
  for(let y=112;y<315;y+=20)for(const x of [20,571]){
    oval(x,y,12,17,"3cb3af");if(rand(2))coral(x,y+4);
  }
  for(let i=0;i<80;i++){
    const x=rand(512)+40,y=rand(96)+207;
    if((x-110)**2+(y-259)**2<36**2||(x-463)**2+(y-235)**2<37**2)
      oval(x,y,7,3,"f6e9aa");
  }
  for(let i=0;i<110;i++){
    const x=40+rand(504),y=192+rand(120);
    oval(x,y,3,1,"d1b37e");rect(x-2,y-1,4,1,"fff3c3");
  }
  for(let x=60;x<545;x+=12){
    const y=239+Math.round(13*Math.cos(x/62));
    oval(x,y,6,3,"d3b376");oval(x,y-1,5,2,"ffefb6");
  }
  const x=360,y=264;
  oval(x,y,21,6,"ba995f");
  for(let j=0;j<40;j++){
    const w=14-(j>>3);
    rect(x-w,y-j,2*w+1,1,ink);rect(x-w+1,y-j,2*w-1,1,j%18<9?"e56052":"fff2c1");
  }
  port(x,y-44,11);rect(x-14,y-57,29,5,ink);rect(x-12,y-56,25,2,gold);
  for(let j=0;j<10;j++)rect(x-10+j,y-58-j,21-2*j,1,"e35444");
  save("BikiniBottom",sea);
}
town();
// Original room layouts, with hosts cut from their own scene in the GBA art.
const cast=[
  [34,[[150,42],[157,49],[163,68],[161,88],[158,97],[152,93],[145,97],[140,82],[136,79],[139,68],[146,65],[144,51]]],
  [29,[[210,56],[218,57],[222,65],[220,73],[215,78],[221,90],[216,93],[220,106],[203,106],[208,92],[204,88],[207,78],[202,77],[203,65]]],
  [28,[[137,66],[148,62],[158,65],[159,86],[154,91],[157,101],[142,101],[144,90],[137,86]]],
  [38,[[151,41],[166,41],[161,68],[172,69],[178,65],[191,70],[190,86],[178,88],[174,84],[168,98],[162,105],[147,105],[140,96],[138,85],[130,87],[129,71],[142,68],[151,70]]],
  [31,[[77,61],[86,56],[96,61],[101,72],[97,81],[100,96],[96,100],[97,113],[80,112],[81,102],[74,97],[75,86],[81,82],[76,74]]]
];
function room({map},id){
  const [wall,base,rug,trim]=[
    ["b86e4e","f1cf94","da8659","ffdf93"],
    ["485478","8791b3","763862","edb760"],
    ["469cc0","e9b976","b43551","ffa53c"],
    ["945533","76b7a1","538883","ffdf77"],
    ["7abde8","84b457","b48046","f7d681"]
  ][id];
  start(map,"13233e");
  rect(24,13,192,140,ink);rect(28,16,184,128,wall);
  for(let x=32;x<208;x+=12)rect(x,17,2,44,ink);
  rect(28,57,184,8,ink);rect(28,58,184,3,trim);
  for(let y=64;y<144;y+=10)for(let x=32;x<208;x+=16){
    rect(x,y,16,10,base);rect(x,y,16,1,trim);
    rect(x+((y%20===4)?1:9),y,1,10,trim);
  }
  for(let i=0;i<150;i++)rect(33+rand(172),65+rand(77),2,1,trim);
  for(const x of [58,182])port(x,36,16);
  oval(120,105,39,20,ink);oval(120,104,38,19,rug);
  oval(120,104,34,16,trim);oval(120,104,32,14,rug);
  rect(106,142,28,13,"cd4d52");
  for(let j=0;j<6;j++)rect(113+j,146+j,15-j*2,1,"fff5ac");
  function couch(x,c){
    rect(x-21,68,42,25,ink);rect(x-19,64,38,25,c);
    rect(x-18,65,36,2,trim);rect(x-15,79,30,2,ink);
    for(const dx of [-19,14])rect(x+dx,74,6,14,rug);
  }
  function table(x){
    for(const d of [-12,10])rect(x+d,75,4,18,ink);
    oval(x,76,22,10,ink);oval(x,74,21,9,trim);oval(x,72,9,5,"fffad9");
    oval(x,70,7,3,"814531");oval(x,68,7,3,"e69a38");rect(x-4,67,3,1,"fff3b2");
  }
  function shelf(x){
    rect(x-20,50,40,42,ink);
    for(let j=0;j<3;j++){
      for(let k=0;k<7;k++)rect(x-17+5*k,53+13*j+rand(3),4,10,["46c5ae","ea7e4c","9661aa",gold][rand(4)]);
      rect(x-19,62+13*j,38,3,"c57b47");
    }
  }
  if(id===3){
    table(56);table(184);rect(83,33,74,22,ink);rect(86,35,68,18,"24545a");
    for(let j=0;j<4;j++)rect(90,38+4*j,rand(20)+20,1,"f5e8b3");
    for(let j=0;j<4;j++)rect(139,38+4*j,10,1,gold);
  }else if(id===4){
    for(const x of [56,184]){
      rect(x-4,58,9,32,"86452e");oval(x,89,13,4,"6c8431");
      for(let i=0;i<20;i++)oval(x-14+rand(28),48+rand(20),10,9,["286951","478939","72b341"][rand(3)]);
    }
  }else{
    couch(56,id===0?"dfad71":"994463");
    if(id===0)table(184);else shelf(184);
    if(id===1){
      rect(104,21,32,33,gold);rect(106,23,28,29,"402e59");
      oval(120,34,10,8,"88c6ac");oval(120,41,3,7,"559585");
      for(const x of [116,124])oval(x,34,2,2,"fff9a9");
    }
    if(id===2)stamp(28,3,20,[[164,98],[170,89],[184,92],[186,86],[192,88],[190,101],[178,105],[164,104]]);
  }
  if(id===2){
    // Keep the rug empty for the prologue. Pack the two actors below the stage.
    const roomArt=im;
    im=new PNG({width:240,height:183});
    PNG.bitblt(roomArt,im,0,0,240,128,0,0);
    // Tighter contours at full size, including the gaps between the legs.
    function actor(id,x,y,mask){
      stamp(id,-x,128-y,mask.map(([u,v])=>[x+u,y+v]));
    }
    actor(28,137,62,[[0,5],[7,1],[14,2],[21,5],[21,15],[20,16],[20,24],
      [19,25],[18,29],[16,30],[16,36],[19,39],[13,39],[13,31],[11,31],[11,38],
      [5,39],[9,36],[8,31],[6,30],[6,25],[4,25],[3,20],[2,17]]);
    actor(34,112,42,[[37,1],[43,8],[45,12],[46,22],[50,26],[51,37],[48,50],
      [45,55],[42,48],[37,54],[35,52],[34,41],[33,39],[26,39],[26,31],
      [28,27],[33,24],[33,15],[35,13],[35,4]]);
    fs.writeFileSync(root+"bikini-bottom/wish.png",PNG.sync.write(im));
    im=roomArt;
  }
  const [n,mask]=cast[id],scale=[.56,.62,.75,.48,.56][id];
  oval(120,94,13,4,"593650");
  const xs=mask.map(p=>p[0]),ys=mask.map(p=>p[1]);
  stamp(n,120-(Math.min(...xs)+Math.max(...xs))*scale/2,95-Math.max(...ys)*scale,mask,scale);
  save(map,"13233e");
}
BikiniBottom.homes.forEach(room);
