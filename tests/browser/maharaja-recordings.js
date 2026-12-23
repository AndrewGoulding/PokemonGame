"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path=require("node:path");


(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{
    const page=await browser.newPage();
    const root=path.resolve(__dirname,"../..");
    await page.route("http://maharaja.test/**",route=>{
      const name=new URL(route.request().url()).pathname;
      if(name==="/")return route.fulfill({contentType:"text/html",body:"<html></html>"});
      if(!name.startsWith("/assets/audio/disco/"))return route.abort();
      return route.fulfill({path:path.join(root,name)});
    });
    await page.goto("http://maharaja.test/");
    for(const file of ["data/karaoke-songs","game/kamurocho-games","ui/karaoke-library"])
      await page.addScriptTag({path:path.join(root,file+".js")});
    const durations=[96.15,104.81,94.84,98.51,124.69];
    for(const [i,duration] of durations.entries()){
      const result=await page.evaluate(async i=>{
        const song=KamurochoGames.disco[i];
        const {buffers,chart}=await KaraokeLibrary.decode(song,1);
        const ctx=new OfflineAudioContext(1,44100,44100);
        KaraokeLibrary.start({ctx,master:ctx.destination},buffers,chart.prompts[0].t);
        const output=await ctx.startRendering();
        return {title:song.title,length:chart.length,last:chart.prompts.at(-1).t,
          audible:output.getChannelData(0).some(v=>Math.abs(v)>.01)};
      },i);
      console.log(result.title,result.length);
      assert(result.audible);
      assert(Math.abs(result.length-duration)<.1);
      assert(result.last<duration&&result.last>duration-8);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
