// DQ1 world layout traced in the coordinate space of the supplied 650px atlas.
// Run with Node and @napi-rs/canvas 0.1.100. Source textures are from the supplied DQIV DS archive.
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../assets/alefgard/');
const tiles=163,N=tiles*16,unit=N/650;
const canvas=createCanvas(N,N),g=canvas.getContext('2d');
let seed=45271;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const grid=Float32Array.from({length:65536},()=>rand()*2-1);
function noise(x,y,s){
  x/=s;y/=s;
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=(i+j*256)&65535;
  return (grid[k]*(1-a)+grid[(k+1)&65535]*a)*(1-b)+(grid[(k+256)&65535]*(1-a)+grid[(k+257)&65535]*a)*b;
}
// Shoreline outlines, including tidal channels and lake islands.
const land=[
'27 52 42 46 77 42 97 56 121 62 161 44 180 48 194 66 220 76 248 50 282 42 305 45 321 61 315 80 302 92 316 101 302 114 334 134 342 161 367 180 360 189 357 180 340 191 353 202 375 210 386 224 368 242 348 229 329 226 291 246 265 245 260 265 236 270 227 283 224 302 230 331 218 344 205 345 213 361 223 366 190 385 210 393 237 375 259 380 230 402 218 407 249 422 264 448 246 459 210 464 165 452 152 438 137 421 107 406 84 396 64 371 40 357 33 320 50 282 33 250 44 218 40 203 51 190 70 187 84 208 110 192 131 186 152 172 177 167 145 147 115 162 88 200 66 181 32 167 42 132 60 115 34 89',
'350 127 358 107 351 82 379 62 396 45 422 32 448 39 424 62 429 84 464 132 453 148 501 130 482 158 458 163 495 177 469 196 480 224 459 235 399 259 358 248 375 235 394 227 421 203 396 188 351 165',
'460 77 482 55 516 42 542 49 568 42 593 55 610 80 608 99 614 110 588 128 620 142 627 163 616 180 599 192 626 216 618 234 591 241 563 260 535 255 512 243 486 241 481 228 511 197 496 189 513 169 493 137 501 128 478 119',
'369 285 420 280 469 267 508 277 536 280 572 295 601 272 619 273 632 293 625 326 610 345 625 375 615 407 602 427 622 444 609 485 593 515 559 534 543 513 532 480 514 448 496 432 470 424 452 384 465 374 410 349 392 304',
'244 280 270 272 297 277 312 269 327 282 348 282 337 303 346 320 331 365 302 381 277 377 245 351 251 330 242 315',
'31 441 60 412 87 398 147 434 162 453 208 466 185 489 154 510 188 526 228 528 206 544 227 559 251 561 244 593 216 615 176 630 146 619 99 631 71 624 47 588 56 579 32 559 43 525 90 504 41 493 32 477 48 465',
'151 613 195 574 237 539 253 510 277 497 224 504 206 514 188 507 220 484 265 470 314 461 294 451 292 438 330 412 362 394 411 381 428 395 442 423 461 423 483 468 473 486 458 495 486 530 481 546 496 566 474 603 449 624 419 614 382 630 352 626 328 611 311 613 276 589 284 560 318 551 361 564 381 580 426 581 456 539 436 500 412 489 400 514 338 523 355 547 392 567 426 559 437 533 415 500 415 484 379 479 337 500 296 509 274 558 236 578 206 615 166 626',
'338 524 401 505 418 484 452 503 463 541 452 566 410 576 377 561 353 546',
'510 504 526 492 550 534 608 551 613 565 577 603 560 628 541 611 517 571 525 554 507 529',
'187 512 230 502 277 510 243 527 221 517 207 519'
];
const lakes=[
'84 269 113 250 148 238 158 225 175 238 168 253 184 273 137 286 107 287',
'256 72 265 62 281 70 275 82 259 86',
'453 313 491 298 501 308 462 325',
'227 490 251 482 271 484 249 491',
'204 498 228 491 260 499 240 501',
'204 392 219 376 231 375 226 383',
'364 457 379 447 390 454 375 464'
];
const peaks=[
'57 80 78 66 113 78 140 111','120 192 161 176 193 184 164 202 130 191','247 199 282 190 306 196 327 222',
'64 311 106 291 166 281 198 314 158 297 116 306','128 342 179 327 202 347',
'359 78 373 94 383 120 416 131 443 162 475 151','398 80 426 89 446 120 461 128','405 76 421 63',
'345 194 367 194 381 215 400 225','468 72 493 54 520 49','539 91 555 106 568 89 565 104',
'538 149 554 137 580 129','514 225 552 242 570 255','401 301 417 342','483 312 509 301 555 312 526 332 569 319',
'514 364 551 357 577 371 590 399 573 415','536 419 562 458',
'262 285 312 280 290 319 279 295 298 344','250 314 260 350 295 373 324 349 335 302',
'35 439 66 413 98 403','107 466 151 450 192 462 174 484',
'67 553 122 559 154 591','165 613 207 581 243 553','252 532 298 496 363 473 405 478 446 498 463 547 445 575 394 578 368 565',
'303 443 349 412 381 402 410 413 421 441 396 428 366 429 335 458 377 467 414 459 456 478 470 469 447 431',
'382 396 420 391','542 567 558 596 580 571'
];
const deserts=[[178,106,20,16],[582,165,43,29],[579,341,19,17],[132,514,41,54],[106,588,55,44],[90,542,57,27],[401,296,34,18],[361,223,22,14],[302,312,47,31],[380,435,69,39],[302,496,34,25]];
const marsh=[[384,242,19,13],[550,253,12,10],[554,286,10,8],[289,350,20,14],[390,502,11,15],[371,613,28,15],[431,609,32,14],[523,525,10,12],[556,622,14,8]];
const hills=[[298,165,31,20],[270,214,35,12],[465,116,39,19],[557,208,35,19],[135,363,23,13],[109,445,28,30],[444,332,26,34],[255,62,14,12],[89,201,50,18],[228,422,19,23]];
const sites=[
["Galen's Grave",27,53,"cave"],["Erdrick's Hollow",177,109,"cave"],["Shrine of Rain",430,46,"shrine"],
["Wayfarer's Chapel",303,132,"shrine"],["Forgotten Ruins",386,151,"ruin"],["Kol",560,93,"town"],
["Roadside Inn",88,191,"inn"],["Western Isle",159,241,"cave"],["Tantegel",253,259,"castle"],
["Dragonlord's Castle",257,280,"fort"],["Quagmire Cave",549,257,"cave"],["Quagmire Cave · South",553,286,"cave"],
["Craggy Cave",177,310,"cave"],["Nameless Ruins",90,343,"ruin"],["Faerie Village",225,387,"town"],
["Weeping Isle",359,387,"shrine"],["Rimuldar",544,396,"town"],["Damdara",148,478,"ruin"],
["Cave of the Dwarves",571,501,"cave"],["Field of Flowers",60,560,"flowers"],["Citadel of the Medals",110,604,"castle"],
["Weirdwood",242,580,"cave"],["Wayfarer's Inn",304,566,"inn"],["Cantlin",391,546,"castle"],
["Shrine of the Spirit",439,614,"shrine"],["Sanctum",562,577,"shrine"]
];
const bridges=[[88,187,88,205],[300,95,300,116],[456,146,477,146],[556,528,556,544],[268,556,292,556],[475,227,491,227],[142,429,162,429],[550,396,568,396],[335,284,380,284]];
function line(c,str){
 const a=str.split(' ').map(Number);
 c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
}
function disk(c,x,y,r,h=r){c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()}
function mask(mountains){
 const c=createCanvas(N,N).getContext('2d');
 c.scale(unit,unit);c.lineJoin=c.lineCap='round';
 function fill(color,polys){c.fillStyle=color;for(const p of polys){line(c,p);c.fill()}}
 function stroke(color,p,w){c.strokeStyle=color;c.lineWidth=w;line(c,p);c.stroke()}
 fill('#fff',land);
 fill('#fff',['344 447 425 442 458 479 421 485 359 476','379 562 447 552 457 590 392 596','135 218 170 218 163 251 149 251']);
 fill('#000',lakes);
 c.fillStyle='#000';disk(c,544,395,20,17);
 c.fillStyle='#fff';disk(c,544,395,11,10);
 for(const [,x,y] of sites)disk(c,x,y,6);
 // Keep the straits open beneath the bridges.
 for(const p of ['66 185 83 200 96 197 120 167','279 103 315 109 342 111','471 249 484 231 484 215 494 202','146 416 156 438 180 455','221 277 256 268 283 260'])stroke('#000',p,6);
 if(mountains){
   for(const p of peaks)stroke('#f00',p,13);
   stroke('#fff','399 556 400 586',10);
   stroke('#fff','467 146 485 146',7);
   stroke('#fff','166 314 177 310',7);
 }
 return c.getImageData(0,0,N,N).data;
}
function makeTerrain(){
 const m=mask(true),type=new Uint8Array(N*N),dist=new Uint16Array(N*N);
 // Sample a second, unpainted outline so the ranges stop at the coast.
 const coast=mask(false);
 function inside(x,y,list){return list.some(([a,b,w,h])=>((x-a)/w)**2+((y-b)/h)**2<1)}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const i=y*N+x,u=x/unit,v=y/unit;
   const a=u+noise(x,y,30)*2.4+noise(x,y,8)*.8,b=v+noise(y,x,27)*2.4+noise(y,x,9)*.8;
   const k=4*(Math.round(a*unit)+N*Math.round(b*unit));
   if(a<0||b<0||a>=650||b>=650||k>=coast.length||coast[k]<128)continue;
   const f=noise(x,y,125)+.55*noise(y,x,48)+.3*noise(x,y,22);
   type[i]=m[k+1]<128?4:inside(a,b,marsh)?6:inside(a+5*f,b+4*noise(y,x,35),deserts)?3:inside(a+8*f,b+8*noise(x,y,40),hills)?5:f>-.13?2:1;
 }
 for(let i=0;i<type.length;i++)dist[i]=(!type[i]!==!type[i-1]||!type[i]!==!type[i-N])?0:500;
 for(let i=N+1;i<type.length;i++)dist[i]=Math.min(dist[i],dist[i-1]+3,dist[i-N]+3,dist[i-N-1]+4,dist[i-N+1]+4);
 for(let i=type.length-N-2;i>=0;i--)dist[i]=Math.min(dist[i],dist[i+1]+3,dist[i+N]+3,dist[i+N+1]+4,dist[i+N-1]+4);
 return {type,dist};
}
function surface(field,type,dist){
 const chip=createCanvas(256,336).getContext('2d');
 chip.drawImage(field,0,0);
 const src=chip.getImageData(0,0,256,336).data;
 const img=g.createImageData(N,N),pixels=img.data;
 const strips=[null,[48,16],[32,16],[112,32],[224,32],[112,32],[0,12]];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const i=x+N*y,t=type[i],d=dist[i]/3,w=4*i;
   const h=noise(x,y,120)*.15+noise(y,x,40)*.08+noise(x,y,7)*.05;
   let r,b,a;
   if(!t){
     const f=Math.exp(-d/34),v=Math.exp(-d/5),q=noise(x,y*3,13);
     const ripples=q>.62?27:q*6;
     const l=(1+h)*(1+.18*noise(x,y,300));
     r=13*l+16*f+75*v+ripples;
     a=65*l+119*f+58*v+ripples;
     b=116*l+83*f+37*v+ripples;
     if(d<2 || Math.abs(d-8+q*2)<.85){r+=79;a+=33;b+=30}
   }else{
     const [oy,ht]=strips[t],off=(Math.floor(y/ht)*47)%256;
     const warp=Math.floor(noise(x,y,19)*6);
     const k=4*((x+off+256+warp)%256+(oy+(y+ht+Math.floor(6*noise(y,x,26)))%ht)*256);
     r=src[k];a=src[k+1];b=src[k+2];
     if(t===1){r=r*1.13+55;a=a*.94+23;b=b*.71}
     if(t===2){r+=17;a*=.88;b*=.68}
     if(t===3){r=r*.31+162;a=a*.29+145;b=b*.29+82}
     if(t===4){r=r*.43+99;a=a*.39+88;b=b*.41+82}
     if(t===5){r=r*.47+86;a=a*.49+67;b=b*.39+51}
     if(t===6){r=r*.45+49;a=a*.52+34;b=b*.40+44}
     const light=1+h+(t===1?.085:0);
     r*=light;a*=light;b*=light;
     if(d<5){
       const edge=d<1.5?[83,69,49]:d<3?[167,115,66]:[245,217,145];
       r=.24*r+.76*edge[0];a=.24*a+.76*edge[1];b=.24*b+.76*edge[2];
     }
   }
   pixels[w]=r;pixels[w+1]=a;pixels[w+2]=b;pixels[w+3]=255;
 }
 g.putImageData(img,0,0);
}
function cut(src,x,y,w,h,outline){
 const piece=createCanvas(w,h),c=piece.getContext('2d');
 line(c,outline);c.clip();c.drawImage(src,-x,-y);return piece;
}
function relief(field,type,dist){
 const mountains=[
   cut(field,0,144,32,32,'0 19 8 6 14 2 20 4 31 24 20 30 6 25'),
   cut(field,144,144,32,32,'1 16 10 4 15 1 21 5 32 20 23 29 11 31 2 26'),
   cut(field,176,304,32,32,'0 26 9 9 17 1 24 6 32 27 17 32')
 ];
 const trees=[cut(field,96,16,16,16,'0 11 2 5 6 2 12 2 16 9 14 15 5 16'),cut(field,32,48,16,16,'0 9 3 3 9 0 15 5 15 11 11 15 4 15')];
 for(let y=10;y<N;y+=9)for(let x=10;x<N;x+=10){
   const u=x+Math.floor(rand()*8),v=y+Math.floor(rand()*7),i=u+N*v;
   if(type[i]===4 && dist[i]>25 && rand()<.25){
     const size=35+Math.floor(rand()*21);
     g.globalAlpha=.91;g.drawImage(mountains[Math.floor(rand()*3)],u-size/2,v-size*.72,size,size);g.globalAlpha=1;
   }else if(type[i]===2 && dist[i]>29 && rand()<.73){
     const size=15+Math.floor(rand()*9);
     g.globalAlpha=.59;g.drawImage(trees[Math.floor(rand()*2)],u-size/2,v-size*.75,size,size);g.globalAlpha=1;
   }
 }
}
function landmarks([castle,chapel,village,tower]){
 const keep=cut(castle,70,0,98,99,'0 48 16 28 27 32 38 5 48 0 59 18 77 21 97 37 94 62 82 65 78 97 31 93 5 75');
 const house=cut(village,65,49,51,50,'0 28 16 3 27 0 50 13 39 39 21 49 2 42');
 const church=cut(chapel,62,12,58,79,'1 52 11 28 24 33 43 0 55 32 54 62 30 78 7 69');
 const stone=cut(tower,81,0,52,85,'0 55 8 33 25 11 46 0 52 21 46 77 25 81 3 71');
 g.save();g.scale(unit,unit);
 for(const [name,x,y,t] of sites){
   g.fillStyle='#35251669';disk(g,x,y,6,2.5);
   const put=(pic,w,h,dx=0,dy=0)=>g.drawImage(pic,x+dx-w/2,y+dy-h+1,w,h);
   if(t==='town'){put(house,8,8,0,-3);put(house,7,7,-4);put(house,7,7,4,1)}
   if(t==='castle')put(keep,17,16);
   if(t==='shrine')put(church,10,13);
   if(t==='inn')put(house,10,10);
   if(t==='ruin'){put(stone,7,8,2,-1);put(stone,5,4,-3)}
   if(t==='fort'){
     g.filter='brightness(60%) hue-rotate(235deg)';put(stone,9,15,-5);put(stone,9,15,5);put(keep,15,14);g.filter='none';
   }
   if(t==='cave'){
     for(const [c,w,h] of [['#473426',5,4.8],['#cfb085',4.5,4.3],['#775b4d',3.8,3.6],['#191521',3,3]]){
       g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,Math.PI,2*Math.PI);g.fill();
     }
     g.fillStyle='#ddbc83';g.fillRect(x-3,y,6,1);
   }
   if(t==='flowers')for(let i=0;i<75;i++){
     g.fillStyle=['#ff5586','#ffffe2','#fff75a'][i%3];disk(g,x+rand()*13-6,y+rand()*10-5,.55);
   }
 }
 g.restore();
}
function buildGrid(type){
 const snap=a=>Math.floor(a*unit/16);
 const locations=sites.map(([name,x,y,kind])=>({name,x:snap(x),y:snap(y),kind}));
 const rows=Array.from({length:tiles},(_,y)=>Array.from({length:tiles},(_,x)=>type[(y*16+8)*N+x*16+8]));
 for(const {x,y} of locations)rows[y][x]=1;
 for(const [x1,y1,x2,y2] of bridges){
   const vertical=x1===x2;
   for(let x=snap(x1);x<=snap(x2);x++)for(let y=snap(y1);y<=snap(y2);y++){
     rows[y][x]=7;
     g.save();g.translate(x*16+8,y*16+8);if(vertical)g.rotate(Math.PI/2);
     g.fillStyle='#472b20';g.fillRect(-8,-8,16,16);
     for(let i=-8;i<8;i+=4){
       g.fillStyle='#bf7547';g.fillRect(i,-6,3,12);
       g.fillStyle='#efbc7d';g.fillRect(i,-6,1,12);
     }
     g.fillStyle='#e5b977';g.fillRect(-8,-7,16,1);g.fillRect(-8,6,16,1);
     g.restore();
   }
 }
 const [a,b]=locations.filter(l=>l.name.startsWith('Quagmire'));
 const data={width:tiles,height:tiles,tileSize:16,terrain:['sea','grass','woods','sand','peaks','hills','marsh','bridge'],blocked:[0,4],locations,passages:[[a.name,b.name]],rows:rows.map(r=>r.join(''))};
 fs.writeFileSync(path.join(__dirname,'../data/alefgard-map.js'),
   '// Generated by tools/build-alefgard.js for the browser and headless game.\nwindow.ALEFGARD_MAP = '+JSON.stringify(data,null,2)+';\n');
 fs.writeFileSync(dir+'map.json',JSON.stringify(data,null,2)+'\n');
}
(async()=>{
 const [field,...buildings]=await Promise.all(['field',...['cd','mc','md','mq'].map(id=>'MAP_'+id+'_map1')].map(n=>loadImage(dir+n+'.png')));
 const {type,dist}=makeTerrain();
 surface(field,type,dist);
 relief(field,type,dist);
 buildGrid(type);
 landmarks(buildings);
 const border=createCanvas(32,32);
 border.getContext('2d').drawImage(canvas,0,0);
 fs.writeFileSync(dir+'Alefgard-border.png',border.toBuffer('image/png'));
 fs.writeFileSync(dir+'Alefgard.png',canvas.toBuffer('image/png'));
 if(process.argv[2])atlas(process.argv[2]);
})();

