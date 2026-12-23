// Pure round state. All clocks are in seconds relative to the start of play.
window.KamurochoGames=(()=>{
  "use strict";
  const BUTTONS=["a","up","left","right"];
  function chart(song) {
    const spb = 60 / song.bpm, notes = [], lines = [];
    let k = 0;
    for (const [start, syl] of song.lines) {
      let b = start;
      const line = { start: start * spb, words: [] };
      for (const [text, midi, len] of syl) {
        const t = b * spb, w = { text, t, end: (b + len) * spb, midi };
        line.words.push(w);
        notes.push({ t, midi, len: len * spb });
        // (a prompt on every syllable sung on the beat; which button, by turns as the tune goes up, down or holds)
        if (Math.abs(b - Math.round(b)) < 1e-6) w.prompt = { t, button: BUTTONS[(midi + k++ * 3) % 4], hit: null };
        b += len;
      }
      line.end = b * spb;
      lines.push(line);
    }
    const length = song.chords.length * 4 * spb;
    return { spb, notes, lines, length, prompts: lines.flatMap((l) => l.words.map((w) => w.prompt).filter(Boolean)) };
  }

  // Estimate the pulse from increases in energy in 10 ms windows. Anchor the
  // grid to the strongest recurring attacks and follow nearby drum hits.
  function recordingChart(samples,rate,grid){
    const length=samples.length/rate,flux=[];
    let previous=0;
    for(let i=0;i<Math.floor(length*100);i++){
      let sum=0;
      const end=Math.floor((i+1)*rate/100);
      for(let j=Math.floor(i*rate/100);j<end;j++)sum+=samples[j]*samples[j];
      const energy=Math.sqrt(sum);
      flux.push(Math.max(0,energy-previous));
      previous=energy;
    }
    const peaks=flux.map((n,i)=>n+((flux[i-1]||0)+(flux[i+1]||0))*.5);
    const {spb,offset,end=length-.35}=grid||detectPulse(peaks);
    const prompts=[];
    for(let t=offset;t<Math.min(end,length-.35);t+=spb){
      if(t<1.55)continue;
      const center=Math.round(t*100);
      let hit=center;
      for(let i=center-4;i<=center+4;i++)if(peaks[i]>peaks[hit])hit=i;
      if(!peaks[hit])continue;
      const button=BUTTONS[(prompts.length+Math.floor(prompts.length/8)+Math.round(peaks[hit]*10))%4];
      prompts.push({t:hit/100,button,hit:null});
    }
    if(!prompts.length)throw Error("No playable notes");
    return {spb,length,prompts,lines:[]};
  }
  function detectPulse(peaks){
    let best=0,period=50;
    for(let lag=36;lag<=86;lag++){
      let score=0;
      for(let i=lag;i<peaks.length;i++)score+=peaks[i]*peaks[i-lag];
      if(score>best){best=score;period=lag;}
    }
    if(!best||peaks.length<300)throw Error("No sustained pulse");
    // Fractional periods avoid drift on longer songs.
    let spb=period/100,offset=0;
    best=0;
    for(let n=-20;n<=20;n++){
      const step=period+n/20;
      const weights=new Float64Array(Math.ceil(step));
      for(let i=0;i<peaks.length;i++)weights[Math.floor(i%step)]+=peaks[i];
      weights.forEach((value,i)=>{
        if(value>best){best=value;spb=step/100;offset=i/100;}
      });
    }
    return {spb,offset};
  }

  const disco={id:"disco",title:"Mirrorball Express",bpm:112,drums:"dance",
    // A syncopated lead over the dance beat. The floor chart below uses the downbeats.
    lines:[4,20,36].flatMap(start=>[
      [start,[["",69,.75],["",72,.75],["",74,1],["",77,.5],["",74,1]]],
      [start+4,[["",71,1.5],["",74,.5],["",77,.75],["",76,1]]],
      [start+8,[["",72,.5],["",76,.5],["",79,1.5],["",81,.5],["",79,1]]],
      [start+12,[["",77,1.5],["",76,.5],["",72,1],["",69,.5]]]
    ]),
    chords:Array.from({length:14},(_,i)=>[[50,"min"],[55,"7"],[48,"maj"],[53,"maj"]][i%4])};
  const prizes=["Mochi","Pip","Orbit","Peach","Mint","Nova"];
  function restore(raw){
    const best={},shelf={};
    const caps={ufo:3,bowling:300,batting:10,disco:100};
    // Preserve personal bests for retired songs in older saves.
    for(const id of ["nights","champion","blues"])caps[id]=100;
    for(const song of KARAOKE_RECORDINGS)caps[song.id]=100;
    for(const [id,max] of Object.entries(caps)){
      const n=raw?.best?.[id];
      if(Number.isInteger(n)&&n>=0&&n<=max)best[id]=n;
    }
    for(const name of prizes){
      const n=raw?.shelf?.[name];
      shelf[name]=Number.isSafeInteger(n)&&n>0?n:0;
    }
    return {best,shelf};
  }

  // A triangular sweep with no dependence on rendering speed.
  const sweep=t=>1-Math.abs(t%2-1);
  function crane(random){
    const toys=prizes.map((name,i)=>({name,x:37+78*(i%3)+random()*12,y:54+51*Math.floor(i/3)+random()*10}));
    const s={toys,tries:3,score:0,x:16,y:37,stage:"width"};
    let start=0;
    s.update=(t,k)=>{
      const d=t-start;
      if(s.stage==="grab"){
        if(d<1.4)return;
        if(s.caught){
          s.score++;
          s.toys=s.toys.filter(p=>p!==s.caught);
        }
        if(!--s.tries){s.done=true;return;}
        s.caught=null;s.stage="width";s.x=16;s.y=37;start=t;
        return;
      }
      if(s.stage==="width")s.x=16+208*sweep(d*.64);
      else s.y=37+96*sweep(d*.83);
      if(k!=="a")return;
      start=t;
      if(s.stage==="width")s.stage="depth";
      else{
        s.stage="grab";s.grab=t;
        s.caught=s.toys.find(p=>Math.hypot(p.x-s.x,p.y-s.y)<=13);
      }
    };
    return s;
  }

  // Ten frames. A mark stays pending until its bonus balls are known.
  function tally(frames){
    let total=0;
    return frames.map((f,i)=>{
      const pins=f.reduce((a,b)=>a+b,0);
      const bonus=i===9?0:f[0]===10?2:pins===10?1:0;
      const next=frames.slice(i+1).flat().slice(0,bonus);
      if(next.length<bonus||f.length<2&&f[0]!==10||i===9&&pins>=10&&f.length<3)return null;
      total+=pins+next.reduce((a,b)=>a+b,0);
      return total;
    });
  }
  const rack=Array.from({length:10},(_,i)=>{
    const row=Math.floor((Math.sqrt(8*i+1)-1)/2);
    return {row,x:2*(i-row*(row+1)/2)-row};
  });
  function knock(pins,aim,hook,power){
    // Transfer energy down the two diagonals of the rack. A glancing
    // contact sends a pin away from the ball, leaving splits on thin hits.
    const fallen=new Map();
    if(Math.abs(aim+hook)>4.25)return fallen;
    for(const pin of pins){
      const delta=pin.x-(aim+hook*(1+pin.row*.16));
      let energy=Math.abs(delta)<1.24 ? power-.105*pin.row : 0;
      for(const [other,impact] of fallen){
        if(other.row+1!==pin.row||Math.abs(pin.x-other.x)!==1)continue;
        const away=(pin.x-other.x)*(other.x-aim-hook)>0;
        energy=Math.max(energy,impact-(away ? .22 : .39));
      }
      if(energy>.09)fallen.set(pin,energy);
    }
    return fallen;
  }
  function bowling(){
    const s={frames:[[]],pins:rack,aim:0,hook:0,power:0,stage:"aim",score:0};
    let start=0;
    s.update=(t,k)=>{
      const f=s.frames.at(-1),last=s.frames.length===10;
      if(s.stage==="roll"){
        if(t-start<1.65)return;
        const n=s.fallen.size;
        s.pins=s.pins.filter(p=>!s.fallen.has(p));
        f.push(n);
        const clear=!s.pins.length;
        s.message=clear?(n===10?"Strike!":"Spare!"):(n?n+" pins":"Miss!");
        if(last){
          if(f.length===3||f.length===2&&f[0]+f[1]<10)s.done=true;
          if(clear)s.pins=rack;
        }else if(clear||f.length===2){
          s.frames.push([]);s.pins=rack;
        }
        s.score=tally(s.frames).filter(n=>n!==null).at(-1)||0;
        s.stage="aim";s.aim=s.hook=s.power=0;
      }else if(s.stage==="aim"){
        if(k==="left"||k==="right")s.aim=Math.max(-4,Math.min(4,s.aim+(k==="left"?-.5:.5)));
        if(k==="up"||k==="down")s.hook=Math.max(-2,Math.min(2,s.hook+(k==="up" ? .5 : -.5)));
        if(k==="a"){s.stage="power";s.message="";start=t;}
      }else{
        s.power=sweep((t-start)*1.35);
        if(k==="a"){
          s.fallen=knock(s.pins,s.aim,s.hook,s.power);
          s.stage="roll";s.roll=start=t;
        }
      }
    };
    return s;
  }

  function batting(random){
    const s={pitch:1,score:0};
    function serve(t){
      s.hit=false;s.start=t;s.duration=.75+random()*.68;s.plate=t+.4+s.duration;
      s.curve=random()*2-1;s.swing=null;s.message="";
    }
    serve(0);
    s.update=(t,k)=>{
      if(s.swing===null&&(k==="a"||t>s.plate+.16)){
        s.swing=t;
        const error=t-s.plate;
        s.hit=Math.abs(error)<=.115;
        if(s.hit)s.score++;
        s.message=s.hit?(Math.abs(error)<.042?"Home run!":"Base hit!"):(error<0?"Early!":"Late!");
      }
      if(t>s.plate+1){
        if(s.pitch===10)s.done=true;
        else {s.pitch++;serve(t);}
      }
    };
    return s;
  }
  function rhythm(song,c=chart(song)){
    const dance=song===disco;
    // Each dance cue is two beats long, with at most two steps between tiles.
    if(dance)c.prompts=[1,2,5,7,6,3,4,8,5,1,0,4,2,1,3,7,8,4,6,0,2,4,7,5,3,4]
      .map((tile,i)=>({tile,button:"a",t:(4+2*i)*c.spb}));
    const s={song,chart:c,score:0,index:0,tile:4,combo:0,longest:0};
    let points=0;
    s.update=(t,k)=>{
      if(dance){
        if(k==="up"&&s.tile>=3)s.tile-=3;
        if(k==="down"&&s.tile<6)s.tile+=3;
        if(k==="right"&&s.tile%3<2)s.tile++;
        if(k==="left"&&s.tile%3>0)s.tile--;
      }
      while(s.index<c.prompts.length){
        const p=c.prompts[s.index],error=t-p.t;
        if(error<=.2){
          if(error<-.2||!BUTTONS.includes(k)||dance&&k!=="a")break;
          p.hit=k===p.button&&(!dance||s.tile===p.tile)?(Math.abs(error)<.09?2:1):0;
          k=null;
        }else p.hit=0;
        points+=p.hit;
        s.combo=p.hit?s.combo+1:0;
        s.longest=Math.max(s.longest,s.combo);
        s.message=["Miss","Good","Perfect!"][p.hit];s.feedback=t;
        s.score=Math.round(50*points/c.prompts.length);s.index++;
      }
      if(t>=c.length)s.done=true;
    };
    return s;
  }
  function create(id,random=Math.random){
    if(id==="ufo")return crane(random);
    if(id==="bowling")return bowling();
    if(id==="batting")return batting(random);
    if(id==="disco")return rhythm(disco);
    throw new Error("Unknown arcade game: "+id);
  }
  const mahjongPoints=25000,pointsPerYen=10;
  function cashOutMahjong(r,points){
    if(!Number.isSafeInteger(points)||points<=0)return 0;
    const paid=Math.min(Realms.MAX_YEN-r.yen,Math.floor(points/pointsPerYen));
    r.yen+=paid;
    return paid;
  }
  const fees={mahjong:mahjongPoints/pointsPerYen,ufo:100,bowling:300,batting:200,karaoke:500,disco:500};
  function pay(r,kind){
    const fee=fees[kind];
    if(!Number.isInteger(fee)||!(r.yen>=fee))return false;
    r.yen-=fee;
    return true;
  }
  return {restore,create,rhythm,recordingChart,tally,prizes,disco,fees,pay,mahjongPoints,pointsPerYen,cashOutMahjong};
})();
