// Red Rescue Team AX animation tracks. One self-contained script per species
// keeps the overworld startup small and works when opened directly via file://.
window.RescueSprites=(()=>{
  "use strict";
  const ids=new Map(Object.entries(RescueData.species).map(([id,[name]])=>[name,+id]));
  // Learnsets include story visitors and exclusives absent from wild pools.
  // Preserve the dungeon IDs when several forms share a display name.
  for(const [id,[name]] of Object.entries(RescueLearnsets.species)){
    if(+id&&!ids.has(name))ids.set(name,+id);
  }
  ids.set("Unown",201);
  ["Snowy","Sunny","Rainy"].forEach((form,i)=>ids.set("Castform "+form,377+i));
  const cache=new Map(),cardinal={down:0,right:2,up:4,left:6};
  const heading=d=>Number.isInteger(d)?d&7:cardinal[d]??0;
  function register(id,rects,tracks,png){
    const asset=cache.get(id);
    if(!asset)return;
    const img=new Image();
    img.onload=()=>{Object.assign(asset,{img,rects,tracks});asset.resolve(asset);};
    img.onerror=asset.fail;
    img.src="data:image/png;base64,"+png;
  }
  const species=name=>ids.get(RescueFriends.speciesName(name));
  const load=name=>request(species(name));
  function request(id){
    if(!id)return;
    if(!cache.has(id)){
      if(typeof id==="number")RescueVisuals.preload(id);
      const asset={id};
      cache.set(id,asset);
      asset.ready=new Promise(resolve=>{asset.resolve=resolve;});
      asset.fail=()=>{asset.failed=true;asset.resolve(null);};
      const script=document.createElement("script");
      script.src="assets/world/rescue/actors/"+id+".js";
      script.onerror=asset.fail;
      script.onload=()=>script.remove();
      document.head.appendChild(script);
    }
    return cache.get(id);
  }
  // [duration, atlas cell, x, y, event flags], in 1/60 second ticks.
  function timing(track){
    let length=0,impact,launch;
    for(let i=0;i<track.length;i+=5){
      if(track[i+4]&2)launch??=length;
      if(track[i+4]&1)impact??=length;
      length+=track[i];
    }
    return {length,launch:launch??0,impact:impact??Math.floor(length/2)};
  }
  const moves=new Map(RescueLearnsets.moves.map(([name],i)=>[name,RescuePoseMoves[i]]));
  async function attack(name,dir,move){
    const [base,overrides,...effects]=moves.get(move)||moves.get("attack");
    const action=overrides[species(name)]??base,d=heading(dir);
    const [asset,background,source,target,projectile]=await Promise.all([load(name)?.ready,RescueVisuals.background(move),...effects.map(async e=>{
      if(!e)return;
      const [file,index,directional]=e;
      return object(file,index+(directional?d:0));
    })]);
    const track=asset?.tracks[action]?.[d];
    const times=track?timing(track):{length:18,impact:12,launch:0};
    if(projectile)times.impact=Math.max(times.impact,times.launch+9);
    return {action,background,source,target,projectile,...times};
  }
  function draw(g,name,x,y,dir,action,tick,loop=true,fx,low,shadow){
    const asset=load(name);
    if(!asset||asset.failed)return false;
    if(!asset.img)return true;
    let d=heading(dir);
    if(action===98||action===99){
      const step=Math.min(8,Math.floor(tick/2));
      d=(d+(action===98?step:-step-1))&7;
      action=0;
    }
    if(!asset.tracks[action]?.[d]?.length)action=7;
    const track=asset.tracks[action][d];
    const frame=paint(g,asset,track,x,y,tick,loop,shadow,action,d);
    if(low||fx)RescueVisuals.status(g,x,y,fx,low,undefined,RescueVisuals.anchor(asset.id,action,d,frame));
    return true;
  }
  function effect(g,fx,x,y,tick,loop=false){
    if(!fx||tick<0||!loop&&tick>=fx.length)return;
    paint(g,fx.atlas,fx.track,x,y,tick,loop);
  }
  function paint(g,asset,track,x,y,tick,loop,shadow,action,d){
    if(loop)tick%=timing(track).length;
    let i=0;
    while(i+5<track.length&&tick>=track[i]){tick-=track[i];i+=5;}
    const [sx,sy,w,h]=asset.rects[track[i+1]];
    // The field camera enlarges 16px world cells to 24px. Draw AX pixels
    // at native resolution and snap only once, after camera translation.
    const m=g.getTransform(),cx=Math.round(m.a*(x+8)+m.e),cy=Math.round(m.d*(y+16)+m.f);
    g.save();
    g.setTransform(Math.sign(m.a),0,0,Math.sign(m.d),cx,cy);
    g.imageSmoothingEnabled=false;
    if(shadow)RescueVisuals.teamShadow(g,asset.id,action,d,i/5,shadow==="water");
    g.drawImage(asset.img,sx,sy,w,h,track[i+2],track[i+3],w,h);
    g.restore();
    return i/5;
  }
  // One left/right walking cycle spans two steps. Match each species' AX
  // timings to distance travelled so single steps and running stay in phase.
  function stride(name,dir,move,parity){
    const track=load(name)?.tracks?.[0]?.[heading(dir)];
    if(!track)return 0;
    return ((parity?0:1)+Math.min(1,move.t/move.dist))*timing(track).length/2;
  }
  async function object(file,index){
    const atlas=await request("fx"+file).ready;
    const track=atlas?.tracks[index]?.[0];
    if(track?.length)return {atlas,track,...timing(track)};
  }
  async function reactions(){
    const atlas=await request("fx1").ready;
    return atlas?.tracks.slice(0,7).map(([track])=>({atlas,track,...timing(track)}))||[];
  }
  return {object,reactions,load,register,attack,draw,stride,effect};
})();
