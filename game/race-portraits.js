// Race art shared by the creator, overworld and battle renderer.
window.RacePortraits=(()=>{
  "use strict";
  // Neck, waistband, shorts hem and shoes, then release point in cell 3.
  const throws={
    human:[[25,40,48,55,49,23],[25,38,45,55,48,23]],
    hylian:[[26,40,49,57,50,31],[26,38,44,58,49,27]],
    kokiri:[[31,44,51,58,48,36],[29,41,46,58,49,31]],
    android:[[24,40,47,56,52,19],[24,39,45,56,49,20]],
    arcosian:[[25,39,46,56,55,20],[25,39,46,56,54,21]],
    dragonNamekian:[[24,39,46,56,52,21],[24,38,44,56,51,19]],
    namekian:[[24,39,46,56,53,20],[24,38,44,56,49,21]],
    gerudo:[[24,39,47,56,52,21],[24,38,44,56,49,23]],
    goomba:[[42,48,50,54,40,23],[42,48,50,54,40,23]],
    kai:[[30,42,48,56,50,34],[30,42,48,56,50,29]],
    koopa:[[27,45,48,56,53,33],[27,42,47,56,51,27]],
    majin:[[25,40,47,56,51,22],[25,39,45,56,49,24]],
    pianta:[[32,46,51,56,53,34],[32,45,50,56,50,32]],
    saiyan:[[26,40,47,56,51,24],[26,40,46,56,50,25]],
    sheikah:[[26,40,47,56,51,23],[26,39,45,56,50,24]],
    toad:[[38,47,51,56,48,39],[38,47,51,56,50,37]],
    zora:[[25,40,47,56,52,21],[25,39,45,56,52,24]]
  };
  // Grounded and leaning poses need different hat, backpack and skirt anchors.
  const hyrulePoses={
    "hylian-female":[[31,31,26,38,44,58],[31,32,26,38,43,57],[31,29,26,38,43,56],
      [31,29,26,38,43,56],[31,31,26,38,44,58]],
    "hylian-male":[[31,30,26,40,49,57],[34,33,26,40,49,57],[33,29,25,38,49,56],
      [34,29,25,38,49,56],[31,30,26,40,49,57]],
    "kokiri-female":[[32,32,29,41,46,58],[32,33,29,40,45,57],[32,30,30,40,45,56],
      [32,30,30,40,45,56],[32,32,29,41,46,58]],
    "kokiri-male":[[31,31,31,44,51,58],[34,33,31,44,51,57],[33,30,31,42,50,56],
      [34,29,31,42,50,56],[31,31,31,44,51,58]]
  };
  const profile=p=>throws[p.race||"human"]?.[{male:0,female:1}[p.body]];
  const release=p=>profile(p)?.slice(4);
  // Keep the belt at the text box edge in every pose. The full-body sheets
  // need roughly double magnification to match Red and Leaf's upper bodies.
  function battleLayout(p,tag,raid=false){
    const [,belt,,,x,y]=profile(p);
    return trainerFrame(raid?120:tag?32:70,belt+1,x,y,tag&&!raid?1.5:2);
  }
  function trainerFrame(center,crop,x,y,scale=2){
    const size=64*scale, left=center-size/2, top=112-crop*scale;
    return {left,top,size,crop,origin:[(left+x*scale)/2.4,(top+y*scale)/1.12]};
  }
  const images=new Map(),pending=[];
  const sources=Object.keys(REALM_RACES).flatMap(r=>[r,r+"-male",r+"-female"]);
  if(typeof Image!=="undefined")for(const race of sources){
    for(const [view,folder] of [[64,"portraits_64x64"],[96,"portraits_64x96"],["field","directions"],["throw","throws"]]){
      if(race.includes("-")&&view!=="throw")continue;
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
  function playerStrip(frame,p,hair,skin,coat,clothing){
    const race=p.race||"human",female=p.body==="female",d=frame.data;
    const [neck,belt,hem,shoe]=profile(p);
    // Most throws lean forward in cells 3 and 4. Goomba jumps instead.
    const key=race+"-"+p.body;
    const custom=race==="human"?humanPoses[p.body]:hyrulePoses[key];
    const poses=custom||Array.from({length:5},(_,f)=>{
      const lean=f===2||f===3;
      if(race==="goomba"){
        const offset=[0,3,-6,-2,0][f];
        return [34,34,neck+offset,belt+offset,hem+offset,shoe+offset];
      }
      const cx=race==="pianta"?33:race==="koopa"?31:30;
      return [cx+(lean?4:0),cx+(lean?1:0),neck+(lean?1:0),belt,hem,shoe];
    });
    const fabric=new Uint8Array(64*320);
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const pixel=i/4,x=pixel%64,y=Math.floor(pixel/64)%64,f=Math.floor(pixel/4096);
      const [head,cx,collar,waist,end,foot]=poses[f];
      const r=d[i],g=d[i+1],b=d[i+2],l=(r+2*g+b)/4;
      const dx=Math.abs(x-head),torso=Math.abs(x-cx)<=(race==="pianta"?12:10);
      const neutral=Math.max(r,g,b)-Math.min(r,g,b)<26;
      const warm=r>g+16&&g>b+4;
      // Preserve the red dome and white button in either wind-up direction.
      if(race==="goomba"&&f<2&&y<(female?[30,34]:[30,33])[f])continue;
      if(f<2&&dx>=8&&y<waist&&
          (r>g+45&&Math.abs(g-b)<(hyrulePoses[key]?30:21)||neutral&&l>150&&(!torso||race==="goomba")))continue;
      let crest=false,body=false,cloth=neutral;
      const crown=y<collar&&dx<=10;
      switch(race){
        case "kokiri":
          crest=y<=collar&&g>r+6&&g>b+4;
          body=warm;break;
        case "human":case "android":case "sheikah":case "saiyan":case "hylian":case "gerudo":
          if(race==="gerudo")crest=y<collar+5&&r>g+34&&b>=g-12&&dx<15;
          else if(race==="hylian"){
            // Gold hair falls over the left shoulder. Preserve peach ears and fingers.
            crest=y<waist&&x>=head-15&&x<head+8&&r>b+34&&g-b>28&&g-b>1.1*(r-g);
          }
          else if(race==="human"&&female)crest=y<collar+4&&dx<=9&&warm&&r<203&&g<145;
          else crest=crown&&!warm;
          body=warm;break;
        case "dragonNamekian":case "namekian":
          body=g>r+6&&g>b+6||warm;crest=crown&&body&&l<115;break;
        case "zora":
          body=b>r+10&&g>r+5;crest=crown&&body&&g-r>28;break;
        case "kai":
          body=b>g+9&&r>g+6;crest=crown&&!body;break;
        case "majin":
          body=r>g+18&&b>g+6;crest=crown&&body&&y<collar-7;break;
        case "arcosian":
          crest=crown&&b>g+18&&r>g+6;
          body=!crest&&(crown||!torso||y>=end&&y<foot)&&l>75;break;
        case "pianta":
          crest=g>r+9&&g>b;body=female?r>g+24&&b>g+8:b>r+16&&g>r+6;break;
        case "toad":
          crest=crown&&r>g+36;body=warm;break;
        case "koopa":
          body=warm;crest=crown&&body&&y<collar-6;
          cloth=cloth||torso&&y>=collar&&y<waist&&g>r&&g>b;break;
        case "goomba":
          crest=female?warm&&g>134:crown&&y<collar-6;
          body=warm;cloth=torso&&y>=collar||y>=foot;break;
      }
      if(crest){
        if(hair)shade(d,i,hair,l,midtones[race][0]);
        continue;
      }
      if(body&&skin)shade(d,i,skin,l,midtones[race][1],true);
      if(y>=foot&&cloth)fabric[pixel]=3;
      else if(y>=waist&&(cloth||body&&(y>=end||race==="koopa")))fabric[pixel]=2;
      else if(y>=collar&&y<waist&&torso&&cloth){
        fabric[pixel]=1;
        if(coat)shade(d,i,coat,l,202);
      }
    }
    if(clothing&&window.KalosFashionArt)
      KalosFashionArt.paint(d,64,320,clothing,"back",skin,race,0,{poses,fabric});
  }
  // Body-specific styling in the portrait's native 64x96 coordinates.
  // Keep these layers separate from the supplied five-pose battle strips.
  const styles={
    human:["bob",[99,66,52]],android:["bob",[188,195,214]],
    hylian:["long",[228,164,75]],gerudo:["tail",[195,48,61]],
    sheikah:["tail",[213,210,233]],saiyan:["spikes",[58,48,72]],
    kai:["tail",[245,236,214]],kokiri:["bob",[69,154,83]],
    goomba:["tail",[251,192,64]],majin:["curl",[244,130,170]],
    toad:["braids",[226,73,137]],zora:["fins",[76,179,202]],
    arcosian:["crown",[150,101,203]],koopa:["tuft",[255,213,75]],
    pianta:["flower",[237,123,157]],namekian:["circlet",[255,205,88]],
    dragonNamekian:["circlet",[119,211,251]]
  };
  function femalePose(g,race,height,dir,hair,skin){
    const [left,right,eye,chin]=faces[race],side=dir===2,back=dir===1;
    const [style,base]=styles[race],color=hair||base;
    const [profileX,profileY]=profiles[race];
    const ink="#38273f",gold="#ffce60",light="#fff3c7";
    const shade=(to,f)=>"rgb("+color.map((v,i)=>Math.round(v+(to[i]-v)*f))+")";
    const dark=shade([29,19,47],.6),mid=shade([37,23,58],.26);
    const fill=shade(color,0),shine=shade([255,249,231],.38);
    const frame=g.getImageData(0,0,64,height),d=frame.data;
    // Use the same vertical mapping as the dye masks for both portrait sizes.
    const offset=height===96?0:race==="goomba"?21:race==="pianta"?11:0;
    const scale=height/(96-offset);
    const recolor=race==="pianta"?!skin:!hair&&["toad","human","android","hylian","kokiri"].includes(race);
    for(let row=0;row<height;row++){
      const y=row/scale+offset;
      if(recolor){
        for(let x=0;x<64;x++){
          const i=4*(row*64+x),r=d[i],v=d[i+1],b=d[i+2];
          if(!d[i+3]||y>chin&&race!=="pianta"||Math.max(r,v,b)<52)continue;
          const cap=race==="toad"&&y<36&&v>r+12;
          const palm=race==="pianta"&&y>29&&b>r+18&&v>r+13;
          const locks=race==="android"&&b>r+10||race==="human"&&b>v&&r>v&&y<eye+3||
            (race==="hylian"||race==="kokiri")&&r>v+17&&v>b+9&&(y<eye-5||v<105&&Math.abs(x-32)>11);
          if(cap||palm||locks){
            const lum=(r+2*v+b)/4,ref=cap?125:palm?165:midtones[race][0];
            for(let j=0;j<3;j++)d[i+j]=base[j]*Math.min(1,lum/ref)+Math.max(0,lum-ref)*.95;
          }
        }
      }
      // Taper the coat toward the waistband.
      if(y>chin&&y<75&&race!=="goomba"&&race!=="pianta"){
        const inset=Math.round(3*Math.max(0,1-Math.abs(y-56)/18));
        if(!inset)continue;
        const line=d.slice(row*256,row*256+256);
        for(let x=0;x<64;x++){
          const src=Math.round(32+(x-32)*32/(32-inset));
          const i=row*256+x*4;
          if(src<0||src>=64)d.fill(0,i,i+4);
          else d.set(line.subarray(src*4,src*4+4),i);
        }
      }
    }
    g.putImageData(frame,0,0);
    // Quantize edges once so the small trainer portrait stays crisp.
    const box=(x,y,w,h,c)=>{
      const top=Math.round((y-offset)*scale);
      g.fillStyle=c;g.fillRect(x,top,w,Math.max(1,Math.round((y+h-offset)*scale)-top));
    };
    function jewel(x,y,c){
      box(x-1,y-3,3,7,ink);box(x-3,y-1,7,3,ink);
      box(x-2,y-2,5,5,gold);box(x-1,y-1,3,3,c);box(x-1,y-2,2,2,light);
    }
    function lock(x,y,length,width,drift){
      for(let j=0;j<length;j++){
        const t=j/length,r=Math.max(1,Math.round(width*Math.min(.6+t*2,1,(1-t)*3)));
        const a=x+Math.round(drift*Math.sin(t*2.9))-r;
        // Non-overlapping bands also work behind the head in destination-over.
        for(let k=0;k<=2*r;k++){
          const edge=k===0||k===2*r||j===0;
          const highlight=(k===2||k===r&&r>5)&&t<.58&&t>.1;
          box(a+k,y+j,1,1,edge?dark:highlight?shine:k>r+1?mid:fill);
        }
      }
    }
    const band=style==="circlet";
    if(style==="bob"||style==="long"){
      const len=style==="long"?38:23;
      if(!side)lock(18,eye-10,len,4,-2);
      lock(side?39:45,eye-10,len,side?7:4,3);
      if(back)lock(31,eye-13,len+4,12,0);
    }
    if(["tail","spikes","curl","tuft"].includes(style)){
      const x=back?32:side?39:race==="goomba"?47:46;
      const y=race==="goomba"?32:race==="gerudo"?12:eye-15;
      g.globalCompositeOperation=back||race==="goomba"?"source-over":"destination-over";
      lock(x,y,style==="tuft"?18:style==="spikes"?24:37,7,back?-4:side?5:8);
      if(style==="spikes")lock(x,y+2,14,5,back?9:12);
      g.globalCompositeOperation="source-over";
      jewel(x,y+1,"#d63c61");
    }
    if(style==="braids"||style==="fins"){
      for(const x of side?[41]:[17,46]){
        lock(x,eye-4,24,4,x<32?-3:3);
        jewel(x,eye+14,gold);
      }
    }
    if(style==="flower"){
      const x=side?33:41;
      for(const [dx,dy] of [[0,-5],[5,0],[-5,0],[3,4],[-3,4]]){
        box(x+dx-3,25+dy,7,5,"#a53265");box(x+dx-2,24+dy,5,5,"#ff7596");
      }
      jewel(x,27,gold);
    }
    if(band||style==="crown"){
      const x=side?profileX+3:race==="arcosian"?25:32;
      for(let dx=-11;dx<=11;dx++){
        const y=eye-8-Math.floor(Math.abs(dx)/3);
        box(x+dx,y,1,3,dark);box(x+dx,y+1,1,1,band?gold:shine);
      }
      jewel(x,eye-8,band?fill:"#972ccd");
    }
    if(race==="pianta"&&!back){
      const x=side?16:32;
      box(x-7,47,14,3,"rgb("+(skin||base)+")");box(x-2,48,4,1,ink);
    }
    if(!back){
      for(const [x,y,s] of side?[[profileX,profileY,-1]]:[[left,eye,-1],[right,eye,1]]){
        box(x+(s<0?-3:0),y-2,4,1,ink);
        box(x+(s<0?-4:2),y-3,3,1,ink);
        box(x+(s<0?-4:3),y-4,1,1,ink);
      }
      if(!["goomba","koopa","pianta","toad","zora"].includes(race)){
        const x=side?34:right+7;
        box(x-1,eye+4,3,5,ink);box(x-2,eye+5,5,3,ink);
        box(x-1,eye+5,3,3,gold);box(x-1,eye+5,2,1,light);
      }
    }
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
    const fitted=battle&&profile(p)&&images.has(race+"-"+p.body+"throw");
    const source=fitted?race+"-"+p.body:race;
    const img=images.get(source+(battle?"throw":dir?"field":height));
    if(!img)return null;
    const key=JSON.stringify([source,p.body,height,dir,a,field&&!!a.clothing]);
    if(cache.has(key))return cache.get(key);
    const c=canvas(64,height),g=c.getContext("2d");
    const offset=dir===2?64:0;
    g.drawImage(img,-offset,0);
    if(fitted){
      const frame=g.getImageData(0,0,64,height);
      playerStrip(frame,p,hair,skin,coat,a.clothing);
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
    if(!battle&&p.body==="female")femalePose(g,race,height,dir,hair,skin);
    if(!fitted&&!field&&a.clothing&&window.KalosFashionArt){
      const frame=g.getImageData(0,0,64,height);
      KalosFashionArt.paint(frame.data,64,height,a.clothing,battle?"back":dir===1?"rider":"front",skin,race);
      g.putImageData(frame,0,0);
    }
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,c);
    return c;
  }
  // Front head crop (left, top, width) in the 64x96 portrait.
  const crops={
    human:[11,5,42],android:[11,5,42],hylian:[10,5,44],
    kokiri:[8,5,48],zora:[8,5,48],gerudo:[9,5,44],
    sheikah:[10,5,44],saiyan:[6,5,52],kai:[9,5,46],
    namekian:[8,5,48],dragonNamekian:[6,5,52],majin:[10,5,44],
    arcosian:[4,5,45],pianta:[8,14,48],toad:[4,5,56],
    koopa:[3,5,57],goomba:[3,24,58]
  };
  function fieldPose(p,dir,step,running,canvas,draw){
    const src=portrait(p,96,canvas,true,dir);
    if(!src)return null;
    const c=canvas(16,24),g=c.getContext("2d");
    const race=p.race||"human",[left,right,eye,chin]=faces[race];
    const [x,y,w]=crops[race];
    const top=race==="goomba"?5:["kokiri","toad"].includes(race)?2:1;
    const neck=race==="goomba"?18:14;
    g.imageSmoothingQuality="high";
    const side=dir===2;
    const [profileX,profileY,backX,backW,sideX,sideW]=profiles[race];
    const crop=side?sideX:dir===1?backX:x;
    // Keep the trailing lock in frame for ponytails and narrow profiles.
    const extra=p.body==="female"&&!dir&&["tail","curl","spikes","tuft"].includes(styles[race][0])?4:0;
    const span=side?sideW:dir===1?backW:Math.min(64-x,w+extra);
    g.drawImage(src,crop,y,span,chin-y,0,top,16,neck-top);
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
    return draw(p,dir,step,0,running,c);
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
    const top=Math.max(0,crops[race][1]-4);
    function pose(dir){
      const src=portrait(p,96,make,false,dir);
      if(!src)return CharacterArt.figure(p,dir);
      const c=make(64,hem-top);
      c.getContext("2d").drawImage(src,0,-top);
      return c;
    }
    function make(w,h){
      const c=document.createElement("canvas");
      c.width=w;c.height=h;return c;
    }
    return {width,height,face:pose(0),back:pose(1),side:pose(2),
      chin:(faces[race][3]-top)/(hem-top),color:REALM_RACES[race].color};
  }
  return {release,battleLayout,trainerFrame,ready:Promise.all(pending),portrait,fieldPose,rider};
})();
