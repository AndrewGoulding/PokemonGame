"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/pokemon-tcg");
require("../game/pokemon-duel");
const D=PokemonDuel;
let seed=1234;
function rng() {
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296;
}
const byName=new Map([0,1,2].flatMap(i=>D.deck(i)).map(c=>[c.name,c]));
const mon=(name,energy=0,type="Fire")=>({card:byName.get(name),damage:0,under:[],played:0,
  energy:Array(energy).fill(byName.get(type+" Energy"))});
function fixture(m,def) {
  const g=D.create(0,1,rng);
  g.phase="main";
  g.sides.forEach((p,i)=>{
    p.turns=1;
    p.hand=[];
    p.field=[i?def:m,mon("Magmar")];
  });
  return g;
}
const play=(g,kind,index,target)=>D.play(g,{kind,index,target});
{
  const g=fixture(mon("Charmander"),mon("Machop"));
  const p=g.sides[0];
  p.hand=["Fire Energy","Charmeleon","Fire Energy","Potion"].map(n=>byName.get(n));
  play(g,"attach",0,0);
  assert.throws(()=>play(g,"attach",1,0));
  assert.throws(()=>play(g,"evolve",0,0));
  assert.throws(()=>play(g,"attack",1));
  play(g,"end");play(g,"end");
  p.field[0].damage=30;
  play(g,"evolve",0,0);
  assert.equal(D.hp(p.field[0]),50);
  play(g,"trainer",1,0);
  assert.equal(D.hp(p.field[0]),70);
  play(g,"attach",0,0);
  play(g,"retreat",undefined,1);
  assert.equal(p.field[1].energy.length,1);
  assert.equal(p.field[1].under[0].name,"Charmander");
  assert.throws(()=>play(g,"retreat",undefined,1));
}
{
  const g=fixture(mon("Charmander",2),mon("Machop"));
  g.sides[1].field[0].damage=20;
  play(g,"attack",1);
  assert.equal(g.sides[0].field[0].energy.length,1);
  assert.equal(g.sides[0].prizes.length,5);
  assert.equal(g.phase,"promote");
  assert.equal(g.turn,1);
  play(g,"promote",undefined,0);
  assert.equal(g.turn,1);
  assert.equal(g.phase,"main");
  assert.equal(g.sides[1].field[0].card.name,"Magmar");
}
{
  const g=fixture(mon("Machoke",4,"Fighting"),mon("Kangaskhan"));
  g.sides[0].field[0].damage=60;
  play(g,"attack",1);
  assert.equal(g.sides[0].prizes.length,5);
  assert.equal(g.sides[1].prizes.length,5);
  play(g,"promote",undefined,0);
  play(g,"promote",undefined,0);
  assert.equal(g.turn,1);
  assert.equal(g.phase,"main");
}
{
  const g=fixture(mon("Rapidash",3),mon("Seaking",2,"Water"));
  g.rng=()=>0;
  play(g,"attack",1);
  play(g,"attack",1);
  assert.equal(g.sides[0].field[0].damage,0);
  assert(!g.sides[0].field[0].guard);
  play(g,"end");play(g,"attack",1);
  assert.equal(g.sides[0].field[0].damage,60);
}
for (const reason of ["prize","field","deck"]) {
  const g=fixture(mon("Magmar",3),mon("Machop"));
  if (reason==="prize") g.sides[0].prizes.length=1;
  if (reason==="field") g.sides[1].field.pop();
  if (reason==="deck") g.sides[1].deck=[];
  if (reason==="deck") play(g,"end"); else play(g,"attack",1);
  assert.equal(g.winner,0);
  assert.deepEqual(D.actions(g),[]);
}
function allCards(p) {
  return [...p.deck,...p.hand,...p.discard,...p.prizes,...p.field.flatMap(m=>[m.card,...m.energy,...m.under])]
    .map(c=>c.id).sort();
}
for (let i=0;i<90;i++) {
  const g=D.create(i%3,Math.floor(i/3)%3,rng);
  const original=g.sides.map(allCards);
  for (const p of g.sides) {
    assert.equal(p.hand.length,7);
    assert.equal(p.prizes.length,6);
    assert.equal(allCards(p).length,60);
  }
  let steps=0;
  while (g.phase!=="over") {
    assert(++steps<1000);
    D.play(g,D.cpu(g));
    for (const p of g.sides) {
      assert(p.field.length<=6);
      assert(p.field.every(m=>D.hp(m)>0));
    }
  }
  assert.deepEqual(g.sides.map(allCards),original);
}
console.log("Pokémon rules, win conditions and 90 full matches across all nine pairings passed.");
