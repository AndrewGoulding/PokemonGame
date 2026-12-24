window.RescueQuiz=(()=>{
  "use strict";
  // Atlas order. Base HP and attack come from pokemon_data_fixed.json.
  const heroes={
    Bulbasaur:[20,2,"Vine Whip"],Charmander:[18,3,"Ember"],Squirtle:[20,3,"Bubble"],
    Pikachu:[13,1,"ThunderShock"],Meowth:[18,2,"Scratch"],Psyduck:[12,4,"Water Gun"],
    Machop:[18,2,"Karate Chop"],Cubone:[13,4,"Bone Club"],Eevee:[18,1,"Quick Attack"],
    Chikorita:[23,3,"Razor Leaf"],Cyndaquil:[22,2,"Ember"],Totodile:[18,2,"Water Gun"],
    Treecko:[18,1,"Absorb"],Torchic:[18,1,"Ember"],Mudkip:[18,4,"Water Gun"],Skitty:[19,2,"DoubleSlap"]
  };
  const names=Object.keys(heroes);
  const hero=s=>names.includes(s.hero)?s.hero:"Bulbasaur";
  const stats=s=>heroes[hero(s)];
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
    let pool=questions.slice(0,55);
    return Array.from({length:8},()=>{
      const q=pool[Math.floor(random()*pool.length)];
      pool=pool.filter(other=>other.group!==q.group);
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
