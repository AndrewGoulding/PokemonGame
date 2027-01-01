"use strict";
// Exercise the optional soundtrack path with silent stand-ins and no files.
const assert=require("node:assert/strict");
const listeners={},requests=[],sources=[];
global.window=global;
global.document={addEventListener:(key,fn)=>listeners[key]=fn};
global.MUSIC_DATA={};
global.RescueSoundtrack={songs:{
  1:{file:"missing"},2:{file:"area",loopStart:2,loopEnd:10},3:{file:"slow"}
}};
global.AudioContext=class {
  currentTime=0;
  state="running";
  createGain(){return {connect(){},gain:{cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}};}
  createBufferSource(){
    const source={connect(){},start(){},stop(){this.stopped=true;}};
    sources.push(source);
    return source;
  }
  decodeAudioData(){return {duration:15};}
};
let finish;
global.fetch=async file=>{
  requests.push(file);
  if(file==="missing")throw Error("Not installed");
  if(file==="slow")await new Promise(resolve=>finish=resolve);
  return {arrayBuffer:async()=>new ArrayBuffer(0)};
};
require("../ui/audio");
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  listeners.keydown();
  await tick();
  const a=GameAudio;
  a.music("rescue_1");await tick();
  assert.equal(a.now(),null);
  a.music("rescue_2");await tick();
  assert.equal(a.now(),"rescue_2");
  assert.equal(sources[0].loopStart,2);
  assert.equal(sources[0].loopEnd,10);
  a.music("rescue_1");await tick();
  assert.equal(a.now(),null);
  assert(sources[0].stopped);
  assert.equal(requests.filter(v=>v==="missing").length,1);
  a.music("rescue_3");a.setEnabled(false);finish();await tick();
  assert.equal(a.now(),null);
  a.setEnabled(true);await tick();
  assert.equal(a.now(),"rescue_3");
  a.music(null);
  assert.equal(a.now(),null);
  console.log("Rescue cue metadata, mute, delayed load and repeated missing-file fallback passed.");
})();
