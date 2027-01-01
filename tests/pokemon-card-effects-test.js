"use strict";
const assert=require("node:assert/strict");
global.window=global;
require("../data/pokemon-tcg");
require("../data/pokemon-card-art");
require("../game/pokemon-duel");
const D=PokemonDuel,cards=PokemonTCG.flatMap(s=>s.cards);
const card=id=>cards.find(c=>c.id===id||c.name===id);
let seed=123;
function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function mon(id,n=0,t="Grass"){
  return {card:card(id),damage:0,under:[],energy:Array(n).fill(card(t+" Energy")),played:0};
}
function fixture(id="Chansey",def="Chansey"){
  const g=D.create(0,2,rng);
  g.phase="main";g.turn=0;
  g.sides.forEach((p,i)=>{
    p.turns=2;
    p.field=[mon(i?def:id),mon("Machop",1),mon("Squirtle",1,"Water")];
    p.hand=["Blastoise","Bill","Pikachu","Water Energy"].map(card);
    p.discard=["Bill","Grass Energy","Water Energy","Pikachu"].map(card);
  });
  return g;
}
function use(g,kind,index){
  const a=D.actions(g).find(x=>x.kind===kind&&(index===undefined||x.index===index));
  assert(a,kind+" not available for "+g.sides[g.turn].field[0].card.name+" / "+index);
  D.play(g,a);
}
function prepare(m,a){
  m.energy=a.cost.map(t=>card((t==="Colorless"?"Fire":t)+" Energy"));
}
let attacks=0,trainers=0;
for(const c of cards){
  const deck=D.deck(c.id);
  assert.equal(deck.length,60);
  assert(deck.includes(c),c.id);
  for(const x of new Set(deck)){
    if(x.supertype!=="Energy"||x.name==="Double Colorless Energy")
      assert(deck.filter(v=>v.name===x.name).length<=4,x.name);
  }
  if(c.supertype!=="Energy")assert(require("node:fs").existsSync(__dirname+"/../"+PokemonCardArt[c.id]),c.id);
  for(const [i,a] of (c.attacks||[]).entries()){
    for(const heads of [true,false]){
      const g=fixture(c.id);
      const [p,q]=g.sides,m=p.field[0];
      m.damage=10;
      q.field[0].energy=[card("Water Energy")];
      if(a.name==="Dream Eater")q.field[0].status="Asleep";
      if(a.name==="Mirror Move")m.last={damage:20,status:[]};
      if(a.name==="Call for Family"||a.name==="Sprout")p.deck.push(c);
      prepare(m,a);
      let count=0;
      g.rng=()=>heads&&count++<6?0.01:.99;
      use(g,"attack",i);
      assert(g.phase==="over"||g.turn===1||g.phase==="promote",c.id);
      assert(g.sides.every(s=>s.field.every(u=>Number.isFinite(D.hp(u))&&D.hp(u)>0)),c.id);
    }
    attacks++;
  }
  if(c.supertype==="Trainer"){
    const g=fixture("Squirtle");
    const [p,q]=g.sides;
    const m=p.field[0];
    m.damage=10;m.energy=[card("Grass Energy")];m.poison=10;
    if(c.name==="Devolution Spray"){m.under=[m.card];m.card=card("Wartortle");}
    p.hand.unshift(c);
    use(g,"trainer",0);
    assert(!p.hand.includes(c)||c.name==="Bill");
    trainers++;
  }
}
console.log(cards.length+" decks, "+attacks+" printed attacks on both flip paths and "+trainers+" Trainers exercised.");
for(const [id,move,condition] of [["Abra",0,"Paralyzed"],["Drowzee",1,"Confused"],["Jigglypuff",0,"Asleep"]]){
  const g=fixture(id),[p,q]=g.sides,m=p.field[0];
  prepare(m,m.card.attacks[move]);
  g.rng=()=>condition==="Asleep"?.9:.1;
  use(g,"attack",move);
  assert.equal(q.field[0].status,condition);
  if(condition!=="Confused")assert(!D.actions(g).some(a=>["attack","retreat"].includes(a.kind)));
  use(g,"end");
  if(condition==="Paralyzed")assert(!q.field[0].status);
}
{
  const g=fixture("Nidoking"),[p,q]=g.sides;
  prepare(p.field[0],card("Nidoking").attacks[1]);
  use(g,"attack",1);
  assert.equal(q.field[0].poison,20);
  assert.equal(q.field[0].damage,40);
  use(g,"end");
  assert.equal(q.field[0].damage,60);
}
{
  const g=fixture("Alakazam"),[p,q]=g.sides;
  p.field[0].damage=20;
  use(g,"power",0);
  assert.equal(p.field[0].damage,10);
  assert.equal(p.field[1].damage,10);
  q.field.push(mon("Muk"));
  assert(!D.actions(g).some(a=>a.kind==="power"));
  q.field.at(-1).status="Paralyzed";
  assert(D.actions(g).some(a=>a.kind==="power"));
}
{
  const g=fixture("Blastoise"),p=g.sides[0];
  use(g,"attach",3);
  assert(!p.attached);
  p.hand=[card("Fire Energy")];
  use(g,"attach",0);assert(p.attached);
}
{
  const g=fixture("base1-21"),[p,q]=g.sides;
  p.field[0].under.push(card("Voltorb"));
  use(g,"power",0);
  assert.equal(g.phase,"promote");
  assert.equal(q.prizes.length,5);
  use(g,"promote");
  assert.equal(g.turn,0);
  assert.equal(D.total(p.field[0]),3);
  assert(p.discard.includes(card("Voltorb")));
}
{
  const g=fixture("Ditto","Charizard"),p=g.sides[0];
  p.field[0].energy=[card("Double Colorless Energy"),card("Double Colorless Energy")];
  assert(D.actions(g).some(a=>a.kind==="attack"));
  assert.equal(D.hp(p.field[0]),120);
  use(g,"attack",0);
  assert.equal(p.field[0].energy.length,0);
}
{
  const g=fixture("Machop","Mr. Mime");
  const [p,q]=g.sides;
  p.field[0]=mon("Hitmonchan",3,"Fighting");
  use(g,"attack",1);
  assert.equal(q.field[0].damage,0);
}
for(const c of cards){
  const g=D.create(c.id,0,rng);
  for(let n=0;g.phase!=="over";n++){
    assert(n<700,"stalled "+c.id);
    D.play(g,D.cpu(g));
  }
}
console.log("Conditions, power interactions and 228 full CPU matches passed.");
// Active and passive Pokémon Powers. Use one board per effect so that
// disabling one effect never masks a different power under test.
{
  const g=fixture("Charizard"),p=g.sides[0];
  p.field[0].energy=[card("Double Colorless Energy"),card("Double Colorless Energy")];
  assert(!D.actions(g).some(a=>a.kind==="attack"));
  use(g,"power",0);use(g,"attack",0);
  assert.equal(p.field[0].energy.length,0);
}
{
  const g=fixture("Venusaur"),p=g.sides[0];
  use(g,"power",0);
  assert.equal(p.field[0].energy[0].name,"Grass Energy");
  assert.equal(p.field[1].energy.length,0);
}
{
  const g=fixture("Machop","Machamp");
  g.sides[0].field[0].energy=[card("Fighting Energy")];
  use(g,"attack",0);
  assert.equal(g.sides[0].field[0].damage,10);
}
{
  const g=fixture("Jigglypuff","Snorlax");
  prepare(g.sides[0].field[0],card("Jigglypuff").attacks[0]);
  g.rng=()=>.9;
  use(g,"attack",0);
  assert(!g.sides[1].field[0].status);
}
{
  const g=fixture("Venomoth"),p=g.sides[0];
  use(g,"power",0);
  assert.equal(D.type(p.field[0]),"Fighting");
  assert(!D.actions(g).some(a=>a.kind==="power"));
}
{
  const g=fixture("Vileplume"),p=g.sides[0];
  p.field[1].damage=20;
  g.rng=()=>.1;
  use(g,"power",0);
  assert.equal(p.field[1].damage,10);
}
{
  const g=fixture("Chansey"),p=g.sides[0],cost=D.retreatCost(g,p);
  p.field.push(mon("Dodrio"));
  assert.equal(D.retreatCost(g,p),cost-1);
}
{
  const g=fixture("Mankey");
  use(g,"power",0);
  assert(g.log.at(-1).includes(g.sides[0].deck.at(-1).name));
  assert(!D.actions(g).some(a=>a.kind==="power"));
}
{
  const g=fixture("Squirtle","Aerodactyl");
  g.sides[0].hand=[card("Wartortle")];
  assert(!D.actions(g).some(a=>a.kind==="evolve"));
  g.sides[1].field[0].status="Asleep";
  use(g,"evolve",0);
}
{
  const g=fixture(),p=g.sides[0];
  p.field.push(mon("Dragonite"));
  use(g,"power",3);
  assert.equal(p.field[0].card.name,"Dragonite");
}
{
  const g=fixture("Gengar"),foe=g.sides[1];
  foe.field[0].damage=10;
  foe.field[1].damage=40;
  use(g,"power",0);
  assert.equal(foe.field.length,2);
  assert.equal(g.sides[0].prizes.length,5);
}
for(const [id,damage] of [["base3-6",0],["Kabuto",10]]){
  const g=fixture("Ponyta",id);
  g.rng=()=>.1;g.sides[0].field[0].energy=[card("Double Colorless Energy")];
  use(g,"attack",0);
  assert.equal(g.sides[1].field[0].damage,damage);
}
{
  const g=fixture("Slowbro"),p=g.sides[0];
  p.field[1].damage=20;
  use(g,"power",0);
  assert.equal(p.field[0].damage,10);
}
{
  const g=fixture("Omanyte");
  assert(D.has(g,g.sides[0],"Clairvoyance"));
  g.sides[1].field.push(mon("Muk"));
  assert(!D.has(g,g.sides[0],"Clairvoyance"));
}
{
  const g=fixture("Tentacool"),p=g.sides[0];
  use(g,"power",0);
  assert(p.hand.includes(card("Tentacool")));
  assert.equal(g.phase,"promote");
}
console.log("Power activation, suppression and timing checks passed.");
