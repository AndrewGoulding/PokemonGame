"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path=require("node:path");

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(String(e)));
    await page.route("http://heroine.test/**",route=>{
      const name=new URL(route.request().url()).pathname;
      if(name==="/")return route.fulfill({contentType:"text/html",body:"<html></html>"});
      if(!name.startsWith("/assets/audio/karaoke/"))return route.abort();
      return route.fulfill({path:path.join(__dirname,"../..",name)});
    });
    await page.goto("http://heroine.test/");
    for(const file of ["data/karaoke-songs","data/karaoke-lyrics","game/kamurocho-games","ui/karaoke-library"])
      await page.addScriptTag({path:path.resolve(__dirname,"../../"+file+".js")});
    const versions=[
      ["judgement-kiryu",157,104.725,1.91],
      ["judgement-nishiki",157,104.725,1.91],
      ["baka",148,117.568,1.62],
      ["cinderella-solo",150,110.016,1.6],
      ["sunshine",155,98.112,1.58],
      ["mermaid",130,106.176,1.85],
      ["rouge",138,137.408,1.74]
    ];
    assert.deepEqual(await page.evaluate(()=>KaraokeLibrary.available().map(s=>s.id)),
      versions.map(([id])=>id));
    const charts=new Map(),voices=new Map();
    for(const [id,bpm,duration,first] of versions){
      const result=await page.evaluate(async id=>{
        await KaraokeLibrary.load();
        const song=KaraokeLibrary.available().find(s=>s.id===id);
        const {buffers,chart}=await KaraokeLibrary.decode(song);
        if(!chart.lines.length)throw Error(id+" missing lyrics");
        let end=0;
        for(const line of chart.lines){
          if(line.start<end||line.end>chart.length||line.words.map(w=>w.text).join("")!==line.text)
            throw Error(id+" invalid lyric line: "+line.text);
          for(const word of line.words){
            if(word.t<end||word.t>=word.end)throw Error(id+" invalid timing: "+word.text);
            end=word.end;
          }
        }
        const round=KamurochoGames.rhythm(song,chart);
        for(const p of chart.prompts)round.update(p.t,p.button);
        round.update(chart.length);
        // Render a section after the vocal intros.
        const ctx=new OfflineAudioContext(2,44100,44100);
        KaraokeLibrary.start({ctx,master:ctx.destination},buffers,40);
        const mix=(await ctx.startRendering()).getChannelData(0);
        return {durations:buffers.map(b=>b.duration),bpm:Math.round(60/chart.spb),
          times:chart.prompts.map(p=>p.t),score:round.score,done:round.done,
          energy:mix.reduce((sum,v)=>sum+v*v,0)};
      },id);
      assert.equal(result.durations.length,2);
      for(const d of result.durations)assert(Math.abs(d-duration)<.05);
      assert.equal(result.bpm,bpm);
      assert(Math.abs(result.times[0]-first)<.05);
      assert(result.times.length>200&&result.energy>1&&result.done);
      assert.equal(result.score,100);
      const title=id.split("-")[0];
      if(charts.has(title))assert.deepEqual(result.times,charts.get(title));
      charts.set(title,result.times);
      voices.set(id,result.energy);
      console.log(id,bpm,"BPM,",result.times.length,"prompts");
    }
    assert.notEqual(voices.get("judgement-kiryu"),voices.get("judgement-nishiki"));
    // Run the lobby and renderer against a controllable audio clock. Sample
    // the gold text inside the lyric panel, away from the notes and HUD.
    await page.addScriptTag({path:path.resolve(__dirname,"../../ui/kamurocho-games.js")});
    const sweep=await page.evaluate(async()=>{
      const canvas=document.createElement("canvas");
      canvas.width=480;canvas.height=384;document.body.append(canvas);
      const g=canvas.getContext("2d",{willReadFrequently:true});
      const ctx=new OfflineAudioContext(2,44100,44100);
      let now=0;
      Object.defineProperty(ctx,"currentTime",{get:()=>now});
      window.GameAudio={output:()=>({ctx,master:ctx.destination})};
      window.CharacterArt={figure:()=>document.createElement("canvas")};
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const counts=[];
      window.GbaMenus={keys:async handle=>{
        const key=k=>handle(k,{repeat:false});
        key("a");
        while(canvas.dataset.phase!=="play"){
          await frame();
          if(canvas.dataset.phase==="lobby")throw Error("Song did not load");
        }
        async function sample(t){
          now=t;await frame();
          const pixels=g.getImageData(0,180,480,78).data;
          let count=0;
          for(let i=0;i<pixels.length;i+=4)
            if(pixels[i]>225&&pixels[i+1]>175&&pixels[i+2]<150)count++;
          counts.push(count);
        }
        await sample(12.8);
        await sample(14);
        await sample(17.8);
        key("start");now+=10;key("start");
        await sample(27.8);
        await sample(29.3);
        return key("b");
      }};
      await KamurochoArcade.play(canvas,{realms:{yen:500}},"karaoke");
      return counts;
    });
    assert.equal(sweep[0],0);
    assert(sweep[1]>0&&sweep[2]>sweep[1]);
    assert.equal(sweep[3],sweep[2]);
    assert.equal(sweep[4],0);
    // Exercise multi-select and reload without including any more music.
    const status=await page.evaluate(async()=>{
      const tracks=["1 2 Sunshine vocal 2.mp3","1 2 Sunshine vocal 3.mp3","Bakamitai kiwami Instrumental.mp3"];
      return KaraokeLibrary.importFiles(tracks.map(name=>new File(["fixture"],name)));
    });
    assert.match(status,/3 files added/);
    await page.reload();
    for(const file of ["data/karaoke-songs","ui/karaoke-library"])
      await page.addScriptTag({path:path.resolve(__dirname,"../../"+file+".js")});
    const songs=await page.evaluate(async()=>{
      await KaraokeLibrary.load();
      return KaraokeLibrary.available().map(song=>song.id);
    });
    for(const id of ["sunshine-2","sunshine-3","rouge","baka"])assert(songs.includes(id));
    assert(!songs.some(id=>id.endsWith("-band")));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
