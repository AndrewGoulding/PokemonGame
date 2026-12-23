// Runs in the build tool's Chromium page. Fixtures use the same tile
// footprints as the collision map, with light and trim drawn at pixel scale.
module.exports=function paintRooms(venues){
  const images={},ink="#14152c",wood="#924836",brass="#ffba5a",white="#fff2d1",ice="#75eeff";
  const canvas=document.createElement("canvas"),g=canvas.getContext("2d");
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const frame=(x,y,w,h,c,b=ink)=>{box(x,y,w,h,b);box(x+1,y+1,w-2,h-2,c);};
  function dot(x,y,r,c){
    for(let j=-r;j<=r;j++){
      const w=Math.round(Math.sqrt(r*r-j*j));
      box(x-w,y+j,2*w+1,1,c);
    }
  }
  function glow(x,y,r,c){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c+"72");grad.addColorStop(1,c+"00");
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function text(s,x,y,size,color,w){
    g.fillStyle=color;g.textAlign="center";g.textBaseline="middle";
    g.font="900 "+size+"px 'Noto Sans CJK JP',sans-serif";g.fillText(s,x,y,w);
  }
  const save=name=>images[name]=canvas.toDataURL().split(",")[1];
  for(const v of Object.values(venues)){
    if(!v.layout)continue;
    const {kind,id,title,inside:{map}}=v,accent="#"+v.accent;
    const cool=["market","pharmacy","department","office","cages","lanes"].includes(kind);
    const neon=["dance","arcade","video","ring","phone","karaoke","circuit"].includes(kind);
    const dining=["diner","grill","sushi","noodles"].includes(kind);
    const carpet=["pub","luxury","cafe","mahjong","pool","office"].includes(kind);
    const palette=[accent,brass,"#dc4566",ice,"#76c67d",white];
    const pick=i=>palette[(i+id)%palette.length];
    canvas.width=canvas.height=32;box(0,0,32,32,ink);save(map+"-border");
    canvas.width=240;canvas.height=160;box(0,0,240,160,ink);
    // Tile, timber, or carpet with a lit dance floor.
    for(let y=48;y<144;y+=8)for(let x=16;x<224;x+=16){
      const parity=((x>>4)+(y>>4))%2;
      if(carpet){
        box(x,y,16,8,"#302638");box(x,y,16,8,accent+"66");
        if(parity){box(x+6,y+3,4,1,"#ffba5a52");box(x+7,y+2,2,3,"#ffba5a52");}
      }else if(id===26){
        box(x,y,16,8,parity?"#b67050":"#cebba1");
      }else if(cool)frame(x,y,17,9,parity?"#89969f":"#a2acb2","#677284");
      else if(neon){
        const lit=kind==="dance"&&x>=64&&x<176&&y>=80&&y<128;
        frame(x,y,16,8,lit?pick(x/16+y/8):parity?"#46325a":"#38294e","#272341");
      }else{
        const k=(x/16+y/8+id)%3;
        box(x,y,16,8,["#783c39","#8e5044","#884742"][k]);
        box(x,y+7,16,1,"#552b34");box(x+3*k,y+2,8,1,"#a56452");
      }
    }
    for(const x of [10,224]){
      frame(x,5,6,141,accent);box(x+2,6,1,137,brass);
      for(let y=52;y<131;y+=37){frame(x-2,y,10,13,white);box(x,y+2,6,9,brass);glow(x+4,y+6,18,brass);}
    }
    // Mirrored wall panels and the house sign.
    for(let i=0;i<8;i++){
      const x=16+26*i;
      frame(x,3,26,45,neon?"#2a2350":cool?"#425579":"#512b38");
      box(x+1,4,24,3,accent);
      for(let j=0;j<3;j++){
        const y=10+11*j;
        if(["pub","pool","market","pharmacy","department","video","pawn"].includes(kind)){
          box(x+1,y+8,24,2,brass);
          for(let a=0;a<5;a++){
            box(x+3+a*4,y+2,3,6,pick(a+i+j));box(x+4+a*4,y,1,3,pick(a+i+j));box(x+3+a*4,y+5,3,2,white);
          }
        }else{
          for(let a=0;a<3;a++)frame(x+3+7*a,y,7,11,neon?pick(i+j+a):cool?"#7097ad":"#dd9255");
        }
      }
    }
    if(dining && id!==26 || kind==="shrine"){
      // Split curtains, menu slips and a cedar lintel.
      box(16,4,208,41,"#472339");
      for(let a=0;a<8;a++){
        const X=48+18*a;
        frame(X,7,18,35,accent);
        box(X+2,36,14,2,brass);
      }
      for(const a of [18,34,192,208]){
        frame(a,6,14,38,white);
        for(let j=0;j<4;j++)box(a+3,12+7*j,7,3,wood);
      }
      frame(12,1,216,6,wood);box(13,2,214,1,brass);
      text(title,121,22,14,ink,130);text(title,120,21,14,white,130);
    }else if(neon){
      frame(40,8,160,30,ink,accent);
      for(let a=44;a<199;a+=5)for(const b of [10,35])box(a,b,2,1,a%2?ice:brass);
      text(title,121,23,15,accent,147);text(title,120,22,15,white,147);
      glow(120,19,45,accent);
    }else if(carpet){
      frame(61,9,118,28,ink,brass);
      frame(63,11,114,24,"#351929",accent);
      text(title,120,22,13,white,106);
      frame(73,74,94,54,accent,brass);frame(76,77,88,48,"#391e38",brass);
      for(let i=0;i<4;i++)for(let j=0;j<7;j++)dot(84+12*j,83+12*i,1,accent);
    }else{
      frame(47,7,146,32,accent);frame(51,10,138,26,white,ink);
      text(title,120,22,14,ink,131);
    }
    for(const x of [30,210]){
      box(x,0,2,19,brass);dot(x,21,7,ink);dot(x,21,6,accent);
      box(x-3,18,7,6,white);glow(x,21,24,accent);
    }
    for(const [tx,ty,tw,th,item] of v.layout){
      const x=tx*16,y=ty*16,w=tw*16,h=th*16,cx=w>>1;
      g.save();g.translate(x,y);
      box(1,3,w,h,"#100e2480");
      frame(0,0,w,h,wood);
      box(1,1,w-2,2,brass);
      switch(item){
        case "lane":
          frame(0,0,w,h,"#c18349");for(let a=4;a<w-3;a+=4)box(a,1,2,h-2,"#e7b873");
          for(let j=0;j<4;j++)for(let i=0;i<=j;i++){
            const px=cx+6*i-j*3,py=4+j*6;
            box(px-1,py,3,6,white);box(px-1,py+2,3,1,"#d52945");
          }
          box(3,52,w-6,2,accent);break;
        case "cage":
          frame(0,0,w,h,"#246556");
          for(let a=2;a<w;a+=5)box(a,1,1,31,"#4b8977");
          for(let j=2;j<32;j+=5)box(1,j,w-2,1,"#4b8977");
          dot(cx,14,9,white);dot(cx,14,6,accent);dot(cx,14,2,white);
          frame(5,37,w-10,20,"#246556",white);box(cx-3,43,6,6,white);break;
        case "balls":
          for(let j=0;j<3;j++)dot(8,5+10*j,4,kind==="cages"?white:pick(j));break;
        case "ring":
          frame(0,0,w,h,"#787ea0",white);
          for(let j=2;j<8;j+=2)frame(j,j,w-2*j,h-2*j,"#787ea0",j===4?white:accent);
          for(const a of [3,w-5])for(const b of [3,h-5])dot(a,b,3,ink);
          dot(cx,31,18,accent);text("JCC",cx,31,12,white,34);break;
        case "circuit":
          frame(0,0,w,h,"#23565a");
          for(let j=0;j<4;j++){
            const r=27-j*5,c=pick(j);
            dot(31,31,r,c);dot(w-32,31,r,c);box(31,31-r,w-62,2*r+1,c);
            dot(31,31,r-2,ink);dot(w-32,31,r-2,ink);box(31,33-r,w-62,2*r-3,ink);
          }
          for(let j=0;j<5;j++)for(let i=0;i<2;i++)box(48+i*3,4+j*4,3,4,(j+i)%2?white:ink);
          box(63,10,9,3,"#ed363b");box(35,49,9,3,ice);text("01",cx,32,9,white,22);break;
        case "tiles":case "pool":
          frame(2,2,w-4,h-4,"#1e7765",brass);
          if(item==="pool"){
            for(const a of [5,cx,w-6])for(const b of [4,h-6])dot(a,b,2,ink);
            for(let i=0;i<6;i++)dot(12+i*7,8+i*5%17,2,pick(i));
          }else for(let i=0;i<6;i++)for(const a of [5,21])frame(7+i*6,a,6,6,white);
          break;
        case "crane":
          frame(0,-6,w,22,"#39335c","#ff6796");
          box(3,-3,w-6,13,"#6adedf");
          box(5,-2,w-10,11,"#33558b");
          box(22,-3,3,5,white);
          for(const a of [19,26])box(a,1,2,4,white);
          for(const a of [9,17,29,37]){
            const c=a===17||a===37?"#ff91b6":"#ffcc69";
            box(a-2,6,5,4,c);
            for(const d of [-2,1]){box(a+d,5,2,2,c);box(a+d,7,1,1,ink);}
          }
          box(5,11,13,3,ink);box(34,11,6,2,white);
          break;
        case "games":case "phones":case "speakers":case "tv":case "jukebox":case "decks":
          for(let a=0;a<w;a+=item==="tv"?w:16){
            const size=item==="tv"?w:16;
            frame(a,-6,size,22,ink,accent);
            if(item==="speakers"){dot(a+8,6,6,"#585477");dot(a+8,6,3,ink);continue;}
            if(item==="phones"){frame(a+2,-3,12,13,"#b3a3ac");box(a+4,0,3,8,ink);dot(a+10,2,1,accent);continue;}
            frame(a+2,-4,size-4,13,"#293369",ice);
            for(let j=4;j<size-4;j+=3)box(a+j,1+(j+a)%4,2,3,pick(j+a));
            box(a+2,10,size-4,3,accent);box(a+4,9,2,4,white);
            glow(a+size/2,2,13,accent);
          }break;
        case "plant":
          for(let i=0;i<tw;i++){
            frame(i*16+3,7,10,9,"#c56e48");
            for(let a=0;a<3;a++)dot(i*16+4+a*4,a===1?-3:2,4,a===1?"#8cc66b":"#369461");
          }break;
        case "sofa":case "seats":
          for(let a=0;a<w;a+=16){frame(a,0,16,16,accent);box(a+1,6,14,2,ink);box(a+2,9,12,2,"#ffffff57");}break;
        case "altar":case "lantern":case "fire":
          frame(0,0,w,h,ink,brass);
          for(let a=8;a<w;a+=16){dot(a,6,6,"#df472a");dot(a,5,3,brass);glow(a,7,20,brass);}
          if(item==="altar")frame(14,-4,w-28,14,"#af5036",brass);
          break;
        case "anvil":
          box(7,0,17,5,ink);box(3,0,25,2,"#b2b9c2");box(12,5,9,6,"#394060");box(7,10,18,3,ink);break;
        case "till":case "desk":
          frame(4,-5,17,14,"#d9d0b2");box(7,-3,11,7,ink);box(9,-1,7,2,ice);
          box(w-12,4,8,6,white);break;
        case "table":case "grill":case "kitchen":case "sushi":case "bar":
          for(let a=8;a<w-5;a+=19){
            if(item==="grill"){dot(a,7,6,ink);for(let j=-3;j<5;j+=3)box(a+j,3,1,9,brass);}
            else if(item==="bar"){
              box(a-4,3,4,9,"#2c644c");box(a-3,0,2,5,"#4c9954");box(a-4,6,4,4,white);
              box(a+2,5,3,6,brass);box(a+2,4,3,2,white);
            }else if(id===26){
              box(a-5,4,10,8,brass);box(a-6,7,12,2,"#592533");box(a-5,9,10,1,"#9bbe44");
            }else if(kind==="cafe"){
              dot(a,8,5,white);dot(a,8,3,"#472837");box(a+3,7,3,3,white);
            }else{
              dot(a,8,5,white);dot(a,8,3,item==="sushi"?"#ff7359":"#d58140");box(a-2,6,4,2,"#84ad55");
            }
            box(a+6,2,2,9,brass);
          }break;
        case "weapons":
          for(let a=4;a<w-12;a+=22){box(a,4,18,2,white);box(a+3,2,2,6,brass);box(a+5,10,12,2,ice);}break;
        case "bag":case "trophy":
          frame(cx-5,-5,10,9,ink,brass);frame(cx-9,0,18,12,item==="bag"?accent:brass);box(cx-2,4,4,3,white);break;
        default: // Glass displays and stacks of packaged stock.
          frame(0,0,w,h,["cooler","case","cakes"].includes(item)?"#548da7":"#392e48",brass);
          for(let j=3;j<h-3;j+=7)for(let a=3;a<w-5;a+=6){
            box(a,j,4,5,pick(Math.floor(a/2)+j));box(a,j+1,4,1,white);
          }
          if(item==="medicine"){box(cx-6,2,12,12,white);box(cx-4,7,8,2,accent);box(cx-1,4,2,8,accent);}
      }
      g.restore();
    }
    frame(105,130,30,28,accent,brass);
    for(let j=0;j<6;j++)box(114+j,144+j,12-2*j,1,white);
    save(map);
  }
  return images;
};
