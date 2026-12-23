// Race art shared by the creator, overworld and battle renderer.
window.RacePortraits=(()=>{
  "use strict";
  const images=new Map(),pending=[];
  if(typeof Image!=="undefined")for(const race of Object.keys(REALM_RACES)){
    for(const [view,folder] of [[64,"portraits_64x64"],[96,"portraits_64x96"],["field","directions"],["throw","throws"]]){
      const path="assets/characters/"+folder+"/"+race+".png";
      const image=new Image();
      image.src=window.CHARACTER_SOURCES?.[path]||path;
      pending.push(image.decode().then(()=>images.set(race+view,image),()=>{
        console.warn("Using drawn fallback for "+path);
      }));
    }
  }
  // Eye centres on the 64x96 art and the bottom of the face. The shorter
  // Goomba and Pianta have extra transparent space above the head.
  const faces={
    android:[25,38,30,41],arcosian:[21,35,29,40],dragonNamekian:[25,38,28,40],
    gerudo:[25,37,30,41],goomba:[25,38,47,69],human:[25,37,30,41],
    hylian:[26,37,31,42],kai:[25,37,30,41],kokiri:[25,38,33,45],
    koopa:[19,32,24,46],majin:[26,38,32,43],namekian:[25,38,28,40],
    pianta:[26,38,40,53],saiyan:[26,38,32,43],sheikah:[25,37,28,40],
    toad:[26,38,41,53],zora:[21,33,30,41]
  };
  // Eye position in the left profile, then the horizontal crop of each
  // head (left and width for back, then profile). Tails shift some centres.
  const profiles={
    android:[26,30,12,40,12,42],arcosian:[15,29,7,38,3,38],
    dragonNamekian:[24,28,9,46,9,44],gerudo:[18,30,15,34,7,44],
    goomba:[21,47,4,56,5,54],human:[23,29,11,42,11,42],
    hylian:[24,31,10,44,10,46],kai:[23,30,9,46,11,44],
    kokiri:[19,33,6,52,4,56],koopa:[15,24,10,44,2,58],
    majin:[24,32,14,36,13,38],namekian:[23,28,8,46,10,44],
    pianta:[22,40,11,42,9,44],saiyan:[22,32,14,44,6,44],
    sheikah:[23,28,9,46,10,44],toad:[20,41,3,58,4,56],
    zora:[15,30,4,46,3,48]
  };
  const cache=new Map();
  function portrait(p,height,canvas,field=false,dir=0){
    const race=p.race||"human",a=CharacterStyle.appearance(p);
    const hair=CharacterStyle.HAIR[a.hair]?.rgb||window.KalosActivities?.hair?.[a.hair]?.rgb;
    const skin=CharacterStyle.SKIN[a.skin]?.rgb||window.KalosActivities?.skin?.[a.skin]?.rgb;
    const eyes=CharacterStyle.EYES[a.eyes]?.rgb;
    const coat=window.KalosActivities?.outfits?.[a.outfit]?.rgb;
    const tint=hair||skin||eyes||coat;
    const battle=height===320;
    const img=images.get(race+(battle?"throw":dir?"field":tint?96:height));
    if(!img)return null;
    const key=JSON.stringify([race,height,dir,a,field&&!!a.clothing]);
    if(cache.has(key))return cache.get(key);
    const c=canvas(64,height),g=c.getContext("2d");
    const offset=dir===2?64:0;
    if(!tint)g.drawImage(img,-offset,0);
    else{
      const src=canvas(64,battle?320:96),ctx=src.getContext("2d");
      ctx.drawImage(img,-offset,0);
      const frame=ctx.getImageData(0,0,64,src.height),d=frame.data;
      const [left,right,eye,chin]=faces[race];
      const [profileX,profileY]=profiles[race];
      for(let i=0;i<d.length;i+=4){
        if(!d[i+3])continue;
        const x=(i/4)%64,row=Math.floor(i/256);
        const y=battle?(row%64)*1.5:row;
        const r=d[i],green=d[i+1],b=d[i+2];
        const value=Math.max(r,green,b);
        // Keep the ball and the white highlights on the throw sheets intact.
        if(battle&&((r>155&&green<80&&b<80&&y<55)||Math.min(r,green,b)>240))continue;
        const iris=dir===2?Math.abs(x-profileX)<=2&&Math.abs(y-profileY)<=2:
          !battle&&!dir&&Math.min(Math.abs(x-left),Math.abs(x-right))<=2&&Math.abs(y-eye)<=2;
        const warm=r>green*1.1&&green>b*1.05;
        const flesh=race==="majin"?r>green*1.2&&b>green*1.1:
          race==="kai"?b>r&&r>green*1.12:
          race==="zora"||race==="pianta"?green>r*1.15&&green>b*.8:
          race==="arcosian"?b>=r&&green>r*.8:
          (race==="namekian"||race==="dragonNamekian")?green>r&&green>b:warm;
        const face=y<=chin&&y>=eye-7&&(dir===2?x<=profileX+6:!battle&&!dir&&x>=left-8&&x<=right+8);
        const hands=y>chin&&y<71&&Math.abs(x-32)>12;
        let color,shade;
        if(iris&&value<145){color=eyes;shade=.6+value/230;}
        else if(value>68){
          if(flesh&&(face||hands||race==="goomba"&&y<=chin)){
            color=skin;shade=value/218;
          }else if(y<=((battle||dir===1)?chin:eye-3)||(y<=chin&&race==="gerudo"&&r>b)){
            color=hair;shade=.45+value/260;
          }else if(y>chin&&y<70){
            color=coat;shade=.3+value/240;
          }
        }
        if(color)for(let j=0;j<3;j++)d[i+j]=color[j]*shade;
      }
      ctx.putImageData(frame,0,0);
      if(height===96||battle)g.drawImage(src,0,0);
      else if(race==="goomba")g.drawImage(src,0,21,64,75,5,0,54,64);
      else if(race==="pianta")g.drawImage(src,0,11,64,85,8,0,48,64);
      else g.drawImage(src,10,0,44,96);
    }
    if(!field&&a.clothing&&window.KalosFashionArt){
      const frame=g.getImageData(0,0,64,height);
      KalosFashionArt.paint(frame.data,64,height,a.clothing,battle?"back":"front",skin);
      g.putImageData(frame,0,0);
    }
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,c);
    return c;
  }
  // Crop around each head and give it the same share of the 16x24 frame
  // as the back and side poses. The last two numbers fit the shoulders.
  const crops={
    human:[11,5,42,12,40],android:[11,5,42,12,40],hylian:[10,5,44,11,42],
    kokiri:[8,5,48,10,44],zora:[8,5,48,9,46],gerudo:[9,5,44,11,42],
    sheikah:[10,5,44,11,42],saiyan:[6,5,52,10,44],kai:[9,5,46,11,42],
    namekian:[8,5,48,11,42],dragonNamekian:[6,5,52,7,50],majin:[10,5,44,11,42],
    arcosian:[4,5,45,3,57],pianta:[8,14,48,3,58],toad:[4,5,56,10,44],
    koopa:[3,5,57,3,58],goomba:[3,24,58,9,46]
  };
  function fieldPose(p,dir,step,running,canvas,draw){
    const src=portrait(p,96,canvas,true,dir);
    if(!src)return null;
    const c=canvas(16,24),g=c.getContext("2d");
    const race=p.race||"human",[left,right,eye,chin]=faces[race];
    const [x,y,w,bx,bw]=crops[race];
    const top=race==="goomba"?5:["kokiri","toad"].includes(race)?2:1;
    const neck=race==="goomba"?18:15;
    g.imageSmoothingQuality="high";
    const side=dir===2;
    const wide=["arcosian","zora","saiyan","gerudo","koopa","goomba","pianta"].includes(race);
    const [profileX,profileY,backX,backW,sideX,sideW]=profiles[race];
    const crop=side?sideX:dir===1?backX:x;
    const span=side?sideW:dir===1?backW:w;
    g.drawImage(src,crop,y,span,chin-y,0,top,16,neck-top);
    const bodyX=dir&&wide?2:side?12:bx;
    g.drawImage(src,bodyX,chin,dir?64-2*bodyX:bw,94-chin,1,neck,14,24-neck);
    // Restore hard pixel edges and dark contours after downsampling.
    const frame=g.getImageData(0,0,16,24),d=frame.data;
    for(let i=0;i<d.length;i+=4){
      const alpha=d[i+3];
      d[i+3]=alpha<96?0:255;
      for(let j=0;j<3;j++)d[i+j]=alpha<190?[38,28,53][j]:(d[i+j]-115)*1.27+115;
    }
    g.putImageData(frame,0,0);
    // A two-pixel iris stays legible at field scale.
    const iris=CharacterStyle.EYES[CharacterStyle.appearance(p).eyes]?.rgb||[44,30,46];
    const row=Math.floor(top+((side?profileY:eye)-y)*(neck-top)/(chin-y));
    for(const centre of side?[profileX]:dir===1?[]:[left,right]){
      const column=Math.floor((centre-crop)*16/span);
      g.fillStyle="#fff7e6";g.fillRect(column+(side||centre===left?1:-1),row,1,2);
      g.fillStyle="#241e32";g.fillRect(column,row-1,1,1);
      g.fillStyle="rgb("+iris.join(",")+")";g.fillRect(column,row,1,2);
    }
    // Reuse the directional sheet's animated boots and body-specific hem.
    const pose=draw(p,dir,step,0,running),ctx=pose.getContext("2d");
    const hem=side&&step?18:p.body==="female"?19:20;
    ctx.imageSmoothingEnabled=false;
    ctx.clearRect(0,0,16,hem);
    ctx.drawImage(c,0,0,16,hem,0,step?-1:0,16,hem+(step?1:0));
    return pose;
  }
  return {ready:Promise.all(pending),portrait,fieldPose};
})();
