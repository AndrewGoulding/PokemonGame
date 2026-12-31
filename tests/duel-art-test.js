"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const importArt=require("../tools/import-duel-art");
require("../data/duel-art");
require("../data/duel-scenes");
const files=YUGIOH_CARDS.artFiles;
const scenes=YUGIOH_CARDS.scenes;
for(const [id,[naturalWidth,naturalHeight,x,y,size,height=size]] of Object.entries(YUGIOH_CARDS.artPanels)){
  let drawn;
  YUGIOH_CARDS.drawArt({drawImage:(img,...args)=>drawn=args},()=>({complete:true,naturalWidth,naturalHeight}),+id,0,0,80,80);
  assert.deepEqual(drawn,[x,y,size,height,0,0,80,80]);
  assert(x+size<=naturalWidth && y+height<=naturalHeight);
}
for(const id of YUGIOH_CARDS.videoGames){
  if(id===2762 && !files[id])continue; // Mask of Shine & Dark still uses the crest.
  assert(files[id] && fs.existsSync(path.join(__dirname,"../assets/yugioh/cards/individual",files[id])),String(id));
}
assert.deepEqual(YUGIOH_CARDS.anime.filter(id=>!files[id] && !scenes[id]),[]);
for(const id of YUGIOH_CARDS.anime.filter(id=>files[id])){
  assert(fs.existsSync(path.join(__dirname,"../assets/yugioh/cards/individual",files[id])));
}
for(const [id,quad] of Object.entries(scenes)){
  assert(YUGIOH_CARDS.anime.includes(+id));
  assert(quad.length===0 || quad.length===8);
  assert(quad.every(v=>v>=0 && v<=120));
  assert(fs.existsSync(path.join(__dirname,"../assets/yugioh/cards/scenes",YUGIOH_CARDS.sceneFiles[id] || id+".png")));
}
assert.equal(Object.keys(files).filter(id=>YUGIOH_CARDS.memories.includes(+id)).length,140);
const unique=new Set();
for(const id of YUGIOH_CARDS.memories.filter(n=>n>2165)){
  const image=fs.readFileSync(path.join(__dirname,"../assets/yugioh/cards/individual",files[id]));
  assert.equal(image.readUInt32BE(16),80);
  assert.equal(image.readUInt32BE(20),80);
  unique.add(image.toString("base64"));
}
assert.equal(unique.size,140);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"duel-art-"));
try{
  const source=path.join(tmp,"input");
  fs.mkdirSync(source);
  fs.mkdirSync(path.join(tmp,"data"));
  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");
  fs.writeFileSync(path.join(source,"Ipiria.png"),png);
  assert.equal(importArt(source,tmp),1);
  fs.writeFileSync(path.join(source,"2167.png"),png);
  assert.equal(importArt(source,tmp),2);
  fs.writeFileSync(path.join(source,"Ruby Dragon.png"),png);
  assert.equal(importArt(source,tmp),3);
  require(path.join(tmp,"data/duel-art.js"));
  const C=YUGIOH_CARDS;
  assert.deepEqual(C.artFiles,{2166:"2166.png",2167:"2167.png",2343:"2343.png"});
  assert.deepEqual(fs.readFileSync(path.join(tmp,"assets/yugioh/cards/individual/2166.png")),png);
  let drawn;
  const image=url=>({url,complete:true,naturalWidth:320,naturalHeight:320});
  const draw=n=>C.drawArt({drawImage:(img,...coords)=>drawn=[img.url,...coords]},image,n,0,0,80,80,4);
  // A clean replacement should override even a previously rendered scene.
  C.scenePanels.set(2343,{url:"cached"});
  draw(2343);
  assert.equal(drawn[0],"assets/yugioh/cards/individual/2343.png");
  C.scenePanels.set(2306,{url:"cached"});
  draw(2306);
  assert.deepEqual(drawn,["cached",4,0,72,80,0,0,80,80]);
  draw(2166);
  assert.deepEqual(drawn,["assets/yugioh/cards/individual/2166.png",16,0,288,320,0,0,80,80]);
  draw(1);
  assert.deepEqual(drawn,["assets/yugioh/cards/00.png",84,0,72,80,0,0,80,80]);
  C.drawCrest=(_,n)=>drawn=n;
  draw(2168);
  assert.equal(drawn,2168);
  console.log("Card art imports, crop scaling, legacy sheets and fallback passed.");
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
