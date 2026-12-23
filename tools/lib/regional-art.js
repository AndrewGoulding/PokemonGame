// Pixel tiles shared by the street plans and route painter. Coordinates in pixels.
// Only paint within existing footprints. Canopies go on the walk-behind sheet.
"use strict";
const { hash } = require("./orre-art");
const ink = [48,49,69], cream = [255,241,198], brass = [213,161,80];
const scale = (rgb, f) => rgb.map(v => Math.round(v*f));
const roofs = {
  Kalos: [[77,100,137],[131,73,95],[63,122,129]],
  Alola: [[207,88,66],[46,151,156],[228,143,57]],
  BW1: [[68,84,109],[104,74,77],[83,115,124]]
};

function windowPane(c,x,y,w,h) {
  c.box(x-1,y-1,w+2,h+2,[119,175,196],ink);
  c.rect(x,y,w,3,[67,99,139]);
  c.line(x,y+h-3,x+w-2,y+1,[205,240,240],2);
  c.rect(x+(w>>1),y,1,h,cream);
  c.rect(x-2,y+h+1,w+4,2,cream);
}

function house(c,name,x,y,w,h,door) {
  const region = Object.keys(roofs).find(k=>name.startsWith(k));
  const seaside = region==="Alola", loft = region==="BW1";
  const roof = roofs[region][Math.floor(hash(x,y,name.length)*3)];
  const wall = loft ? [181,112,88] : seaside ? [249,210,145] : [230,206,177];
  const bottom=y+h, eave=y+Math.floor(h*0.36), mid=x+door*16+8;
  c.box(x+2,eave,w-4,bottom-eave,wall,ink);
  for(let j=eave+4;j<bottom-2;j+=5) {
    c.rect(x+3,j,w-6,1,scale(wall,.87));
    if(!seaside) for(let i=x+5+(j%2)*6;i<x+w-4;i+=12)c.rect(i,j-4,1,4,scale(wall,.9));
  }
  c.rect(x+3,eave,w-6,6,scale(wall,.68));
  c.rect(x+w-8,eave,w===64?5:4,bottom-eave-1,scale(wall,.8));
  c.rect(x+3,bottom-5,w-6,4,scale(wall,.64));
  // Hipped roof with a raised ridge and offset courses of slate.
  const inset=loft?2:seaside?16:10;
  for(let j=y+4;j<=eave;j++){
    const d=Math.round(inset*(eave-j)/(eave-y-4));
    c.rect(x+d,j,w-2*d,1,ink);
    c.rect(x+d+1,j,w-2*d-2,1,scale(roof,j%5===0?.72:j%5===1?1.2:1));
    for(let i=x+d+4+((j/5|0)%2)*4;i<x+w-d-1;i+=9)c.p(i,j,scale(roof,.77));
  }
  c.rect(x+inset,y+4,w-2*inset,2,scale(roof,1.5));
  c.rect(x,eave,w,4,ink); c.rect(x+1,eave+1,w-2,2,cream);
  for(let i=x+12;i<x+w-6;i+=20){
    if(!seaside && !loft) {
      c.poly([[i-8,eave-12],[i,eave-21],[i+8,eave-12]],ink);
      windowPane(c,i-4,eave-13,8,9);
    }
    if(h>=80) windowPane(c,i-4,eave+8,8,12);
    if(Math.abs(i-mid)<15)continue;
    windowPane(c,i-5,bottom-23,10,13);
    c.box(i-7,bottom-9,14,5,brass,ink);
    for(let k=-5;k<=5;k+=3){
      c.ellipse(i+k,bottom-10,3,2,[60,120,77]);
      c.rect(i+k,bottom-12,2,2,k%2?[255,129,134]:cream);
    }
  }
  if(h>=80){
    c.rect(x+3,bottom-30,w-6,4,ink);
    c.rect(x+3,bottom-29,w-6,2,cream);
    for(let i=x+6;i<x+w-5;i+=4)c.rect(i,bottom-35,1,6,ink);
    c.rect(x+4,bottom-35,w-8,1,ink);
  }
  c.box(mid-9,bottom-24,18,24,scale(roof,.6),ink);
  windowPane(c,mid-5,bottom-21,10,10);
  c.rect(mid+4,bottom-6,2,2,brass);
  for(let i=-12;i<12;i+=4){
    const col=i%8?cream:roof;
    c.rect(mid+i,bottom-27,4,6,col);
    c.ellipse(mid+i+1,bottom-21,2,2,scale(col,.82));
  }
}

