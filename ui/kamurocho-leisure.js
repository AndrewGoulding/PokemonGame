// Shared console for the smaller venues. The table, fishing and battle screens
// keep their own input loops. All stakes are paid once, after confirmation.
window.KamurochoNight=(()=>{
  "use strict";
  const factories={},G=KamurochoLeisure;
  const gold="#ffce72",mint="#6ff4d3",red="#ff6485",white="#fff5dd",ink="#10132a",blue="#292e51";
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),roll=n=>Math.floor(Math.random()*n);
  const delta={up:-1,left:-1,right:1,down:1};
  function consoleGame(scene,player,id){
    scene.innerHTML='<div class="dig" style="padding:0;background:#10132a"><canvas width="640" height="432" style="width:100%;height:100%"></canvas></div>';
    const canvas=scene.querySelector("canvas"),g=canvas.getContext("2d");
    g.scale(2,2);g.imageSmoothingEnabled=false;canvas.dataset.activity=id;
    function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
    function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();}
    function line(x,y,u,v,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();}
    function text(s,x,y,c=white,size=11,width=300,align="center"){
      g.font="bold "+size+"px sans-serif";g.fillStyle=c;g.textAlign=align;g.fillText(s,x,y,width);
    }
    function bar(x,y,w,f,c=mint){box(x,y,w,6,blue);box(x,y,w*clamp(f,0,1),6,c);}
    function list(rows,index,y=62,step=22){
      rows.forEach((row,i)=>{
        box(26,y+i*step-14,268,step-2,i===index?gold:blue);
        text(row,160,y+i*step,i===index?ink:white,11,256);
      });
    }
    let result,ask,paused=false,frame,last=performance.now(),time=0,hint="",status="";
    const held=new Set();
    const finish=(message,score=0,payout=0)=>{result??={message,score:Math.round(score),payout:Math.floor(payout)};};
    const kit={id,g,r:player.realms,gold,mint,red,white,ink,blue,box,dot,line,text,bar,list,clamp,roll,delta,held,finish,
      hud:(caption,help)=>{status=caption;hint=help;}};
    const game=factories[id](kit);
    function draw(now){
      const dt=clamp((now-last)/1000,0,.05);
      last=now;
      if(!ask&&!paused&&!result){time+=dt;game.tick?.(dt,time);}
      box(0,0,320,216,ink);
      g.save();g.beginPath();g.rect(0,22,320,170);g.clip();game.draw(time);g.restore();
      box(0,0,320,21,blue);line(0,21,320,21,red);
      text(G.catalog[id][0],8,15,gold,12,146,"left");text(status,313,15,mint,11,156,"right");
      box(0,192,320,24,blue);text(hint,160,208,white,11,306);
      if(ask)ask.draw();
      else if(result||paused){
        box(0,22,320,194,"#080a20b8");box(12,65,296,88,gold);box(14,67,292,84,ink);
        text(result?.message||"Paused",160,93,gold,14,274);
        text(result?"Score "+result.score+"    •    ¥"+result.payout:"A Resume     B Quit",160,116,mint);
        text(result?"A / B   Leave":"Entry fee is not refunded",160,137);
      }
      frame=requestAnimationFrame(draw);
    }
    const keyName={ArrowUp:"up",ArrowLeft:"left",ArrowRight:"right",ArrowDown:"down",z:"a",Z:"a"," ":"a",Enter:"a"};
    const release=e=>held.delete(keyName[e.key]);
    const pause=()=>{held.clear();paused=true;};
    document.addEventListener("keyup",release,true);window.addEventListener("blur",pause);
    draw(last);
    return GbaMenus.keys((k,e)=>{
      if(result)return k==="a"||k==="b"?result:undefined;
      if(ask){
        if(e.repeat)return;
        const quit=ask.key(k);
        if(quit===undefined)return;
        ask=null;
        return quit?null:undefined;
      }
      if(k==="b"){held.clear();ask=KamurochoQuit(canvas);return;}
      if(k==="start"&&!e.repeat){if(paused)paused=false;else pause();return;}
      if(paused){if(k==="a")paused=false;return;}
      held.add(k);
      if(!e.repeat||delta[k])game.key?.(k,time,e.repeat);
    }).finally(()=>{
      cancelAnimationFrame(frame);
      document.removeEventListener("keyup",release,true);window.removeEventListener("blur",pause);
    });
  }

  async function arena(player,scene){
    const beaten=[];
    let wins=0;
    while(wins<3){
      const team=await UltimaxScreen.party(player);
      const hero=team.find(f=>f.key==="player");
      const enemy=Ultimax.yakuza(["Challenger","Veteran","Champion"][wins],Math.min(100,hero.lv+wins),["thug","biker","punk"][wins]);
      const fight=Ultimax.create(team,[enemy]);
      fight.useItem=(f,n)=>KamurochoStreets.use(player.realms,f,n);
      const outcome=await UltimaxScreen.battle(scene,fight,player.realms,{confirmRun:true});
      UltimaxParty.finish(player,team,fight);
      if(outcome!=="won")break;
      beaten.push(enemy);wins++;
    }
    return {beaten,score:wins,payout:[0,200,600,2500][wins],message:wins+" of 3 matches won."};
  }
  async function run(id,player,scene){
    if(id==="arena")return arena(player,scene);
    if(id==="poker"||id==="blackjack"){
      const name=player.name,pic=Player.LOOKS[player.look]?.front;
      const score=id==="poker"?await PokerScreen.run(scene,Poker.create({name,pic,stakes:Poker.STAKES[0],chips:200}),{confirmLeave:true}):
        await BlackjackScreen.run(scene,Blackjack.create({name,pic,others:[{name:"Nori"},{name:"Fumi"}],coins:200}),undefined,{confirmLeave:true});
      return {score,payout:score*10,message:score+" table chips."};
    }
    if(id==="river"||id==="sea"){
      const sea=id==="sea",rare=Math.random()<.25;
      const level=1+Math.min(9,Math.floor((player.realms.leisure?.best[id]||0)/100));
      const game=FishingGame.create(Math.random,{rod:sea?"good-rod":"old-rod",level,slot:rare?3:0});
      game.treasure=null; // Kanto treasure belongs to a different inventory.
      const catchInfo=FishingGame.result(await FishingGameScreen.run(scene,game,{level,quitPrompt:KamurochoQuit}));
      if(!catchInfo.landed)return null;
      const fish=sea?(rare?"Bluefin tuna":"Sea bream"):(rare?"Nishikigoi":"Carp");
      const score=(sea?250:100)*(rare?3:1)+catchInfo.xpBonus;
      return {score,message:"Landed a "+fish+"!",payout:score*4};
    }
    return consoleGame(scene,player,id);
  }
  async function play(id,{player,scene,show,clearMenu,say,confirm,ultimaxLevels}){
    const [title,fee,help]=G.catalog[id],r=player.realms;
    if(id==="chess"){
      clearMenu();Screen.say("");show("scene");
      try{await ChessScreen.run(scene,r);}
      finally{scene.replaceChildren();show("world");await Overworld.resume();}
      return;
    }
    if(r.yen<fee)return say("You need ¥"+fee+" for "+title+".");
    const best=r.leisure?.best[id];
    await say(help+(best?" Best: "+best+".":""));
    if(!await confirm(title+" for ¥"+fee+"?")||!G.enter(r,id))return;
    clearMenu();Screen.say("");show("scene");
    let result;
    try{result=await run(id,player,scene);}
    finally{scene.replaceChildren();show("world");await Overworld.resume();}
    if(!result)return;
    const paid=G.settle(r,id,result.score,result.payout);
    if(result.beaten?.length){
      const {exp,levels}=UltimaxParty.award(player,UltimaxParty.roster(player),result.beaten);
      await say("Party and reserves: +"+exp+" EXP");
      await ultimaxLevels(levels);
    }
    if(!factories[id]||paid)await say(result.message+"\nCollected ¥"+paid.toLocaleString("en-US")+".");
  }
  return {factories,play};
})();
