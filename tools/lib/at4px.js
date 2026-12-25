"use strict";
const assert=require("node:assert/strict");
module.exports=function expand(rom,start,expected=rom.readUInt16LE(start+16)){
  assert.equal(rom.toString("ascii",start,start+5),"AT4PX");
  const end=start+rom.readUInt16LE(start+5),codes=rom.subarray(start+7,start+16);
  assert.equal(rom.readUInt16LE(start+16),expected);
  const out=[];
  let p=start+18;
  while(p<end){
    const flags=rom[p++];
    for(let mask=128;mask&&p<end;mask>>=1){
      const v=rom[p++];
      if(flags&mask){out.push(v);continue;}
      const hi=v>>4,lo=v&15,k=codes.indexOf(hi);
      if(k<0){
        const distance=4096-(lo*256+rom[p++]);
        assert(distance<=out.length);
        for(let i=0;i<hi+3;i++)out.push(out[out.length-distance]);
      }else{
        // Four equal nibbles, or one differing by one from its neighbours.
        const base=lo+(k===1?1:k===5?-1:0);
        const n=Array(4).fill(base);
        if(k)n[(k-1)%4]+=k<=4?-1:1;
        out.push(n[0]*16+n[1],n[2]*16+n[3]);
      }
    }
  }
  assert.equal(out.length,expected);
  return Buffer.from(out);
};
