window.KamurochoArcade=(()=>{
  "use strict";
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function schedule(out, song, C, t0) {
    const { ctx, master } = out, nodes = [];
    const pulse = ctx.createPeriodicWave(...(() => {
      // (a 25% pulse, the GBA's square channel's)
      const n = 32, re = new Float32Array(n), im = new Float32Array(n);
      for (let i = 1; i < n; i++) im[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * 0.25);
      return [re, im];
    })());
    const tone = (type, f, at, dur, vol, glide) => {
      if(at<ctx.currentTime-.01)return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      if (type === "pulse") o.setPeriodicWave(pulse); else o.type = type;
      o.frequency.setValueAtTime(f, at);
      if (glide) o.frequency.exponentialRampToValueAtTime(glide, at + dur);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.008);
      g.gain.setValueAtTime(vol, at + Math.max(0.01, dur - 0.04)); g.gain.linearRampToValueAtTime(0, at + dur);
      o.connect(g); g.connect(master); o.start(at); o.stop(at + dur + 0.02); nodes.push(o);
    };
    const noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    { const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
    const hit = (at, dur, vol, hp) => {
      if(at<ctx.currentTime-.01)return;
      const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      src.buffer = noise; f.type = "highpass"; f.frequency.value = hp;
      g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
      src.connect(f); f.connect(g); g.connect(master); src.start(at); src.stop(at + dur); nodes.push(src);
    };
    const spb = C.spb;
    // the tune
    for (const n of C.notes) tone("pulse", hz(n.midi), t0 + n.t, Math.max(0.08, n.len * 0.92), 0.11);
    // a bar each: the bass on the root, the chord's notes in turn, the drums
    const Q = { maj: [0, 4, 7], min: [0, 3, 7], "7": [0, 4, 7, 10] };
    song.chords.forEach(([root, q], bar) => {
      const at = t0 + bar * 4 * spb, notes = Q[q];
      for (let b = 0; b < 4; b++) {
        const bt = at + b * spb;
        tone("triangle", hz(root - 12 + (song.drums === "shuffle" && b % 2 ? 7 : 0)), bt, spb * 0.8, 0.2);
        for (let e = 0; e < 2; e++) tone("square", hz(root + 12 + notes[(b * 2 + e) % notes.length]), bt + e * spb / 2, spb * 0.3, 0.025);
        if (song.drums === "dance") { tone("sine", 140, bt, 0.12, 0.5, 40); hit(bt + spb / 2, 0.04, 0.12, 7000); if (b % 2) hit(bt, 0.12, 0.25, 1500); }
        else if (song.drums === "shuffle") { if (b % 2 === 0) tone("sine", 120, bt, 0.12, 0.45, 40); else hit(bt, 0.12, 0.22, 1500); hit(bt + spb * 2 / 3, 0.04, 0.1, 7000); }
        else { if (b === 0) tone("sine", 110, bt, 0.15, 0.4, 40); if (b === 2) hit(bt, 0.15, 0.18, 1500); hit(bt, 0.03, 0.06, 8000); }
      }
    });
    return () => { for (const n of nodes) try { n.stop(); } catch (e) { /* already stopped */ } };
  }

  const games={
    ufo:["UFO CATCHER","A stops the claw left to right,","then front to back. Grab three toys!"],
    bowling:["MACH BOWL","← → aim    ↑ ↓ hook right / left","A starts the meter. A again to bowl."],
    batting:["YOSHIDA BATTING","Watch the pitch speed and curve.","Swing with A as the ball crosses the plate."],
    karaoke:["HEROINE KARAOKE","Press the matching key as the note","crosses the gold ring. Keep the streak!"],
    disco:["MAHARAJA","Move to the gold tile with the D-pad.","Tap A as the outer square closes in."]
  };
  const ink="#100e28",violet="#33245b",pink="#ff5387",aqua="#57f8ee",gold="#ffda73",white="#fff8ed";
  const colors=[pink,aqua,gold,"#ff935f","#7cd995","#bc96ff"];
  const clamp=n=>Math.max(0,Math.min(1,n));

  async function play(canvas,player,kind,story=false){
    const G=KamurochoGames,g=canvas.getContext("2d"),[title,line1,line2]=games[kind];
    const fee=story?0:G.fees[kind];
    const records=player.realms.arcade||G.restore();
    const karaoke=kind==="karaoke";
    if(karaoke)await KaraokeLibrary.load();
    function songbook(){
      if(!karaoke)return kind==="disco"?[G.disco]:[];
      const local=KaraokeLibrary.available();
      return story?[local.find(song=>song.id==="judgement-kiryu")]:local;
    }
    let songs=songbook(),notice="",buffers,closed=false;
    const figures=[-1,0,1].map(step=>CharacterArt.figure(player,0,step));
    if(story){
      const actor=new Image();
      actor.src="assets/world/sprites/"+KAMUROCHO.cast.kiryu.look.sprite+".png";
      await actor.decode().catch(()=>{});
      if(actor.naturalWidth)for(const [i,frame] of [3,0,4].entries()){
        const ctx=figures[i].getContext("2d");
        ctx.clearRect(0,0,16,24);
        ctx.drawImage(actor,frame*16,8,16,24,0,0,16,24);
      }
    }
    let selection=0,phase="lobby",s,id,time=0,origin,frame,out,stop,record;
    const clock=()=>out?out.ctx.currentTime:performance.now()/1000;
    function begin(){
      out=s.song&&GameAudio.output();
      origin=clock()-time;
      if(out)stop=buffers?KaraokeLibrary.start(out,buffers,time):schedule(out,s.song,s.chart,origin);
      phase="play";
    }
    function pause(){
      if(phase!=="play")return;
      time=clock()-origin;stop?.();phase="paused";
    }
    function visibility(){if(document.hidden)pause();}
    function update(k){
      if(phase!=="play")return;
      time=clock()-origin;
      const before=s.score,stage=s.stage;
      s.update(time,k);
      if(s.score>before&&!s.song)GameAudio.se("se_select");
      if(s.stage==="grab"&&stage!=="grab"&&s.caught){
        records.shelf[s.caught.name]++;
        player.realms.arcade=records;
      }
      if(s.done){
        phase="done";stop?.();
        record=s.score>(records.best[id]??0);
        records.best[id]=Math.max(records.best[id]||0,s.score);
        player.realms.arcade=records;
      }
    }
    function pickFiles(){
      const input=document.createElement("input");
      input.type="file";input.multiple=true;input.accept=".mp3,audio/mpeg";
      input.onchange=async()=>{
        if(closed||!input.files.length)return;
        phase="loading";notice="Adding recordings…";
        notice=await KaraokeLibrary.importFiles(input.files);
        songs=songbook();selection=0;phase="lobby";
      };
      input.click();
    }
    async function launch(){
      const song=songs[selection];
      if(player.realms.yen<fee)return;
      buffers=null;
      if(song?.files){
        phase="loading";notice="Preparing the song…";
        try{
          const recording=await KaraokeLibrary.decode(song);
          if(closed)return;
          buffers=recording.buffers;
          s=G.rhythm(song,recording.chart);
        }catch{
          phase="lobby";notice="Could not play this recording. Try another MP3.";return;
        }
      }else s=G.create(song?.id||kind);
      if(!story&&!G.pay(player.realms,kind)){phase="lobby";return;}
      id=song?.id||kind;
      time=0;record=false;notice="";begin();
      if(document.hidden)pause();
    }
    function key(k,e){
      if(k==="b")return story?(phase==="done"?s.score:null):true;
      if(phase==="loading")return;
      if(story&&phase==="done"&&k==="a")return s.score;
      if(e.repeat&&!(kind==="bowling"&&s?.stage==="aim"))return;
      if(phase==="paused"){if(k==="start"||k==="a")begin();return;}
      if(phase==="play"){
        if(k==="start")pause();else update(k);
        return;
      }
      if(karaoke&&k==="up"){pickFiles();return;}
      if(songs.length>1&&(k==="left"||k==="right")){
        notice="";selection=(selection+(k==="left"?-1:1)+songs.length)%songs.length;phase="lobby";
      }
      if(k==="a")launch();
    }

    function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
    function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
    function label(str,x,y,c=white,size=9,align="center",width=226){
      g.font="bold "+size+"px sans-serif";g.textAlign=align;
      g.fillStyle=ink;g.fillText(str,x,y+1,width);g.fillStyle=c;g.fillText(str,x,y,width);
    }
    function outline(x,y,w,h,c){
      box(x,y,w,1,c);box(x,y+h-1,w,1,c);box(x,y,1,h,c);box(x+w-1,y,1,h,c);
    }
    function sky(t){
      box(0,0,240,192,ink);
      for(let i=0;i<9;i++)box(0,21+i*12,240,12,'hsl('+(254+i*5)+' 53% '+(17+i*2)+'%)');
      dot(180,61,24,"#fb7790");
      for(let i=0;i<7;i++)box(154,61+4*i,52,1+i*.3,"#873764");
      for(let i=0;i<18;i++){
        const x=i*14,y=53+i*31%47;
        box(x,y,13,130,ink);box(x+3,y-6,6,6,ink);
        for(let j=0;j<18;j++)if((i*7+j*13)%5<3)box(x+2+j%3*3,y+4+Math.floor(j/3)*6,2,3,["#474371","#883b79","#bd6469"][i%3]);
        if(i%4===1)box(x,y,13,2,Math.floor(t*2+i)%4?pink:gold);
      }
    }
    function toy(i,x,y){
      const c=colors[i],type=i%3;
      for(const d of [-1,1]){
        if(type===2){box(x+d*5-1,y-10,2,6,c);dot(x+d*5,y-11,2,gold);}
        else box(x+d*5-2,y-(type?13:9),4,type?10:6,c);
        box(x+d*4-2,y+5,4,4,c);
      }
      box(x-7,y-6,14,13,c);box(x-9,y-4,18,8,c);
      box(x-4,y+2,8,5,white);box(x-1,y,2,2,ink);
      for(const d of [-1,1]){box(x+d*4-1,y-3,2,3,ink);box(x+d*6-1,y+1,2,1,white);}
    }
    function lobby(t){
      sky(t);
      const song=songs[selection],best=records.best[song?.id||kind]??0;
      label(title,120,40,gold,17);
      if(kind==="ufo"){
        G.prizes.forEach((p,i)=>{
          const x=25+i*38;
          toy(i,x,66+Math.round(2*Math.sin(t*4+i)));
          label(p,x,87,white,8);label("×"+records.shelf[p],x,97,aqua,8);
        });
      }else{
        const step=Math.floor(t*4)%4;
        g.drawImage(figures[step===3?1:step],104,44,32,48);
        if(song)label((songs.length>1?"◀   ":"")+song.title+(song.bpm?"  /  "+song.bpm+" BPM":"")+(songs.length>1?"   ▶":""),120,104,aqua,10);
        else for(const d of [-1,1])ball(120+d*49,72+4*Math.sin(t*3),12,kind==="batting");
      }
      box(0,110,240,58,violet);box(0,110,240,1,pink);
      label(line1,120,126);label(line2,120,139);
      label(notice||"PERSONAL BEST   "+best,120,158,gold);
    }
    function crane(){
      box(7,25,226,119,"#245175");outline(5,23,230,123,aqua);
      for(let i=0;i<12;i++)for(let j=0;j<6;j++)box(10+i*18.5,28+j*19,16,16,"#284268");
      const d=time-s.grab,grab=s.stage==="grab",lift=grab?clamp((d-.5)*1.4):0;
      for(const p of s.toys){
        if(s.caught===p&&d>.5)continue;
        dot(p.x,p.y+6,10,ink);toy(G.prizes.indexOf(p.name),p.x,p.y);
      }
      const x=s.x,y=s.y-lift*(s.y-40);
      if(!grab){
        box(x,26,1,117,gold);
        if(s.stage==="depth")box(8,y,224,1,gold);
      }
      const spread=grab&&d>.45?8:14;
      box(x-1,23,3,y-35,white);
      box(x-7,y-17,14,7,pink);box(x-5,y-16,10,2,white);
      for(const sign of [-1,1]){
        box(x+sign*spread-1,y-10,3,15,white);box(x+sign*(spread-3)-4,y-11,8,2,white);
        box(x+sign*(spread-2)-2,y+5,5,2,white);
      }
      if(s.caught&&d>.5)toy(G.prizes.indexOf(s.caught.name),x,y);
      label(grab?(d<.5?"Closing…":s.caught?s.caught.name+" caught!":"Missed!"):"A   Lock "+s.stage+"    •    "+s.tries+" tries left",120,162,gold,11);
    }
    function ball(x,y,r,baseball){
      dot(x,y,r+1,ink);dot(x,y,r,baseball?white:"#8964d7");
      if(baseball){
        for(const d of [-1,1])for(let j=-2;j<=2;j++)box(x+d*r*(.38+.065*j*j)-1,y+j*r*.32,2,1,pink);
      }else{
        dot(x-r*.42,y-r*.48,r*.19,aqua);
        for(const [a,b] of [[.1,-.3],[.45,-.15],[.14,.14]])dot(x+r*a,y+r*b,r*.13,ink);
      }
    }
    function bowl(){
      const totals=G.tally(s.frames);
      for(let i=0;i<10;i++){
        const x=5+i*23,f=s.frames[i];
        box(x,22,22,23,i===s.frames.length-1?"#7e356b":violet);
        const marks=f?.map((v,j)=>{
          const second=j===1&&f[0]!==10||j===2&&f[0]===10&&f[1]!==10;
          return second&&f[j-1]+v===10?"/":v===10?"X":v||"–";
        });
        label(marks?.join(" ")||i+1,x+11,31,f?gold:"#8276ae",7,"center",21);
        if(totals[i]!=null)label(totals[i],x+11,42);
      }
      for(let i=0;i<93;i++){
        const w=36+i*.64;
        box(116-w,48+i,2*w+8,1,aqua);box(118-w,48+i,2*w+4,1,ink);
        box(120-w,48+i,2*w,1,i%21?"#db9565":"#c97f59");
        for(let j=-4;j<=4;j++)box(120+w*j/5,48+i,1,1,"#eeb77b");
      }
      const rolling=s.stage==="roll",d=time-s.roll;
      for(const p of [...s.pins].reverse()){
        const y=79-p.row*7,x=120+p.x*(11-p.row*.7);
        if(rolling&&s.fallen.has(p)&&d>.82+p.row*.065){
          if(d<1.38)box(x-6,y-5,12,4,white);
          continue;
        }
        dot(x,y-4,4,ink);dot(x,y-5,3.5,white);box(x-2,y-12,4,8,white);dot(x,y-12,2.5,white);box(x-2,y-10,4,2,pink);
      }
      const path=u=>120+(s.aim+s.hook*u*u)*(18-7*u);
      const u=rolling?clamp(d/.85):0;
      if(!rolling)for(let j=0;j<10;j++)box(path(j/10)-1,132-6*j,2,3,ink);
      if(!rolling||d<1.02)ball(path(u),131-u*56,10-4*u,false);
      box(18,145,204,5,violet);box(180,145,42,5,"#24786b");box(18,145,204*s.power,5,gold);
      const message=rolling?(d>.95?s.fallen.size+" pins down":"Rolling…"):
        s.stage==="power"?"A   Release in the green zone":(s.message||"Aim")+"    Hook "+s.hook+"    A   Power";
      label(message,120,164,gold);
    }
    function bat(){
      sky(time);
      for(let j=0;j<70;j++)box(0,88+j,240,1,j%18<9?"#206965":"#235959");
      box(80,130,80,27,"#b06c56");box(101,138,38,6,white);
      box(100,141,40,1,gold);
      const u=clamp((time-s.start-.4)/s.duration),flight=s.swing===null?0:clamp((time-s.swing)*2);
      g.drawImage(figures[1],58,100,40,60);
      g.save();g.translate(89,131);g.rotate(s.swing===null?-1.9:.25+clamp(flight*4)*.85);
      box(0,-1,26,3,gold);box(22,-3,37,7,"#ffba68");g.restore();
      const x=120+36*s.curve*Math.sin(u*Math.PI);
      if(s.hit&&flight)ball(120+65*s.curve*flight,141-112*flight,9-7*flight,true);
      else if(time<s.plate+.21)ball(x,86+55*u*u+Math.max(0,time-s.plate)*135,3+u*6,true);
      label("PITCH  "+s.pitch+" / 10",120,38,gold,11);
      label(s.message||"A   Swing",120,169,aqua,10);
    }
    function lyrics(c,beat){
      const index=c.lines.findIndex(line=>line.end>time);
      const line=c.lines[index],next=c.lines[index+1];
      if(!line||line.start-time>2){
        const stamp=sec=>Math.floor(sec/60)+":"+String(Math.floor(sec%60)).padStart(2,"0");
        label(Math.round(60/c.spb)+" BPM",12,114,aqua,9,"left");
        label(stamp(time)+" / "+stamp(c.length),228,114,white,9,"right");
        for(let i=0;i<4;i++){
          const x=87+16*i,active=i===Math.floor(beat)%4;
          box(x,107,12,7,active?gold:"#65538f");
        }
        return;
      }
      const preview=next&&next.start-line.end<3;
      const y=preview?105:112;
      if(preview)label(next.text,120,122,"#c4b4ef",10);
      // Paint the same run of text twice, clipping the gold layer to the
      // vocalist's progress. Scaling both layers together preserves kerning.
      g.save();
      g.font="bold 14px sans-serif";
      const width=g.measureText(line.text).width;
      g.translate(120,0);
      g.scale(Math.min(1,224/width),1);
      g.textAlign="center";
      g.fillStyle=ink;g.fillText(line.text,0,y+1);
      g.fillStyle=white;g.fillText(line.text,0,y);
      if(time>=line.start){
        let prefix="";
        for(const word of line.words){
          if(time<word.end){
            const left=g.measureText(prefix).width,right=g.measureText(prefix+word.text.trimEnd()).width;
            const edge=left+(right-left)*clamp((time-word.t)/(word.end-word.t));
            g.beginPath();g.rect(-width/2-1,y-16,edge+1,21);g.clip();
            g.fillStyle=gold;g.fillText(line.text,0,y);
            break;
          }
          prefix+=word.text;
        }
      }
      g.restore();
    }
    function rhythm(){
      const c=s.chart,beat=time/c.spb,step=[0,1,2,1][Math.floor(beat*2)%4];
      const cue=c.prompts[s.index],feedback=time-s.feedback<.55?s.message:"";
      sky(time);
      if(kind==="disco"){
        for(const side of [0,184])for(let j=0;j<7;j++){
          const bars=2+Math.floor(6*Math.abs(Math.sin(beat*2+j*.8)));
          for(let n=0;n<bars;n++)box(side+5+j*7,148-n*5,5,3,n<5?aqua:pink);
        }
        for(let i=0;i<9;i++){
          const x=60+i%3*40,y=32+Math.floor(i/3)*40;
          box(x,y,38,38,violet);outline(x,y,38,38,colors[(i+Math.floor(beat))%6]);
          if(cue?.tile===i){
            const r=13+Math.round(11*clamp((cue.t-time)/(2*c.spb)));
            box(x+6,y+6,26,26,gold);outline(x+19-r,y+19-r,2*r,2*r,white);
            if(s.tile!==i)label("A",x+19,y+24,pink,14);
          }
          if(s.tile===i)g.drawImage(figures[step],x+7,y+1,24,36);
        }
        label("COMBO",30,78,aqua,8);label(s.combo,30,97,white,15);
        label(feedback,210,95,gold,10);
        label(!cue?"Finale":s.tile!==cue.tile?"Move to gold":cue.t-time<=.2?"A   Now!":"Hold the tile…",120,165,gold);
      }else{
        g.drawImage(figures[step],100,30,40,60);
        box(137,55,2,36,white);dot(138,54,4,aqua);
        label(feedback,55,60,gold,11);label(s.combo+" combo",192,60,aqua);
        box(0,90,240,39,violet);
        lyrics(c,beat);
        box(0,131,240,38,ink);box(0,149,240,2,violet);
        dot(34,150,14,gold);dot(34,150,12,ink);
        for(const p of c.prompts){
          const x=34+(p.t-time)*89;
          if(p.hit!=null||x>252)continue;
          dot(x,150,10,{a:pink,up:aqua,left:"#ae80f7",right:gold}[p.button]);
          if(p.button==="a")label("A",x,154,ink,11);
          else{
            g.save();g.translate(x,150);
            g.rotate(({up:0,left:-1,right:1})[p.button]*Math.PI/2);
            g.fillStyle=ink;g.beginPath();g.moveTo(0,-6);g.lineTo(6,4);g.lineTo(-6,4);g.fill();
            g.restore();
          }
        }
        if(cue&&cue.t-time>2.6)label("Ready in "+Math.ceil(cue.t-time),120,154);
      }
      box(0,172,240*time/c.length,2,aqua);
    }
    function render(){
      update();
      canvas.dataset.phase=phase;
      const waiting=phase==="lobby"||phase==="loading";
      if(waiting)lobby(performance.now()/1000);
      else{
        box(0,0,240,192,ink);
        if(kind==="ufo")crane();
        else if(kind==="bowling")bowl();
        else if(kind==="batting")bat();
        else rhythm();
      }
      box(0,0,240,19,ink);box(0,18,240,1,pink);
      label(waiting?(story?"KIRYU   /   STORY":"KAMUROCHO   /   1988"):s.song?.title||title,7,13,aqua,9,"left",164);
      label(waiting||phase==="done"?(story?"FREE":"¥"+player.realms.yen.toLocaleString()):"SCORE  "+s.score,233,13,gold,9,"right");
      if(phase==="paused"||phase==="done"){
        const paused=phase==="paused";
        box(20,57,200,76,ink);outline(20,57,200,76,aqua);
        label(paused?"PAUSED":record?"NEW RECORD":"RESULT",120,77,gold,12);
        label("Score   "+s.score+"     /     Best   "+(records.best[id]||0),120,99,white,11);
        label(paused?"A   Resume":s.song?"Longest streak   "+s.longest:kind==="ufo"?s.score+" toys won":kind==="batting"?s.score+" hits in 10 pitches":"10 frames complete",120,119,aqua);
      }
      box(0,175,240,17,ink);
      const action=phase==="play"?"START   Pause":phase==="paused"?"A   Resume":
        player.realms.yen<fee?"Need ¥"+fee+" to play":(phase==="done"?"A   Replay":"A   Play")+"   ¥"+fee;
      const controls=phase==="loading"?"B   Cancel":story&&phase==="done"?"A   Continue":
        story&&waiting?"A   Sing      ↑   Import MP3s      B   Skip":
        action+(karaoke&&(waiting||phase==="done")?"    ↑   Import MP3s":"")+(story?"    B   Skip":"    B   Leave");
      label(controls,120,187);
      frame=requestAnimationFrame(render);
    }
    canvas.classList.remove("hidden");canvas.dataset.activity=kind;
    g.save();g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=false;
    document.addEventListener("visibilitychange",visibility);
    try {render();return await GbaMenus.keys(key);}
    finally {
      closed=true;cancelAnimationFrame(frame);stop?.();document.removeEventListener("visibilitychange",visibility);
      g.restore();delete canvas.dataset.activity;delete canvas.dataset.phase;canvas.classList.add("hidden");
    }
  }
  return {play};
})();
