// node tools/build-alefgard-monsters.js <DQ5 monsters directory> <DQ6 monsters directory>
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const fs=require("node:fs"),path=require("node:path");
const output=path.join(__dirname,"../assets/alefgard/monsters");
const sheets={};
async function sheet(game,id){
  const file=path.join(process.argv[game-3],"m"+String(id).padStart(3,"0")+".png");
  return sheets[file]??=await loadImage(file);
}
// Coordinates refer to the supplied DS texture atlases, before scaling.
function pose(image,width,height){
  const canvas=createCanvas(width,height),ctx=canvas.getContext("2d");
  ctx.imageSmoothingEnabled=false;
  function part(x,y,w,h,left=0,top=0,mirror=false){
    ctx.save();
    if(mirror){ctx.translate(left+w,top);ctx.scale(-1,1);}
    ctx.drawImage(image,x,y,w,h,mirror?0:left,mirror?0:top,w,h);
    ctx.restore();
  }
  // Discard neighboring fragments caught by an irregular sprite's crop.
  function keepLargest(){
    const frame=ctx.getImageData(0,0,width,height),d=frame.data;
    const seen=new Set();
    let largest=[];
    for(let i=0;i<width*height;i++){
      if(!d[i*4+3]||seen.has(i))continue;
      const group=[i];seen.add(i);
      for(const k of group){
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const n=k+dy*width+dx;
          if(k%width+dx<0||k%width+dx>=width||!d[n*4+3]||seen.has(n))continue;
          seen.add(n);group.push(n);
        }
      }
      if(group.length>largest.length)largest=group;
    }
    const keep=new Set(largest);
    for(const k of seen)if(!keep.has(k))d.fill(0,k*4,k*4+4);
    ctx.putImageData(frame,0,0);
  }
  function save(name,colors){
    const data=ctx.getImageData(0,0,width,height),d=data.data;
    let x0=width,y0=height,x1=-1,y1=-1;
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const x=i/4%width,y=Math.floor(i/4/width);
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
      if(colors)d.set(colors(d[i],d[i+1],d[i+2]),i);
    }
    const trimmed=createCanvas(x1-x0+1,y1-y0+1);
    trimmed.getContext("2d").putImageData(data,-x0,-y0);
    fs.writeFileSync(path.join(output,name+".png"),trimmed.toBuffer("image/png"));
  }
  return {part,save,keepLargest,ctx};
}
async function build(){
  for(const [game,id,name,x,y,w,h] of [
    [6,12,"cumaulus",2,2,36,32],[6,46,"hell-nino",2,2,36,32],[6,119,"freezing-fog",2,2,36,32],
    [6,92,"shell-slime",228,233,24,21],[6,50,"goodybag",199,200,54,38],
    [5,39,"bag-o-laughs",216,200,39,38],
    [6,32,"cannibox",0,208,40,47],[6,57,"mimic",0,208,40,47],
    [6,85,"muddy-hand",2,7,35,33],[6,103,"bloody-hand",2,7,35,33],
    [6,14,"bubble-slime",0,0,37,29],[6,137,"liquid-metal-slime",0,0,37,29],
  ]){
    const {part,save,keepLargest,ctx}=pose(await sheet(game,id),w,h);
    part(x,y,w,h);
    if([85,103,14,137].includes(id))keepLargest();
    if(id===50)ctx.clearRect(15,0,16,7);
    if(id===14||id===137){
      // Reuse small bubbles from the upper edge of the idle frame.
      part(8,11,4,4,5,4);part(8,11,4,4,23,1);
    }
    save(name);
  }
  {
    const {part,save}=pose(await sheet(5,48),30,35);
    part(1,221,30,35);
    save("funghoul");
    save("morphean-mushroom",(r,g,b)=>{
      if(g>r)return [b,g,g*.95];
      if(r>g*1.5)return [r*.55,g*.76,r];
      return [g*.89,r*.95,g*.9];
    });
  }
  {
    const {part,save}=pose(await sheet(6,31),40,29);
    part(0,1,40,29);
    save("shade");
    for(const [name,r,g,b] of [["shadow",0.25,0.55,1.9],["silhouette",0.48,1.46,1.48],["umbra",1.65,0.26,0.65]]){
      save(name,(a,c,d)=>a>c*1.2?[a,c,d]:[a*r,c*g,d*b]);
    }
  }
  for(const [id,name] of [[51,"walking-corpse"],[120,"corpse-corporal"]]){
    const {part,save}=pose(await sheet(6,id),64,65);
    for(const flip of [false,true]){
      const limb=(x,y,w,h,l,t)=>part(x,y,w,h,flip?64-l-w:l,t,flip);
      limb(202,162,12,11,11,50);
      limb(33,134,10,19,17,39);
      limb(2,81,19,23,13,30);
      limb(2,57,15,21,9,22);
      limb(33,109,15,17,2,23);
    }
    part(145,82,31,28,17,18);
    part(209,34,20,26,22,0);
    save(name);
    if(id===120)save("ghoul",(r,g,b)=>r>b*1.35?[r*.82,g*.85,r]:[r,g,b]);
  }
  for(const [id,name] of [[105,"troll"],[125,"great-troll"]]){
    const {part,save}=pose(await sheet(6,id),82,72);
    part(20,2,48,52,27,6);
    part(121,147,22,33,0,0);
    part(187,154,26,20,12,24);
    part(92,147,23,33,58,23);
    save(name,name==="great-troll"?(r,g,b)=>g>b&&g>=r?[g*.7,g*.45,g*1.36]:[r,g,b]:null);
  }
  for(const [id,name] of [[140,"golem"],[118,"stone-golem"]]){
    const {part,save}=pose(await sheet(5,id),80,85);
    for(const flip of [false,true]){
      const block=(x,y,w,h,l,t)=>part(x,y,w,h,flip?80-l-w:l,t,flip);
      block(4,192,16,22,16,55);
      block(1,161,22,14,10,70);
      block(4,108,16,24,6,24);
      block(50,177,19,22,2,41);
    }
    part(163,195,41,27,20,36);
    part(163,83,42,27,19,17);
    part(228,92,16,24,32,0);
    save(name,name==="stone-golem"?(r,g,b)=>[r*.77,g*.92,g*1.12]:null);
    if(id===140)save("gold-golem",(r,g,b)=>[r*1.17,g*1.39,b*.8]);
  }
}
build().catch(error=>{console.error(error);process.exitCode=1;});
