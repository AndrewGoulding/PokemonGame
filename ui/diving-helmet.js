// Fit the dome to the visible pixels, not the transparent sheet padding.
// Cache per walking frame so movement never requires another pixel read.
window.DivingHelmet=(()=>{
  "use strict";
  const frames=new WeakMap();
  function dome(img,w,h,frame,headshot){
    if(!frames.has(img))frames.set(img,new Map());
    const cache=frames.get(img),key=[w,h,frame,headshot].join("/");
    if(cache.has(key))return cache.get(key);
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    const ctx=c.getContext("2d");
    ctx.drawImage(img,frame*w,0,w,h,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h).data;
    let left=w,right=-1,top=h,bottom=-1;
    for(let i=0;i<w*h;i++)if(pixels[4*i+3]>96){
      const x=i%w,y=Math.floor(i/w);
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<0)return null;
    const height=bottom-top+1;
    // Trainer portraits have much smaller heads than walking sprites.
    if(headshot){
      left=w;right=-1;
      for(let y=top;y<top+height*.22;y++)for(let x=0;x<w;x++){
        if(pixels[4*(y*w+x)+3]>96){left=Math.min(left,x);right=Math.max(right,x);}
      }
    }
    const r=Math.ceil(Math.max(7,(right-left+1)*.48,height*(headshot ? .16 : .32)))+2;
    c.width=c.height=2*r+3;
    const middle=r+1;
    // Pixel-stepped glass, reflected light, and a two-tone metal neck ring.
    for(let y=-r;y<=r;y++){
      const half=Math.round(Math.sqrt(r*r-y*y));
      const inner=Math.sqrt(Math.max(0,(r-1)*(r-1)-y*y));
      for(let x=-half;x<=half;x++){
        const rim=Math.abs(x)>=inner;
        ctx.fillStyle=rim?(x+y<0?"#e1ffff":"#41829f"):
          (x<-.32*r&&y<-.15*r&&x*x+y*y>(r*.67)**2?"#ffffffda":"#64eaff26");
        ctx.fillRect(middle+x,middle+y,1,1);
      }
    }
    const ring=Math.round(.54*r);
    ctx.fillStyle="#234662";ctx.fillRect(middle-ring-1,2*r-1,2*ring+3,3);
    ctx.fillStyle="#c3e2ed";ctx.fillRect(middle-ring,2*r,2*ring+1,1);
    const result={c,x:Math.round((left+right)/2)-middle,y:top-3};
    cache.set(key,result);
    return result;
  }
  function draw(g,img,w,h,frame,flip,x,y,headshot=false){
    const d=dome(img,w,h,frame,headshot);
    if(d)g.drawImage(d.c,x+(flip?w-d.x-d.c.width:d.x),y+d.y);
  }
  async function portrait(src,headshot){
    const img=new Image();
    img.src=src;
    try{await img.decode();}catch{return src;}
    const c=document.createElement("canvas"),g=c.getContext("2d");
    c.width=img.width+16;c.height=img.height+16;
    g.drawImage(img,8,8);
    draw(g,img,img.width,img.height,0,false,8,8,headshot);
    return c.toDataURL();
  }
  return {draw,portrait};
})();
