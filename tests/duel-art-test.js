"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const importArt=require("../tools/import-duel-art");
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
  require(path.join(tmp,"data/duel-art.js"));
  const C=YUGIOH_CARDS;
  assert.deepEqual(C.artFiles,{2166:"2166.png",2167:"2167.png"});
  assert.deepEqual(fs.readFileSync(path.join(tmp,"assets/yugioh/cards/individual/2166.png")),png);
  let drawn;
  const image=url=>({url,complete:true,naturalWidth:320,naturalHeight:320});
  const draw=n=>C.drawArt({drawImage:(img,...coords)=>drawn=[img.url,...coords]},image,n,0,0,80,80,4);
  draw(2166);
  assert.deepEqual(drawn,["assets/yugioh/cards/individual/2166.png",16,0,288,320,0,0,80,80]);
  draw(1);
  assert.deepEqual(drawn,["assets/yugioh/cards/00.png",84,0,72,80,0,0,80,80]);
  C.drawCrest=(_,n)=>drawn=n;
  draw(2168);
  assert.equal(drawn,2168);
  console.log("Card art imports, crop scaling, legacy sheets and fallback passed.");
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
