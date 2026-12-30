// Inventory order matters: B24E 08001248 rolls once per slot on defeat.
// The existing item counters also serve battle scripts and older saves.
window.RescueBag=(()=>{
  "use strict";
  const I=RescueItems,C=RescueCombat,F=RescueFriends;
  const size=20,maxMoney=99999,maxSavings=9999999,maxStorage=999;
  const stack=id=>C.projectiles.includes(id)?99:1;
  const valid=id=>I.catalog.includes(id);
  const storable=id=>valid(id)&&id!==124;
  const amount=(s,id)=>I.quantity(s,id)-Number(id===46&&!!s.bowHolder&&!s.run?.stash?.bow);
  const held=(s,n)=>s.bowHolder===n?46:s.held?.[n]||0;
  const heldQty=(s,n)=>s.heldQty?.[n]||1;
  const blocked=(s,id)=>!!s.run?.sticky?.includes(id)&&!s.bag?.some(v=>v[0]===id&&!v[2]);
  function sticky(s,row){
    row[2]=true;
    const ids=s.run.sticky??=[];
    if(!ids.includes(row[0]))ids.push(row[0]);
  }
  function clean(s){
    delete s.run.sticky;delete s.run.stickyHeld;
    for(const row of s.bag)row.length=2;
  }
  const active=(s,n)=>!s.run?.stickyHeld?.includes(n)&&F.party(s).includes(n)?held(s,n):0;
  // Retain order on reload and after scripts adjust a count directly.
  function slots(s){
    const left=new Map();
    for(const id of I.catalog){
      const qty=amount(s,id);
      if(qty>0)left.set(id,qty);
    }
    const rows=[];
    function add(id,qty,stuck){
      const count=Math.min(left.get(id)||0,qty,stack(id));
      if(!count||rows.length>=size)return;
      rows.push(stuck&&s.run?[id,count,true]:[id,count]);
      left.set(id,left.get(id)-count);
    }
    for(const row of s.bag||[])if(Array.isArray(row)&&Number.isInteger(row[1])&&row[1]>0)add(row[0],row[1],row[2]===true);
    for(const [id] of left)while(left.get(id)>0&&rows.length<size)add(id,stack(id));
    s.bag=rows;
    return rows;
  }
  function count(s){
    let total=0;
    for(const id of I.catalog){
      let qty=amount(s,id);
      const cap=stack(id);
      // A cleansed stack can still occupy a separate slot until sorted.
      if(cap>1&&qty>0)for(const row of s.bag||[]){
        if(row[0]!==id||qty<=0)continue;
        total++;qty-=row[1];
      }
      if(qty>0)total+=Math.ceil(qty/cap);
    }
    return total;
  }
  function fits(s,id,qty=1,stuck=false){
    const cap=stack(id);
    if(cap>1)for(const row of s.bag||[]){
      if(row[0]===id&&!!row[2]===stuck)qty-=cap-row[1];
    }
    return count(s)+Math.ceil(Math.max(0,qty)/cap)+(s.run?.basket?.length||0)<=size;
  }
  function record(s,id,stuck=false){
    if(!s.bag)return;
    if(stack(id)>1){
      const row=s.bag.find(v=>v[0]===id&&!!v[2]===stuck&&v[1]<99);
      if(row){row[1]++;return;}
    }
    if(s.bag.length<size){
      const row=[id,1];
      s.bag.push(row);
      if(stuck)sticky(s,row);
    }
  }
  const compare=(a,b)=>RescueSquare.itemInfo[a][0]-RescueSquare.itemInfo[b][0];
  function sort(s){
    const rows=slots(s);
    rows.sort(([a,x],[b,y])=>compare(a,b)||y-x);
    s.bag=[];
    for(const [id,qty,stuck] of rows)for(let i=0;i<qty;i++)record(s,id,stuck);
  }
  function restore(s,raw){
    s.bank=Number.isSafeInteger(raw?.bank)?Math.max(0,Math.min(maxSavings,raw.bank)):0;
    s.storage={};s.held={};s.heldQty={};
    for(const id of I.catalog){
      const qty=raw?.storage?.[id]??(id===55?raw?.stored:0);
      if(storable(id)&&Number.isInteger(qty)&&qty>0)s.storage[id]=Math.min(maxStorage,qty);
    }
    for(const n of F.members(s)){
      const id=raw?.held?.[n];
      if(valid(id)&&id!==46&&s.bowHolder!==n){
        s.held[n]=id;
        const qty=raw.heldQty?.[n];
        if(Number.isInteger(qty)&&qty>1&&qty<=stack(id))s.heldQty[n]=qty;
      }
    }
    if(s.gear){
      const n=F.leader(s);
      if(!held(s,n)&&I.consume(s,s.gear))s.held[n]=raw.gear;
      delete s.gear;
    }
    s.bag=Array.isArray(raw?.bag)?raw.bag.slice(0,size):[];
    const rows=slots(s);
    // Older runs saved sticky item IDs without slot flags.
    if(s.run&&Array.isArray(raw.run.sticky)){
      for(const id of raw.run.sticky){
        const row=rows.find(v=>v[0]===id);
        if(row&&!rows.some(v=>v[0]===id&&v[2]))row[2]=true;
      }
    }
  }
  function credit(s,qty){
    const gain=Math.min(qty,Math.max(0,maxMoney-s.money));
    s.money+=gain;
    return gain;
  }
  function bank(s,deposit,qty){
    const [src,dst,cap]=deposit?["money","bank",maxSavings]:["bank","money",maxMoney];
    if(s.run||!Number.isInteger(qty)||qty<1||qty>s[src]||s[dst]+qty>cap)return false;
    s[src]-=qty;s[dst]+=qty;
    return true;
  }
  function store(s,id,qty,slot){
    if(slot&&(!s.bag?.includes(slot)||slot[0]!==id||slot[1]<qty))return false;
    if(s.run||!storable(id)||!Number.isInteger(qty)||qty<1||qty>amount(s,id)||(s.storage[id]||0)+qty>maxStorage)return false;
    for(let i=0;i<qty;i++)I.consume(s,id,slot);
    s.storage[id]=(s.storage[id]||0)+qty;
    slots(s);
    return true;
  }
  function withdraw(s,id,qty){
    if(s.run||!storable(id)||!Number.isInteger(qty)||qty<1||qty>99||qty>(s.storage[id]||0)||!fits(s,id,qty))return false;
    for(let i=0;i<qty;i++)I.receive(s,id);
    s.storage[id]-=qty;
    if(!s.storage[id])delete s.storage[id];
    return true;
  }
  function reward(s,id,qty){
    if(fits(s,id,qty)){
      for(let i=0;i<qty;i++)I.receive(s,id);
      return "bag";
    }
    if(!storable(id)||(s.storage[id]||0)+qty>maxStorage)return "full";
    s.storage[id]=(s.storage[id]||0)+qty;
    return "storage";
  }
  function remove(s,n){
    if(s.run?.stickyHeld)s.run.stickyHeld=s.run.stickyHeld.filter(v=>v!==n);
    const id=held(s,n);
    if(id===46){delete s.bowHolder;delete s.hasBow;}
    else if(s.held)delete s.held[n];
    if(s.heldQty)delete s.heldQty[n];
    return id;
  }
  function take(s,n,allowStorage=false){
    const id=held(s,n),qty=heldQty(s,n);
    if(!id||s.run?.stickyHeld?.includes(n))return false;
    if(!fits(s,id,qty)){
      if(!allowStorage||s.run||!storable(id)||(s.storage[id]||0)+qty>maxStorage)return false;
      s.storage[id]=(s.storage[id]||0)+qty;
      remove(s,n);
      return "storage";
    }
    remove(s,n);
    for(let i=0;i<qty;i++)I.receive(s,id);
    return true;
  }
  function give(s,n,id,slot,swap=false){
    const old=held(s,n),quantity=heldQty(s,n);
    if(old&&(!swap||s.run?.stickyHeld?.includes(n)))return false;
    if(!valid(id)||!F.members(s).includes(n)||!amount(s,id)||slot?.[2]||blocked(s,id)||
      id===46&&s.bowHolder)return false;
    const row=slot||slots(s).find(v=>v[0]===id&&!v[2]);
    if(!row||!s.bag.includes(row)||row[0]!==id)return false;
    // The selected slot becomes available for the old item, even in a full bag.
    if(old)remove(s,n);
    if(id===46){
      if(!s.hasBow){s.item46--;s.hasBow=true;}
      s.bowHolder=n;
    }
    else {
      const qty=row[1];
      for(let i=0;i<qty;i++)I.consume(s,id,row);
      if(qty>1)s.heldQty[n]=qty;
      (s.held??={})[n]=id;
    }
    if(old)for(let i=0;i<quantity;i++)I.receive(s,old);
    slots(s);return true;
  }
  function clearEquipment(s){
    const lost=[];
    for(const n of F.party(s)){
      const id=remove(s,n);
      if(id)lost.push([n,id]);
    }
    return lost;
  }
  function lose(s){
    const rows=slots(s),lost=[],kept=[],money=s.money;
    for(let i=0;i<size;i++){
      const loss=RescueMissions.townRoll(s,100)<50;
      if(i<rows.length)(loss?lost:kept).push(rows[i]);
    }
    // Detach the original rows so consuming a duplicate cannot change a surviving slot.
    s.bag=[];
    for(const [id,qty] of lost)for(let i=0;i<qty;i++)I.consume(s,id);
    s.bag=kept;
    const equipment=clearEquipment(s);
    s.money=0;
    return {money,lost,equipment};
  }
  return {size,maxMoney,maxSavings,maxStorage,stack,storable,amount,held,heldQty,active,blocked,sticky,clean,slots,count,fits,record,compare,sort,restore,
    credit,bank,store,withdraw,reward,remove,take,give,clearEquipment,lose};
})();
