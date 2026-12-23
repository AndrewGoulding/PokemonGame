// Rasterize the same floor plans used for collisions. Node + @napi-rs/canvas.
"use strict";
const {createCanvas,loadImage}=require("@napi-rs/canvas");
const fs=require("node:fs"),path=require("node:path");
global.window=global;
global.WORLD_MAPS={RealmHub:{signs:[]}};
for(const file of ["alefgard-map","alefgard-encounters","alefgard","alefgard-interiors"])require("../data/"+file);
const root=path.join(__dirname,"../assets/alefgard");
const {rooms,width:w,height:h}=AlefgardInteriors;
const palettes={
  royal:["#34334a","#918da4","#a13044"],temple:["#2b455d","#95bcc3","#256691"],
  crypt:["#25243c","#625878","#69456e"],obsidian:["#25172e","#564259","#822537"],
  cave:["#292438","#806e68","#aa6248"],mine:["#392131","#937052","#aa653d"],
  tide:["#102941","#42737a","#307c96"],ruin:["#432e34","#947959","#806048"],
  inn:["#412539","#af7041","#8b3939"],timber:["#312036","#946044","#276451"],
  harbor:["#2f4253","#ba986c","#3b708a"],sand:["#563f40","#dfb873","#ac4230"],
  grove:["#213c32","#c6a36f","#ac563c"],forest:["#142e30","#759351","#b58651"]
};
function paint(room,sheets){
  const {theme,collision,name}=room,[dark,mid,accent]=palettes[theme];
  const outside=["forest","grove","sand","harbor","ruin"].includes(theme);
  const stone=["cave","tide","mine","crypt","obsidian"].includes(theme);
  const wood=theme==="inn"||theme==="timber";
  const sheet=sheets[theme==="obsidian"||theme==="crypt"||theme==="forest"?1:theme==="tide"||theme==="harbor"||theme==="temple"?2:0];
  const c=createCanvas(w*16,h*16),g=c.getContext("2d");
  g.imageSmoothingEnabled=false;
  let seed=[...name].reduce((n,s)=>Math.imul(n,31)+s.charCodeAt(0),0);
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  const rect=(x,y,a,b,k)=>{g.fillStyle=k;g.fillRect(x,y,a,b);};
  const shade=(x,y,a,b,k,o)=>{g.globalAlpha=o;rect(x,y,a,b,k);g.globalAlpha=1;};
  function tile(u,v,x,y,opacity){
    g.globalAlpha=opacity;g.drawImage(sheet,u*16,v*16,16,16,x,y,16,16);g.globalAlpha=1;
  }
  function light(x,y,color,r){
    const grad=g.createRadialGradient(x,y,1,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(1,"transparent");
    rect(x-r,y-r,r*2,r*2,grad);
  }
  const open=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&!collision[y*w+x];
  const ink="#191629",sun="#ffdb89",lights=[];
  rect(0,0,c.width,c.height,ink);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i*16,y=j*16;
    if(open(i,j)){
      rect(x,y,16,16,mid);
      tile(2+rand(8),outside?6:stone?8:5,x,y,stone?.27:.12);
      if(!outside){
        for(let q=0;q<16;q+=wood?4:8){
          shade(x,y+q,16,1,ink,.48);shade(x,y+q+1,16,1,"white",.17);
          shade(x+(q%8?8:0),y+q,1,wood?4:8,ink,.38);
          shade(x+rand(10),y+q+2,rand(6)+1,1,ink,.17);
        }
      }else{
        for(let k=0;k<10;k++)shade(x+rand(15),y+rand(15),1+rand(2),1,k%2?ink:sun,.27);
      }
      shade(x,y,16,16,ink,rand(9)/100);
      if(!open(i,j-1))for(let q=0;q<7;q++)shade(x,y+q,16,1,ink,(7-q)*.07);
      if(!open(i-1,j))shade(x,y,3,16,ink,.2);
      if(!open(i+1,j))shade(x+14,y,2,16,ink,.25);
      if(!open(i,j+1))shade(x,y+14,16,2,ink,.3);
      if(["royal","temple","obsidian","inn","timber"].includes(theme)&&i>=15&&i<=17&&j>=5&&j<=21){
        rect(x,y,16,16,accent);
        if(i!==16){
          const u=x+(i===15?0:12);
          rect(u,y,4,16,dark);rect(u+1,y,2,16,"#daab61");rect(u-1,y+6,6,4,"#f2c371");rect(u+1,y+7,2,2,dark);
        }else{
          for(let q=-5;q<=5;q++)rect(x+7-Math.abs(q),y+2+Math.abs(q)*2,2+Math.abs(q)*2,1,"#ffffff1c");
        }
      }
    }else if(outside){
      tile(rand(7),theme==="sand"?7:theme==="ruin"?8:2+rand(2),x,y,1);
      shade(x,y,16,16,dark,.27);
    }else{
      tile(rand(12),8+rand(3),x,y,.35);shade(x,y,16,16,dark,.64);
    }
  }
  // Stone courses, cliff lips, raised floors and timber supports.
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    if(open(i,j))continue;
    const x=i*16,y=j*16;
    if(open(i,j+1)&&(!outside||theme==="ruin")){
      rect(x,y-11,16,27,dark);
      for(let q=0;q<4;q++)for(let a=0;a<2;a++){
        const xx=x+a*8,yy=y-9+q*6;
        shade(xx,yy,7,5,mid,.42+rand(30)/100);
        shade(xx,yy,7,1,"#ffedbb",.18);
      }
      if(stone)tile(3+rand(8),9,x,y,.42);
      rect(x,y-12,16,2,ink);rect(x,y-10,16,2,mid);
      rect(x,y+14,16,2,ink);
      if(!open(i-1,j+1)||!open(i+1,j+1)||i%5===1){
        rect(x+3,y-9,10,24,ink);rect(x+4,y-9,7,23,mid);
        shade(x+9,y-9,2,23,ink,.45);
        for(const yy of [y-10,y+10]){
          rect(x+1,yy,14,6,ink);rect(x+2,yy,12,4,mid);rect(x+2,yy,12,1,"#ead4a4");
        }
        if(i%2===0||stone)lights.push([x+8,y+2]);
      }
    }else if(open(i,j-1)){
      rect(x,y,16,3,ink);rect(x,y+2,16,2,mid);rect(x,y+4,16,3,dark);
    }else if(!outside&&open(i-1,j)!==open(i+1,j)){
      const u=x+(open(i-1,j)?0:10);
      rect(u,y,6,16,ink);rect(u+1,y,4,15,mid);shade(u+2,y,3,15,dark,.6);
    }
  }
  for(const [x,y] of lights){
    rect(x-3,y,6,7,ink);rect(x-2,y,4,4,"#cc8139");
    rect(x-2,y-6,4,6,"#ef5d28");rect(x-1,y-8,2,8,sun);rect(x-3,y-4,6,3,sun);
    rect(x-1,y-4,2,4,"#fffddc");light(x,y-4,"#ffad4677",32);
  }
  for(const prop of room.props){
    const x=prop.x*16,y=prop.y*16;
    if(prop.kind==="bed"){
      rect(x,y-5,16,37,ink);rect(x+1,y-4,14,35,"#a86839");
      rect(x+2,y,12,27,"#efe1bb");rect(x+3,y+1,10,5,"#fffaf2");
      rect(x+2,y+8,12,18,"#943440");rect(x+3,y+9,9,14,"#c8544b");
      rect(x+2,y+10,12,2,sun);rect(x+2,y+24,12,1,sun);
    }else if(prop.kind==="shelf"){
      rect(x,y-14,48,30,ink);
      for(let j=-12;j<16;j+=9){
        for(let i=3;i<45;i+=3){
          const h=4+rand(4);
          rect(x+i,y+j+7-h,2,h,[sun,"#438585","#db603f","#9582b0","#8fbd64"][rand(5)]);
        }
        rect(x+1,y+j+7,46,2,"#b57542");
      }
      for(const dx of [1,23,45])rect(x+dx,y-13,2,28,"#724333");
    }else if(prop.kind==="throne"){
      rect(x-5,y-20,26,35,ink);rect(x-3,y-19,22,31,sun);
      rect(x,y-16,16,24,"#762243");rect(x+2,y-14,12,15,"#b33c52");
      for(const dx of [-5,16])rect(x+dx,y,5,13,"#d29a4c");
      for(const dx of [-3,6,15])rect(x+dx,y-24,4,6,sun);
    }
  }
  for(const s of room.signs){
    const x=s.x*16,y=s.y*16;
    if(s.kind==="door"&&outside){
      // Gabled village fronts sit directly over the door pad.
      rect(x-22,y-26,60,31,ink);rect(x-20,y-24,56,27,"#e6bd83");
      for(const u of [-20,-4,16,32])rect(x+u,y-25,4,28,"#754334");
      for(const u of [-16,21]){
        rect(x+u,y-14,10,12,ink);rect(x+u+1,y-12,8,8,sun);
        rect(x+u+4,y-12,2,8,dark);rect(x+u,y-9,9,2,dark);
      }
      for(let j=0;j<19;j++){
        rect(x-17-(j>>1),y-39+j,50+(j>>1)*2,1,ink);
        rect(x-15-(j>>1),y-39+j,46+(j>>1)*2,1,j%4===0?"#482735":j%4===1?"#e89c62":accent);
      }
      rect(x,y-15,16,20,ink);
    }
    if(["stairs","door","exit","back","path"].includes(s.kind)){
      rect(x-2,y-2,20,20,ink);rect(x-1,y-1,18,18,"#dca865");rect(x,y,16,16,dark);
      for(let q=0;q<4;q++)rect(x+2,y+2+q*4,12,2,"#c5b79f");
    }
    if(s.kind==="spring"){
      for(let j=-9;j<=9;j++){
        const d=Math.round(14*Math.sqrt(1-j*j/81));
        rect(x+8-d,y+9+j,2*d,1,Math.abs(j)>7?ink:"#8dd3d1");
        if(d>5)rect(x+11-d,y+9+j,2*d-6,1,j%4?"#236d91":"#3da4ba");
      }
      light(x+8,y+6,"#38eeff88",30);
    }
    if(s.kind==="rune"){
      rect(x-1,y-6,18,23,ink);rect(x,y-5,16,19,"#968885");rect(x+2,y-3,12,15,dark);
      for(let q=0;q<4;q++)rect(x+4,y+q*3,8-rand(4),1,sun);
      rect(x-3,y+13,22,3,mid);
    }
    if(s.kind==="boss"||s.kind==="chest"){
      for(let j=0;j<64;j++){
        const a=Math.PI*2*j/64;
        rect(x+7+Math.round(17*Math.cos(a)),y+7+Math.round(10*Math.sin(a)),2,2,"#f8c87a");
      }
      light(x+8,y+6,"#fc555568",36);
    }
  }
  for(const [suffix,img] of [["",c],["-border",createCanvas(32,32)]]){
    if(suffix){const b=img.getContext("2d");b.drawImage(c,0,0,32,32,0,0,32,32);}
    fs.writeFileSync(path.join(root,"rooms",name+suffix+".png"),img.toBuffer("image/png"));
  }
}
Promise.all(["field.png","terrain/evil.png","terrain/stage_fieldm.png"].map(f=>loadImage(path.join(root,f))))
  .then(sheets=>Object.values(rooms).forEach(r=>paint(r,sheets)));
