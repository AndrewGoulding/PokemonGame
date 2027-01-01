// A realm supplies its roster and opponents. The command screen only consumes Ultimax units.
window.UltimaxScreen=(()=>{
  "use strict";
  const U=Ultimax;
  const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const picture=f=>f.avatar || (f.species?Screen.spriteUrl(f.species,f.form,false,f.shiny):
    "assets/kamurocho/people/"+f.picture+".png");
  const short=f=>f.resource==="Power Points"?"PP":f.resource;
  const bar=(value,max,kind)=>'<div class="um-bar '+kind+'"><i style="width:'+100*value/max+'%"></i></div>';
  const statNames={maxHp:"Health",str:"Strength",def:"Defense",int:"Intelligence",will:"Willpower",spd:"Speed"};
  const delta={up:-1,left:-1,down:1,right:1};
  const roster=UltimaxParty.roster;
  async function party(player,options){
    const team=roster(player,options);
    team.find(f=>f.key==="player").avatar=player.body ? CharacterArt.portrait(player).toDataURL() :
      await CharacterStyle.url("assets/sprites/trainers/front/player_character.png",player);
    if(player.realms.area==="bikini")await Promise.all(team.map(async f=>{
      f.avatar=await DivingHelmet.portrait(picture(f),!f.species);
    }));
    if(player.realms.area==="kamurocho")KamurochoStreets.equip(player.realms,team.find(f=>f.key==="player"));
    return team;
  }
  // Shared by story battles and peaceful recruitment. The caller decides
  // when the proposed lineup becomes permanent.
  async function chooseJoin(scene,p,keys,battle=false){
    const P=UltimaxParty;
    const {candidates,needed,names}=P.planJoin(p,keys);
    if(!needed)return P.prepareJoin(p,keys,new Set());
    const marked=new Set();
    let at=0;
    function draw(){
      const ready=marked.size===needed;
      const rows=candidates.map((f,i)=>
        '<div class="um-row '+(at===i?"chosen":"")+'"><b>'+
        (marked.has(f.key)?"✓ ":"")+esc(f.name)+'</b><span>Lv '+f.lv+'</span></div>'
      ).join("");
      const f=candidates[at],m=f?.record;
      const box=m?p.boxes.findIndex(b=>b.includes(m)):-1;
      const origin=m?(box<0?"Party #"+(p.party.indexOf(m)+1):p.boxNames[box]+" #"+(p.boxes[box].indexOf(m)+1)):"Companion";
      const preview=f?'<img src="'+esc(m?Screen.spriteUrl(m.species,Party.form(m),false,m.shiny):picture(f))+'" alt=""><div>'+esc(origin)+'</div>':"";
      const label=candidates.every(t=>t.record)?"Pokémon":needed===1?"member":"members";
      scene.innerHTML='<div class="um um-pc um-returns"><header>Send to Realm PC<span>'+marked.size+' / '+needed+'</span></header>'+
        '<section>'+rows+'<div class="um-row '+(at===candidates.length?"chosen":"")+'">'+(ready?(battle?"Confirm and fight":"Confirm"):"Choose "+(needed-marked.size)+" more")+'</div></section>'+
        '<aside>'+preview+'<h4>Make room for '+esc(names.join(" and "))+'</h4><div>'+
        (f?"Choose "+needed+" "+label+" to send back.":"Send back "+candidates.filter(t=>marked.has(t.key)).map(t=>esc(t.name)).join(" and ")+(battle?" if you win?":"?"))+
        '</div></aside><footer>↑ ↓ Move　A '+(f?"Mark / unmark":"Confirm")+'　B '+(f?"Cancel":"Revise")+'</footer></div>';
    }
    draw();
    return GbaMenus.keys((k,e)=>{
      const ready=marked.size===needed;
      if(k==="b"){
        if(at!==candidates.length)return null;
        at=0;
      }else if(k==="up"||k==="down"){
        const count=candidates.length+Number(ready);
        at=(at+delta[k]+count)%count;
      }else if(k==="a"&&!e.repeat){
        if(at===candidates.length)return P.prepareJoin(p,keys,marked);
        const id=candidates[at].key;
        if(marked.has(id))marked.delete(id);
        else if(!ready){
          marked.add(id);
          if(marked.size===needed)at=candidates.length;
        }
      }else return;
      GbaMenus.se();draw();
    });
  }
  async function street(scene,player,opponents,options){
    if(options?.joining){
      const join=await chooseJoin(scene,player,options.joining,true);
      if(!join)return null;
      options={join};
    }
    const team=await party(player,options),K=KamurochoStreets,r=player.realms;
    const foes=opponents||K.opponents(team);
    const b=U.create(team,foes);
    b.useItem=(who,name)=>K.use(r,who,name);
    const result=await battle(scene,b,r);
    // Until they join, the two guests cannot be revived at a restaurant.
    // A failed attempt only carries injuries over for the regular party.
    if(options?.join&&result!=="won"){
      const regular=f=>!options.join.incoming.includes(f.key);
      UltimaxParty.finish(player,team.filter(regular),{allies:b.allies.filter(regular),reserve:b.reserve.filter(regular)});
    }else UltimaxParty.finish(player,team,b);
    if(result==="won"&&options?.join)UltimaxParty.commitJoin(player,options.join);
    const loot=K.reward(r,result,foes);
    if(loot)Object.assign(loot,UltimaxParty.award(player,team,foes));
    return loot;
  }
  // Two tiles on the back wall, between the Domino gate and exchange.
  function drawPc(g,x,y){
    const {pc}=KAMUROCHO;
    g.save();g.translate(Math.round(x)+16*pc.x,Math.round(y)+16*pc.y-12);
    const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const dark="#141630",edge="#697499",light="#e9ecff";
    box(3,1,26,26,dark);box(4,2,24,24,edge);box(4,2,23,17,light);
    box(6,4,19,14,dark);box(7,5,17,12,"#2167a6");box(8,6,15,2,"#309dda");
    // Lit PC lettering and keyboard.
    for(const [dx,glyph] of [[10,["11111","10001","11111","10000","10000"]],[17,["11111","10000","10000","10000","11111"]]]){
      glyph.forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==="1")box(dx+i,j+9,1,1,"#92ffff");}));
    }
    box(1,20,30,6,dark);box(2,21,28,3,light);
    for(let i=4;i<21;i+=3)box(i,22,2,1,edge);
    box(25,22,3,1,"#00be92");box(6,25,18,1,"#44496b");
    g.restore();
  }
  function pc(scene,p){
    const P=UltimaxParty;
    const sources=[{name:"Party",list:p.party},...p.boxes.map((box,i)=>({name:p.boxNames[i],list:box.filter(Boolean)})).filter(s=>s.list.length)];
    const companions=P.companions(p.realms,true).map(key=>P.character(p,key));
    if(companions.length)sources.push({name:"Allies",list:companions});
    let source=0,at=0;
    function draw(note){
      const chosen=P.selected(p),{name,list}=sources[source],m=list[at];
      const limit=P.capacity(p.realms),allies=P.companions(p.realms);
      const guest=list===companions;
      const index=record=>guest?allies.indexOf(record?.key):chosen.indexOf(record);
      const start=Math.floor(at/6)*6;
      const rows=list.slice(start,start+6).map((record,i)=>{
        const n=index(record);
        return '<div class="um-row '+(at===start+i?"chosen":"")+'"><b>'+
          (n<0?"":!guest&&n>=limit?"○ ":"✓ ")+esc(guest?record.name:Party.displayNameOrEgg(record))+'</b><span>'+
          (record.egg?"":"Lv "+(guest?record.lv:record.level))+'</span></div>';
      }).join("");
      const slot=index(m);
      const status=!guest&&slot>=limit?"Waiting for a slot":slot>=0?"Selected":!m?"No Pokémon":!guest&&!Party.canFight(m)?"Unavailable":chosen.length>=limit?"Team full":"Available";
      const preview=m&&!m.egg?'<img src="'+esc(guest?picture(m):Screen.spriteUrl(m.species,Party.form(m),false,m.shiny))+'" alt="">':"";
      const count=guest?"Allies "+allies.length+" / "+companions.length:"Pokémon "+Math.min(limit,chosen.length)+" / "+limit;
      const summary=guest?(companions.filter(f=>allies.includes(f.key)).map(f=>esc(f.name)).join(" · ")||"No allies selected"):
        (chosen.map((mon,i)=>esc(Party.displayName(mon))+(i>=limit?" (waiting)":"")).join(" · ")||"No Pokémon selected");
      scene.innerHTML='<div class="um um-pc"><header>REALM PC<span>'+count+'</span></header>'+
        '<section><h4>◀ '+esc(name)+' ▶ <span>'+ (m?at+1:0)+'/'+list.length+'</span></h4>'+rows+'</section>'+
        '<aside>'+preview+'<h4>'+esc(note||status)+'</h4><div>'+summary+'</div></aside>'+
        '<footer>← → Source　↑ ↓ Pick　A '+(slot<0?"Add":"Remove")+'　B Done</footer></div>';
    }
    draw();
    return GbaMenus.keys(k=>{
      const list=sources[source].list;
      let note;
      if(k==="b")return true;
      if(k==="left"||k==="right"){
        source=(source+delta[k]+sources.length)%sources.length;at=0;
      }else if((k==="up"||k==="down")&&list.length)at=(at+delta[k]+list.length)%list.length;
      else if(k==="a"&&list.length){
        if(list===companions){
          if(!P.toggleCompanion(p,list[at].key))note=P.companions(p.realms).includes(list[at].key)?"Required":"Remove one first";
        }else if(!P.toggle(p,list[at]))note=Party.canFight(list[at])?"Remove one first":"Cannot add";
      }else return;
      GbaMenus.se();draw(note);
    });
  }
  async function practice(scene,player){
    let team=await party(player);
    let cursor=0,held=-1,page=0,rotation=0;
    function draw(){
      const f=team[cursor],skills=Object.values(f.abilities),pages=Math.ceil(skills.length/4);
      const rows=Array.from({length:8},(_,i)=>{
        const m=team[i];
        return (i%4===0?'<h4>'+(i?"Reserve":"Active")+'</h4>':'')+
          '<div class="um-row '+(i===cursor?"chosen ":"")+(i===held?"held":"")+'">'+
          (m?'<b>'+esc(m.name)+'</b><span>Lv '+m.lv+'</span>':'—')+'</div>';
      }).join("");
      scene.innerHTML='<div class="um um-team"><header>PARTY <span>EXP '+f.exp+' · '+(f.nextExp?f.nextExp+' to next':'MAX')+'</span></header>'+
        '<div class="um-list">'+rows+'</div><div class="um-details">'+
        '<img src="'+picture(f)+'"><h4>'+esc(f.name)+'</h4>'+
        '<div>'+esc(f.elements.join(' / '))+'</div>'+
        '<div>'+(f.species?"Trait · "+esc(f.trait):esc(f.race || "Yakuza · +25 Heat per attack"))+'</div>'+
        '<section>'+Object.entries(statNames).map(([key,label])=>'<div>'+label+' <b>'+(key==='maxHp'?f.hp+'/':'')+f[key]+'</b></div>').join("")+
        '</section><h4>'+f.resource+' · '+f.mp+'/'+f.maxMp+'</h4>'+
        (pages>1?'<div class="um-pages">Abilities · Left / Right <b>'+(page+1)+' / '+pages+'</b></div>':'')+
        skills.slice(page*4,page*4+4).map(s=>'<div>'+esc(s.name)+' <b>'+s.mp+'</b></div>').join("")+
        '</div><footer>'+(held<0?'A  Move  &nbsp; B  Back <strong>START  Spar</strong>':'A  Place here &nbsp; B  Cancel')+'</footer></div>';
    }
    for(;;){
      draw();
      const action=await GbaMenus.keys(k=>{
        if((k==="left"||k==="right")&&held<0&&Object.keys(team[cursor].abilities).length>4){
          const pages=Math.ceil(Object.keys(team[cursor].abilities).length/4);
          page=(page+pages+delta[k])%pages;
        }else if(delta[k]){cursor=(cursor+team.length+delta[k])%team.length;page=0;}
        else if(k==="b"){
          if(held<0)return "exit";
          held=-1;
        }else if(k==="a"){
          page=0;
          if(held<0)held=cursor;
          else{
            [team[cursor],team[held]]=[team[held],team[cursor]];
            held=-1;
            player.realms.formation=team.map(f=>f.key);
          }
        }else if(k==="start"&&held<0)return "spar";
        else return;
        GbaMenus.se();draw();
      });
      if(action==="exit")return;
      const level=Math.max(...team.map(f=>f.lv));
      const locals=Object.keys(BikiniBottom.residents);
      const foes=player.realms.area==="alefgard" ? Alefgard.opponents(team,player.location,true) :
        player.realms.area==="bikini" ?
        team.slice(0,4).map(()=>BikiniBottom.fighter(locals[rotation++%locals.length],level)) :
        ["Punk","Biker","Thug"].slice(0,Math.min(3,team.length)).map(name=>U.yakuza(name,level,name.toLowerCase()));
      const b=U.create(team,foes,{practice:true});
      await battle(scene,b);
      UltimaxParty.finish(player,team,b);
      team=await party(player);
    }
  }

  function opponentArt(f){
    if(f.picture==="dq-unknown")return '<img src="assets/alefgard/monsters/unknown.svg" alt="Sprite pending">';
    if(f.picture?.startsWith("dq-"))return '<img src="assets/alefgard/monsters/'+esc(f.picture.slice(3))+'.png">';
    const crop=BikiniBottom.residents[f.picture]?.portrait;
    if(!crop)return '<img src="'+picture(f)+'">';
    const [scene,x,y,w,h]=crop;
    return '<svg viewBox="'+[x,y,w,h].join(" ")+'" width="'+w+'" height="'+h+'">'+
      '<image href="assets/bikini-bottom/scene-'+scene+'.png" width="240" height="160"/></svg>';
  }
  async function battle(scene,b,inventory,{confirmRun=false}={}){
    scene.innerHTML='<div class="um um-fight"><header></header><section class="um-stage"></section>'+
      '<section class="um-party"></section><section class="um-actions"></section></div>';
    const node=q=>scene.querySelector(q);
    if(b.foes.some(f=>f.picture?.startsWith("dq-")))node(".um-stage").classList.add("alefgard");
    if(b.alefgardRoom){
      const stage=node(".um-stage");
      stage.style.background='linear-gradient(#0c142044,#080b1988),url("assets/alefgard/rooms/'+b.alefgardRoom+'.png") center / cover';
    }
    if(b.foes.some(f=>BikiniBottom.residents[f.picture]))node(".um-stage").classList.add("bikini");
    const panel=node(".um-actions");
    function paint(state,active=-1,target=-1,fx=null){
      const weather=state.weather.replace(/([a-z])([A-Z])/g,"$1 $2");
      const field=[weather,state.terrain.replace("Terrain","")].filter(Boolean).join(" · ");
      node("header").innerHTML=esc(field||"ULTIMAX")+' <span>Round '+Math.max(1,b.turnNo+(active>=0?1:0))+' · Reserve '+state.reserve+'</span>';
      const hit=(side,i)=>fx?.kind==="hit"&&fx.side===side&&fx.i===i?" hit":"";
      node(".um-stage").innerHTML=state.foes.map((f,i)=>f.hp?
        '<div class="um-foe '+(i===target?"chosen":"")+hit("foe",i)+'"><div>'+esc(f.name)+' '+U.tag(f)+
        bar(f.hp,f.maxHp,"life")+'</div>'+opponentArt(f)+'</div>':'').join("");
      node(".um-party").innerHTML=state.allies.map((f,i)=>
        '<div class="um-card '+(i===active?"chosen":"")+hit("ally",i)+'"><b>'+esc(f.name)+' '+U.tag(f)+'</b>'+
        'Health '+f.hp+'/'+f.maxHp+bar(f.hp,f.maxHp,"life")+short(f)+' '+f.mp+'/'+f.maxMp+
        bar(f.mp,f.maxMp,f.resource==="Heat"?"heat":"points")+'</div>').join("");
    }
    async function pick(title,options,active,targets=false,items=false){
      let at=0;
      const draw=()=>{
        const opt=options[at];
        paint(U.snap(b),active,targets?opt.value:-1);
        const start=Math.floor(at/4)*4;
        panel.innerHTML='<div>'+esc(opt.hint||title)+(options.length>4?' · START '+(1+Math.floor(at/4))+'/'+Math.ceil(options.length/4):'')+'</div><div class="um-grid">'+options.slice(start,start+4).map((o,i)=>
          '<div class="'+(at===i+start?"chosen ":"")+(o.disabled?"disabled":"")+'">'+esc(o.label)+'</div>').join("")+'</div>';
      };
      draw();
      return GbaMenus.keys(k=>{
        if(items&&k==="start")return "items";
        if(k==="start"&&options.length>4){
          const next=(Math.floor(at/4)+1)*4;
          at=next<options.length?next:0;
          GbaMenus.se();draw();return;
        }
        if(k==="b")return null;
        if(k==="a"&&!options[at].disabled)return options[at].value;
        if(!delta[k])return;
        const step=options.length===4&&(k==="up"||k==="down")?2:1;
        at=(at+options.length+delta[k]*step)%options.length;
        GbaMenus.se();draw();
      });
    }
    async function command(i,choices){
      const f=b.allies[i];
      for(;;){
        const act=await pick(f.name+(inventory?" · START Items":" · Choose an action"),["Attack","Abilities","Defend","Run"].map(label=>({label,value:label.toLowerCase()})),i,false,!!inventory);
        if(!act)return null;
        if(act==="items"){
          const K=KamurochoStreets,options=[];
          for(const [name,n] of Object.entries(inventory.streetItems||{})){
            if(!K.items[name].hp&&!K.items[name].mp)continue;
            const left=n-choices.slice(0,i).filter(c=>c?.item===name).length;
            if(left>0)options.push({label:name+" ×"+left,value:name,disabled:!K.usable(f,name),
              hint:K.usable(f,name)?K.describe(name):"No effect on "+f.name});
          }
          if(!options.length){
            panel.textContent="No recovery items available. B  Back";
            await GbaMenus.keys(k=>["a","b"].includes(k)?true:undefined);
            continue;
          }
          const item=await pick("Use on "+f.name,options,i);
          if(item)return {act:"item",item};
          continue;
        }
        if(act==="run"&&confirmRun){
          const quit=await pick("Quit the Coliseum?",[{label:"No",value:false},{label:"Yes",value:true}],i);
          if(!quit)continue;
        }
        if(act==="run"||act==="defend")return {act};
        let ability;
        if(act==="abilities"){
          const skills=Object.values(f.abilities);
          if(!skills.length)continue;
          ability=await pick(f.resource+" · "+f.mp+" available",skills.map(s=>{
            const cost=U.cost(b,f,s);
            const unavailable=U.blocked(b,f,s)||(cost>f.mp?"Need "+cost+" "+f.resource:"");
            return {label:s.name+"  "+cost,value:s,disabled:!!unavailable,hint:unavailable || (s.element + " · " + f.mp + " " + short(f) + " available")};
          }),i);
          if(!ability)continue;
        }
        const cmd=ability?{act:"ability",ability:ability.name}:{act};
        if(ability&&!["one","ally"].includes(ability.target))return cmd;
        const ally=ability?.target==="ally";
        const units=ally?b.allies:b.foes;
        const options=units.flatMap((u,n)=>u.hp&&(!ally||i!==n||ability.name==="Acupressure")?[{label:u.name,value:n,hint:"Target · "+u.elements.join(" / ")}]:[]);
        if(!options.length){
          panel.textContent="No ally to target. Press B to go back.";
          await GbaMenus.keys(k=>["a","b"].includes(k)?true:undefined);
          continue;
        }
        const target=options.length===1?options[0].value:await pick("Choose a target",options,i,!ally);
        if(target!==null)return {...cmd,target};
      }
    }
    b.manualReserves=true;
    async function play(steps){
      for(const step of steps){
        paint(step.snap,-1,-1,step.fx);
        panel.textContent=step.text+"   A  Continue";
        await GbaMenus.keys(k=>k==="a"||k==="b"?true:undefined);
      }
    }
    while(!b.over){
      const slot=U.vacancy(b);
      if(slot>=0){
        const options=b.reserve.flatMap((f,i)=>f.hp?[{label:f.name+" "+f.hp+"/"+f.maxHp,value:i}]:[]);
        const choice=await pick("Replace "+b.allies[slot].name+" · HP",options,slot);
        if(choice!==null)await play(U.replace(b,choice));
        continue;
      }
      const choices=[];
      const alive=b.allies.flatMap((f,i)=>f.hp?[i]:[]);
      for(let n=0;n<alive.length;){
        const i=alive[n],cmd=await command(i,choices);
        if(!cmd){n=Math.max(0,n-1);continue;}
        choices[i]=cmd;
        if(cmd.act==="run")break;
        n++;
      }
      await play(U.turn(b,choices));
    }
    return b.over;
  }
  return {practice,battle,roster,street,party,pc,drawPc,chooseJoin};
})();
