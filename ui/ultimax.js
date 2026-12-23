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
  async function party(player){
    const team=roster(player);
    team.find(f=>f.key==="player").avatar=player.body ? CharacterArt.portrait(player).toDataURL() :
      await CharacterStyle.url("assets/sprites/trainers/front/player_character.png",player);
    if(player.realms.area==="kamurocho")KamurochoStreets.equip(player.realms,team.find(f=>f.key==="player"));
    return team;
  }
  async function street(scene,player,opponents){
    const team=await party(player),K=KamurochoStreets,r=player.realms;
    const foes=opponents||K.opponents(team);
    const b=U.create(team,foes);
    b.useItem=(who,name)=>K.use(r,who,name);
    const result=await battle(scene,b,r);
    UltimaxParty.finish(player,team,b);
    const loot=K.reward(r,result,foes);
    if(loot)Object.assign(loot,UltimaxParty.award(player,team,foes));
    return loot;
  }
  async function practice(scene,player){
    let team=await party(player);
    let cursor=0,held=-1,page=0;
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
      const foes=["Punk","Biker","Thug"].slice(0,Math.min(3,team.length)).map(name=>U.yakuza(name,level,name.toLowerCase()));
      const b=U.create(team,foes,{practice:true});
      await battle(scene,b);
      UltimaxParty.finish(player,team,b);
      team=await party(player);
    }
  }

  async function battle(scene,b,inventory){
    scene.innerHTML='<div class="um um-fight"><header></header><section class="um-stage"></section>'+
      '<section class="um-party"></section><section class="um-actions"></section></div>';
    const node=q=>scene.querySelector(q);
    const panel=node(".um-actions");
    function paint(state,active=-1,target=-1,fx=null){
      const weather=state.weather.replace(/([a-z])([A-Z])/g,"$1 $2");
      const field=[weather,state.terrain.replace("Terrain","")].filter(Boolean).join(" · ");
      node("header").innerHTML=esc(field||"ULTIMAX")+' <span>Round '+Math.max(1,b.turnNo+(active>=0?1:0))+' · Reserve '+state.reserve+'</span>';
      const hit=(side,i)=>fx?.kind==="hit"&&fx.side===side&&fx.i===i?" hit":"";
      node(".um-stage").innerHTML=state.foes.map((f,i)=>f.hp?
        '<div class="um-foe '+(i===target?"chosen":"")+hit("foe",i)+'"><div>'+esc(f.name)+' '+U.tag(f)+
        bar(f.hp,f.maxHp,"life")+'</div><img src="'+picture(f)+'"></div>':'').join("");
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
        if(act==="run"||act==="defend")return {act};
        let ability;
        if(act==="abilities"){
          const skills=Object.values(f.abilities);
          if(!skills.length)continue;
          ability=await pick(f.resource+" · "+f.mp+" available",skills.map(s=>{
            const cost=U.cost(b,f,s);
            const unavailable=U.blocked(b,f,s)||(cost>f.mp?"Need "+cost+" "+f.resource:"");
            return {label:s.name+"  "+cost,value:s,disabled:!!unavailable,hint:unavailable};
          }),i);
          if(!ability)continue;
        }
        const cmd=ability?{act:"ability",ability:ability.name}:{act};
        if(ability&&!["one","ally"].includes(ability.target))return cmd;
        const ally=ability?.target==="ally";
        const units=ally?b.allies:b.foes;
        const options=units.flatMap((u,n)=>u.hp&&(!ally||i!==n||ability.name==="Acupressure")?[{label:u.name,value:n}]:[]);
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
        panel.textContent=step.text;
        await new Promise(resolve=>setTimeout(resolve,Math.min(1650,520+step.text.length*15)));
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
    panel.textContent+="   A  Continue";
    await GbaMenus.keys(k=>k==="a"||k==="b"?true:undefined);
    return b.over;
  }
  return {practice,battle,roster,street,party};
})();
