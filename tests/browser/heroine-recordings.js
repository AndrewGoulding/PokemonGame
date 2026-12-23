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
    for(const file of ["data/karaoke-songs","game/kamurocho-games","ui/karaoke-library"])
      await page.addScriptTag({path:path.resolve(__dirname,"../../"+file+".js")});
    const result=await page.evaluate(async()=>{
      await KaraokeLibrary.load();
      const song=KaraokeLibrary.available().find(s=>s.id==="cinderella-solo");
      const {buffers,chart}=await KaraokeLibrary.decode(song);
      const round=KamurochoGames.rhythm(song,chart);
      const first=chart.prompts[0].t;
      for(const p of chart.prompts)round.update(p.t,p.button);
      round.update(chart.length);
      const ctx=new OfflineAudioContext(2,44100,44100);
      KaraokeLibrary.start({ctx,master:ctx.destination},buffers,12);
      const mix=(await ctx.startRendering()).getChannelData(0);
      return {duration:buffers.map(b=>b.duration),first,count:chart.prompts.length,
        score:round.score,done:round.done,sound:mix.some(v=>Math.abs(v)>.1)};
    });
    assert.equal(result.duration.length,2);
    assert.equal(result.duration[0],result.duration[1]);
    assert(Math.abs(result.duration[0]-110)<.1);
    assert(Math.abs(result.first-1.6)<.05);
    assert(result.count>240&&result.sound&&result.done);
    assert.equal(result.score,100);
    // Exercise multi-select and reload without including any more music.
    const status=await page.evaluate(async()=>{
      const tracks=["Judgement kiryu vocal.mp3","Bakamitai vocal only.mp3","Bakamitai kiwami Instrumental.mp3"];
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
    assert.deepEqual(songs.slice(0,3),["judgement-kiryu","baka","baka-band"]);
    assert.deepEqual(errors,[]);
    console.log("24-hour Cinderella",result);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
