// Import only the selected recordings. The save contains scores, never audio.
window.KaraokeLibrary=(()=>{
  "use strict";
  const bundled=new Map([
    ["Judgement kiryu vocal","judgement-kiryu"],
    ["Judgement nishiki vocal","judgement-nishiki"],
    ["Judgement instrumental","judgement-band"],
    ["Bakamitai vocal only","baka-voice"],
    ["Bakamitai kiwami Instrumental","baka-band"],
    ["Rouge of love vocal","rouge-voice"],
    ["Rouge of love instrumental","rouge-band"],
    ["1 2 Sunshine vocal","sunshine-voice"],
    ["1 2 Sunshine instrumental","sunshine-band"],
    ["Heartbreak Mermaid vocal","mermaid-voice"],
    ["Heartbreak Mermaid instrumental","mermaid-band"],
    ["24 hr cinderella - vocal - no backing","cinderella-voice"],
    ["24 hr cinderella instumental","cinderella-band"]
  ]);
  // All takes share the band's beat grid. Stop prompting before the fade.
  const grids={
    judgement:{spb:60/157,offset:0,end:99.5},
    // Follow eighth notes on the 74 BPM ballad.
    baka:{spb:60/148,offset:0,end:105.5},
    rouge:{spb:60/138,offset:0,end:130.5},
    sunshine:{spb:60/155,offset:.03,end:85.7},
    mermaid:{spb:60/130,offset:0,end:98.8},
    cinderella:{spb:.4,offset:1.6,end:104.8}
  };
  const files=new Map();
  function audio(name){
    if(files.has(name))return files.get(name).arrayBuffer();
    return bundledAudio("karaoke/"+bundled.get(name));
  }
  function bundledAudio(path){
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="assets/audio/"+path+".js";
      script.onload=()=>{
        script.remove();
        try{
          const data=Uint8Array.fromBase64?Uint8Array.fromBase64(script.audio):
            Uint8Array.from(atob(script.audio),ch=>ch.charCodeAt(0));
          resolve(data.buffer);
        }
        catch(error){reject(error);}
      };
      script.onerror=()=>{script.remove();reject(Error("Missing song"));};
      document.head.append(script);
    });
  }
  const normalize=name=>name.toLowerCase().replace(/\.mp3$/,"").replace(/[^a-z0-9]/g,"");
  const names=new Map(KARAOKE_RECORDINGS.flatMap(song=>song.files.map(f=>[normalize(f),f])));
  function database(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open("heroine-karaoke",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("songs");
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }
  async function store(entries){
    const db=await database();
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction("songs",entries?"readwrite":"readonly"),songs=tx.objectStore("songs");
        tx.oncomplete=resolve;
        tx.onabort=()=>reject(tx.error);
        if(entries){
          for(const [key,file] of entries)songs.put(file,key);
        }else{
          const request=songs.openCursor();
          request.onsuccess=()=>{
            const cursor=request.result;
            if(!cursor)return;
            if(!files.has(cursor.key))files.set(cursor.key,cursor.value);
            cursor.continue();
          };
        }
      });
    }finally{db.close();}
  }
  let loading;
  const load=()=>loading??=store().catch(()=>{}); // Private browsing may only allow session play.
  // Backing tracks stay in the library for mixing, never in the song selector.
  const ready=song=>song.files.every(f=>files.has(f)||bundled.has(f));
  const available=()=>KARAOKE_RECORDINGS.filter(song=>!song.id.endsWith("-band")&&ready(song));
  async function importFiles(input){
    const entries=new Map();
    for(const file of input){
      const key=names.get(normalize(file.name));
      if(key&&file.size)entries.set(key,file);
    }
    if(!entries.size)return "No matching tracks. Keep the original MP3 names.";
    for(const [key,file] of entries)files.set(key,file);
    try{await store(entries);}
    catch{return "Storage unavailable. Songs loaded for this session.";}
    return entries.size+" files added to this browser.";
  }
  // Some vocal files contain the whole mix. Only add a matching-length
  // backing when the audio isn't already present in the vocal track.
  function separate(voice,band){
    if(Math.abs(voice.duration-band.duration)>.1)return false;
    const a=voice.getChannelData(0),b=band.getChannelData(0);
    let aa=0,bb=0,ab=0;
    for(let i=0;i<Math.min(a.length,b.length);i+=16){
      aa+=a[i]*a[i];bb+=b[i]*b[i];ab+=a[i]*b[i];
    }
    return Math.abs(ab)<.25*Math.sqrt(aa*bb);
  }
  async function decode(song,level){
    const ctx=new OfflineAudioContext(2,1,44100);
    if(KamurochoGames.disco.includes(song)){
      const track=await ctx.decodeAudioData(await bundledAudio("disco/"+song.id));
      return {buffers:[track],chart:KamurochoGames.danceChart(song,level,track.duration)};
    }
    const buffers=await Promise.all(song.files.map(async name=>
      ctx.decodeAudioData(await audio(name))));
    if(buffers.length===1&&/vocal/i.test(song.files[0])&&!song.id.endsWith("preview")){
      const band=KARAOKE_RECORDINGS.find(s=>s.id===song.id.split("-")[0]+"-band"&&ready(s));
      if(band){
        const backing=await ctx.decodeAudioData(await audio(band.files[0]));
        if(separate(buffers[0],backing))buffers.push(backing);
      }
    }
    // The last stem is the accompaniment, which carries the beat.
    const backing=buffers.at(-1);
    const grid=song.id.endsWith("preview")?null:grids[song.id.split("-")[0]];
    const chart=KamurochoGames.recordingChart(backing.getChannelData(0),backing.sampleRate,grid);
    chart.length=Math.max(...buffers.map(b=>b.duration));
    chart.lines=KARAOKE_LYRICS[song.id]||[];
    return {buffers,chart};
  }
  function start(out,buffers,time){
    const {ctx,master}=out,gain=ctx.createGain();
    gain.gain.value=1/buffers.length;gain.connect(master);
    const nodes=[],at=ctx.currentTime;
    for(const buffer of buffers){
      if(time>=buffer.duration)continue;
      const source=ctx.createBufferSource();
      source.buffer=buffer;source.connect(gain);
      source.start(at,time);nodes.push(source);
    }
    return ()=>{for(const source of nodes)source.stop();gain.disconnect();};
  }
  return {load,available,importFiles,decode,start};
})();
