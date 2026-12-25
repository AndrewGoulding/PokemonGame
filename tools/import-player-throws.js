// Run node tools/import-player-throws.js, then node tools/build-character-sources.js.
"use strict";
const {readPng,writePng}=require("./lib/png");
const fs=require("node:fs"),path=require("node:path");
const aliases={"dragon-namekian":"dragonNamekian","warrior-namekian":"namekian"};
const source=process.argv[2]||"assets/sprites/trainers/back/source";
for(const input of fs.readdirSync(source)){
  const match=/^([a-z-]+)-(male|female)\.png$/.exec(input);
  if(!match)continue;
  const [,race,body]=match,file=(aliases[race]||race)+"-"+body+".png";
  const {width,height,rgba}=readPng(path.join(source,input));
  if(!rgba||width<64||height!==5*width)throw Error("Unexpected frame size for "+file);
  const sheet=Buffer.alloc(64*320*4);
  // Average opaque samples in each texel, dropping the translucent fringe.
  const edge=n=>Math.round(n*width/64);
  for(let y=0;y<320;y++)for(let x=0;x<64;x++){
    let r=0,g=0,b=0,n=0;
    for(let v=edge(y);v<edge(y+1);v++)for(let u=edge(x);u<edge(x+1);u++){
      const i=(v*width+u)*4;
      if(rgba[i+3]<128)continue;
      r+=rgba[i];g+=rgba[i+1];b+=rgba[i+2];n++;
    }
    if(n>=Math.ceil(.39*(edge(y+1)-edge(y))*(edge(x+1)-edge(x))))sheet.set([r/n,g/n,b/n,255],(y*64+x)*4);
  }
  writePng("assets/characters/throws/"+file,64,320,sheet);
}
