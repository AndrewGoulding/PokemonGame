// B24E 0x8408c..0x84140. The floor seed generator is independent of play.
window.RescueRng=(()=>{
  "use strict";
  const next=x=>(Math.imul(x,0x5d588b65)+1)>>>0;
  function floorSeed(seed,number){
    let pre=(seed|1)&0xffffff,first;
    for(let i=0;i<number;i++){
      first=next(pre);
      pre=next(first);
    }
    return ((first>>>16)|(pre&0xff0000)|1);
  }
  function word(r){
    r.rng=next(r.rng??((r.seed|1)>>>0));
    return r.rng>>>16;
  }
  const int=(r,n)=>(Math.imul(word(r),n)>>>16);
  const range=(r,a,b)=>a===b?a:Math.min(a,b)+int(r,Math.abs(a-b));
  const stream=r=>()=>word(r)/65536;
  return {floorSeed,word,int,range,stream};
})();