// Preserve the generator's crop and tint rules for special buildings.
function facade(A,c,name,stamp,x,y,opts) {
  const [,,,w,h,d]=A.STAMPS[stamp];
  if (/^(Kalos|BW1|Alola)/.test(name) && /^(gable|peak|logHouse|flat)$/.test(stamp)
      && (!opts.rows || opts.rows.length===h)) {
    house(c,name,x*16,y*16,w*16,h*16,d);
  } else A.draw(c,stamp,x,y,opts);
}

function palm(p,x,y) {
  p.block(x,y,1,1);
  p.paint(y+1,(c,top)=>{
    const X=x*16+8,Y=y*16+14, lean=hash(x,y)<.5?-1:1;
    c.ellipse(X,Y,8,3,[22,58,46,95]);
    for(let i=0;i<29;i++){
      const u=X+Math.round(lean*5*Math.sin(i/18)), t=i<14?c:top;
      t.rect(u-3,Y-i,6,1,[86,62,52]);
      t.rect(u-2,Y-i,3,1,i%5?[197,142,77]:[130,85,50]);
    }
    const a=X+lean*5,b=Y-28;
    for(const [dx,dy] of [[-13,-7],[12,-8],[-20,3],[20,3],[-15,12],[13,13],[-3,15]]){
      for(let j=1;j<=17;j++){
        const f=j/17,u=a+dx*f,v=b+dy*f-7*Math.sin(f*Math.PI);
        const r=Math.ceil(3.5*Math.sin(f*Math.PI));
        top.ellipse(u,v,r,r+(j%3?2:1),[23,84,68]);
        top.ellipse(u,v-1,r-1,r,j%3?[42,153,99]:[83,181,84]);
        top.p(u,v-2,[187,221,92]);
      }
    }
    for(let i=-1;i<=1;i++)top.ellipse(a+i*4,b+3+(i&1)*3,2,3,[158,94,39]);
  });
}

function crystal(c,x,y,h,col) {
  const r=Math.max(3,Math.round(h*.23));
  c.poly([[x-r,y-3],[x-r,y-h*.63],[x,y-h],[x+r,y-h*.7],[x+r,y-4],[x,y]],scale(col,.56));
  c.poly([[x-r+1,y-4],[x-r+1,y-h*.63],[x+1,y-h+2],[x+2,y-2]],scale(col,1.24));
  c.poly([[x+1,y-h+2],[x+r-1,y-h*.7],[x+2,y-3]],col);
  c.line(x-r+1,y-h*.63,x,y-h+2,[248,255,255]);
  c.line(x-r+1,y-h*.63,x+1,y-h*.51,[231,255,255]);
}

