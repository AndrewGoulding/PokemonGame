// B24E ordinary hostile movement. Direction zero is south, then southeast.
window.RescueGuard=(()=>{
  "use strict";
  const delta=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]];
  const turns=[0,1,-1,2,-2,3,-3,4];
  const index=(f,p)=>p.x+p.y*f.width;
  const point=(f,k)=>({x:k%f.width,y:Math.floor(k/f.width)});
  const direction=(a,b)=>delta.findIndex(([x,y])=>x===Math.sign(b.x-a.x)&&y===Math.sign(b.y-a.y));
  const adjacent=(u,d)=>({x:u.x+delta[d][0],y:u.y+delta[d][1]});
  const inside=(f,p)=>p.x>=0&&p.x<f.width&&p.y>=0&&p.y<f.height;
  const roomCache=new WeakMap();
  function roomInfo(f,room){
    let cache=roomCache.get(f);
    if(!cache||cache.doors!==f.doors){
      cache={doors:f.doors,rooms:[]};
      roomCache.set(f,cache);
    }
    if(cache.rooms[room])return cache.rooms[room];
    const cells=[],exits=[];
    for(let k=0;k<f.rooms.length;k++)if(f.rooms[k]===room){
      const p=point(f,k);
      cells.push(p);
      if([1,-1,f.width,-f.width].some(d=>!f.rooms[k+d]&&f.tiles[k+d]===2))exits.push(k);
    }
    // 0x4eb48 visits columns first and retains at most 32 natural junctions.
    exits.sort((a,b)=>a%f.width-b%f.width||a-b);
    exits.length=Math.min(exits.length,32);
    const xs=cells.map(p=>p.x),ys=cells.map(p=>p.y);
    return cache.rooms[room]={exits,minX:Math.min(...xs)-1,maxX:Math.max(...xs)+1,
      minY:Math.min(...ys)-1,maxY:Math.max(...ys)+1};
  }
  function sees(f,u,v){
    if(!inside(f,v))return false;
    const room=f.rooms[index(f,u)];
    if(room){
      const b=roomInfo(f,room);
      if(v.x>=b.minX&&v.x<=b.maxX&&v.y>=b.minY&&v.y<=b.maxY)return true;
    }
    const dist=Math.max(Math.abs(u.x-v.x),Math.abs(u.y-v.y));
    if(dist<2)return true;
    if(dist!==2)return false;
    const clear=(a,b)=>f.tiles[index(f,a)]&&f.tiles[index(f,adjacent(a,direction(a,b)))];
    return !!(clear(u,v)&&clear(v,u));
  }
  function remember(f,u){
    u.trail=[index(f,u),...(u.trail||[])].slice(0,4);
  }
  function move(f,list,u,enemy,random,initial=false){
    const at=index(f,u),room=f.rooms[at],roll=n=>random.int?random.int(n):Math.floor(random()*n);
    const tiles=delta.map((_,d)=>adjacent(u,d));
    const terrain=["wall","floor","floor","water","magma","chasm"];
    const floor=p=>inside(f,p)&&p.x>0&&p.y>0&&p.x<f.width-1&&p.y<f.height-1&&
      RescueAI.passes(u,terrain[f.tiles[index(f,p)]]);
    const legal=tiles.map((p,d)=>floor(p)&&(!(d&1)||floor(tiles[d-1])&&floor(tiles[(d+1)&7])));
    const free=tiles.map((p,d)=>legal[d]&&!list.some(v=>v.hp&&v.x===p.x&&v.y===p.y)
      &&index(f,p)!==list[0].destination&&index(f,p)!==list[0].contact);
    // DecideMovement at 0x7b2d8. A wild pursuer tries only the two
    // neighboring directions after a blocked direct step.
    function toward(p){
      const dir=direction(u,p);
      if(initial){u.facing=Math.max(0,dir);return;}
      if(dir<0||legal[dir]&&!free[dir]&&index(f,p)===index(f,tiles[dir]))return;
      for(const inc of [0,1,-1]){
        const d=(dir+inc)&7;
        if(free[d]){u.facing=d;return tiles[d];}
      }
    }
    if(enemy){
      u.pursuit=enemy.name;
      u.moveRandomly=false;
      delete u.door;
      return toward(enemy);
    }
    if(u.pursuit){
      const last=list.find(v=>v.hp&&v.name===u.pursuit&&v.side!==u.side);
      for(const k of last?.trail||[]){
        const p=point(f,k);
        if(sees(f,u,p))return toward(p);
      }
      delete u.pursuit;
    }
    // Wander at 0x7b920. Junction detection ignores other actors.
    if(!room){
      delete u.door;
      const mask=legal.reduce((m,b,d)=>m|(Number(b)<<d),0);
      const junction=[0x54,0x51,0x45,0x15,0x55].includes(mask);
      const facing=u.facing??0,start=junction?roll(8):facing;
      for(const inc of turns){
        const d=(start+inc)&7;
        if(junction&&d===((facing+4)&7))continue;
        if(free[d])return toward(tiles[d]);
      }
      return toward(tiles[roll(8)]);
    }
    const {exits}=roomInfo(f,room);
    if(u.moveRandomly||!exits.length)return toward(tiles[roll(8)]);
    if(!exits.includes(u.door)){
      delete u.door;
      for(let i=0;i<10;i++){
        const k=exits[roll(exits.length)];
        if(k!==at){u.door=k;return toward(point(f,k));}
      }
    }
    if(exits.includes(at)){
      const start=roll(8);
      for(let i=0;i<8;i++){
        const d=(start+i)&7;
        if(free[d]&&!f.rooms[index(f,tiles[d])]){
          delete u.door;
          return toward(tiles[d]);
        }
      }
    }
    if(u.door!=null)return toward(point(f,u.door));
  }
  // Spawn initialization runs the movement decision before the sleep roll.
  // Only the target and facing are committed, never a free movement step.
  function initialize(f,run,hero,k,moveRandomly,primary){
    const actor=v=>({...point(f,v.k),name:v.name,hp:1});
    const team=[{...hero,hp:1},...run.board.allies.map(actor)];
    const list=[...team,...run.board.foes.map(actor)];
    if(primary?.hp)list.push(primary);
    const u={...point(f,k),moveRandomly};
    const dist=v=>Math.max(Math.abs(v.x-u.x),Math.abs(v.y-u.y));
    const target=team.filter(v=>sees(f,u,v)).sort((a,b)=>dist(a)-dist(b))[0];
    move(f,list,u,target,RescueRng.stream(run),true);
    const {facing,door,pursuit}=u;
    return {facing,door,pursuit,moveRandomly:u.moveRandomly};
  }
  return {move,sees,remember,direction,initialize};
})();
