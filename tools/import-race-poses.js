// Usage: node tools/import-race-poses.js <extracted complete set>
// Keep the original battle strips. Pack back and left into adjacent cells.
"use strict";
const fs=require("node:fs"),path=require("node:path");
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const root=path.join(__dirname,"../assets/characters"),source=process.argv[2];
async function run(){
  if(!source)throw Error("Provide the extracted complete set directory");
  for(const folder of ["directions","throws"])fs.mkdirSync(path.join(root,folder),{recursive:true});
  for(const file of fs.readdirSync(path.join(root,"portraits_64x96")).filter(f=>f.endsWith(".png"))){
    const race=path.basename(file,".png");
    const strip=path.join(source,"throw_sheets_64x320",race+"_throw.png");
    const img=await loadImage(strip);
    if(img.width!==64||img.height!==320)throw Error("Bad throw dimensions for "+race);
    fs.copyFileSync(strip,path.join(root,"throws",file));
    const c=createCanvas(128,96),g=c.getContext("2d");
    g.imageSmoothingQuality="high";
    for(const [i,name] of ["back","side_left"].entries()){
      const pose=await loadImage(path.join(source,"by_race",race,name+".png"));
      // Retain the relative height of short characters and fit wide tails.
      const height=race==="goomba"?69:race==="pianta"?79:88;
      const width=Math.min(62,Math.round(height*pose.width/pose.height));
      g.drawImage(pose,64*i+Math.floor((64-width)/2),94-height,width,height);
    }
    fs.writeFileSync(path.join(root,"directions",file),c.toBuffer("image/png"));
  }
  require("./build-character-sources");
}
run().catch(err=>{console.error(err);process.exitCode=1;});
