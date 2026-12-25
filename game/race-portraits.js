// Race art shared by the creator, overworld and battle renderer.
window.RacePortraits=(()=>{
  "use strict";
  const images=new Map(),pending=[];
  if(typeof Image!=="undefined")for(const race of [...Object.keys(REALM_RACES),"human-male","human-female"]){
    for(const [view,folder] of [[64,"portraits_64x64"],[96,"portraits_64x96"],["field","directions"],["throw","throws"]]){
      if(race.startsWith("human-")&&view!=="throw")continue;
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
    android:[25,38,30,41],arcosian:[19,29,29,40],dragonNamekian:[25,38,28,40],
    gerudo:[25,37,30,41],goomba:[25,38,47,69],human:[25,37,30,41],
    hylian:[26,37,31,42],kai:[25,37,30,41],kokiri:[25,38,33,45],
    koopa:[19,32,24,46],majin:[26,38,32,43],namekian:[25,38,28,40],
    pianta:[26,38,40,53],saiyan:[23,32,32,43],sheikah:[25,37,28,40],
    toad:[26,38,41,53],zora:[20,31,30,41]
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
  // Typical midtone luminance of the original crest and skin. A dark lock
  // and a pale lock need different exposure to reach the same chosen colour.
  const midtones={
    human:[86,212],android:[142,200],hylian:[150,220],kokiri:[100,195],
    saiyan:[65,160],gerudo:[90,137],sheikah:[216,207],kai:[230,176],
    namekian:[104,160],dragonNamekian:[104,160],arcosian:[221,221],
    majin:[180,180],toad:[127,188],pianta:[103,177],koopa:[89,202],
    goomba:[65,143],zora:[117,196]
  };
  // Select by the source material as well as position. In particular the
  // Kokiri cap, Toad spots, Zora fins and Koopa shell share rows with hair.
  function material(race,x,y,eye,chin,r,g,b,l,back){
    const head=y<=chin,outer=Math.abs(x-32)>11;
    const warm=r>g+9&&g>b+4;
    switch(race){
      case "human": case "saiyan": case "android": case "sheikah":
        if(head&&y<eye+6&&!warm&&(b>=g||race==="android"&&b>r))return "hair";
        if(warm&&(head||y<46||outer&&y>59&&y<74))return "skin";
        break;
      case "hylian": case "kokiri":
        if(!warm||race==="kokiri"&&y<eye-6&&g-b>50&&g>130)break;
        if(head&&(y<eye-6||y<eye+8&&l<151&&(back||Math.abs(x-32)>11&&race==="hylian"||y<eye-2)))return "hair";
        if(l>129&&(head||outer&&y<71||race==="hylian"&&y>77&&y<85))return "skin";
        break;
      case "gerudo":
        if(r>g+17&&b>=g-6&&(head||x>42&&y<56))return "hair";
        if(warm&&y<73&&(head||outer||y<47))return "skin";
        break;
      case "kai":
        if(head&&y<eye+2&&r>=b&&l>105)return "hair";
        if(b>g+12&&r>g+9&&y<71)return "skin";
        break;
      case "namekian": case "dragonNamekian":
        // The antennae and brow ridges are the darker greens on the head.
        if(g>r&&g>b)return head&&y>11&&y<eye-3&&l<119&&Math.abs(x-32)<14?"hair":"skin";
        break;
      case "majin":
        if(r>g+24&&b>g+8&&r>b+6)return y<18?"hair":"skin";
        break;
      case "arcosian":
        if(b>g+4&&l>96&&Math.abs(r-g)<32&&(head||outer||x>39&&y>54))
          return y<25&&Math.abs(x-29)<12&&y+Math.abs(x-29)*.8<26?"hair":"skin";
        break;
      case "pianta":
        if(g>r&&g>b&&y<28)return "hair";
        if(b>r+20&&g>r+13)return "skin";
        break;
      case "toad":
        if(g>r+8&&b>r&&y<42)return "hair";
        if(warm&&b<g-12&&y>34&&y<75&&l>115&&(head||outer))return "skin";
        break;
      case "koopa":
        if(b>r&&g>r&&y<34)return "hair";
        if(warm&&g-b>31&&g>94&&y<85&&(head||outer||y>75||y<51)&&(r-g<85||head))return "skin";
        break;
      case "goomba":
        if(head&&y<eye-2&&b>=g-5&&r>g)return "hair";
        if(head&&warm)return "skin";
        break;
      case "zora":
        if(b>g+17&&b>r+24&&(head||y<60&&x>43||y>=70&&x>40))return "hair";
        if(g>r+10&&g>=b-17)return "skin";
        break;
    }
    if(y>chin&&y<70)return "coat";
  }
  // Preserve local contrast, including on near-black hair and white crests.
  // Shadows lean plum, highlights warm ivory. Keep a little source detail
  // at the darkest contours instead of lifting them to the chosen colour.
  function shade(d,i,color,light,mid,skin=false){
    // Light dyes need deeper shadows and dark dyes need a wider shine band.
    const brightness=(color[0]+2*color[1]+color[2])/1020;
    mid+=(brightness-.5)*(skin?18:34);
    const bright=light>mid;
    const amount=bright?Math.min(1,(light-mid)/Math.max(skin?100:58,(255-mid)*.75)):
      1-Math.pow(light/mid,skin?1.6:2);
    const edge=bright?[255,251,239]:[32,22,45];
    const weight=Math.min(1,Math.max(0,(light-30)/33));
    for(let j=0;j<3;j++){
      const base=color[j]*.91+[128,101,117][j]*.09;
      const target=base+(edge[j]-base)*amount;
      d[i+j]+=(target-d[i+j])*weight;
    }
  }
  // [head centre, shirt centre, collar, waistband, end of shorts, shoe line].
  // Hand and head positions move independently during the wind-up.
  const humanPoses={
    male:[[28,29,25,39,48,55],[30,31,25,40,47,55],[29,27,25,40,48,54],
      [30,28,26,40,48,54],[29,29,26,40,48,55]],
    female:[[28,29,25,38,44,55],[31,31,25,38,44,55],[29,28,25,38,45,54],
      [30,28,26,38,45,54],[29,29,26,38,45,55]]
  };
  function humanStrip(frame,body,hair,skin,coat,clothing){
    const poses=humanPoses[body],female=body==="female",d=frame.data;
    // Classify the untinted pixels once. A dyed sleeve and an exposed arm
    // can have the same colour after the salon and wardrobe are applied.
    const fabric=new Uint8Array(d.length/4);
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const pixel=i/4,x=pixel%64,y=Math.floor(pixel/64)%64,f=Math.floor(pixel/4096);
      const [head,cx,neck,belt,hem,shoe]=poses[f];
      const r=d[i],g=d[i+1],b=d[i+2],l=(r+2*g+b)/4;
      // Protect the ball without masking the fingers wrapped around it.
      if(f===0&&x>=39&&x<=41&&y<=27)continue;
      if(f===1&&(female?x>=42&&x<=44&&y<=20:x>=40&&x<=42&&y<=18))continue;
      const warm=r-g>17;
      const inHair=y<neck+(female?4:0)&&x<=head+6&&x>=head-(female?10:6)
        && (female?warm&&r<203&&g<145:l<118&&!warm);
      if(inHair){
        if(hair)shade(d,i,hair,l,female?117:77);
        continue;
      }
      if(y<neck&&Math.abs(x-head)<8&&!warm)continue;
      if(y>=shoe&&!warm){
        fabric[pixel]=3;
      }else if(y>=belt&&(!warm||y>=hem)){
        fabric[pixel]=2;
      }else if(y>=neck&&y<belt&&!warm&&Math.abs(x-cx)<=10){
        fabric[pixel]=1;
        if(coat)shade(d,i,coat,l,202);
      }
      if(warm&&skin)shade(d,i,skin,l,196,true);
    }
    if(clothing&&window.KalosFashionArt)
      KalosFashionArt.paint(d,64,320,clothing,"back",skin,"human",0,{poses,fabric});
  }
  const cache=new Map();
  function portrait(p,height,canvas,field=false,dir=0){
    const race=p.race||"human",a=CharacterStyle.appearance(p);
    const hair=CharacterStyle.HAIR[a.hair]?.rgb||window.KalosActivities?.hair?.[a.hair]?.rgb;
    const skin=CharacterStyle.SKIN[a.skin]?.rgb||window.KalosActivities?.skin?.[a.skin]?.rgb;
    const eyes=CharacterStyle.EYES[a.eyes]?.rgb;
    const coat=window.KalosActivities?.outfits?.[a.outfit]?.rgb;
    const tint=hair||skin||eyes||coat;
    const battle=height===320;
    const human=battle&&race==="human"&&humanPoses[p.body];
    const source=human?"human-"+p.body:race;
    const img=images.get(source+(battle?"throw":dir?"field":height));
    if(!img)return null;
    const key=JSON.stringify([source,height,dir,a,field&&!!a.clothing]);
    if(cache.has(key))return cache.get(key);
    const c=canvas(64,height),g=c.getContext("2d");
    const offset=dir===2?64:0;
    g.drawImage(img,-offset,0);
    if(human){
      const frame=g.getImageData(0,0,64,height);
      humanStrip(frame,p.body,hair,skin,coat,a.clothing);
      g.putImageData(frame,0,0);
    }else if(tint){
      const frame=g.getImageData(0,0,64,height),d=frame.data;
      const [left,right,eye,chin]=faces[race];
      const [profileX,profileY]=profiles[race];
      const [hairMid,skinMid]=midtones[race];
      const back=battle||dir===1;
      for(let i=0;i<d.length;i+=4){
        if(!d[i+3])continue;
        const x=(i/4)%64,row=Math.floor(i/256);
        // Map each native image into the 96px portrait's coordinate space.
        const y=battle?(row%64)*1.5:height===96?row:
          race==="goomba"?21+row*75/64:race==="pianta"?11+row*85/64:row*1.5;
        const r=d[i],green=d[i+1],b=d[i+2];
        const l=.28*r+.56*green+.16*b;
        if(battle&&r>155&&green<80&&b<80&&y<55)continue;
        const dx=dir===2?Math.abs(x-profileX):Math.min(Math.abs(x-left),Math.abs(x-right));
        const dy=y-(dir===2?profileY:eye);
        if(!back&&dx<=2&&dy>=-2&&dy<=2&&l<135){
          // Retain the dark upper lid, pupil and the original catchlight.
          if(eyes){
            const strength=(dy<-.5 ? .30 : .78)*(dx>1 ? .42 : 1);
            for(let j=0;j<3;j++)d[i+j]+=(eyes[j]*(.45+l/195)-d[i+j])*strength;
          }
          continue;
        }
        const nearEye=!back&&dx<5&&Math.abs(dy)<4;
        const white=l>204&&Math.max(r,green,b)-Math.min(r,green,b)<32;
        if(l<30||Math.min(r,green,b)>242)continue;
        if(nearEye&&(race==="goomba"?l>164:race!=="arcosian"&&white))continue;
        // Keep the outer ink dark, with a hint of the new colour.
        const alpha=i+3;
        const outline=l<145&&(!d[alpha-4]||!d[alpha+4]||!d[alpha-256]||!d[alpha+256]);
        const part=material(race,x,y,eye,chin,r,green,b,l,back);
        const color=part==="hair"?hair:part==="skin"?skin:part==="coat"?coat:null;
        if(!color)continue;
        if(outline){
          for(let j=0;j<3;j++)d[i+j]=l*.36+color[j]*.18+[13,8,21][j];
        }else{
          const mid=part==="hair"?hairMid:part==="skin"?skinMid:115;
          shade(d,i,color,l,mid,part==="skin");
        }
      }
      g.putImageData(frame,0,0);
    }
    if(!human&&!field&&a.clothing&&window.KalosFashionArt){
      const frame=g.getImageData(0,0,64,height);
      KalosFashionArt.paint(frame.data,64,height,a.clothing,battle?"back":dir===1?"rider":"front",skin,race);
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
  // Width and height seated above the chassis, then the last visible row
  // of the original 96px pose. Leave the feet behind the engine.
  const seats={
    human:[28,31,67],hylian:[30,32,67],kokiri:[32,28,68],zora:[34,34,68],
    gerudo:[31,34,67],sheikah:[30,31,67],majin:[30,32,66],saiyan:[32,34,68],
    namekian:[33,33,69],dragonNamekian:[34,34,73],android:[30,31,66],
    arcosian:[34,33,69],kai:[32,31,67],toad:[34,26,73],pianta:[38,34,79],
    goomba:[36,24,83],koopa:[32,32,75]
  };
  function rider(p){
    const race=p.race||"human",[width,height,hem]=seats[race];
    function pose(dir){
      const src=portrait(p,96,make,false,dir);
      if(!src)return CharacterArt.figure(p,dir);
      const top=Math.max(0,crops[race][1]-4),c=make(64,hem-top);
      c.getContext("2d").drawImage(src,0,-top);
      return c;
    }
    function make(w,h){
      const c=document.createElement("canvas");
      c.width=w;c.height=h;return c;
    }
    return {width,height,face:pose(0),back:pose(1),color:REALM_RACES[race].color};
  }
  return {ready:Promise.all(pending),portrait,fieldPose,rider};
})();
