// Import supplied, square illustration panels without changing their pixels.
// Usage: node tools/import-duel-art.js <directory of images named by game ID or card name>
"use strict";
const fs=require("node:fs"),path=require("node:path");
global.window=global;
require("../data/duel-cards");
require("../data/duel-anime");
require("../data/duel-manga");
require("../data/duel-video-games");
require("../data/duel-toei");
require("../data/duel-game-prints");
const root=path.resolve(__dirname,"..");
function importArt(source,dest=root){
  const byName=new Map();
  const key=name=>name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
  for(const no of YUGIOH_CARDS.memories.concat(YUGIOH_CARDS.anime,YUGIOH_CARDS.manga,YUGIOH_CARDS.videoGames,YUGIOH_CARDS.toei)){
    const id=String(no);
    if(no<=2165)continue;
    byName.set(key(YUGIOH_CARDS.cards[id][0]),id);
    byName.set(id,id);
  }
  const output=path.join(dest,"assets/yugioh/cards/individual");
  const plan=new Map();
  for(const entry of fs.readdirSync(source,{withFileTypes:true})){
    if(!entry.isFile()||entry.name.startsWith("."))continue;
    const {name,ext}=path.parse(entry.name);
    if(!/^\.(png|jpe?g|webp)$/i.test(ext))continue;
    const id=byName.get(key(name));
    if(!id)throw Error("Unrecognized duel artwork: "+entry.name);
    if(plan.has(id))throw Error("Duplicate artwork for "+id);
    plan.set(id,{src:path.join(source,entry.name),filename:id+ext.toLowerCase()});
  }
  if(!plan.size)throw Error("No matching image files found");
  fs.mkdirSync(output,{recursive:true});
  const manifest=path.join(dest,"data/duel-art.js");
  const prefix="window.YUGIOH_CARDS.artFiles = ";
  const art=fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest,"utf8").trim().slice(prefix.length,-1)):{};
  for(const [id,{src,filename}] of plan){
    fs.copyFileSync(src,path.join(output,filename));
    art[id]=filename;
  }
  fs.writeFileSync(manifest,prefix+JSON.stringify(art,null,2)+";\n");
  return plan.size;
}
if(require.main===module){
  if(!process.argv[2])throw Error("Supply a directory of square card images.");
  console.log("Imported",importArt(process.argv[2]),"illustrations.");
}
module.exports=importArt;
