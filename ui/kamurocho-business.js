(()=>{
  "use strict";
  const F=KamurochoNight.factories;
  F.ring=({hud,text,list,bar,roll,finish,delta,mint,red,gold})=>{
    const names=["Aya","Emi","Yumi"],hands=["Rock","Paper","Scissors"];
    let fighter=-1,row=0,hp=100,foe=100,wins=0,tip=roll(3),note="Pick your fighter";
    function key(k){
      if(delta[k])row=(row+3+delta[k])%3;
      if(k!=="a")return;
      if(fighter<0){fighter=row;note="Watch the opponent's tell";return;}
      const move=roll(4)?tip:roll(3),result=(row-move+3)%3;
      note=hands[row]+" vs "+hands[move];
      if(result===1)foe-=row===fighter?50:34;
      else if(result===2)hp-=30+wins*6;
      else note+=" • Draw";
      tip=roll(3);
      if(hp<=0)return finish("Knocked out",wins);
      if(foe<=0){
        if(++wins===3)return finish(names[fighter]+" wins the title!",3,2500);
        hp=foe=100;note="Next challenger!";
      }
    }
    function draw(){
      hud("Bout "+(wins+1)+"/3","↑ ↓ Choose   A Confirm   B Quit");
      text(note,160,43,gold,14);
      if(fighter<0)return list(names.map((n,i)=>n+"    •    Strong "+hands[i]),row,85);
      text(names[fighter],78,65,mint);text("Challenger",242,65,red);
      bar(19,72,118,hp/100);bar(183,72,118,foe/100,red);
      text("Likely move: "+hands[tip],160,101,gold);
      list(hands,row,125);
    }
    return {key,draw};
  };
  F.phone=({hud,text,box,bar,held,finish,clamp,roll,mint,gold,blue,ink})=>{
    const lines=[
      ["I need a quiet evening.","Tea for two?","Disco!","Sing karaoke?"],
      ["I'm starving!","Let's get ramen","Take a walk","Call later"],
      ["I got the job!","Congrats!","Too bad","Who cares?"],
      ["I missed my last train.","Call a cab?","Run faster","So what?"],
      ["I love the ocean.","Beach trip?","Mountain hike?","Go bowling?"]
    ];
    let row=0,x=160,y=115,left=9,score=0,offset=roll(3);
    function target(i){return 160+Math.sin(left*(1+row*.12)+i*2)*96;}
    function next(){
      if(++row===lines.length)return finish(score>=4?"A second call!":"Call ended",score,score>=4?1200:0);
      offset=roll(3);left=9;
    }
    function tick(dt){
      x=clamp(x+dt*154*(held.has("right")-held.has("left")),6,314);
      y=clamp(y+dt*154*(held.has("down")-held.has("up")),62,182);
      left-=dt;if(left<=0)next();
    }
    function key(k){
      if(k!=="a")return;
      for(let i=0;i<3;i++)if(Math.abs(y-78-40*i)<=12&&Math.abs(x-target(i))<=54){
        if(i===offset)score++;
        return next();
      }
    }
    function draw(){
      hud("Rapport "+score+"/5","Arrows Aim   A Reply   B Hang up");
      text(lines[Math.min(row,4)][0],160,43,gold,14);bar(25,51,270,left/9);
      for(let i=0;i<3;i++){
        const a=target(i),b=78+i*40;
        box(a-54,b-12,108,24,blue);text(lines[Math.min(row,4)][1+(i+3-offset)%3],a,b+4,mint);
      }
      box(x-6,y-6,12,12,ink);text("+",x,y+5,gold,16);
    }
    return {tick,key,draw};
  };
  F.club=({hud,text,list,bar,delta,roll,finish,gold,mint})=>{
    const talents=["Talk","Dance","Music"],staff=["Jun","Miki","Saki"],energy=[3,3,3];
    let row=0,time=45,guests=0,tips=0,streak=0;
    const queue=()=>({want:roll(3),patience:6+roll(5)});
    const tables=[queue(),queue(),queue()];
    let table=0;
    function tick(dt){
      tables.forEach((a,i)=>{if((a.patience-=dt)<=0){tables[i]=queue();streak=0;}});
      time-=dt;
      if(time<=0||guests===12)finish("Closing time",tips,tips);
    }
    function key(k){
      if(k==="left"||k==="right")table=(table+3+delta[k])%3;
      if(k==="up"||k==="down")row=(row+3+delta[k])%3;
      if(k!=="a"||!energy[row]||guests>=12)return;
      const match=row===tables[table].want;
      streak=match?streak+1:0;
      tips+=(match?150:45)*(streak>=4?2:1);
      energy.forEach((v,i)=>energy[i]=i===row?v-1:Math.min(3,v+1));
      tables[table]=queue();guests++;
    }
    function draw(){
      hud(Math.ceil(time)+"s   "+guests+"/12   ¥"+tips,"← → Table   ↑ ↓ Hostess   A Serve   B Leave");
      text(streak>=4?"FEVER • Double tips":"Match 4 in a row for fever: "+streak,160,43,gold);
      tables.forEach((a,i)=>{
        text((table===i?"▶ ":"")+talents[a.want],60+i*100,69,i===table?gold:mint);
        bar(20+i*100,78,80,a.patience/10);
      });
      list(staff.map((n,i)=>n+"   •   "+talents[i]+"   •   "+(energy[i]?"♥".repeat(energy[i]):"Resting")),row,116);
    }
    return {tick,key,draw};
  };
  F.office=({hud,text,list,delta,roll,finish,gold,mint})=>{
    const lots=["Café","Market","Theater","Hotel"],levels=[0,0,0,0];
    let row=0,day=1,cash=10,manager=0,risk=roll(4);
    const rent=i=>levels[i]*(2+i)*(manager===i?2:risk===i?0:1);
    const cost=i=>(i+2)*2+levels[i]*2;
    function key(k){
      if(k==="up"||k==="down")row=(row+5+delta[k])%5;
      if(k==="left"||k==="right")manager=(manager+4+delta[k])%4;
      if(k!=="a")return;
      if(row<4){
        if(cash>=cost(row)&&levels[row]<3){cash-=cost(row);levels[row]++;}
        return;
      }
      lots.forEach((_,i)=>cash+=rent(i));
      if(day===5)return finish("Closing balance: "+cash+" credits",cash,cash*15);
      day++;risk=roll(4);
    }
    function draw(){
      hud("Day "+day+"/5    "+cash+" credits","↑ ↓ Select   ← → Manager   A Invest / Collect");
      text("Manager doubles rent and protects against raids",160,40,mint);
      text("Raid: "+lots[risk]+"   •   Manager: "+lots[manager],160,57,gold);
      list([...lots.map((n,i)=>n+" Lv."+levels[i]+"   •   "+(levels[i]<3?"Cost "+cost(i):"MAX")+"   •   Rent "+rent(i)),"Collect rent and end day"],row,83);
    }
    return {key,draw};
  };
  F.search=({hud,text,list,box,delta,r,roll,finish,mint,gold,blue})=>{
    const routes=["Dockside • Toughness Z","Warehouse • Staminan X","Foundry • Brass Knuckles"];
    let scout=-1,row=0,attempt=0,hits=0,clock=0,goal=50+roll(220);
    const pointer=()=>160+130*Math.sin(clock*(2+row*.5)*(scout===0?.72:1));
    const width=()=>35-row*7+(scout===1?8:0);
    function tick(dt){clock+=dt;}
    function key(k){
      if(!attempt&&delta[k])row=(row+3+delta[k])%3;
      if(k!=="a")return;
      if(scout<0){scout=row;row=0;return;}
      if(!attempt){attempt=1;clock=0;return;}
      if(Math.abs(pointer()-goal)<=width())hits++;
      goal=50+roll(220);
      if(++attempt<=3+(scout===2?1:0))return;
      if(hits<2+(row===2?1:0))return finish("Scout returned empty-handed",hits);
      const item=routes[row].split(" • ")[1],bag=r.streetItems??={};
      if((bag[item]||0)>=Player.MAX_REALM_BALANCE)return finish("Bag full",hits);
      bag[item]=(bag[item]||0)+1;
      finish("Found "+item+"!",hits);
    }
    function draw(){
      hud(attempt?"Hits "+hits+"   •   Target "+(row===2?3:2):"Expedition",attempt?"A Search inside the green zone":"↑ ↓ Choose   A Confirm   B Quit");
      if(!attempt){
        text(scout<0?"Hire a scout":"Choose your destination",160,55,gold,14);
        return list(scout<0?["Tracker • Slow sweep","Guide • Wider zone","Veteran • Extra try"]:routes,row,91);
      }
      text(routes[row],160,61,gold);box(20,95,280,18,blue);box(goal-width(),95,width()*2,18,mint);
      box(pointer()-2,89,4,30,gold);text("Search "+attempt+" of "+(scout===2?4:3),160,151);
    }
    return {key,tick,draw};
  };
})();
