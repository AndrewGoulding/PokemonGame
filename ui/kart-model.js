// Orthographic software renderer for the custom driver's 64px kart sprites.
// Coordinates in kart space: +Y up, +Z toward the rear axle.
window.KartModel=(()=>{
  "use strict";
  const tau=Math.PI*2,views=16,size=128;
  const rubber=[44,41,55],steel=[155,176,204],chrome=[229,241,251],black=[28,24,43];
  const red=[255,52,30],gold=[255,189,40],tread=[84,85,96];
  function build(rider){
    const paint=rider.color.slice(1).match(/../g).map(v=>parseInt(v,16));
    const cloud=[];
    // Sample curved surfaces at subpixel spacing. Position, unit normal,
    // albedo and gloss are shared by all views.
    function point(x,y,z,nx,ny,nz,color,gloss=0){
      const l=Math.hypot(nx,ny,nz)||1;
      cloud.push(x,y,z,nx/l,ny/l,nz/l,...color,gloss);
    }
    function oval(x,y,z,w,h,d,color,gloss=.22){
      const rows=Math.ceil(Math.PI*Math.max(w,h,d)*1.75);
      for(let j=0;j<=rows;j++){
        const pitch=Math.PI*(j/rows-.5),v=Math.sin(pitch),r=Math.cos(pitch);
        const n=Math.max(1,Math.ceil(tau*r*Math.max(w,d)*1.75));
        for(let i=0;i<n;i++){
          const u=r*Math.cos(tau*i/n),t=r*Math.sin(tau*i/n);
          point(x+w*u,y+h*v,z+d*t,u/w,v/h,t/d,color,gloss);
        }
      }
    }
    function tire(x,z,r,w){
      const side=Math.sign(x);
      for(let i=0;i<110;i++){
        const a=tau*i/110,c=Math.cos(a),s=Math.sin(a);
        for(let j=-10;j<=10;j++){
          const t=j/10,b=Math.max(0,Math.abs(t)-.72)*3;
          const radius=r-.8*b*b;
          point(x+w*t,r+radius*c,z+radius*s,t*b,c,s,
            Math.abs(j)===5?black:(i+Math.abs(j>>1))%10<3?tread:rubber,.28);
        }
      }
      for(const sign of [-1,1]){
        oval(x+sign*w*.91,r,z,.55,r*.9,r*.9,black);
        if(sign!==side)continue;
        oval(x+sign*w,r,z,.63,r*.62,r*.62,steel,.5);
        oval(x+sign*(w+.45),r,z,.5,r*.38,r*.38,paint);
        oval(x+sign*(w+.87),r,z,.4,1,1,chrome);
      }
    }
    // Belly pan, side pods, fairing and cockpit.
    oval(0,4,0,12,2,16,black);
    oval(0,6,0,12,3.7,16,paint);
    oval(0,9,0,8,3,9,rubber);
    oval(0,12,5,7.7,5,2.3,black);
    oval(0,7,-11,7,4,7,paint,.42);
    oval(0,7.2,-11.7,1.6,4.1,6.6,chrome);
    oval(0,7,-17,3,2.8,1.4,gold);
    oval(0,4,-16,11,1.2,2,steel);
    oval(0,6,11,9,3,3,black);
    for(const side of [-1,1]){
      tire(side*12,8,5.6,3.7);
      tire(side*11,-10,4.4,3);
      oval(side*11,6,-1.8,2.6,2.6,5.1,paint);
      oval(side*11,7,-2,2.65,.55,4.6,chrome);
      oval(side*6,8,12,2.4,2.4,3.4,steel,.65);
      oval(side*6,8,15.4,1.55,1.55,.64,black,0);

      oval(side*5,6,-15,1.7,1.4,1.3,chrome,.55);
    }
    for(let i=0;i<4;i++)oval(0,4+i*1.55,14,4.4,.42,1,steel,.18);
    oval(0,3,12,9.5,1.1,2,paint);
    oval(0,10,10,8,.85,1,paint,.55);
    oval(0,10.6,10,6,.35,1,chrome);
    for(const x of [-8,8])oval(x,6,13,1.3,1.2,1.3,red);
    // The upper body and head are separate rounded volumes. Map the
    // customized front, profile and back onto their respective surfaces.
    // Fit a horizontal ellipse to each scanline. Empty margins must
    // stay outside the model, including on narrow heads and pointed hats.
    const slices=[rider.face,rider.back,rider.side].map(c=>{
      const data=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
      return Array.from({length:c.height},(_,y)=>{
        const row=[];
        for(let x=0;x<c.width;x++){
          const i=4*(y*c.width+x);
          if(data[i+3]>120)row.push([data[i],data[i+1],data[i+2]]);
        }
        return row;
      });
    });
    const neck=21,headHeight=rider.height-10,rows=slices[0].length;
    const driverStart=cloud.length;
    for(let j=0;j<rows;j++){
      const t=j/rows,head=t<rider.chin;
      const v=head?t/rider.chin:(t-rider.chin)/(1-rider.chin);
      const y=head?neck+(1-v)*headHeight:neck-11*v;
      const [front,back,side]=slices.map(lines=>lines[j]);
      const span=Math.max(front.length,back.length);
      if(!span)continue;
      const width=head?rider.width*span/128:Math.min(7.6,span*.21);
      const depth=head?Math.min(10,side.length*.24+.3*width):5.4;
      for(let i=0;i<144;i++){
        const a=tau*i/144,c=Math.cos(a),s=Math.sin(a);
        const profile=Math.abs(s)<.60&&side.length;
        const face=s>0?back:front;
        const tex=profile?side:face.length?face:front.length?front:back;
        const u=profile ? .5+s*.54 : .5+(s>0?c:-c)*.59;
        const color=tex[Math.max(0,Math.min(tex.length-1,Math.floor(tex.length*u)))];
        point(c*width,y,s*depth,c,(.5-v)*1.55,s,color,.05);
      }
    }
    const driverEnd=cloud.length;
    for(const sign of [-1,1]){
      oval(sign*4.6,10,-5,2.9,3.1,4.1,rubber);
      oval(sign*6.3,16,-3,2.4,2.6,4.6,paint);
      oval(sign*5.7,15,-7,2.1,2.1,2.1,chrome);
    }
    for(let i=0;i<36;i++){
      const a=tau*i/36;
      oval(5*Math.cos(a),14+3*Math.sin(a),-7+2*Math.sin(a),.83,.83,.83,black);
    }
    return {points:new Float32Array(cloud),driverStart,driverEnd};
  }
  function render({points,driverStart,driverEnd},angle){
    const c=Math.cos(angle),s=Math.sin(angle),depth=new Float32Array(size*size).fill(-Infinity);
    const pixels=new Uint8ClampedArray(size*size*4);
    for(let i=0;i<points.length;i+=10){
      const x=points[i],y=points[i+1],z=points[i+2],along=c*z-s*x;
      const driver=i>=driverStart&&i<driverEnd;
      // A shallower pitch on the rider keeps the eyes visible under the brow.
      const pitch=driver ? .25 : .62;
      const u=Math.floor(64+2*(c*x+s*z)),v=Math.floor(96-1.9*y+pitch*along);
      const d=.95*along+.31*y;
      const nx=points[i+3],ny=points[i+4],nz=points[i+5];
      const light=-.44*(c*nx+s*nz)+.76*ny+.48*(c*nz-s*nx);
      const shade=(driver ? .88 : .71)+.58*Math.max(-.42,light);
      const spec=Math.max(0,light)**2;
      const shine=points[i+9]*170*spec*spec*spec*spec*spec;
      for(let k=0;k<4;k++){
        const index=(v+(k>>1))*size+u+(k&1);
        if(depth[index]>=d)continue;
        depth[index]=d;
        for(let j=0;j<3;j++)pixels[4*index+j]=points[i+6+j]*shade+shine;
        pixels[4*index+3]=255;
      }
    }
    // Resolve the depth buffer at game resolution with a hard alpha edge.
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const g=canvas.getContext("2d"),frame=g.createImageData(64,64);
    for(let i=0;i<4096;i++){
      const start=(i>>6)*2*size+(i%64)*2;
      let r=0,b=0,green=0,n=0;
      for(const k of [start,start+1,start+size,start+size+1]){
        if(!pixels[4*k+3])continue;
        n++;r+=pixels[4*k];green+=pixels[4*k+1];b+=pixels[4*k+2];
      }
      if(n>=2)frame.data.set([r/n,green/n,b/n,255],4*i);
    }
    g.putImageData(frame,0,0);
    return canvas;
  }
  function create(rider){
    // Bake once in the garage. Racing and spin recovery only look up sprites.
    const model=build(rider);
    const frames=Array.from({length:views},(_,i)=>render(model,tau*i/views));
    return angle=>{
      const i=(Math.round(angle*views/tau)%views+views)%views;
      return frames[i];
    };
  }
  return {create};
})();
