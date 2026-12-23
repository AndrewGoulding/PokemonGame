// GameWith's DQ1 HD-2D boss list and dungeon guides supply locations and groups.
// Combat stats, attacks and pacing are tuned for the local Ultimax party.
window.AlefgardStory=(()=>{
  "use strict";
  const events={
    bandits:{ids:[105,106,106],arrival:true,move:"Axe Swing",
      intro:"Robbin' 'Ood: Two lookouts and still they walk right in! Get them!",
      win:"The bandits scatter. A voice echoes from the level below."},
    sorcerer:{ids:[107],requires:"bandits",move:"Cinder Storm",magic:"Fire",
      intro:"The Sorcerer closes his book. Sparks tumble from its pages.",
      win:"The spell breaks. The road to the faeries lies south of here."},
    knights:{ids:[50,51,51,51,51],arrival:true,move:"Iron Cleave",
      intro:"A knight signals four shadows to surround the village.",
      win:"The villagers return. They warn of a swarm on Weeping Isle."},
    green:{ids:[108],move:"Flame Breath",magic:"Fire",
      intro:"A dragon uncoils behind the violet barrier. A voice calls for help!",
      win:"The barrier dissolves. The princess is free to return to Tantegel."},
    mirages:{ids:[110,110,110],move:"Night Mist",magic:"Dark",
      intro:"The same shadow crosses the trail three times. The mist closes in.",
      win:"Sunlight reaches the trail again."},
    golem:{ids:[111],arrival:true,move:"Stone Fist",
      intro:"The stones at Cantlin's gate rise into a towering guardian.",
      win:"The gatekeeper stands aside. Cantlin is open."},
    swarm:{ids:[75,75,75,75,75,75],arrival:true,move:"Fire Spit",magic:"Fire",
      intro:"Six pairs of wings beat against the cavern roof!",
      win:"A cry rings out across the water. Return to Faerie Village."},
    zombies:{ids:[87,87],arrival:true,move:"Grave Breath",magic:"Dark",
      intro:"Two skeletal dragons descend on the village!",
      win:"The faeries gather beneath the trees. Their home is safe again."},
    spiketail:{ids:[112],move:"Tail Sweep",
      intro:"Spiketail swoops over Kol and calls out across the valley.",
      win:"The villagers come out of hiding."},
    gore:{ids:[113],arrival:true,move:"Tempest",magic:"Air",
      intro:"Rain lashes the summit. Goregoyle dives through the clouds.",
      win:"The rain eases. A shaft of light falls on the shrine."},
    armageddon:{ids:[114],arrival:true,move:"Ruinous Slash",
      intro:"A suit of armour stirs before the altar. Four blades flash.",
      win:"The shrine falls silent. The spirits can rest."},
    knight:{ids:[109],move:"Black Blade",
      intro:"A mailed figure steps from the ruins of Damdara.",
      win:"The knight falls. Nothing moves in the ruined streets."},
    lord:{ids:[115,116],move:"Inferno",magic:"Fire",
      intro:"Dragonlord: You came all this way for a crown? See what lies beneath it.",
      win:"The Dragonlord falls. Dawn breaks over Alefgard."},
    cannibox:{ids:[34],move:"Snap",intro:"The lock snaps shut like a jaw!",win:"The Cannibox falls still."},
    mimic:{ids:[82],move:"Devour",intro:"The chest springs to life!",win:"The Mimic goes still."}
  };
  const cleared=(p,id)=>p.realms.alefgardCleared?.includes(id);
  function restore(r,raw){
    const ids=raw?.alefgardCleared;
    if(Array.isArray(ids))r.alefgardCleared=Object.keys(events).filter(id=>ids.includes(id));
  }
  function pending(p,marker){
    let id=marker.id;
    if(id==="village"){
      if(!cleared(p,"knights"))return "knights";
      return cleared(p,"swarm")&&!cleared(p,"zombies")?"zombies":null;
    }
    return events[id]&&!cleared(p,id)?id:null;
  }
  function complete(p,id,result){
    if(result!=="won"||!Object.hasOwn(events,id)||cleared(p,id))return false;
    (p.realms.alefgardCleared??=[]).push(id);
    return true;
  }
  function battle(team,id,seed){
    const event=events[id];
    const level=(team.find(f=>f.key==="player")||team[0]).lv;
    const monster=(key,i)=>{
      const f=Alefgard.fighter(key,level);
      const leader=i===0&&![75,87,110].includes(key);
      const scale=key===116?3.6:leader?(event.ids.length===1?2.9:2.1):1;
      f.hp=f.maxHp=Math.round(f.hp*scale);
      const move=key===116?"Dragonfire":key===75?"Fire Spit":key===51?"Shadow Cut":key===106?"Club":event.move;
      const magic=key===75?"Fire":event.magic;
      f.abilities={[move]:{name:move,kind:magic?"magic":"phys",power:leader||key===116?90:52,
        element:magic||"Neutral",mp:2,target:magic&&leader||key===116?"all":"one"}};
      return f;
    };
    const foes=event.ids.map(monster);
    const summons=id==="spiketail"?[4,11].map(turn=>({turn,units:[monster(75,1),monster(75,2)]})):undefined;
    // The second form replaces the first in the same battle, preserving vitals.
    const active=id==="lord"?1:4;
    return {foes,battle:Ultimax.create(team,foes.slice(0,active),{bench:foes.slice(active),seed,summons})};
  }
  function arrival(p){
    const room=AlefgardInteriors.rooms[p.location.map];
    const sign=room?.signs.find(s=>s.kind==="boss"&&events[pending(p,s)]?.arrival);
    return sign;
  }
  const strides=new WeakMap();
  function step(p,random=Math.random){
    const {map,x,y}=p.location,room=AlefgardInteriors.rooms[map];
    const sign=World.signAt(map,x,y);
    if(sign?.to||sign?.kind==="boss"&&pending(p,sign))return {type:"alefgard-room",sign};
    if(!room?.hostile||room.signs.some(s=>Math.max(Math.abs(s.x-x),Math.abs(s.y-y))<=1))return;
    const n=(strides.get(p)||0)+1;
    strides.set(p,n);
    if(n<10||random()>=.075)return;
    strides.set(p,0);
    return {type:"alefgard-fight",landmark:room.site};
  }
  return {events,restore,pending,complete,battle,arrival,step,cleared};
})();
