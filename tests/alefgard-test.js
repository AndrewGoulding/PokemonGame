"use strict";
const assert=require("node:assert/strict");
const {width,height,rows,blocked,locations,passages,tileSize}=require("../assets/alefgard/map.json");
const png=require("node:fs").readFileSync(require.resolve("../assets/alefgard/Alefgard.png"));
assert.equal(png.readUInt32BE(16),width*tileSize);
assert.equal(png.readUInt32BE(20),height*tileSize);
assert.equal(rows.length,height);
rows.forEach((row,y)=>{
  assert.equal(row.length,width);
  assert.match(row,y===0||y===height-1?/^0+$/:/^0[0-7]+0$/);
});
const id=({x,y})=>y*width+x;
const points=new Map(locations.map(l=>[l.name,id(l)]));
assert.equal(points.size,26);
function flood(start) {
  const seen=new Set([start]);
  for(const cell of seen){
    for(const i of [cell-width,cell+width,cell-1,cell+1]){
      if(!blocked.includes(Number(rows[Math.floor(i/width)][i%width])))seen.add(i);
    }
  }
  return seen;
}
const mainland=flood(points.get("Tantegel"));
assert(!mainland.has(points.get("Dragonlord's Castle")));
for(const [from,to] of passages){
  assert(mainland.has(points.get(from)));
  for(const cell of flood(points.get(to)))mainland.add(cell);
}
for(const {name,x,y} of locations){
  assert(!blocked.includes(+rows[y][x]),name);
  assert.equal(mainland.has(points.get(name)),!["Western Isle","Weeping Isle"].includes(name),name);
}
console.log("Alefgard dimensions, shoreline, cave passage and 26 landmark coordinates verified.");
