// Dungeon inputs use the B24E direction order, independently of the
// four-direction facing field shared with the other realms.
window.RescueActions=(()=>{
  "use strict";
  const F=RescueFriends,M=RescueMoves,C=RescueCombat,A=RescueAI;
  const dirs=RescueResidents.directions;
  // 0805DFCC, indexed by the upper nibble of the GBA direction buttons.
  const buttons=[-1,2,6,-1,4,3,5,-1,0,1,7,-1,-1,-1,-1,-1];
  const direction=(held,diagonal=false)=>{
    const d=buttons[+held.has("right")+2*held.has("left")+4*held.has("up")+8*held.has("down")];
    return diagonal&&!(d&1)?-1:d;
  };
  const facing=d=>["down","right","right","right","up","left","left","left"][d];
  const aim=(s,p)=>s.run.aim??({down:0,right:2,up:4,left:6}[p.facing]??0);
  // Repeated positioning presses cycle adjacent enemies without spending a turn.
  function orient(s,p){
    const current=aim(s,p),f=Rescue.floor;
    if(!C.afflicted(s.run.fx,"Sleep")&&!s.run.fx.blind){
      for(let i=1;i<=8;i++){
        const d=(current+i)%8,[dx,dy]=dirs[d];
        if(f.levels[(p.y+dy)*56+p.x+dx])return d;
      }
    }
    return current;
  }
  function step(s,p,d){
    if(C.afflicted(s.run.fx,"Sleep"))return;
    const [dx,dy]=dirs[d],x=p.x+dx,y=p.y+dy,f=Rescue.floor;
    const open=(x,y)=>x>0&&x<55&&y>0&&y<31&&!WORLD_MAPS[Rescue.woods].collision[y*56+x];
    if(!open(x,y)||dx&&dy&&(!open(x,p.y)||!open(p.x,y))||f.levels[y*56+x])return;
    return {map:Rescue.woods,x,y};
  }
  const options=(s,n=F.leader(s))=>M.known(s,n).filter(m=>!M.links(s,n).some(g=>g.slice(1).includes(m)));
  function remember(s,n,m){
    // Reset dungeons and unconfirmed recruits have temporary movesets.
    const targets=s.run.temporary||s.run.pending?.includes(n)?[s.run]:[s.run,s];
    for(const data of targets){
      if(m)(data.setMoves??={})[n]=m;
      else if(data.setMoves)delete data.setMoves[n];
    }
  }
  function set(s,m){
    const n=F.leader(s);
    if(m!==null&&!options(s).includes(m))return false;
    remember(s,n,m);
    return true;
  }
  function restore(s,raw){
    if(C.projectiles.includes(raw.setItem)&&RescueBag.amount(s,raw.setItem))s.run.setItem=raw.setItem;
    if(Number.isInteger(raw.aim)&&dirs[raw.aim])s.run.aim=raw.aim;
    for(const n of F.party(s)){
      const m=raw.setMoves?.[n];
      if(m&&options(s,n).includes(m))remember(s,n,m);
    }
  }
  function act(s,p,action,move,source){
    const r=s.run,n=F.leader(s);
    if(action==="wait"&&!r.belly&&!C.afflicted(r.fx,"Sleep"))return {error:"You're too hungry to wait."};
    if(action==="setItem"){action="throw";move=r.setItem;}
    if(action==="throw"||action==="eatBlast"){
      const k=p.y*56+p.x,f=Rescue.floor;
      const available=source?.ground?RescueFloor.ground(f,k)===move&&!f.sticky?.includes(k):
        source?.owner?source.owner===n&&RescueBag.active(s,n)===move:
        source?.slot?s.bag.includes(source.slot)&&source.slot[0]===move&&!source.slot[2]:
        RescueBag.amount(s,move)>0&&!RescueBag.blocked(s,move);
      if(!RescueItems.catalog.includes(move)||!available)return {error:"That item is unavailable."};
    }
    if(action==="setMove")move=r.setMoves?.[n];
    if(action==="setMove"||action==="move"){
      if(!options(s).includes(move))return {error:"Set a move from Moves first."};
      const group=M.links(s,n).find(g=>g[0]===move)||[move];
      if(!r.fx.charging&&!group.some(m=>M.pp(s,n,m)>0&&C.allowed(r.fx,m)))return {error:"That move is unavailable."};
    }
    const delta=dirs[aim(s,p)];
    const fx=r.fx;
    if(action==="attack"&&!fx.charging&&!fx.yawn&&!fx.silence&&!fx.wrapped&&
      !["Petrified","Frozen","Confused","Sleep","Cringing","Terrified"].some(name=>C.afflicted(fx,name))){
      const k=p.x+delta[0]+(p.y+delta[1])*56;
      const ally=(r.board?.allies||Rescue.arrival)?.find(v=>v.k===k);
      if(ally)return {talk:ally.name};
    }
    const report=A.action(s,Rescue.floor,p,delta,action,move,undefined,source);
    if(report.swing&&RescueFloor.scan({location:p,realms:{rescue:s}},Rescue.floor))report.notes.push("Trap revealed!");
    return report;
  }
  // gDungeons[zone].leaderCanSwitch at 08109D30 + 16 * zone + 8.
  const switchZones=[19,20,23,26,27,28,29,31,32,33,34,35,36,37,38,41,58,60];
  function candidates(s){
    const r=s.run;
    if(!F.flexible(s)||!switchZones.includes(r.zone)||r.fx.charging)return [];
    return F.party(s).slice(1).filter(n=>s.team.includes(n)&&n!==r.escort&&r.allyHP?.[n]!==0&&
      !r.allyFx?.[n]?.paused&&!["Sleep","Infatuated","Petrified","Terrified"].some(name=>C.afflicted(r.allyFx?.[n],name)));
  }
  function change(s,p,n){
    if(!candidates(s).includes(n))return;
    const r=s.run,ctx=A.scene(s,Rescue.floor,p),next=ctx.list.find(u=>!u.side&&u.name===n);
    if(!next)return;
    const old=F.leader(s);
    A.store(ctx);
    const spot=r.board.allies.find(a=>a.name===n);
    Object.assign(spot,{name:old,k:p.y*56+p.x});
    (r.allyHP??={})[old]=r.hp;
    (r.allyFx??={})[old]=r.fx;
    r.hp=next.hp;r.fx=next.fx;
    delete r.allyHP[n];delete r.allyFx[n];
    s.team[s.team.indexOf(n)]=old;
    s.leader=n;
    Rescue.updateTerrain(s);
    Rescue.explore(r,next.y*56+next.x);
    return {...p,x:next.x,y:next.y};
  }
  return {orient,direction,facing,aim,step,options,set,restore,act,candidates,change,switchZones};
})();
