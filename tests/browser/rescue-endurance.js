"use strict";
const T=require("./lib"),fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const {controls}=require("./rescue-route");

// Read only explored terrain. Prefer supplies on sight, then stairs or the
// closest reachable edge of the minimap. Use the same visibility as the HUD.
function decide(trail){
  const s=Game.player.realms.rescue,r=s.run,p=Overworld.position(),menu=GbaMenus.showing;
  const text=document.getElementById("textbox").textContent;
  if(!r||!Overworld.idle()||menu)return {busy:true,menu,text,depth:r?.depth,map:p.map,end:!r&&Overworld.idle()&&!menu};
  const f=Rescue.floor,k=p.x+p.y*56,dirs=RescueResidents.directions,room=f.rooms[k];
  const near=i=>!r.fx.blind&&(room&&room===f.rooms[i]||Math.max(Math.abs(i%56-p.x),Math.abs(Math.floor(i/56)-p.y))<=(f.params?.darkness||2));
  const known=i=>f.explored.has(i)||r.vision&4;
  const pass=i=>known(i)&&WORLD_MAPS.TinyWoods.collision[i]===0;
  const open=i=>pass(i)&&f.tiles[i]!==0;
  const bag=RescueBag.slots({...s}),food=[82,83,85,84],slot=ids=>bag.findIndex(([id,,sticky])=>!sticky&&ids.includes(id));
  const a={depth:r.depth,k,turn:r.windActions||0,hp:r.hp,max:Rescue.leaderStats(s)[0],level:RescueFriends.level(s),belly:r.belly,
    food:bag.filter(([id])=>food.includes(id)).length,seeds:bag.filter(([id,,stuck])=>id===58&&!stuck).length,bag:bag.length};
  const foe=i=>near(i)&&f.levels[i];
  const enemy=dirs.findIndex(([x,y])=>foe(k+x+56*y)&&open(k+x+56*y)&&RescueAI.geometry(f,[],p,{x:p.x+x,y:p.y+y},RescueAI.moves.get("attack")));
  const heal=slot([55,56]);
  if(a.hp<a.max*.64&&heal>=0)return {...a,use:heal};
  const held=RescueCombat.gear(s),n=RescueFriends.leader(s);
  const options=RescueActions.options(s);
  const pp=move=>options.includes(move)&&RescueCombat.allowed(r.fx,move)?RescueMoves.pp(s,n,move):0;
  const remaining=options.includes("Teleport")?RescueMoves.pp(s,n,"Teleport"):null;
  const teleport=pp("Teleport");
  const spell=move=>({...a,move:options.indexOf(move),name:move,registered:r.setMoves?.[n]===move});
  const pressure=trail.filter(i=>i===k).length;
  a.pp=remaining;
  a.status=RescueCombat.statuses(r.fx);
  const crowd=dirs.filter(([x,y])=>foe(k+x+56*y)).length;
  if(slot([193])>=0&&(bag.some(row=>row[2])||r.stickyHeld?.length))return {...a,use:slot([193])};
  if(slot([213])>=0&&!known(f.goal)&&a.turn===0&&!r.openRoom)return {...a,use:slot([213])};
  const boost=slot([62,74,78,79,80,81]);
  if(enemy<0&&boost>=0)return {...a,use:boost};
  if(enemy<0&&a.belly<12&&slot(food)<0&&slot([70])>=0)return {...a,use:slot([70])};
  if(a.status.includes("Sleep")||a.status.includes("Frozen"))return a.belly?{...a,wait:true}:{...a,attack:true,d:0};
  if(teleport&&r.setMoves?.[n]!=="Teleport"&&a.depth===1)return {...spell("Teleport"),register:true};
  const poisoned=a.status.some(v=>v.includes("oison"));
  if(poisoned&&slot([53,66])>=0)return {...a,use:slot([53,66])};
  if(!r.fx.invisible&&crowd>=2&&slot([206,184,186])>=0)return {...a,use:slot([206,184,186])};
  if(remaining!=null&&remaining<=2&&slot([77])>=0&&(enemy<0||!teleport))return {...a,use:slot([77])};
  if(held!==44&&slot([44])>=0&&!r.stickyHeld?.includes(n))return {...a,use:slot([44])};
  if(held!==44&&held!==28&&slot([28])>=0&&!r.stickyHeld?.includes(n))return {...a,use:slot([28])};
  if(!teleport&&held!==44&&held!==22&&held!==28&&slot([22])>=0&&!r.stickyHeld?.includes(n))return {...a,use:slot([22])};
  if(!held&&!r.stickyHeld?.includes(n)&&slot([23,31,30,34,20,28,35,10])>=0)return {...a,use:slot([23,31,30,34,20,28,35,10])};
  if(!(r.vision&4)&&!known(f.goal)&&slot([188,221])>=0)return {...a,use:slot([188,221])};
  const keep=[10,20,22,23,28,30,31,34,35,44,53,54,55,56,58,65,66,71,77,82,83,85,184,186,187,188,189,193,196,197,206,213,221];
  const discard=bag.findIndex(([id,,sticky])=>sticky&&id!==58||!keep.includes(id));
  if(bag.length>=19&&discard>=0&&enemy<0&&!r.fx.invisible&&(!bag[discard][2]||slot([193])<0))return {...a,trash:discard};
  if((a.belly<22&&slot([82,83,85])>=0||a.belly<5&&enemy<0)&&slot(food)>=0)return {...a,use:slot([82,83,85])>=0?slot([82,83,85]):slot(food)};
  if(enemy>=0&&slot([71])>=0&&a.hp<a.max*.55)return {...a,use:slot([71])};
  const danger=Object.keys(f.levels).some(i=>near(+i)&&Math.max(Math.abs(i%56-p.x),Math.abs(Math.floor(i/56)-p.y))<=4);
  if(!danger&&a.hp<a.max*.90&&a.belly>6&&a.turn<450&&!poisoned&&!r.fx.invisible)return {...a,wait:true};
  // Collect reserves on early floors while food and health permit a detour.
  const reserves=bag.filter(([id,,sticky])=>id===77&&!sticky).length;
  const scout=a.depth<28&&reserves<5&&a.food>=2&&a.turn<230&&!danger&&!poisoned&&a.hp>a.max*.7;
  const queue=[[k,null,0]],seen=new Set([k]);
  let best,score=Infinity;
  const risk=dirs.map(([x,y])=>{
    const j=k+x+y*56;
    return dirs.filter(([u,v])=>foe(j+u+56*v)&&(!u||!v||open(j+u)&&open(j+56*v))).length;
  });
  for(const [i,first,cost] of queue){
    const consider=value=>{if(first!=null&&value<score){best=first;score=value;}};
    if(known(i)&&i===f.goal)consider(cost+(scout?50:-200));
    if(near(i)&&!f.shop?.goods[i]&&bag.length<20){
      const id=f.objects[i]==="Berry"?55:f.loot[i];
      if(id===77||id===44||id===58||id===28||id===22||id===71)consider(cost-235);
      else if([55,56,62,65,71,74,80,81,184,186,187,188,189,193,196,197,206,213,221].includes(id)||food.includes(id)&&a.food<4||
        [53,66].includes(id)&&slot([53,66])<0||[20,23,31,30,34,28,35,10].includes(id)&&!held)
        consider(cost-(danger||poisoned?140:216));
    }
    for(let d=0;d<8;d++){
      const [x,y]=dirs[d],j=i+x+56*y;
      if((!x||!y)&&!known(j))consider(cost);
      if(seen.has(j)||!open(j)||x&&y&&(!pass(i+x)||!pass(i+56*y))||i===k&&foe(j)||f.shop?.goods[j])continue;
      seen.add(j);queue.push([j,first??d,cost+1+(r.revealed?.includes(j)?8:0)+(first==null?risk[d]*3+trail.filter(v=>v===j).length*3:0)]);
    }
  }
  if(best!=null&&k+dirs[best][0]+56*dirs[best][1]===f.goal&&known(f.goal))return {...a,d:best};
  // If the shortest route leads straight into an enemy, try a safe
  // sidestep before spending PP. Avoid shuttling back down the corridor.
  if(best!=null&&risk[best]&&pressure<2){
    const [dx,dy]=dirs[best];
    const options=dirs.map(([x,y],d)=>({x,y,d,j:k+x+56*y}))
      .filter(({x,y,d,j})=>!risk[d]&&open(j)&&!foe(j)&&!trail.slice(-6).includes(j)&&
          (!x||!y||open(k+x)&&open(k+56*y))&&!f.shop?.goods[j]&&x*dx+y*dy>=0)
      .sort((a,b)=>(b.x-a.x)*dx+(b.y-a.y)*dy);
    if(options.length)return {...a,d:options[0].d};
  }
  if(held===9&&enemy>=0&&a.belly>6&&(best==null||risk[best])){
    // Step around a foe through one wall, then back onto open terrain.
    const detour=dirs.findIndex(([x,y],d)=>{
      const j=k+x+56*y;
      return !risk[d]&&pass(j)&&!foe(j)&&!trail.slice(-5).includes(j)&&
        dirs.some(([u,v])=>open(j+u+56*v)&&!trail.slice(-5).includes(j+u+56*v));
    });
    if(detour>=0)return {...a,d:detour};
  }
  if(enemy>=0&&(best==null||risk[best]>0||pressure>=3)){
    // A short retreat can draw the foe into an open room and free an exit.
    if(room&&pressure<2&&a.hp>a.max*.6&&crowd===1){
      const escape=dirs.findIndex(([x,y],d)=>{
        const j=k+x+56*y;
        return !risk[d]&&open(j)&&!foe(j)&&!trail.slice(-4).includes(j)&&
          (!x||!y||open(k+x)&&open(k+56*y))&&!f.shop?.goods[j];
      });
      if(escape>=0)return {...a,d:escape};
    }
    if(best!=null&&r.fx.invisible)return {...a,d:best};
    if(best!=null&&crowd===1&&risk[best]===1&&pressure<2&&a.hp>a.max*.9&&a.depth<25)return {...a,d:best};
    if(a.depth>=18&&slot([206,184,186,187,65])>=0)return {...a,use:slot([206,184,186,187,65])};
    if(a.depth>=18&&room&&slot([189,196,197])>=0&&dirs.some(([x,y])=>foe(k+x+56*y)&&f.rooms[k+x+56*y]===room))
      return {...a,use:slot([189,196,197])};
    if(a.depth>=20||crowd>=3||a.hp<.58*a.max){
      if(slot([71])>=0)return {...a,use:slot([71])};
      if(teleport&&!r.fx.rooted&&(a.depth>=24||crowd>=3||pressure>=4||a.hp<.58*a.max))return spell("Teleport");
    }
    if(pp("Confusion")&&a.depth>=16&&a.depth<25&&pressure>=3&&held!==44)return {...spell("Confusion"),d:enemy};
    return {...a,attack:true,d:enemy};
  }
  if((best==null||pressure>=4&&(a.depth>=25||a.turn>180))&&teleport&&!r.fx.rooted)return spell("Teleport");
  if(best==null){
    // Draw a wall-dwelling enemy out of cover or step away from a blocked passage.
    best=dirs.findIndex(([x,y])=>pass(k+x+56*y)&&!foe(k+x+56*y)&&(!x||!y));
    if(best<0)return a.belly?{...a,wait:true}:{...a,attack:true,d:0};
  }
  return {...a,d:best};
}
// A keyboard chord lasts one animation frame. Batch routine movement in
// the page so Playwright only needs to cross the process boundary for
// menus, floor transitions and periodic reports.
async function chord({d,attack,turnOnly,wait}){
  const [x,y]=RescueResidents.directions[d]||[0,0];
  const keys=wait?["."]:[attack||turnOnly?"c":"x",x<0?"ArrowLeft":x?"ArrowRight":"",
    y<0?"ArrowUp":y?"ArrowDown":"",attack?"z":""].filter(Boolean);
  const send=type=>keys.forEach(key=>document.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true,cancelable:true})));
  send("keydown");
  await new Promise(resolve=>requestAnimationFrame(resolve));
  send("keyup");
}
async function travel({depth,trail}){
  let a;
  for(let i=0;i<40;i++){
    a=decide(trail);
    if(a.busy||a.depth!==depth||a.move!=null||a.use!=null||a.trash!=null)break;
    if(!a.wait&&!Number.isInteger(a.d))throw Error(JSON.stringify(a));
    if(trail.at(-1)!==a.k){trail.push(a.k);if(trail.length>16)trail.shift();}
    await chord(a);
    for(let n=0;n<35&&!Overworld.idle()&&!GbaMenus.showing;n++)
      await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  return {a,trail};
}
async function main(){
  const zone=Number(process.argv[3]),out=process.env.ENDURANCE_OUT||path.join(__dirname,"out","endurance",String(zone));
  assert([58,62].includes(zone));
  const source=JSON.parse(fs.readFileSync(process.argv[2])),team=source.realms.rescue;
  assert(!team.run&&!team.cleared.includes(zone));
  if(process.argv[4])team.leader=process.argv[4];
  const s=await T.start(null,null,{out,save:JSON.stringify(source),storage:{"pokemon-sound":"off"}});
  const state=()=>s.eval(()=>{
    const t=Game.player.realms.rescue,r=t.run,{map,x,y}=Overworld.position();
    return {map,x,y,idle:Overworld.idle(),menu:GbaMenus.showing,zone:r?.zone,depth:r?.depth,
      level:RescueFriends.level(t),members:RescueFriends.members(t),party:RescueFriends.party(t),money:t.money,bag:RescueBag.slots({...t}).length,cleared:t.cleared};
  });
  const {advance,idle,destination}=controls(s,state);
  const tap=async key=>s.page.keyboard.press(key);
  const choice=async index=>{
    await s.page.waitForFunction(()=>GbaMenus.showing,null,{timeout:3000});
    await s.wait(72);
    for(let i=0;i<Math.abs(index);i++){await tap(index<0?"ArrowUp":"ArrowDown");await s.wait(24);}
    await tap("z");await s.wait(65);
  };
  try{
    await s.page.emulateMedia({reducedMotion:"reduce"});
    await s.boot();await s.wait(700);
    const before=await state();console.log("Base",JSON.stringify(before));
    assert(before.members.includes(team.leader)&&before.party[0]===team.leader);
    if(zone===62)assert(!before.members.includes("Celebi"));
    await destination(zone,"departure");
    const first=await advance(p=>p.zone===zone&&idle(p),300);
    assert.equal(first.depth,1);assert.equal(first.level,1);assert.equal(first.money,0);
    assert.equal(first.bag,zone===62?0:before.bag);
    if(zone===62)assert.deepEqual(first.party,[team.leader]);
    // Accelerate presentation only. Each move still passes through the
    // keyboard handlers, overworld update and dungeon turn resolution.
    await s.eval(()=>{
      const now=performance.now.bind(performance),start=now(),delay=setTimeout;
      performance.now=()=>start+16*(now()-start);
      window.requestAnimationFrame=fn=>delay(()=>fn(performance.now()),1);
      window.setTimeout=(fn,ms,...args)=>delay(fn,ms/16,...args);
    });
    await s.page.addScriptTag({content:"window.runKeys=(()=>{"+decide.toString()+chord.toString()+travel.toString()+";return travel;})();"});
    let cursor=0,trail=[],depth=0,prev="",repeat=0,lastText="";
    for(let i=0;i<60000;i++){
      const batch=await s.eval(params=>window.runKeys(params),{depth,trail});
      const a=batch.a;trail=batch.trail;
      if(s.errors.some(e=>!e.includes("404")))throw Error(s.errors.join("\n"));
      if(a.depth&&a.depth!==depth){
        trail=[];assert.equal(a.depth,++depth);console.log("Floor",depth,JSON.stringify(a).slice(0,210));
        if(depth===1||depth%10===0||depth>=98)await s.shot("floor-"+depth);
        continue;
      }
      if(a.end)break;
      if(a.busy){
        if(a.text&&a.text!==lastText){lastText=a.text;console.log("Text",a.text.slice(-120));}
        if(a.menu&&/wants to learn|wants to join/.test(a.text)&&!a.text.includes("Celebi"))await tap("x");
        else await tap("z");
        await s.wait(35);continue;
      }
      const key=[depth,a.k,a.turn].join();
      repeat=prev===key?repeat+1:0;prev=key;
      assert(repeat<12,JSON.stringify(a));
      if(i%10===0)console.log("Step",JSON.stringify(a));
      if(a.move!=null){
        console.log("Move",a.depth,a.name,a.pp,a.turn,a.hp,a.status);
        if(a.registered){await tap("v");await s.wait(45);continue;}
        await s.wait(65);
        if(a.d!=null)await s.eval(chord,{d:a.d,turnOnly:true});
        await tap("Escape");await choice(-cursor);cursor=0;await choice(a.move);await choice(a.register?1:0);
        if(a.register)await tap("x");
        continue;
      }
      if(a.use!=null||a.trash!=null){
        console.log("Item",JSON.stringify(a));
        await s.wait(140);await tap("Escape");await choice(1-cursor);cursor=1;
        await s.page.waitForSelector('.rescue-opening[data-mode="items"]',{timeout:5000});
        if(a.use!=null){
          if(a.use>=10)await tap("ArrowRight");
          for(let i=0;i<a.use%10;i++)await tap("ArrowDown");
          await tap("z");await tap("z");
        }else{
          await tap("ArrowLeft");await tap("z");
          await choice(0);await choice(a.trash);
        }
        continue;
      }
    }
    const final=await state();console.log("Returned",JSON.stringify(final));
    assert.equal(depth,99);assert.equal(final.map,"RescueBase");assert(final.cleared.includes(zone));
    assert.equal(final.level,before.level);
    if(zone===62)assert(final.members.includes("Celebi"));
    fs.writeFileSync(path.join(out,"clear.json"),await s.eval(()=>Player.serialize(Game.player)));
  }finally{await s.shot("last");await s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
