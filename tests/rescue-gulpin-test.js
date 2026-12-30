"use strict";
const assert=require("node:assert/strict");
require("./browser/lib").loadHeadless();
global.Image=class {};
require("../ui/rescue");
const M=RescueMoves,R=Rescue,hero="Bulbasaur",partner="Squirtle";
const list=["Tackle","Growl","Leech Seed","Vine Whip"];
const team=extra=>R.load({hero,partner,money:150,levels:{Bulbasaur:15,Squirtle:5},story:["friends"],
  moves:{Bulbasaur:list,Squirtle:["Tackle","Tail Whip"]},...extra});
async function visit(s,...choices){
  const log=[];
  await RescueScreen.event({realms:{rescue:s}},"Gulpin",{
    say:async pages=>log.push(...[].concat(pages)),
    choose:async(prompt,x,y,items)=>{
      log.push(prompt);
      const choice=choices.shift();
      if(choice===-1||typeof choice==="object")return choice;
      assert(items.includes(choice),JSON.stringify({prompt,choice,items}));
      return items.indexOf(choice);
    }
  });
  assert.equal(choices.length,0);
  return log.join(" ").replaceAll("#W","").replace(/\s+/g," ");
}
(async()=>{
  assert.deepEqual(RescueDirection.linkDialogue.map(g=>Object.keys(g).length),[25,25]);
  const start=["Proceed",hero,"Moves"],end=[-1,-1,"No"];
  const poor=team({money:149});
  assert.match(await visit(poor,...start,"Tackle","Link",...end),/enough money/);
  assert.equal(poor.money,149);assert.deepEqual(M.links(poor,hero),[]);
  const s=team();
  const log=await visit(s,...start,"Vine Whip","Link","Tackle","Delink","Tackle","Set",
    "Tackle","Link","Tackle","Link","Tackle","Link","Tackle","Forget",-1,
    partner,"Moves","Tackle","Deselect","Tackle","Link",...end);
  assert.match(log,/no moves that can be linked/);assert.match(log,/can't be delinked/);
  assert.match(log,/any moves at all/);
  assert.equal(s.money,0);
  const saved=R.load(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(M.links(saved,hero),[list]);
  assert.deepEqual(M.links(saved,partner),[["Tackle","Tail Whip"]]);
  R.begin(saved,0,1);
  assert.equal(saved.run.setMoves[hero],"Tackle");
  assert.deepEqual(saved.run.disabled[partner],["Tackle","Tail Whip"]);
  assert.deepEqual(M.use(saved,hero,"Tackle"),list);
  R.endRun(saved);
  const recall=["Proceed",hero,"Remember","Sleep Powder","Remember","Tackle","Forget"];
  await visit(s,...recall,"No",-1,-1,-1,"No");
  assert.deepEqual(M.links(s,hero),[list]);
  assert.match(await visit(s,...recall,"Yes",-1,"No"),/any moves linked to it/);
  assert.deepEqual(M.known(s,hero),["Sleep Powder"]);
  assert.deepEqual(M.links(s,hero),[]);
  assert(!s.setMoves?.[hero]);
  const t=team();
  await visit(t,...start,{cursor:0,delta:1},"Growl","Link",...end);
  assert.deepEqual(M.known(t,hero),["Growl","Tackle","Leech Seed","Vine Whip"]);
  await visit(t,...start,"Growl","Forget","No","Growl","Forget","Yes",...end);
  assert.deepEqual(M.known(t,hero),["Leech Seed","Vine Whip"]);
  assert.equal(t.money,0);
  assert.match(await visit(team({story:["friends","Fugitives"]}),"Info","Remembering moves","Cancel"),/Zzz/);
  console.log("Gulpin fees, multiple chains, team settings, dungeon use, ordering and linked replacement passed.");
})().catch(e=>{console.error(e);process.exitCode=1;});
