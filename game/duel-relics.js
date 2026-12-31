// Circuit-only rules. Keep the five original save keys intact.
window.CircuitRelics=(()=>{
  "use strict";
  const D=DuelMonsters, C=D.card;
  const tiers=["Common","Rare","Epic","Legendary"],weights=[55,30,12,3];
  const descriptions={},rarity={},seals={};
  function add(tier,name,text){
    descriptions[name]=text;
    rarity[name]=tiers[tier];
  }
  add(0,"Repair chip","Recover 250 LP after each victory.");
  add(0,"Gold circuit","Earn 250 extra DP per victory.");
  add(0,"Spare sleeve","Win an extra card after each victory.");
  add(0,"Emergency Shield","Reduce the first battle damage you take each duel by 500.");
  add(0,"Magic Barrier","Reduce effect damage you take by 15%.");
  add(0,"Fortress Core","Your Defense Position monsters gain 300 DEF.");
  add(0,"Treasure Detector","Regular duels have a 60% booster drop chance.");
  add(0,"Lucky Coin","Each DP prize has a 20% chance to double.");
  add(0,"Perfect Victory","Recover 1,000 LP for winning without taking damage.");
  add(1,"Coolant cell","Rest sites restore 4,000 LP.");
  add(1,"Warrior's Crest","Your Normal Monsters gain 200 ATK.");
  add(1,"Underdog's Resolve","Below 2,000 LP, your monsters gain 300 ATK.");
  add(1,"First Strike","Your first successful direct attack each duel deals 500 extra damage.");
  add(1,"Vampire Fang","Recover 5% of battle damage dealt, up to 300 LP per duel.");
  add(1,"Cursed Amulet","Your monsters gain 300 ATK. Start each duel down 500 LP, with at least 1 LP.");
  add(1,"Pack Scanner","Choose from three sets for each random booster reward.");
  add(1,"Signal Amplifier","Choose between two rewards at each signal.");
  add(2,"Trade pass","Market purchases cost 30% less.");
  add(2,"Reinforced Duel Disk","Raise your LP limit to 10,000.");
  add(2,"Heart of the Cards","You may redraw your entire opening hand once per duel.");
  add(2,"Collector's Binder","Choose each victory card from three opponent cards.");
  add(3,"Golden Coffin","Start each duel with one extra card.");
  for(const type of YUGIOH_CARDS.types.slice(1,21)){
    const key=type+" Seal";
    seals[D.typeNo(type)]=key;
    add(1,key,"Your "+type+" monsters gain 200 ATK and DEF.");
  }
  const has=(r,k)=>r.relics.includes(k);
  const maxLP=r=>has(r,"Reinforced Duel Disk")?10000:8000;
  const entryLP=r=>Math.max(1,r.lp-(has(r,"Cursed Amulet")?500:0));
  const sample=(a,rng)=>a[Math.floor(rng()*a.length)];
  function roll(r,minimum=0,rng=Math.random){
    const pools=tiers.map((tier,i)=>Object.keys(rarity).filter(k=>i>=minimum&&rarity[k]===tier&&!has(r,k)));
    const total=pools.reduce((n,p,i)=>n+(p.length?weights[i]:0),0);
    if(!total)return null;
    let value=rng()*total;
    const pool=pools.find((p,i)=>p.length&&(value-=weights[i])<0);
    const types=pool.filter(k=>k.endsWith(" Seal"));
    if(!types.length)return sample(pool,rng);
    // Two slots for the whole family. Prefer types in the player's current deck.
    const general=pool.filter(k=>!types.includes(k));
    const key=sample([...general,null,null],rng);
    if(key)return key;
    const matches=types.filter(k=>r.deck.main.some(no=>C.isMonster(no)&&seals[C.type(no)]===k));
    return sample(matches.length?matches:types,rng);
  }

  function duel(relics){
    const active=new Set(relics),owns=k=>active.has(k);
    let shield=false,strike=false,drained=0;
    const state={
      hurt:false,
      boost(d,z,s){
        if(owns(seals[s.type])){s.atk+=200;s.def+=200;}
        if(owns("Warrior's Crest")&&C.kind(z.card.no)==="normal")s.atk+=200;
        if(owns("Fortress Core")&&z.defense)s.def+=300;
        if(owns("Underdog's Resolve")&&d.players[0].lp<2000)s.atk+=300;
        if(owns("Cursed Amulet"))s.atk+=300;
      },
      damage(p,n,why,direct){
        if(p===0){
          if(why==="battle"){
            if(!shield&&owns("Emergency Shield")){shield=true;n=Math.max(0,n-500);}
          }else if(owns("Magic Barrier"))n=Math.floor(n*.85);
          if(n>0)state.hurt=true;
        }else if(direct&&why==="battle"&&!strike&&owns("First Strike")){
          strike=true;n+=500;
        }
        return n;
      },
      async drain(d,n){
        if(!owns("Vampire Fang")||drained>=300||d.players[0].lp<=0)return;
        const gain=Math.min(300-drained,Math.floor(n/20));
        if(gain>0){drained+=gain;await d.heal(0,gain,"relic");}
      },
      async opening(d,count){
        const pl=d.players[0],size=count+Number(owns("Golden Coffin"));
        await d.drawCards(0,size,true);
        if(!d.over&&owns("Heart of the Cards")&&await d.ask(0,{type:"mulligan",options:[{label:"Keep"},{label:"Redraw"}]})===1){
          pl.deck.push(...pl.hand.splice(0));
          D.shuffle(d,pl.deck);
          await d.drawCards(0,size,true);
        }
      }
    };
    return state;
  }
  return {descriptions,rarity,roll,maxLP,entryLP,duel};
})();
