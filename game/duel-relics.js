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
  add(0,"Repair chip","Recover 400 LP after each victory.");
  add(0,"Gold circuit","Earn 250 extra DP per victory.");
  add(0,"Spare sleeve","Win an extra card after each victory.");
  add(0,"Emergency Shield","Reduce the first battle damage you take each duel by 500.");
  add(0,"Magic Barrier","Reduce effect damage you take by 25%.");
  add(0,"Fortress Core","Your Defense Position monsters gain 300 DEF.");
  add(0,"Treasure Detector","Regular duels have a 60% booster drop chance.");
  add(0,"Lucky Coin","Each DP prize has a 20% chance to double.");
  add(0,"Perfect Victory","Recover 1,000 LP for winning without taking damage.");
  add(1,"Coolant cell","Rest sites restore all LP.");
  add(1,"Warrior's Crest","Your Normal Monsters gain 200 ATK.");
  add(1,"Underdog's Resolve","Below 2,000 LP, your monsters gain 400 ATK.");
  add(1,"First Strike","Your first successful direct attack each duel deals 500 extra damage.");
  add(1,"Magician's Manuscript","Open with a Spell if your deck has one.");
  add(1,"Vampire Fang","Recover 10% of battle damage dealt, up to 500 LP per duel.");
  add(1,"Cursed Amulet","Your monsters gain 300 ATK. Start each duel down 300 LP, with at least 1 LP.");
  add(1,"Pack Scanner","Choose from three sets for each booster.");
  add(1,"Signal Amplifier","Choose between two rewards at each signal.");
  add(2,"Trade pass","Market purchases cost half price.");
  add(2,"Reinforced Duel Disk","Raise your LP limit to 10,000 and immediately recover 2,000 LP.");
  add(2,"Heart of the Cards","You may redraw your entire opening hand once per duel.");
  add(2,"Monster Beacon","Open with a Level 4 or lower Normal Summon if available.");
  add(2,"Collector's Binder","Choose each victory card from three opponent cards.");
  add(3,"Golden Coffin","Start each duel with one extra card.");
  add(3,"Fusion Chamber","Once per duel, use the Main Phase menu to add a temporary Polymerization to your hand.");
  for(const type of YUGIOH_CARDS.types.slice(1,21)){
    const key=type+" Seal";
    seals[D.typeNo(type)]=key;
    add(1,key,"Your "+type+" monsters gain 250 ATK and DEF.");
  }
  const has=(r,k)=>r.relics.includes(k);
  const maxLP=r=>has(r,"Reinforced Duel Disk")?10000:8000;
  const entryLP=r=>Math.max(1,r.lp-(has(r,"Cursed Amulet")?300:0));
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
    let shield=false,strike=false,fusion=false,drained=0;
    const state={
      hurt:false,
      boost(d,z,s){
        if(owns(seals[s.type])){s.atk+=250;s.def+=250;}
        if(owns("Warrior's Crest")&&C.kind(z.card.no)==="normal")s.atk+=200;
        if(owns("Fortress Core")&&z.defense)s.def+=300;
        if(owns("Underdog's Resolve")&&d.players[0].lp<2000)s.atk+=400;
        if(owns("Cursed Amulet"))s.atk+=300;
      },
      damage(p,n,why,direct){
        if(p===0){
          if(why==="battle"){
            if(!shield&&owns("Emergency Shield")){shield=true;n=Math.max(0,n-500);}
          }else if(owns("Magic Barrier"))n=Math.floor(n*.75);
          if(n>0)state.hurt=true;
        }else if(direct&&why==="battle"&&!strike&&owns("First Strike")){
          strike=true;n+=500;
        }
        return n;
      },
      async drain(d,n){
        if(!owns("Vampire Fang")||drained>=500||d.players[0].lp<=0)return;
        const gain=Math.min(500-drained,Math.floor(n/10));
        if(gain>0){drained+=gain;await d.heal(0,gain,"relic");}
      },
      async opening(d,count){
        const pl=d.players[0],size=count+Number(owns("Golden Coffin"));
        const normal=c=>{
          const e=D.effectOf(c.no);
          return C.isMonster(c.no)&&C.level(c.no)>=1&&C.level(c.no)<=4&&!C.isExtra(c.no)&&
            C.kind(c.no)!=="ritual"&&!e?.specialOnly&&!e?.needsField&&
            !D.tributesFor(c.no,e)&&(!e?.normalIf||e.normalIf(d,0));
        };
        async function draw(){
          let slot=0;
          // Swapping the first qualifying card into a reserved opening slot
          // preserves the other guarantee and never creates an extra copy.
          for(const [key,test] of [["Monster Beacon",normal],["Magician's Manuscript",c=>C.isSpell(c.no)]]){
            if(!owns(key))continue;
            const i=pl.deck.findIndex(test);
            if(i<0)continue;
            [pl.deck[i],pl.deck[slot]]=[pl.deck[slot],pl.deck[i]];
            slot++;
          }
          await d.drawCards(0,size,true);
        }
        await draw();
        if(!d.over&&owns("Heart of the Cards")&&await d.ask(0,{type:"mulligan",options:[{label:"Keep"},{label:"Redraw"}]})===1){
          pl.deck.push(...pl.hand.splice(0));
          D.shuffle(d,pl.deck);
          await draw();
        }
      },
      canFuse:()=>!fusion&&owns("Fusion Chamber"),
      async fuse(d){
        if(!state.canFuse())return;
        fusion=true;
        const card=D.newCard(D.numberOf("Polymerization"),0);
        await d.toHand(card,"relic");
        await d.emit({type:"skill",p:0,name:"Fusion Chamber",card});
      }
    };
    return state;
  }
  return {descriptions,rarity,roll,maxLP,entryLP,duel};
})();