function wildTerrain(c,name,W,H,shown,kind,road,grass,solid,seed) {
  const zero=/^Paldea(AreaZero|Underdepths)/.test(name);
  const ice=/Frost|Snow|Route17$/.test(name);
  const island=name.startsWith("Alola");
  const city=name.startsWith("BW1");
  if(!zero && !island && !city && !/^Kalos|^Galar(Ballimere|Glimwood|Slumbering|Giant)/.test(name))return;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,X=x*16,Y=y*16,k=shown(i),n=hash(x,y,seed);
    if(zero){
      // Blue basalt terraces, mineral seams and luminous pools.
      if(solid[i] && /rock|caveVoid/i.test(k)){
        c.rect(X,Y,16,16,[43,46,87]);
        for(let u=0;u<16;u+=8){
          const q=hash(x*2+u/8,y,seed),d=2+Math.floor(q*5);
          c.rect(X+u,Y,7,16,[70+q*38,75+q*39,127+q*43]);
          c.rect(X+u,Y,7,d,[145,162,198]);
          c.rect(X+u,Y+d,2,16-d,[119,133,185]);
          c.rect(X+u,Y+d,7,1,[203,225,239]);
        }
        if(y+1<H && !solid[i+W]){
          c.rect(X,Y+12,16,4,[35,35,71]);
          c.rect(X,Y+12,16,1,[93,126,192]);
        }
        if(n>.86)crystal(c,X+8,Y+15,14,[111,222,250]);
      }else{
        c.rect(X,Y,16,16,kind[i]==="water"?[9,237,245,90]:road[i]?[157,129,223,120]:[48,66,157,83]);
        if(n>.45)c.ellipse(X+7,Y+9,Math.floor(n*8),3,[151,251,241,58]);
      }
    }
    if(kind[i]==="water"){
      if(island)c.rect(X,Y,16,16,[12,199,181,92]);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        if(x+dx<0||x+dx>=W||y+dy<0||y+dy>=H||kind[i+dx+dy*W]==="water")continue;
        for(let j=0;j<16;j++){
          const d=Math.round(2+1.5*Math.sin((j+X+Y)*.42+n));
          const u=X+(dx?dx>0?15:0:j),v=Y+(dy?dy>0?15:0:j);
          c.line(u,v,u-d*dx,v-d*dy,[142,232,218,112]);
          if((j+x+y)%6)c.p(u-d*dx,v-d*dy,[225,254,250,207]);
        }
      }
      continue;
    }
    if(city && k==="asphalt" && road[i]){
      if(!road[i-W])c.rect(X,Y+1,16,2,[247,203,111]);
      if(!road[i+W])c.rect(X,Y+13,16,2,[247,203,111]);
      if(!road[i-1])c.rect(X+1,Y,2,16,[243,233,199]);
      if(!road[i+1])c.rect(X+13,Y,2,16,[243,233,199]);
    }
    if(solid[i]||grass[i]||zero)continue;
    if(road[i] && /dirt|gravel|sand/.test(k)){
      for(let j=0;j<4;j++)c.ellipse(X+hash(x,j,y)*14,Y+hash(y,j,x)*14,2,1,[119,84,60,55]);
    }
    if(!road[i] && /^(grass|meadow|lawn|sand|beach|snow)$/.test(k)){
      const sand=/sand|beach/.test(k);
      const edge=road[i-1]||road[i+1]||road[i-W]||road[i+W];
      if(n < (edge ? .28 : .77))continue;
      for(let j=0;j<4;j++){
        const a=X+3+Math.floor(hash(x,j,y)*10),b=Y+4+Math.floor(hash(y,j,x)*9);
        if(sand||ice||k==="snow"){
          c.ellipse(a,b,2,1,[107,100,94,71]);c.rect(a-1,b-1,2,1,[255,255,247]);continue;
        }
        c.ellipse(a,b,3,1,[40,90,59,85]);
        c.line(a-2,b-3,a,b,[55,123,65]);c.line(a+2,b-2,a,b,[97,159,63]);
        if(n>.84){
          c.ellipse(a,b-3,2,2,island?[238,75,62]:seed%2?[166,134,233]:[245,146,178]);
          c.p(a,b-4,cream);c.p(a,b-3,brass);
        }
      }
    }
  }
}


// Boulevard kerbs, drainage channels, brass rosettes and clipped rose standards.
function boulevard(c,m) {
  if(!m.name.startsWith("Kalos"))return;
  for(let y=1;y<m.H-1;y++)for(let x=1;x<m.W-1;x++){
    const X=x*16,Y=y*16,k=m.at(x,y);
    if(!["ornate","road","paving","brick","deck"].includes(k))continue;
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const other=m.at(x+a,y+b);
      if(other===k || other==="ornate")continue;
      const u=X+(a>0?13:0),v=Y+(b>0?13:0);
      c.rect(u,v,a?3:16,b?3:16,[110,86,83]);
      c.rect(u,v,a?2:15,b?2:15,[238,212,173]);
    }
    if(k==="ornate" && x%4===0 && y%4===0){
      c.ellipse(X+8,Y+8,7,7,[124,87,72],1);
      for(const [a,b] of [[0,5],[5,0],[0,-5],[-5,0]])c.line(X+8,Y+8,X+8+a,Y+8+b,cream,2);
      c.ellipse(X+8,Y+8,2,2,brass);
    }
  }
}
function standard(c,top,x,y) {
  const X=x*16+8,Y=y*16+8;
  c.ellipse(X,Y+5,8,3,[56,42,53,80]);
  c.box(X-5,Y-2,11,9,[170,89,63],ink);
  c.rect(X-6,Y-2,13,3,[237,179,114]);
  c.rect(X-1,Y-9,3,9,[99,64,41]);
  const t=top||c;
  t.ellipse(X,Y-11,8,8,[25,77,60]);
  t.ellipse(X-1,Y-13,7,6,[57,139,80]);
  for(let j=0;j<16;j++){
    const u=X-5+hash(j,x,y)*10,v=Y-17+hash(y,j,x)*10;
    t.ellipse(u,v,2,2,j%4?[128,182,79]:[215,57,93]);
    if(!(j%4))t.p(u,v-1,cream);
  }
}