// The overlay stays separate from the world background at runtime.
function atlas(out){
 const labels=createCanvas(N,N),c=labels.getContext('2d');
 c.scale(unit,unit);
 c.font='bold 8px DejaVu Sans';c.textAlign='center';c.textBaseline='middle';
 for(const [name,x,y,t] of sites){
   if(name.endsWith('South'))continue;
   const width=c.measureText(name).width+9;
   const px=Math.max(width/2+2,Math.min(648-width/2,x+(t==='fort'?8:0)));
   const py=y+(t==='fort'?13:t==='castle'?-22:t==='shrine'?-19:t==='town'?-17:-13);
   c.fillStyle='#0b1c2ceb';c.strokeStyle='#ffdc95';c.lineWidth=.7;
   c.beginPath();c.roundRect(px-width/2,py-6.5,width,13,2);c.fill();c.stroke();
   c.fillStyle='#fff8d6';c.fillText(name,px,py+.4);
 }
 const page=fs.readFileSync(path.join(__dirname,'alefgard-viewer.html'),'utf8')
  .replace('__MAP__',fs.readFileSync(dir+'map.json','utf8'))
  .replace('__ART__','data:image/webp;base64,'+canvas.toBuffer('image/webp',92).toString('base64'))
  .replace('__LABELS__',labels.toDataURL('image/png'));
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'Alefgard.html'),page);
 g.drawImage(labels,0,0);
 fs.writeFileSync(path.join(out,'Alefgard-atlas.png'),canvas.toBuffer('image/png'));
}
