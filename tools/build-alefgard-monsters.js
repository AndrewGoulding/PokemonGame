// node tools/build-alefgard-monsters.js <DQ4 monsters directory> <DQ5 monsters directory> <DQ6 monsters directory>
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const fs=require("node:fs"),path=require("node:path");
const output=path.join(__dirname,"../assets/alefgard/monsters");
const sheets={};
async function sheet(game,id){
  const file=path.join(process.argv[game-2],"m"+String(id).padStart(3,"0")+".png");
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
// Replace the material hue while retaining the DS light and shadow steps.
function tint(rgb,hue,saturation=.7){
  const l=(Math.max(...rgb)+Math.min(...rgb))/510;
  const a=saturation*Math.min(l,1-l);
  return [0,8,4].map(n=>{
    const k=(n+hue/30)%12;
    return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)));
  });
}
async function families(){
  for(const [game,id,name,x,y,w,h] of [
    [4,132,"vis-mager",0,0,87,68],
    [4,141,"green-dragon",185,10,59,75],[5,160,"dragon-zombie",3,1,61,62],
    [5,6,"illerpillar",56,6,31,40],[5,25,"ghost",193,48,32,36],
    [5,37,"eyelasher",214,205,36,47],[5,63,"heyedra",214,205,36,47]
  ]){
    const {part,save,keepLargest,ctx}=pose(await sheet(game,id),w,h);
    if(name==="eyelasher"||name==="heyedra"){ctx.translate(0,h);ctx.scale(1,-1);}
    part(x,y,w,h);
    ctx.resetTransform();
    keepLargest();
    if(name==="green-dragon"){
      save(name,(r,g,b)=>g>r?tint([r,g,b],98):[r,g,b]);
      save("blue-dragon",(r,g,b)=>g>r?tint([r,g,b],190):[r,g,b]);
      save("dread-dragon",(r,g,b)=>g>r?tint([r,g,b],14):[r,g,b]);
    }else if(name==="dragon-zombie"){
      // Neighboring horn and wing touch the right edge of the idle frame.
      ctx.clearRect(55,0,6,18);
      ctx.clearRect(51,0,4,9);
      save(name,(r,g,b)=>tint([r,g,b],30,.82));
      save("skelegon",(r,g,b)=>tint([r,g,b],40,.18));
    }else if(name==="illerpillar"){
      for(const [key,hue] of [[name,177],["grillerpillar",317]]){
        save(key,(r,g,b)=>g>r?tint([r,g,b],hue):r>b*1.5?[r,g,b]:tint([r,g,b],hue===177?268:32));
      }
    }else if(name==="ghost"){
      save(name);
      for(const [key,body,hat] of [["spirit",204,201],["fightgeist",292,130],["spitegeist",138,38],["mean-spirit",34,318]]){
        save(key,(r,g,b)=>b>r?tint([r,g,b],hat):r>b*1.4&&g>b*1.4?tint([r,g,b],body):[r,g,b]);
      }

    }else save(name);
  }
  for(const [id,name] of [[19,"scorpion"],[43,"iron-scorpion"]]){
    const {part,save}=pose(await sheet(4,id),43,73);
    part(114,209,13,38,15,0);
    part(66,209,43,38,0,35);
    save(name);
    if(id===19)save("death-scorpion",(r,g,b)=>tint([r,g,b],325,.33));
  }
  for(const [id,name] of [[76,"skeleton-soldier"],[108,"skeleton-swordsman"]]){
    const {part,save,keepLargest,ctx}=pose(await sheet(4,id),80,65);
    part(208,8,40,54,20,5);keepLargest();
    if(id===76){
      save(name,(r,g,b)=>g>r&&g>b?tint([r,g,b],357):[r,g,b]);
      for(const [key,hue,sat] of [["skeleton",269,.29],["skeleton-scrapper",42,.7],["dark-skeleton",220,.24]]){
        save(key,(r,g,b)=>{
          if(g>r&&g>b)return tint([r,g,b],hue,sat);
          return key==="dark-skeleton"?[r*.48,g*.46,b*.53]:[r,g,b];
        });
      }
    }else{
      // Fan extra blades behind the single-sword DS pose.
      ctx.globalCompositeOperation="destination-over";
      for(const flip of [false,true]){
        ctx.save();
        if(flip){ctx.translate(80,0);ctx.scale(-1,1);}
        part(153,9,30,29,4,0);
        part(153,9,30,29,5,14);
        part(153,9,30,29,6,26);
        part(138,17,10,20,25,23);
        ctx.restore();
      }
      save(name,(r,g,b)=>r>g*1.4?tint([r,g,b],273):[r,g,b]);
      save("one-man-army",(r,g,b)=>r>g*1.4?tint([r,g,b],284,.88):tint([r,g,b],275,.5));
    }
  }
  for(const [id,name] of [[18,"prestidigitator"],[57,"legerdeman"]]){
    const {part,save}=pose(await sheet(5,id),56,59);
    part(196,180,56,59);
    const robe=(hue,sat)=>(r,g,b)=>g>b&&g>r*.54?tint([r,g,b],hue,sat):[r,g,b];
    save(name,id===18?robe(232,.05):robe(347,.8));
    if(id===18){
      save("lump-wizard",robe(37,.5));
      save("lump-mage",robe(94,.58));
      save("lump-shaman",robe(331,.54));
    }
  }
  {
    // Gargoyle's face, wings, hands and blade are all separate atlas pieces.
    const {part,save,ctx}=pose(await sheet(5,151),76,56);
    for(const flip of [false,true]){
      ctx.save();
      if(flip){ctx.translate(76,0);ctx.scale(-1,1);}
      part(3,179,27,18,3,5);
      part(4,75,9,9,22,18);
      part(4,75,9,9,18,22);
      part(19,89,10,13,17,26);
      part(4,123,7,10,28,38);
      ctx.restore();
    }
    part(36,27,17,26,30,18);
    part(3,28,25,15,26,18);
    part(0,0,15,24,31,0);
    ctx.translate(14,24);ctx.rotate(-.8);
    part(228,0,9,28,0,0);
    save("gargoyle");
    save("goregoyle",(r,g,b)=>b>r&&r>g?tint([r,g,b],20):b>r?tint([r,g,b],222,.43):[r,g,b]);
  }
}
async function build(){
  await families();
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
