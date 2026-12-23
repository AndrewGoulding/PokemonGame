window.NightTables=(()=>{
  "use strict";
  function shuffle(cards,rng=Math.random){
    for(let i=cards.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    return cards;
  }
  const score=h=>h.reduce((a,b)=>a+b,0)%10;
  function baccarat(deck){
    const p=[deck.pop()],b=[deck.pop()];
    p.push(deck.pop());b.push(deck.pop());
    const bank=score(b);
    if(Math.max(score(p),bank)<8){
      if(score(p)<=5)p.push(deck.pop());
      const t=p[2];
      if(t==null?bank<=5:bank<=2||bank===3&&t!==8||bank===4&&t>=2&&t<=7||
         bank===5&&t>=4&&t<=7||bank===6&&(t===6||t===7))b.push(deck.pop());
    }
    return [p,b];
  }
  function dice(hand){
    const [a,b,c]=hand.slice().sort();
    if(a===c)return 10+a;
    if(a===1&&b===2&&c===3)return -1;
    if(a===4&&b===5&&c===6)return 8;
    return a===b?c:b===c?a:0;
  }
  const reds=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  function roulette(bet,n){
    if(typeof bet==="number")return bet===n?36:0;
    if(!n)return 0;
    return [reds.includes(n)?"Red":"Black",n%2?"Odd":"Even",n<=18?"Low":"High"].includes(bet)?2:0;
  }

  // Four cards per month. B bright, A animal, R ribbon, P plain.
  const flowers=["BRPP","ARPP","BRPP","ARPP","ARPP","ARPP","ARPP","BAPP","ARPP","ARPP","BARP","BPPP"].join("");
  const month=c=>Math.floor(c/4);
  function yaku(cards){
    const count=s=>cards.filter(c=>flowers[c]===s).length,has=(...all)=>all.every(c=>cards.includes(c));
    const lights=count("B"),rain=has(40);
    let n=lights===5?10:lights===4?(rain?7:8):lights===3&&!rain?5:0;
    if(has(24,36,20))n+=5;
    if(has(1,5,9))n+=5;
    if(has(21,33,37))n+=5;
    if(has(32,8))n+=5;
    if(has(32,28))n+=5;
    return n+Math.max(0,count("A")-4)+Math.max(0,count("R")-4)+Math.max(0,count("P")+Number(has(32))-9);
  }
  function capture(table,pile,card,choice){
    const matches=table.filter(c=>month(c)===month(card));
    if(!matches.length){table.push(card);return;}
    pile.push(card);
    for(const c of matches.length===3?matches:[matches.includes(choice)?choice:matches[0]]){
      pile.push(c);table.splice(table.indexOf(c),1);
    }
  }

  // Positive pieces move north. The extra 8 denotes a promoted piece.
  const glyph=["","P","L","N","S","G","B","R","K","+P","+L","+N","+S","","+B","+R"];
  function shogi(){
    const cells=Array(81).fill(0);
    [2,3,4,5,8,5,4,3,2,0,7,0,0,0,0,0,6,0,1,1,1,1,1,1,1,1,1].forEach((v,i)=>{
      if(v){cells[i]=-v;cells[80-i]=v;}
    });
    return {cells,hands:[Array(8).fill(0),Array(8).fill(0)]};
  }
  const hand=(s,side)=>s.hands[side===1?0:1];
  function targets(cells,i){
    const side=Math.sign(cells[i]),v=Math.abs(cells[i]),to=[];
    function ray(dx,dy,slide=false){
      let x=i%9,y=Math.floor(i/9);
      for(;;){
        x+=dx;y+=dy*side;
        if(x<0||y<0||x>=9||y>=9)break;
        const j=9*y+x;
        if(cells[j]*side<=0)to.push(j);
        if(cells[j]||!slide)break;
      }
    }
    if(v===1||v===2)ray(0,-1,v===2);
    if(v===3){ray(-1,-2);ray(1,-2);}
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
      if(!x&&!y)continue;
      const diag=x*y!==0;
      if(v===8||v===4&&(diag||y===-1)||(v===5||v>=9&&v<=12)&&(!diag||y===-1))ray(x,y);
      if(v===6||v===14){if(diag||v===14)ray(x,y,diag);}
      if(v===7||v===15){if(!diag||v===15)ray(x,y,!diag);}
    }
    return to;
  }
  function apply(s,m,side){
    const h=hand(s,side),c=s.cells;
    if(c[m.to])h[Math.abs(c[m.to])%8]++;
    if(m.from<0)h[-m.from]--;else c[m.from]=0;
    c[m.to]=side*m.piece;
  }
  function checked(c,side){
    const king=c.indexOf(8*side);
    return c.some((v,i)=>v*side<0&&targets(c,i).includes(king));
  }
  function moves(s,side,noDrops=false){
    const c=s.cells,out=[],rank=i=>side===1?Math.floor(i/9):8-Math.floor(i/9);
    function offer(from,to,piece){
      const dest=c[to],old=c[from];
      if(Math.abs(dest)===8)return;
      if(from>=0)c[from]=0;
      c[to]=piece*side;
      const legal=!checked(c,side)&&!(from===-1&&c[to-9*side]===-8*side&&!moves(s,-side,true).length);
      c[to]=dest;
      if(from>=0)c[from]=old;
      if(legal)out.push({from,to,piece});
    }
    const dead=(v,j)=>rank(j)<(v===3?2:v===1||v===2?1:0);
    c.forEach((v,i)=>{
      if(v*side<=0)return;
      const p=Math.abs(v);
      for(const j of targets(c,i)){
        if(!dead(p,j))offer(i,j,p);
        if((p<5||p===6||p===7)&&Math.min(rank(i),rank(j))<3)offer(i,j,p+8);
      }
    });
    if(!noDrops)hand(s,side).forEach((n,p)=>{
      if(!n)return;
      c.forEach((v,j)=>{
        if(v||dead(p,j)||p===1&&c.some((q,i)=>q===side&&i%9===j%9))return;
        offer(-p,j,p);
      });
    });
    return out;
  }
  function cpu(s,legal){
    const value=[0,1,3,4,5,6,8,10,50,6,6,6,6,0,11,13];
    let max=-Infinity,best;
    for(const m of legal){
      const c=s.cells.slice(),p=Math.abs(m.from<0?-m.from:c[m.from]);
      let rating=2*value[c[m.to]]+value[m.piece]-value[p]+Math.random();
      if(m.from>=0)c[m.from]=0;
      c[m.to]=-m.piece;
      if(checked(c,1))rating+=2;
      if(c.some((v,i)=>v>0&&targets(c,i).includes(m.to)))rating-=value[m.piece];
      if(rating>max){best=m;max=rating;}
    }
    return best;
  }
  return {shuffle,score,baccarat,dice,roulette,reds,flowers,month,yaku,capture,shogi,moves,apply,checked,hand,glyph,cpu};
})();
