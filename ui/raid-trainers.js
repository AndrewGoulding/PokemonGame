// Match the five throw poses used by throwOut. Named guests with no back
// sheet use a drawn uniform. Local trainers share class-based uniforms.
window.RaidTrainers = (() => {
  const outfits = {
    Brock:["503034","58ac53","ef7534","spikes"],
    Misty:["f47c29","ffd649","c53534","pony"],
    "Lt. Surge":["f7c739","53833f","303d31","crop"],
    Erika:["29344c","f6cc54","df4642","bob"],
    Koga:["383055","48458b","ef3449","scarf"],
    Sabrina:["313051","ed355f","161434","long"],
    Blaine:["faf5de","fff8e0","ef5143","bald"],
    Bruno:["2b2135","cf8451","49334a","knot"],
    Agatha:["cdc9ed","8055aa","ffcf57","bun"],
    Lance:["ec4547","27253c","e73443","cape"],
    Blue:["b76128","5645ab","f8b73d","spikes"]
  };
  const cache = new Map();
  function sheet(name) {
    if (["Red","Leaf","Lorelei"].includes(name)) return "assets/sprites/trainers/back/"+name.toLowerCase()+".png";
    const style = outfits[name] || (/girl|lady|lass|beauty|sister|picnicker|aroma|kimono/i.test(name)
      ? ["944643","f86675","ffdd65","pony"]
      : /hiker|black belt|sailor|biker|swimmer/i.test(name)
        ? ["553122","46749f","fff5dc","crop"] : ["473345","2579bd","f4d44a","cap"]);
    const key=style.join();
    if (cache.has(key)) return cache.get(key);
    const [hair,coat,trim,cut]=style;
    const canvas=document.createElement("canvas");
    canvas.width=64;canvas.height=320;
    const g=canvas.getContext("2d"), ink="241a31", skin=name==="Brock"?"cb824f":"ffbf89";
    function rect(x,y,w,h,c){g.fillStyle="#"+c;g.fillRect(x,y,w,h);}
    function disk(x,y,r,c){
      for(let i=-r;i<=r;i++){
        const w=Math.round(Math.sqrt(r*r-i*i));
        rect(x-w,y+i,w*2+1,1,c);
      }
    }
    function line(x,y,u,v,r,c){
      const n=Math.max(1,Math.abs(x-u),Math.abs(y-v));
      for(let i=0;i<=n;i++) disk(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),r,c);
    }
    const dark=c=>c.match(/../g).map(h=>Math.round(parseInt(h,16)*.62).toString(16).padStart(2,"0")).join("");
    const poses=[[34,53,30,61,8,52],[29,55,15,48,-19,41],[25,53,9,46,-17,29],[38,54,50,40,21,35],[42,57,53,49,20,53]];
    poses.forEach(([x,y,ex,ey,hx,hy],frame)=>{
      g.save();g.translate(0,64*frame);
      const head=y-23;
      line(x+6,y-5,x+10,y+10,5,ink);
      line(x+6,y-5,x+10,y+10,4,coat);
      line(x,y-6,x-4,y+14,13,ink);
      line(x,y-6,x-4,y+14,12,dark(coat));
      line(x+4,y-6,x-1,y+15,8,coat);
      line(x-10,y-7,x+8,y-10,2,trim);
      if(cut==="cape"||cut==="scarf")line(x-7,y-9,x-23,y-3,3,trim);
      line(x,y-8,x+2,y-18,5,skin);
      disk(x+3,head,11,ink);disk(x+3,head,10,skin);
      rect(x+12,head,4,3,ink);rect(x+11,head,4,2,skin);
      rect(x+11,head-3,2,3,ink);
      if(cut==="bald")rect(x+4,head-3,10,4,ink);
      if(cut==="long"||cut==="bob"){
        line(x-4,head,x-7,head+(cut==="long"?33:12),10,ink);
        line(x-4,head,x-7,head+(cut==="long"?33:12),9,hair);
      }
      if(cut==="spikes"||cut==="cape"||cut==="scarf"||cut==="crop"){
        // Stagger the tips and fill a complete outline before the hair.
        const tips=cut==="crop"?[-13,-16,-16,-16,-13]:
          cut==="cape"?[-15,-21,-22,-19,-18]:[-12,-18,-20,-17,-14];
        for(const border of [1,0])for(let i=-2;i<=2;i++){
          const len=-tips[i+2];
          for(let j=0;j<=len;j++){
            const dx=x+Math.round(i*(4+j*.17))-2;
            disk(dx,head-j,Math.round(6*(1-j/len))+border,border?ink:hair);
          }
        }
      }
      if(["bun","pony","knot"].includes(cut)){
        const u=x-(cut==="pony"?16:6);
        disk(u,head-13,7,ink);disk(u,head-13,6,hair);
        if(cut==="pony")line(u,head-10,u-4,head,3,hair);
      }
      disk(x-1,head-3,12,ink);disk(x-1,head-3,11,dark(hair));
      disk(x+1,head-5,9,cut==="bald"?skin:hair);
      if(cut==="bald")disk(x+4,head-10,3,"ffedd0");
      else rect(x-4,head-11,9,2,"ffffff55");
      if(cut==="cap"||cut==="bob")rect(x-12,head-9,cut==="cap"?30:23,4,trim);
      if(cut==="cap")disk(x,head-12,6,coat);
      if(cut==="cape"){
        for(let i=0;i<20;i++)rect(x-16-Math.floor(i/2),y-7+i,19+i,1,i===0?ink:trim);
      }
      if(cut==="knot")line(x-11,head-8,x-16,head+9,3,hair);
      if(cut==="crop")rect(x+8,head-4,7,4,ink);
      disk(x+6,head+3,3,ink);disk(x+6,head+3,2,skin);
      const hand=x+hx;
      for(const [r,c] of [[4,ink],[3,skin]]){
        line(x-7,y-6,ex,ey,r,c);line(ex,ey,hand,hy,r,c);
      }
      disk(x-7,y-6,6,ink);disk(x-7,y-6,5,coat);
      rect(x-10,y-3,7,2,trim);
      if(frame<3){
        disk(hand,hy-2,4,ink);disk(hand,hy-2,3,"fff7dc");
        rect(hand-3,hy-4,7,2,"fa4140");rect(hand-3,hy-2,7,1,ink);
      }
      g.restore();
    });
    const url=canvas.toDataURL();
    cache.set(key,url);
    return url;
  }
  return {sheet};
})();
