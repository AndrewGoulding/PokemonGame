// Same-origin frame. Only this screen owns the handheld input and clock.
"use strict";
const canvas=document.querySelector("canvas"), hint=document.querySelector("#hint");
const saveKey="kart:AMKE:1";
const controls=[
  ["ArrowLeft","◀",5],["ArrowUp","▲",6],["ArrowDown","▼",7],["ArrowRight","▶",4],
  ["KeyA","L · Item",9],["KeyS","R · Hop",8],["KeyX","B · Brake",1],["KeyZ","A · Gas",0],
  ["ShiftRight","Select",2],["Enter","Start",3]
];
const held=new Map();
let core,ready=false,closed=false,lastSave,mask=0;
function input(id,bit){
  if(bit===undefined)held.delete(id);
  else held.set(id,1<<bit);
  mask=0;
  for(const key of held.values())mask|=key;
  for(const button of document.querySelectorAll("footer button"))
    button.classList.toggle("on",!!(mask & (1<<button.dataset.bit)));
}
for(const [code,label,bit] of controls){
  const b=document.createElement("button");
  b.textContent=label;
  b.dataset.bit=bit;
  b.title=code;
  b.onpointerdown=e=>{
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    input(e.pointerId,bit);
  };
  b.onlostpointercapture=e=>input(e.pointerId);
  document.querySelector("footer").append(b);
}
window.onkeydown=window.onkeyup=e=>{
  if(e.code==="Escape")return leave();
  const key=controls.find(([code])=>code===e.code);
  if(!key)return;
  e.preventDefault();
  if(!e.repeat)input(e.code,e.type==="keydown"?key[2]:undefined);
};
window.onblur=()=>{held.clear();input();};
function save(){
  if(!ready)return;
  const size=core._mgbawasm_sram_save(), ptr=core._mgbawasm_sram_ptr();
  if(!ptr||size!==65536)return;
  let bytes="";
  for(let i=0;i<size;i+=8192)bytes+=String.fromCharCode(...core.HEAPU8.subarray(ptr+i,ptr+i+8192));
  if(bytes===lastSave)return;
  try{
    localStorage.setItem(saveKey,btoa(bytes));
    lastSave=bytes;
  }catch{
    hint.style.display="block";
    hint.textContent="Cartridge save failed. Check browser storage.";
  }
}
function leave(){
  if(closed)return;
  save();
  closed=true;
  parent.postMessage("circuit-exit",location.origin);
}
document.querySelector("#leave").onclick=leave;
window.onpagehide=save;
document.onvisibilitychange=()=>{if(document.hidden)save();};

async function cartridge(){
  // The supplied ZIP has one deflated local entry with sizes in the header.
  const res=await fetch("../Mario%20Kart_%20Super%20Circuit.zip");
  if(!res.ok)throw Error("Cartridge ZIP unavailable");
  const blob=await res.blob(), header=new DataView(await blob.slice(0,30).arrayBuffer());
  const start=30+header.getUint16(26,true)+header.getUint16(28,true);
  if(header.getUint32(0,true)!==0x04034b50||header.getUint16(8,true)!==8||
      header.getUint32(14,true)!==0xed316e37)throw Error("Expected the supplied US cartridge");
  const data=blob.slice(start,start+header.getUint32(18,true));
  const stream=data.stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const rom=new Uint8Array(await new Response(stream).arrayBuffer());
  if(rom.length!==4194304||String.fromCharCode(...rom.slice(172,176))!=="AMKE")
    throw Error("Invalid Super Circuit cartridge");
  return rom;
}
function transfer(bytes,fn){
  const ptr=core._malloc(bytes.length);
  try{core.HEAPU8.set(bytes,ptr);return fn(ptr,bytes.length);}
  finally{core._free(ptr);}
}
async function boot(){
  const [module,rom]=await Promise.all([createMgbaModule(),cartridge()]);
  if(closed)return;
  core=module;
  core._mgbawasm_init();
  if(!transfer(rom,(p,n)=>core._mgbawasm_load(p,n,0,0,0,0,1)))throw Error("Cartridge failed to boot");
  const prior=localStorage.getItem(saveKey);
  if(prior){
    lastSave=atob(prior);
    if(lastSave.length!==65536)throw Error("Cartridge save has the wrong size");
    transfer(Uint8Array.from(lastSave,c=>c.charCodeAt(0)),core._mgbawasm_sram_load);
  }
  const ctx=canvas.getContext("2d",{alpha:false}), image=ctx.createImageData(240,160);
  const audioPtr=core._malloc(4096*4);
  let nextAudio=0;
  function frame(keys,output){
    core._mgbawasm_set_keys(keys);
    core._mgbawasm_run_frame();
    const n=core._mgbawasm_read_audio(audioPtr,4096);
    if(!output||!n)return;
    const {ctx,master}=output;
    const buf=ctx.createBuffer(2,n,core._mgbawasm_sample_rate());
    for(let c=0;c<2;c++){
      const samples=buf.getChannelData(c);
      for(let i=0;i<n;i++)samples[i]=core.HEAP16[audioPtr/2+i*2+c]/32768;
    }
    const node=ctx.createBufferSource();
    node.buffer=buf;
    node.connect(master);
    if(nextAudio<ctx.currentTime||nextAudio>ctx.currentTime+.18)nextAudio=ctx.currentTime+.045;
    node.start(nextAudio);
    nextAudio+=buf.duration;
  }
  // Advance the US title and single-player menus with ordinary GBA inputs.
  // Leave all unlocks, difficulty, driver and course selection to the cartridge.
  const steps=[[0,185],[8,5],[0,120],[1,5],[0,220]];
  if(location.search!=="?Cup")steps.push([16,5],[0,60]);
  steps.push([1,5],[0,200]);
  if(location.search==="?Records")steps.push([16,5],[0,60]);
  for(const [keys,count] of steps){
    if(closed)return;
    for(let i=0;i<count;i++)frame(keys);
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  ready=true;
  hint.textContent="Arrows steer · Z gas · X brake · A item · S hop/drift · Enter pause";
  canvas.dataset.ready="true";
  const period=1e9/core._mgbawasm_framerate_micro();
  let last=performance.now(),saved=last;
  function tick(now){
    if(closed)return;
    last=Math.max(last,now-5*period);
    const out=parent.GameAudio?.output();
    while(now-last>=period){
      frame(mask,out);
      last+=period;
    }
    const p=core._mgbawasm_video_ptr();
    image.data.set(core.HEAPU8.subarray(p,p+image.data.length));
    ctx.putImageData(image,0,0);
    if(now-saved>2000){save();saved=now;}
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
boot().catch(error=>{
  console.error(error);
  hint.style.display="block";
  hint.textContent=error.message;
});
