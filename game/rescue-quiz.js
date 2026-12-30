window.RescueQuiz=(()=>{
  "use strict";
  // Starter moves in portrait atlas order.
  const heroes={
    Bulbasaur:"Vine Whip",Charmander:"Ember",Squirtle:"Bubble",
    Pikachu:"ThunderShock",Meowth:"Scratch",Psyduck:"Water Gun",
    Machop:"Karate Chop",Cubone:"Bone Club",Eevee:"Quick Attack",
    Chikorita:"Razor Leaf",Cyndaquil:"Ember",Totodile:"Water Gun",
    Treecko:"Absorb",Torchic:"Ember",Mudkip:"Water Gun",Skitty:"DoubleSlap"
  };
  const names=Object.keys(heroes);
  const hero=s=>names.includes(s.hero)?s.hero:"Bulbasaur";
  function stats(s){
    const name=hero(s),move=heroes[name],p=RescueBattle.profiles[name];
    return [p.hp,p.atk,move,RescueBattle.moves[move.toLowerCase()].pp];
  }
  const matches={
    Hardy:["Charmander","Pikachu"],Docile:["Bulbasaur","Chikorita"],Brave:["Machop","Charmander"],
    Jolly:["Squirtle","Totodile"],Impish:["Pikachu","Cubone"],Naive:["Totodile","Eevee"],
    Timid:["Cyndaquil","Mudkip"],Hasty:["Torchic","Skitty"],Sassy:["Treecko","Torchic"],
    Calm:["Mudkip","Bulbasaur"],Relaxed:["Psyduck","Squirtle"],Lonely:["Cubone","Psyduck"],
    Quirky:["Meowth","Treecko"]
  };
  const natures=Object.keys(matches);
  const {questions,descriptions}=RescueQuizData;
  const types=[["Charmander","Cyndaquil","Torchic"],["Bulbasaur","Chikorita","Treecko"],
    ["Squirtle","Totodile","Mudkip","Psyduck"],["Pikachu"]];
  const partners=name=>["Charmander","Bulbasaur","Squirtle","Pikachu","Chikorita","Totodile",
    "Cyndaquil","Torchic","Treecko","Mudkip"].filter(p=>!types.find(t=>t.includes(name))?.includes(p));
  function sample(random=Math.random){
    // B24E 0803C8B6 rerolls against the full bank, excluding the alien follow-up.
    const used=new Set();
    return Array.from({length:8},()=>{
      let q;
      do q=questions[Math.floor(random()*55)];while(used.has(q.group));
      used.add(q.group);
      return q;
    });
  }
  function result(answers,gender,random=Math.random){
    const scores=natures.map((_,i)=>answers.reduce((total,a)=>total+a[i+1],0));
    // Scan clockwise from a random starting nature, retaining the first maximum.
    const start=Math.floor(random()*scores.length);
    let best=start;
    for(let j=1;j<scores.length;j++){
      const i=(start+j)%scores.length;
      if(scores[i]>scores[best])best=i;
    }
    const nature=natures[best];
    return {nature,name:matches[nature][gender],description:descriptions[best],scores};
  }
  return {names,hero,stats,partners,questions,sample,result};
})();