function roomTrim(c,name,W,H,tileAt,floor,solid,seed) {
  if(!/^(Kalos|BW1|Alola)/.test(name))return;
  if(!/House|Home|Cafe|Boutique|Shop|Hotel|Lodge|Museum|Library|School|Station|Office|Restaurant|Lab|Inn|Villa|Manor|Apartment/.test(name))return;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x,X=x*16,Y=y*16;
    if(tileAt[i]==="wall" && floor[i+W]){
      c.rect(X,Y+11,16,2,brass);
      if(x%3===1){
        c.box(X+1,Y,14,11,brass,ink);
        c.rect(X+3,Y+2,10,7,[123,194,219]);
        c.ellipse(X+9,Y+4,2,2,cream);
        c.poly([[X+3,Y+9],[X+6,Y+4],[X+13,Y+9]],[54,107,96]);
      }
    }
    if(!floor[i]||solid[i])continue;
    if(solid[i-W])c.rect(X,Y,16,4,[50,29,42,46]);
    if(solid[i-1])c.rect(X,Y,3,16,[50,29,42,36]);
    if(x%4===seed%4 && y%4===2){
      const thread=[255,217,137,116];
      for(const a of [-1,1])for(const b of [-1,1])c.line(X+8+a*4,Y+8,X+8,Y+8+b*4,thread);
    }
  }
}

// Deciduous crowns share the 2 by 3 footprint of the route trees. The upper
// row belongs to the canopy layer, so actors can pass behind the foliage.
function tree(c, top, name, x, y) {
  const X=x*16+16,Y=y*16+46;
  const coastal=name.startsWith("BW1");
  const hue=coastal ? [70,153,115] : [104,164,71];
  const season=hash(x,y,name.length);
  c.ellipse(X,Y-3,14,4,[23,54,52,77]);
  c.box(X-4,Y-21,9,21,[138,88,61],[67,58,57]);
  c.rect(X-2,Y-14,2,13,[196,135,70]);
  for(const [dx,dy,r] of [[-6,18,9],[6,18,9],[0,16,11],[-5,26,9],[5,26,9],[0,33,10]]){
    const a=X+dx,b=Y-dy;
    // Paint each crown row directly to the matching output surface.
    for(let j=-r;j<=r;j++){
      const row=b+j,t=row<y*16+16?top:c;
      const u=Math.round(Math.sqrt(r*r-j*j));
      t.rect(a-u,row,2*u+1,1,scale(hue,j>r-2?.44:j>r-5?.68:1-j*.025));
      t.p(a-u,row,scale(hue,.6));t.p(a+u,row,scale(hue,.45));
      if(j%3===0 && u>=4){
        const off=Math.floor((2*u-5)*hash(j+dx,dy,x));
        t.rect(a-u+off+1,row,3,1,scale(hue,1.32));
        t.rect(a-u+off+2,row+1,3,1,scale(hue,.76));
      }
    }
  }
  if(!coastal && season>.49)for(let j=0;j<10;j++){
    const a=X-9+hash(x,j,y)*18,b=Y-34+hash(y,j,x)*15;
    const t=b<y*16+16?top:c;
    t.ellipse(a,b,2,2,[249,175,187]);
    t.p(a,b-1,cream);t.p(a,b,brass);
  }
}
module.exports = { facade, palm, crystal, wildTerrain, boulevard, standard, roomTrim, tree };
