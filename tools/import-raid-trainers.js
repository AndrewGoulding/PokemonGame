// Pack the supplied five-pose sheets into the game's 64px trainer texture format.
// Run from the repo root with Node and unzip. Keep the base game sheets separate.
"use strict";
const fs=require("node:fs"), path=require("node:path"), os=require("node:os");
const {execFileSync}=require("node:child_process");
const {readPng,writePng}=require("./lib/png");
const out="assets/sprites/trainers/back/raid";
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"raid-"));
const size=64;
// The last two numbers are the right edge of the trainer on frames 3 and 4
// in source pixels. The detached balls beyond that edge belong to the game
// renderer, which uses the ball the trainer actually brought to the raid.
const layout=[
  ["Blaine","blaine",458,391],["Giovanni","giovanni",338,369],
  ["Red","red",365,358],["gary","blue",360,370],
  ["leaf","leaf",360,362],["loreli","lorelei",354,381],
  ["bruno","bruno",383,404],["agatha","agatha",390,366],
  ["lance","lance",458,390],["Brock","brock",368,373],
  ["Misty","misty",335,376],["Lt. Surge","surge",458,382],
  ["Erika","erika",392,390],["Koga","koga",458,380],
  ["Sabrina","sabrina",458,368]
];
function pack([source,name,third,fourth]){
  const file=path.join(temp,"sheet.png");
  fs.writeFileSync(file,execFileSync("unzip",["-p","trainer backsprites.zip",source+".png"],{maxBuffer:5*1024*1024}));
  const {width:w,height,rgba}=readPng(file);
  if(w!==458||height!==5*w)throw Error("Unexpected source layout for "+source);
  const pixels=Buffer.alloc(size*size*5*4);
  for(let frame=0;frame<5;frame++){
    const right=[w,w,third,fourth,w][frame];
    const offset=frame*w*w*4;
    // Anchor every stance on the same baseline. Ignore faint export shadows.
    let bottom=w-1;
    while(bottom>=0){
      let count=0;
      for(let x=0;x<right;x++)if(rgba[offset+(bottom*w+x)*4+3]>=160)count++;
      if(count>=8)break;
      bottom--;
    }
    if(bottom<0)throw Error("Missing pose "+frame+" for "+name);
    // Sample each texel in premultiplied alpha to keep outlines dark.
    const edge=i=>Math.round(i*w/size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let red=0,green=0,blue=0,alpha=0;
      const top=bottom+1-w+edge(y),end=bottom+1-w+edge(y+1);
      for(let v=Math.max(0,top);v<end;v++)for(let u=edge(x);u<Math.min(right,edge(x+1));u++){
        const i=offset+(v*w+u)*4,a=rgba[i+3];
        if(a<96)continue;
        red+=rgba[i]*a;green+=rgba[i+1]*a;blue+=rgba[i+2]*a;alpha+=a;
      }
      if(alpha<100*(end-top)*(edge(x+1)-edge(x)))continue;
      pixels.set([red/alpha,green/alpha,blue/alpha,255],((frame*size+y)*size+x)*4);
    }
  }
  writePng(path.join(out,name+".png"),size,size*5,pixels);
}
try{
  fs.mkdirSync(out,{recursive:true});
  layout.forEach(pack);
}finally{
  fs.rmSync(temp,{recursive:true,force:true});
}
