// The uploaded dialogue's Part 2 has text fragments, but no scoring or branch table.
// Rejoin the prompts and supply missing choices and weights locally.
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
  // Primary nature earns two points, secondary one.
  const questions=[
    ["A test is coming up. How do you study for it?",
      ["Study hard.","Hardy","Docile"],["At the last second.","Hasty","Relaxed"],["Ignore it and play!","Impish","Jolly"]],
    ["You're going bungee jumping for the first time. Since it's scary, you decide to test the jump with a doll... And the bungee cord snaps! Will you still try to make a jump anyway?",
      ["Yes!","Brave","Naive"],["No!","Timid","Calm"]],
    ["You valiantly fight the aliens... But, you are defeated... An alien says to you... “YOU HAVE IMPRESSED US. IT WAS A PLEASURE TO SEE. JOIN US, AND TOGETHER WE SHALL RULE THE WORLD.” What will you do?",
      ["Rule with the aliens.","Sassy","Quirky"],["Refuse and fight!","Brave","Hardy"]],
    ["A foreign person has started up a conversation with you. To be honest, you don't have a clue what this fellow is saying. How do you reply?",
      ["Haha! Yes. Very funny!","Jolly","Naive"],["Um... Could you say that again?","Calm","Docile"]],
    ["You receive a gift! But you don't know what's in it. You're curious, so what do you do?",
      ["Open it now.","Hasty","Naive"],["Open it later.","Calm","Timid"],["Get someone else to open it.","Quirky","Sassy"]],
    ["Can you sincerely thank someone when you feel grateful?",
      ["Yes.","Docile","Hardy"],["No.","Sassy","Impish"],["I'm too shy.","Lonely","Timid"]],
    ["Do you dream of lounging around idly without much excitement?",
      ["Yes.","Relaxed","Calm"],["No.","Hardy","Hasty"]],
    ["It's a weekend, but no one will play with you... What do you do?",
      ["Go on a trip.","Jolly","Brave"],["Hang around vacantly.","Lonely","Relaxed"],["Huddle in a corner.","Timid","Lonely"]],
    ["There is a person you like... But there's no opportunity to get close. What do you do?",
      ["Bravely declare my love.","Brave","Hasty"],["Might say hello...","Naive","Docile"],["Pull a prank to get attention.","Impish","Quirky"]],
    ["The road forks to the right and left. You are told there is a treasure on the right side. What do you do?",
      ["Instantly go right.","Naive","Hasty"],["It's a trap! Go left.","Quirky","Sassy"],["Think it over.","Calm","Hardy"]]
  ];
  function sample(){
    const pool=questions.slice();
    return Array.from({length:8},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  }
  function result(answers,gender){
    const points={};
    for(const [,first,second] of answers){
      points[first]=(points[first]||0)+2;
      points[second]=(points[second]||0)+1;
    }
    const best=Math.max(...Object.values(points));
    const tied=Object.keys(points).filter(k=>points[k]===best);
    const nature=tied[Math.floor(Math.random()*tied.length)];
    return {nature,name:matches[nature][gender]};
  }
  return {names,hero,stats,sample,result};
})();
