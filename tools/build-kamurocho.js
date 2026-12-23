// Run with Node, Playwright, Chromium and Noto Sans CJK JP installed.
// Draw at the overworld's native resolution. All coordinates below are pixels.
const fs=require("node:fs");
const {chromium}=require("playwright");
global.window=global;
global.WORLD_MAPS={RealmHub:{signs:[]}};
require("../data/kamurocho-venues");
require("../data/kamurocho");

async function paint({city,below,plan,dominoBase,hubBase}){
  const images={};
  let seed=1988;
  const rand=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
  function layer(w,h){
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    return c.getContext("2d");
  }
  let g=layer(1600,1712),top=layer(1600,1712);
  const save=(name,ctx=g)=>images[name]=ctx.canvas.toDataURL().split(",")[1];
  const ink="10132b",snow="fff5d2",gold="ffbd56",pink="ff4168",ice="5ff6fc";
  const X=x=>(x-72)*16;
  function box(x,y,w,h,c){
    g.fillStyle="#"+c;g.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function frame(x,y,w,h,c,d){
    box(x,y,w,h,c);box(x+1,y+1,w-2,h-2,d);
  }
  function dot(x,y,r,c){
    for(let j=-r;j<=r;j++){
      const a=Math.round(Math.sqrt(r*r-j*j));
      box(x-a,y+j,2*a+1,1,c);
    }
  }
  function glow(x,y,r,c){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,"#"+c+"60");grad.addColorStop(1,"#"+c+"00");
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function label(text,x,y,size,c,max=300){
    g.font='900 '+size+'px "Noto Sans CJK JP", sans-serif';
    g.textAlign="center";g.textBaseline="middle";g.fillStyle="#"+c;
    g.fillText(text,x,y,max);
  }
  function portal(x,y){
    for(const [r,c] of [[15,ink],[14,"575585"],[12,"9aabda"],[11,ink],[10,"1268ac"],[8,"19c5e8"],[5,"86faff"]]){
      dot(x,y-19,r,c);box(x-r,y-19,2*r+1,20,c);
    }
    for(let i=0;i<6;i++)box(x-8+rand(16),y-23+rand(20),1,3,snow);
    dot(x,y-32,3,ink);dot(x,y-32,2,ice);box(x-14,y,29,1,ice);
    glow(x,y-12,24,ice);
  }
  function water(x,y){
    box(x,y,16,16,"113049");
    for(let i=0;i<6;i++)box(x+rand(12),y+rand(16),rand(4)+1,1,i?"1d5364":"399794");
  }
  function walk(x,y,park){
    if(park){
      box(x,y,16,16,"20444a");
      for(let i=0;i<8;i++)box(x+rand(14),y+rand(16),2,1,i%2?"285552":"183640");
    }else{
      box(x,y,16,16,"292b46");
      for(let j=0;j<4;j++)for(let i=0;i<2;i++)
        box(x+i*8,y+j*4,7,3,["353850","3b3c56","32354d"][rand(3)]);
    }
  }
  function tree(x,y){
    box(x-4,y-16,9,21,ink);box(x-2,y-15,4,18,"805447");
    for(const [dx,dy] of [[0,-15],[-10,-21],[10,-21],[0,-30]]){
      dot(x+dx,y+dy,12,ink);dot(x+dx,y+dy-1,11,"14505a");
      dot(x+dx-1,y+dy-4,8,"217869");
      for(let i=0;i<16;i++)box(x+dx-7+rand(13),y+dy-11+rand(9),3,2,"46a77d");
    }
  }
  box(0,0,1600,1712,ink);
  // A low-contrast band of surrounding rooftops beyond the playable streets.
  for(let x=0;x<1600;x+=48)for(let y=0;y<1712;y+=64){
    frame(x,y,47,63,"222642","181b34");
    frame(x+6,y+6,24,24,"2c3150","20233b");
    for(let i=0;i<4;i++)box(x+8+i*10,y+48,6,9,rand(3)?"292d4c":"46344e");
  }
  for(let j=0;j<107;j++)for(let i=0;i<100;i++){
    const u=i+72,k=j*100+i,x=i*16,y=j*16;
    const park=u>=116&&j<=(u>=128?28:20);
    if(city.collision[k]&&!park)continue;
    if(park && city.collision[k] && !plan.trees.some(([a,b])=>a===u&&b===j) && !(u===127&&j===20))continue;
    const path=Math.abs(u-125)<=1||Math.abs(j-13)<=1||Math.abs(u-143)<=1||j===22;
    walk(x,y,park&&!path);
    if(park)continue;
    const avenue=j===68||j===102||j===36&&u<115;
    if(avenue){
      box(x,y,16,16,"252942");box(x+3,y+7,9,2,"aea69f");
      if([86,100,115,137,151].includes(u))
        for(let a=0;a<16;a+=4)box(x,y+a,16,2,"bdbbcc");
    }
    for(const d of [-1,1])if(city.collision[k+d]){
      const xx=x+(d<0?0:12);
      box(xx,y,4,16,"20213a");box(xx+1,y,2,15,"686780");
      if(j%5===0)for(let t=0;t<6;t++)box(xx,y+t*2,4,1,ink);
    }
    if(city.collision[k-100])box(x,y,16,4,"151832");
    if(city.collision[k+100])box(x,y+14,16,2,"686780");
    if(rand(15)===0)for(let t=0;t<5;t++)box(x+rand(10),y+rand(14),rand(7)+1,1,"62617a");
  }
  const titles=["","POCKET CIRCUIT","M STORE","吉田バッティング","","MAHARAJA","韓来","VINCENT","MACH BOWL","SEGA","赤牛丸","JCC","龍虎飯店","カラオケ ヒロイン","赤牛丸","ガンダーラ","EARTH ANGEL","SHELLAC","銀だこ","富士そば","杉田ビル","POPPO","SERENA","喫茶 アルプス","寿司 吟","寿薬局","SMILE BURGER","神社","SEGA","養老乃瀧","えびすや","麻雀 蘭","ドン・キホーテ","POPPO","天極軒","TEL TEL","リンガー","Le Marche","商店"];
  const colors=[["483451","bd2650",pink],["284866","17589e",ice],["533741","ae312a",gold],["343559","652da5","fc78ee"],["27444b","167463","7bffae"]];
  function blade(x,y,s,light,dark){
    const h=s.length*13+6;
    frame(x-9,y,19,h,ink,light);box(x-7,y+2,15,h-4,dark);
    [...s].forEach((a,i)=>label(a,x,y+8+i*13,12,snow));
    glow(x,y+h/2,24,light);
  }
  function facade(b){
    const x=X(b.x),y=b.y*16,w=(b.r-b.x+1)*16,h=(b.b-b.y+1)*16;
    const id=b.shops[0],title=titles[id]||["ホテル","居酒屋","喫茶店","小料理","スナック"][rand(5)];
    const style=([9,28,8,23].includes(id)?1:[22,13,10,14,18].includes(id)?0:[21,33,25].includes(id)?4:[5,11,35].includes(id)?3:(b.x+b.y)%5);
    const [wall,base,light]=colors[style],end=y+h,door=X(Math.floor((b.x+b.r)/2))+8;
    const roof=y+Math.max(3,Math.floor((h-51)*.4));
    frame(x,y,w,h,ink,wall);
    box(x+2,y+2,w-4,roof-y,"464863");
    box(x+2,y+1,w-4,2,"797d97");
    for(let a=x+6;a<x+w-24;a+=31)if(roof-y>=23){
      frame(a,y+6,22,15,"232643","626680");
      dot(a+8,y+13,6,"272943");dot(a+8,y+13,2,"535773");
      for(let j=0;j<4;j++)box(a+15,y+9+j*2,5,1,ink);
      box(a,y+21,23,3,"303450");
    }
    for(let t=roof;t<end-66;t+=21){
      box(x+1,t,w-2,2,"161a34");
      for(let a=x+6;a<=x+w-18;a+=14){
        const lit=rand(4)>1;
        frame(a,t+4,12,14,ink,lit?["ffae67","92bbe3","ff9078"][rand(3)]:"283055");
        box(a+1,t+5,10,3,lit?snow:"3d4871");box(a+5,t+5,1,12,wall);
        box(a,t+18,13,1,"7a7188");
      }
    }
    // Ground floor with backlit windows, mullions and recessed doors.
    box(x+2,end-28,w-4,27,ink);
    for(let a=x+5;a<x+w-12;a+=12){
      box(a,end-23,10,18,style===1?"7acbeb":"ffb86b");
      box(a,end-23,10,4,snow);box(a,end-13,10,2,wall);
      for(let t=0;t<3;t++)box(a+t*3,end-7-rand(3),2,5,base);
    }
    if(!b.side){
      frame(door-10,end-26,20,26,ink,"44425d");
      for(const a of [door-8,door+1]){
        frame(a,end-23,8,21,"9890a2","20213e");box(a+2,end-21,4,9,"46648b");
        box(a+3,end-10,2,2,gold);
      }
      box(door-10,end-2,20,2,"9691a0");
    }
    const sy=end-47;
    frame(x+1,sy,w-2,22,ink,light);box(x+3,sy+2,w-6,18,base);
    for(let a=x+5;a<x+w-4;a+=6){
      box(a,sy+1,2,1,snow);box(a,sy+20,2,1,snow);
      box(a-2,sy+22,5,3,a%4?base:light);
    }
    label(title,x+w/2,sy+10,15,snow,w-13);
    for(const dir of [0,1]){
      const edge=dir?x+w-10:x+9;
      if(h>90&&id!==3&&id!==1)blade(edge,end-89,id===22?"セレナ":id===23?"喫茶店":["酒場","焼肉","麻雀","寿司","酒処","珈琲","ホテル"][rand(7)],light,base);
      if(h>145&&id!==3&&id!==1)blade(edge,end-139,["カラオケ","ラーメン","クラブ","ゲーム"][rand(4)],ice,"234a84");
      if(style===2 || style===0){
        box(edge-3,end-25,7,19,ink);
        for(let i=0;i<6;i++)box(edge-5,end-23+i*3,11,2,i%2?"ff5945":"ff9760");
        glow(edge,end-16,18,gold);
      }
      for(let t=0;t<h-38;t+=29){
        const xx=edge+(dir?11:-11),yy=end-12-t;
        glow(xx,yy,30,light);
        for(let a=0;a<10;a++)box(xx+(dir?1:-8)+rand(6),yy+rand(16)-8,rand(5)+1,1,light+"55");
      }
    }
    if(id===3||id===1){
      const grass=id===3;
      frame(x+9,y+9,w-18,h-99,ink,grass?"24776c":"686580");
      for(let a=x+14;a<x+w-12;a+=22)box(a,y+10,1,h-101,snow);
      for(let a=y+12;a<end-93;a+=8)box(x+10,a,w-20,1,"ffffff24");
      if(!grass)for(let a=0;a<3;a++){
        g.strokeStyle=["#ff5353","#ffe572","#7cffff"][a];g.lineWidth=4;
        g.beginPath();g.roundRect(x+22+a*5,y+18+a*5,w-44-a*10,h-118-a*10,22);g.stroke();
      }
    }
    if(id===8){
      const cx=x+w/2;
      for(let i=0;i<3;i++){
        const px=cx+(i-1)*22,py=end-127+(i===1?12:0);
        dot(px,py,8,snow);box(px-5,py,11,25,snow);dot(px,py+26,12,snow);
        box(px-5,py+8,11,6,pink);
      }
      dot(cx-14,end-76,16,ink);dot(cx-14,end-76,14,"734fbb");
      for(const [a,b] of [[-5,-5],[1,-6],[-1,0]])dot(cx-14+a,end-76+b,2,ink);
    }
    if(id===9||id===28){
      const cx=x+w/2,cy=end-69;
      for(let i=0;i<8;i++)for(let j=0;j<8;j++)if(["00111100","01111110","11011011","11111111","10111101","10011001","01000010","10100101"][j][i]==="1")box(cx-12+i*3,cy-12+j*3,3,3,ice);
    }
  }
  for(const b of plan.blocks){
    facade(b);
    // Place the threshold on the same tile as the interaction, including side entrances.
    if(!b.side)continue;
    const north=b.side==="north",right=b.side==="right";
    const cx=north?X(b.door)+8:X(right?b.r:b.x)+8,cy=north?b.y*16+8:b.b*16-8;
    if(!north){
      // Recess the doorway in the corner. Mirror only the architecture,
      // keeping both doors upright and the runner on the approach tile.
      const trim=right?"ffcd79":"92faff", wood=right?"782040":"154576";
      const glass=right?"f08b69":"63badb", carpet=right?"c02c53":"21728e";
      g.save();g.translate(cx+(right?8:-8),cy+8);
      if(!right)g.scale(-1,1);
      frame(-21,-30,21,37,ink,wood);
      frame(-18,-25,16,29,trim,"23172f");
      frame(-16,-23,12,25,wood,"332244");
      box(-15,-22,10,13,glass);
      box(-15,-21,10,3,"fff4ce");
      for(let i=0;i<5;i++)box(-11+i,-15-i,2,1,snow);
      box(-11,-22,1,13,wood);box(-15,-16,10,1,wood);
      box(-7,-10,1,5,trim);box(-7,-10,1,1,snow);
      frame(-23,-31,24,7,ink,carpet);
      box(-22,-30,22,1,trim);
      for(let x=-21;x<0;x+=4)box(x,-27,2,2,"fff4c0");
      box(-19,3,19,2,"c68e80");box(-18,3,18,1,trim);
      frame(-2,-13,13,12,ink,carpet);
      for(const y of [-12,-3])box(-1,y,11,1,trim);
      for(let i=0;i<4;i++)box(2+i,-8-i,2,2+i*2,snow);
      g.restore();
      continue;
    }
    g.save();g.translate(cx,cy);g.rotate(Math.PI);
    frame(-9,-11,18,19,ink,"932747");frame(-7,-10,14,15,gold,"27172d");
    box(-5,-8,10,6,"843954");box(3,0,2,2,snow);
    box(-8,5,16,3,"e6b587");box(-6,8,12,6,"9b2345");
    for(let i=0;i<3;i++)box(i-2,9+i,5-i*2,1,snow);
    g.restore();
  }
  const streetSeed=seed;
  const lot=plan.lot,lx=X(lot.x),ly=lot.y*16,lw=16*(lot.r-lot.x+1),lh=16*(lot.b-lot.y+1);
  box(lx,ly,lw,lh,"826957");
  for(let i=0;i<350;i++)box(lx+rand(lw-4),ly+rand(lh-2),1+rand(4),1,rand(2)?"58474a":"ae9172");
  for(let i=0;i<6;i++){
    frame(lx,ly+i*14,5,13,"382f3f","594654");
    for(let j=0;j<2;j++)frame(lx+i*16,ly+j*(lh-5),16,5,"433443","74616a");
  }
  for(let i=0;i<8;i++){
    const x=lx+rand(24),y=ly+rand(16)+52;
    frame(x,y,9,5,"3d3441","a5967f");box(x+1,y+1,7,1,"e3c59d");
  }
  frame(lx-16,ly+28,21,18,ink,"c9aa82");label("空地",lx-6,ly+36,9,ink,19);
  for(const y of [ly+6,ly+lh-19]){
    frame(lx+lw-5,y,5,14,ink,"91818a");box(lx+lw-4,y+3,3,4,gold);
  }
  seed=streetSeed;
  for(const [a,b] of plan.benches){
    const x=X(a),y=b*16;
    box(x,y,32,15,ink);
    for(let i=0;i<3;i++)box(x+2,y+i*4,28,3,i===2?"99655a":"d38d66");
    for(const dx of [3,26])box(x+dx,y-2,3,16,"38445c");
    box(x+1,y-22,2,24,ink);frame(x-3,y-30,10,12,ink,gold);
    box(x-1,y-28,6,8,snow);glow(x+2,y-24,35,gold);
  }
  // Shrine on the lane below Taihei Boulevard.
  const shrine=X(128)-8;
  frame(shrine,1216,64,64,ink,"24404a");
  for(const dx of [5,53])box(shrine+dx,1222,6,55,"ec493b");
  for(let j=0;j<4;j++)box(shrine+8-j*2,1219+j*4,48+j*4,3,"638694");
  box(shrine+1,1236,62,4,"e74735");
  frame(shrine+16,1240,32,37,ink,"865138");
  for(let i=0;i<6;i++)box(shrine+18+i*5,1243,2,29,"472d36");
  frame(shrine+24,1229,16,17,ink,"962e32");label("神",shrine+32,1237,12,gold);
  // Distinct marquees break up the long hotel and nightclub rooflines.
  for(const b of plan.blocks.filter(b=>b.b-b.y>12&&![1,3].includes(b.shops[0]))){
    const x=X(b.x)+15,y=b.y*16+31,w=(b.r-b.x+1)*16-30;
    frame(x,y,w,53,"777b98",ink);
    for(let i=4;i<w-3;i+=5)box(x+i,y+46,3,3,pink);
    label(b.shops[0]===11?"★  JCC  ★":b.shops[0]===15?"VIDEO":b.shops[0]===8?"BOWL":"ホテル",x+w/2,y+23,23,ice,w-8);
    glow(x+w/2,y+25,45,ice);
  }
  for(const [x,y] of plan.trees)tree(X(x)+8,y*16+9);
  frame(X(127),320,16,14,ink,"286852");label("公",X(127)+8,326,11,snow);
  const mx=X(99)+8,my=100*16+8;
  dot(mx,my,8,ink);dot(mx,my,7,"97a1b4");dot(mx,my,6,"353449");
  for(let t=-3;t<5;t+=2)box(mx-4,my+t,9,1,"747b8e");
  box(mx-3,my-7,7,2,ice);glow(mx,my,14,ice);
  // Tenkaichi Street's illuminated gateway spans the walking lane.
  const gate=100*16+13,center=X(100)+8;
  for(const x of [center-32,center+32]){
    frame(x-6,gate-54,13,55,ink,"ae1734");box(x-3,gate-51,2,49,"ff8463");
    for(let t=0;t<4;t++)frame(x-7,gate-4-t*12,15,4,ink,gold);
    glow(x,gate-21,28,pink);
  }
  // Illuminated green public phone with a dark receiver and silver keypad.
  const px=plan.payphone.x*16,py=plan.payphone.y*16;
  glow(px+8,py,18,"4cfcbc");
  frame(px,py-8,16,24,ink,"426178");
  box(px+1,py-7,14,3,"bcffed");
  frame(px+1,py-4,14,17,ink,"139770");
  box(px+3,py-2,10,2,"72e7a5");
  box(px+3,py,2,9,ink);
  for(const dy of [-1,7])box(px+3,py+dy,4,3,ink);
  box(px+8,py+1,5,2,ink);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)box(px+8+i*2,py+4+j*2,1,1,snow);
  box(px+1,py+12,14,2,"83a2ae");
  save("Kamurocho");
  g=top;
  frame(center-42,gate-69,85,27,ink,"cc1c38");
  frame(center-39,gate-66,79,21,gold,"931131");
  for(let t=-39;t<=39;t+=6){
    dot(center+t,gate-68,1,snow);dot(center+t,gate-44,1,snow);
  }
  label("天下一通り",center,gate-56,14,snow);
  for(const x of [center-34,center+34]){dot(x,gate-74,6,"c51c38");dot(x,gate-75,4,snow);glow(x,gate-74,18,pink);}
  save("Kamurocho-top");
  g=layer(32,32);box(0,0,32,32,ink);save("Kamurocho-border");save("KamurochoSewer-border");
  // The exchange booth occupies the old east doorway. Paint behind the
  // clerk here, then draw the counter over his feet on the foreground layer.
  const hub=new Image();
  hub.src="data:image/png;base64,"+hubBase;
  await hub.decode();
  g=layer(hub.width,hub.height);
  g.drawImage(hub,0,0);
  const timber="53273b",oak="b05c39",sun="ffcb76",teal="11647a";
  frame(248,39,48,41,ink,timber);
  frame(252,44,40,26,"803d32","342036");
  for(const x of [248,290]){
    frame(x,43,6,34,ink,oak);
    box(x+1,44,1,28,sun);
    frame(x-1,53,8,4,timber,gold);
  }
  // Shelves with coin rolls and ledgers.
  for(const y of [54,64]){
    box(254,y,36,2,oak);box(254,y,36,1,sun);
    for(let j=0;j<4;j++){
      const h=3+(j+y)%4;
      frame(272+j*4,y-h,4,h,ink,[ice,pink,gold,"52c7ab"][j]);
    }
  }
  // Scalloped canvas awning with alternating sunlit stripes.
  for(let row=0;row<13;row++){
    const span=6+Math.floor(row/4),left=272-4*span;
    box(left-1,26+row,span*8+2,1,ink);
    for(let i=0;i<8;i++)
      box(left+i*span,26+row,span,1,row===0?ink:i%2?snow:"20bcae");
  }
  frame(244,24,56,4,ink,teal);
  box(237,38,70,2,ink);
  for(let i=0;i<8;i++){
    const x=240+8*i;
    dot(x+3,42,4,ink);box(x,39,8,4,ink);
    dot(x+3,42,3,i%2?"e79a54":teal);
    box(x,39,7,4,i%2?snow:"22c6b8");
  }
  // Gold coin crest.
  for(const [radius,c] of [[8,ink],[7,gold],[6,"b25e29"],[5,"ffdc66"]])dot(272,30,radius,c);
  box(270,27,4,7,"bd6427");box(271,27,1,6,snow);
  save("RealmHub");
  g=layer(hub.width,hub.height);
  for(let i=0;i<3;i++)frame(112,55+i*3,32,3,"343759","737da4");
  portal(127,55);
  frame(248,70,48,10,ink,oak);
  for(let x=250;x<294;x+=5)box(x,72,1,7,timber);
  frame(246,68,52,6,ink,"cd7542");box(247,69,50,2,sun);
  frame(255,74,34,6,timber,teal);
  for(let i=0;i<3;i++)box(265,75+i,14,1,i===1?teal:snow);
  for(const [x,n] of [[275,2],[281,3],[287,1]])for(let j=0;j<n;j++){
    frame(x,67-j*2,6,3,timber,gold);box(x+1,67-j*2,4,1,snow);
  }
  save("RealmHub-top");
  g=layer(240,below.height*16);box(0,0,240,below.height*16,ink);
  for(let y=0;y<below.height;y++)for(let x=0;x<15;x++){
    if(!below.collision[y*15+x])walk(x*16,y*16);
    else if(y>=3&&y<=8)water(x*16,y*16);
    else for(let i=0;i<2;i++)frame(x*16,y*16+i*8,16,8,"171e32","3d485b");
  }
  for(const y of [8,25,145]){
    frame(0,y,240,9,ink,"317379");box(0,y+2,240,2,"77b4aa");
    for(let x=5;x<240;x+=32)frame(x,y-2,6,13,ink,"65798d");
  }
  for(const x of [41,197]){
    frame(x-6,29,13,14,ink,gold);box(x-3,31,7,9,snow);glow(x,38,34,gold);
  }
  for(const x of [113,125])frame(x,2,4,46,ink,gold);
  for(let i=0;i<6;i++)box(114,5+i*7,13,2,snow);
  // Same clock, sliding door and hazard stripes as Domino's underground.
  const domino=new Image();
  domino.src="data:image/png;base64,"+dominoBase;
  await domino.decode();
  g.drawImage(domino,144,32,48,48,96,144,48,48);
  save("KamurochoSewer");
  // Keep the original bottle layout after removing six random portal sparks.
  for(let i=0;i<12;i++)rand(1);
  // Serena. A brass rail, mirrored bottle shelves and a velvet banquette.
  g=layer(32,32);box(0,0,32,32,ink);save("Serena-border");
  g=layer(240,160);box(0,0,240,160,ink);
  for(let j=0;j<9;j++)for(let i=1;i<14;i++)
    frame(i*16,j*16,16,16,"521936",(i+j)%2?"762243":"70213e");
  frame(14,1,212,54,"996045","31172a");
  for(let i=0;i<4;i++){
    const x=18+51*i;
    frame(x,4,50,44,"844436","221c36");
    for(const y of [22,42]){
      box(x,y,50,3,"bd7353");
      for(let j=0;j<7;j++){
        const a=x+3+6*j,h=5+rand(6),c=["cd563d","4ca59b","b88855","8664a7"][rand(4)];
        box(a,y-h,4,h,c);box(a+1,y-h-3,2,4,c);box(a,y-5,4,3,snow);
      }
    }
  }
  frame(80,5,80,21,gold,"631d3d");label("SERENA",120,15,14,snow);glow(120,16,36,pink);
  for(const x of [26,150,212]){
    box(x,0,2,23,gold);dot(x,24,7,gold);dot(x,25,5,snow);glow(x,25,24,gold);
  }
  frame(15,63,146,17,ink,"a85239");box(17,65,142,3,"e4a462");
  for(let i=0;i<9;i++)frame(17+i*16,71,15,8,"612532","853835");
  box(16,76,144,1,gold);
  for(const x of [34,118,142]){box(x,60,6,4,snow);box(x+2,64,2,3,snow);box(x,67,6,1,gold);}
  for(let i=0;i<5;i++)frame(191,48+i*16,32,16,"4a142e","a33154");
  for(const y of [74,110]){dot(187,y,11,ink);dot(187,y,10,"c17b51");dot(187,y,8,"803830");dot(188,y-2,3,snow);}
  for(const x of [12,224])box(x,4,4,140,"a46443");
  frame(108,131,24,26,gold,"922242");
  for(let i=0;i<5;i++)box(115+i,143+i,10-i*2,1,snow);
  save("Serena");
  const counter=layer(240,160);
  counter.drawImage(g.canvas,15,63,146,17,15,63,146,17);
  save("Serena-top",counter);
  return images;
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{
    const page=await browser.newPage();
    const {blocks,trees,benches,lot,payphone}=KAMUROCHO;
    const images=await page.evaluate(paint,{city:WORLD_MAPS.Kamurocho,below:WORLD_MAPS.KamurochoSewer,plan:{blocks,trees,benches,lot,payphone},
      dominoBase:fs.readFileSync("assets/world/maps/KameGame_Underground.png","base64"),
      hubBase:fs.readFileSync("assets/world/maps/RealmHub.png","base64")});
    Object.assign(images,await page.evaluate(require("./paint-kamurocho-rooms"),KAMUROCHO.venues));
    for(const [name,data] of Object.entries(images))fs.writeFileSync("assets/world/maps/"+name+".png",Buffer.from(data,"base64"));
  }finally{await browser.close();}
})();
