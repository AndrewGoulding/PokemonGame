// Only completed overworld steps after purchase count toward the next payout.
window.CeladonRestaurant=(()=>{
  "use strict";
  const requiredLevel=10, price=100000, stepsPerPayout=1000, income=2500, duration=60000;
  const serviceInterval=5000, serviceChance=0.35;
  function buy(p){
    if(!p.flags.gameClear||Barter.level(p)<requiredLevel||p.flags.celadonRestaurant||p.money<price)return false;
    Player.addMoney(p,-price);
    p.flags.celadonRestaurant={steps:0,pending:0,profits:0,best:0};
    return true;
  }
  // Carry old ten-minute saves forward once, including partial progress.
  function migrate(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop || shop.paidThrough==null)return;
    const elapsed=Math.max(0,p.playTimeMs-shop.paidThrough);
    const period=600000;
    shop.pending=(shop.pending||0)+Math.floor(elapsed/period)*rate(shop);
    shop.steps=Math.floor((elapsed%period)*stepsPerPayout/period);
    delete shop.paidThrough;
  }
  function step(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop)return;
    shop.steps=(shop.steps||0)+1;
    if(shop.steps>=stepsPerPayout){
      shop.steps-=stepsPerPayout;
      shop.pending=(shop.pending||0)+rate(shop,p);
    }
  }
  function collect(p){
    const shop=p.flags.celadonRestaurant;
    if(!shop?.pending)return 0;
    const before=p.money;
    Player.addMoney(p,shop.pending);
    const amount=p.money-before;
    shop.pending-=amount;
    shop.profits+=amount;
    return amount;
  }
  const upgrades={
    seating:{label:"More seating",cost:[20000,45000],extra:1000,tip:100},
    menu:{label:"New dish",cost:[15000,35000],extra:750,tip:100},
    decor:{label:"Decor",cost:[15000,30000],extra:500,tip:100},
    staff:{label:"Waitress",cost:[30000,55000,80000,105000],extra:1000,tip:150}
  };
  const bonus=(shop,key)=>Object.entries(upgrades).reduce((sum,[id,u])=>sum+(shop[id]||0)*u[key],0);
  const rate=(shop,p)=>Barter.profit(p,income+bonus(shop,"extra"));
  function invest(p,id){
    const shop=p.flags.celadonRestaurant;
    const cost=shop&&upgrades[id]?.cost?.[shop[id]||0];
    if(!cost||p.money<cost)return false;
    Player.addMoney(p,-cost);
    shop[id]=(shop[id]||0)+1;
    return true;
  }

  // Insert a pair of tables in the aisle before the kitchen. The map renderer
  // uses the same strips for both layers, including the wall above the tables.
  const aisle=8, strip=5;
  let original;
  function syncMap(p){
    const maps=window.WORLD_MAPS;
    if(!maps?.CeladonCity_Restaurant)return;
    original ||= maps.CeladonCity_Restaurant;
    const shop=p.flags.celadonRestaurant;
    const count=shop?.seating||0, staff=shop?.staff||0;
    const current=maps.CeladonCity_Restaurant;
    if((current.expansion||0)===count && (current.staff||0)===staff)return;
    if(!count&&!staff){maps.CeladonCity_Restaurant=original;return;}
    const width=original.width+count*strip;
    const room={...original,width,expansion:count,staff,
      people:original.people.map(n=>({...n,x:n.x<aisle?n.x:n.x+strip*count}))};
    // Split the upper and lower aisles into separate loops even before
    // the first seating upgrade. Keep the doorway and guest seats clear.
    const leftRange=count?3:2;
    const routes=[
      {x:4,y:3,rangeX:leftRange,rangeY:2,movement:"walk_sequence_right_down_left_up"},
      {x:8+strip*count,y:7,rangeX:1,rangeY:count?2:1,movement:"walk_sequence_up_left_down_right"},
      {x:7+strip*Math.min(count,1),y:2,rangeX:1,rangeY:2,movement:"walk_sequence_right_down_left_up"},
      {x:4,y:7,rangeX:leftRange,rangeY:1,movement:"walk_sequence_up_right_down_left"}
    ];
    const greetings=["I’ll help serve orders while you work!","I’ll take care of the far tables!",
      "The drinks are ready! I’ll bring them over.","I’ll check which tables need refills."];
    for(let i=0;i<staff;i++){
      room.people.push({id:original.people.length+i,...routes[i],
        sprite:"bw2_waitress",width:32,height:32,frames:9,drawScale:0.72,script:"CeladonRestaurant_Waitress",
        text:[greetings[i]]});
    }
    for(const key of ["collision","elevation","behavior","encounter"]){
      room[key]=[];
      for(let y=0;y<original.height;y++){
        const row=original[key].slice(y*original.width,(y+1)*original.width);
        const start=y<2?3:0;
        for(let i=0;i<count;i++)row.splice(aisle,0,...row.slice(start,start+strip));
        room[key].push(...row);
      }
    }
    maps.CeladonCity_Restaurant=room;
  }
  // Keep even an empty visit stable through reloads and room renovations.
  const seats=[{x:1,y:6,movement:"face_down"},{x:3,y:3,movement:"face_left"}];
  function visit(p,map,random=Math.random){
    const f=p.flags;
    if(map!=="CeladonCity_Restaurant"){
      delete f.restaurantVisit;
      return;
    }
    if(f.restaurantVisit)return;
    const guests=RaidDens.leaders(f);
    const visit=f.restaurantVisit={};
    if(!guests.length || random()>=0.30)return;
    visit.name=guests[Math.floor(random()*guests.length)].name;
    visit.seat=Math.floor(random()*seats.length);
  }
  // Use the roster name as the key so a renamed rival keeps Blue's lines.
  const guestLines={
    Brock:[
      "These Lava Cookies are delicious! How does the chef get that crunch without burning the edges?",
      "Up for a rock-solid Pokémon battle?",
      "Give your team a rest. I’ll save you a cookie.",
      "You cracked my defense right down the middle!",
      "I got the recipe! Now to bake enough for everyone back in Pewter."
    ],
    Misty:[
      "That first sip of Lemonade after a hundred laps... Nothing beats it!",
      "Race you to the first knockout?",
      "Your team looks tired. Take a breather by the pool!",
      "Whoa! You left me in your wake!",
      "I’m taking a pitcher back to the Gym. My sisters can get their own!"
    ],
    "Lt. Surge":[
      "Now THAT’S a breakfast! One bite and I’m charged up for the day!",
      "Think your squad can take a little voltage?",
      "Get those troops some rest first!",
      "Lights out! You got me, kid!",
      "Raichu heard the cookie tin open from clear across the street!"
    ],
    Erika:[
      "The chef added a little mint to my Lemonade. What a lovely fragrance.",
      "Shall we have a battle before I doze off?",
      "Your Pokémon could use a nap, too. Let them rest.",
      "Oh my! I’m wide awake now!",
      "I think I’ll grow some of that mint at the Gym."
    ],
    Koga:[
      "I came in unnoticed. Then the aroma of these cookies gave me away. My stomach growled!",
      "Can you spot a ninja’s next move in battle?",
      "A wise ninja knows when to rest. Tend to your team.",
      "Fwahaha! You saw through my feint!",
      "Janine would love these. I’ll slip a few into her lunch."
    ],
    Sabrina:[
      "I foresaw every dish on the menu. Somehow the first bite still surprised me. It’s wonderful.",
      "Our battle is less clear. Shall we find out who wins?",
      "I see your Pokémon resting first. Come back then.",
      "So that was the move I couldn’t see.",
      "I see an empty plate in my future. And a second helping."
    ],
    Blaine:[
      "Quiz time! What comes out of a volcano and tastes fantastic with tea? A Lava Cookie!",
      "Ready for the practical exam? One heated battle!",
      "Pop quiz! Where should a tired team go? A Pokémon Center!",
      "Correct! Full marks for that finish!",
      "I asked for a cookie fresh from the oven. I like a challenge!"
    ],
    Lorelei:[
      "They chill the glass before pouring the Lemonade. It stays ice-cold to the last drop!",
      "Care for a battle on the rocks?",
      "Let your Pokémon recover. I can wait for the ice to melt.",
      "You kept your cool better than I did!",
      "Look at that little ice cube. It’s shaped like a Lapras!"
    ],
    Bruno:[
      "I hiked all the way here from Mt. Ember for this meal. Worth every step!",
      "Hoo hah! Will you train with me?",
      "Recovery is part of training. Rest your team first.",
      "Such power! I must train harder!",
      "Machamp ordered four plates. I thought we were sharing."
    ],
    Agatha:[
      "Ha! Oak used to sneak these cookies into the lab. They’re every bit as good as I remember.",
      "Well, youngster? Going to give this old lady a battle?",
      "You call that a fit team? Off to the Pokémon Center with you!",
      "Ha! You’ve got some bite after all!",
      "Gengar, come out of that shadow! I know who took my last cookie."
    ],
    Lance:[
      "Dragonite spotted this place from the air. After that meal, I trust its judgment.",
      "Would you face my dragons in battle?",
      "Your partners need care. A good Trainer puts them first.",
      "You and your Pokémon fought as one!",
      "Dragonite’s already waiting by the door for our takeout."
    ],
    Blue:[
      "I found the best food in Celadon before you did! What do you mean, you know the chef?",
      "Bet I can beat you before my next order gets here. You in?",
      "Go heal your team! I want bragging rights when I win.",
      "What?! My order isn’t even ready yet!",
      "Fine, you won. I still got the last cookie. Smell ya later!"
    ],
    Red:[
      "... ... ...\n...Great cookies.",
      "...Battle?",
      "...Pokémon Center first.",
      "...!\n...Good match.",
      "... ... ...\nPikachu wants another one."
    ],
    Leaf:[
      "I packed these cookies for the walk back to Pallet. They were so good I only made it to the door!",
      "One more battle before I hit the road?",
      "Let’s get your team feeling better before we start.",
      "I almost had you! Just like old times.",
      "I bought another bag for the trip. Hold it for me, will you?"
    ],
    Koichi:[
      "Such a delicate crust! It takes a steady hand to make a cookie this good.",
      "Will you spar with the master of the Fighting Dojo?",
      "A student must know when to rest. Heal your team first.",
      "I bow to your technique!",
      "My students can split a brick, but can they split a cookie evenly?"
    ],
    "Professor Oak":[
      "Remarkable! These cookies taste even better than the ones I had in Lavaridge.",
      "Shall we study your battle technique firsthand?",
      "First things first! Your Pokémon need a trip to the Pokémon Center.",
      "Splendid! I’ll have to revise my notes!",
      "My research suggests a second cookie is in order. Just to be sure!"
    ]
  };
  function guestDialogue(trainer){
    const [greeting,challenge,rest,defeat,after]=guestLines[trainer.name].map(line=>trainer.label+": "+line);
    return {greeting,challenge,rest,defeat,after};
  }

  const specialLooks={
    Blue:["blue",9,"rival_late"],Red:["red_normal",9,"red"],Leaf:["green_normal",9,"green"],
    Koichi:["black_belt",10,"black_belt"],"Professor Oak":["prof_oak",9,"prof_oak"]
  };
  function guest(p){
    const visit=p.flags.restaurantVisit;
    if(!visit?.name)return;
    const trainer=RaidDens.leaders(p.flags).find(t=>t.name===visit.name);
    if(!trainer)return;
    const [sprite,frames,pic]=specialLooks[trainer.name] ||
      [trainer.name.toLowerCase().replace(". ","_"),trainer.name==="Lorelei"?9:3,
       WORLD_TRAINERS[trainer.ids[0]].pic];
    return {id:100,...seats[visit.seat],sprite,width:16,height:32,frames,
      script:"CeladonRestaurant_Guest",trainerName:trainer.label,pic};
  }
  function open(shop={},player){
    // Each expansion adds one table to each row.
    const cols=3+(shop.seating||0), foods=2+(shop.menu||0), patience=2000*(shop.staff||0);
    return {cols,foods,patience,staff:shop.staff||0,assisted:0,serviceIn:serviceInterval,
      player,tipBonus:bonus(shop,"tip"),time:duration,tray:null,served:0,missed:0,streak:0,tips:0,
      tables:Array.from({length:cols*2},(_,i)=>{
        const limit=18000+patience+i*2000;
        return {dish:i%foods,limit,wait:i<cols?limit:-(i-cols+1)*4000};
      })};
  }
  function miss(s,t){
    s.missed++;
    s.streak=0;
    t.wait=-3000;
  }
  function advance(s,ms,random=Math.random){
    // Roll per waitress on shift time, independent of frame rate and pauses.
    while(ms>0 && s.time>0){
      const elapsed=Math.min(ms,s.time,s.serviceIn);
      s.time-=elapsed;
      ms-=elapsed;
      s.serviceIn-=elapsed;
      advanceTables(s,elapsed,random);
      if(s.serviceIn===0){
        s.serviceIn=serviceInterval;
        if(s.time>0)assist(s,random);
      }
    }
  }
  function advanceTables(s,ms,random){
    for(const t of s.tables){
      if(t.wait>0){
        t.wait-=ms;
        if(t.wait<=0)miss(s,t);
      }else if((t.wait+=ms)>=0){
        t.autoTip=0;
        t.dish=Math.floor(random()*s.foods);
        t.wait=t.limit=12000+s.patience+Math.ceil(s.time/10);
      }
    }
  }
  const nextTip=s=>Barter.profit(s.player,400+s.tipBonus+100*Math.min(4,s.streak));
  function complete(s,t){
    const tip=nextTip(s);
    s.served++;
    s.streak++;
    s.tips+=tip;
    t.wait=-4000;
    return tip;
  }
  function assist(s,random){
    for(let i=0;i<s.staff;i++){
      if(random()>=serviceChance)continue;
      // Leave matching orders to the player and prioritize impatient guests.
      let target;
      for(const t of s.tables){
        if(t.wait>0 && t.dish!==s.tray && (!target || t.wait<target.wait))target=t;
      }
      if(!target)break;
      target.autoTip=complete(s,target);
      s.assisted++;
    }
  }
  function serve(s,index){
    if(!s.time||!Number.isInteger(index)||index<0||index>=s.tables.length+s.foods)return;
    if(index>=s.tables.length){
      s.tray=index-s.tables.length;
      return "Picked up";
    }
    const t=s.tables[index];
    if(t.wait<=0)return "Table empty";
    if(s.tray===null)return "Pick up food first";
    const correct=s.tray===t.dish;
    s.tray=null;
    if(!correct){
      miss(s,t);
      return "Wrong order!";
    }
    return "+"+complete(s,t);
  }
  return {price,requiredLevel,serviceInterval,serviceChance,stepsPerPayout,income,buy,migrate,step,collect,invest,upgrades,rate,syncMap,visit,guest,guestDialogue,aisle,strip,open,advance,serve,nextTip};
})();
