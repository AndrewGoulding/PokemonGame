"use strict";
const {chromium}=require("playwright");
const path=require("node:path"),fs=require("node:fs");
const root=path.resolve(__dirname,"../..");
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const page=await browser.newPage();
    for(const file of ["data/realm-races.js","game/character-style.js","game/character-art.js"])
      await page.addScriptTag({path:path.join(root,file)});
    const offline={location:{protocol:"file:"}};
    require("node:vm").runInNewContext(fs.readFileSync(path.join(root,"data/character-sources.js"),"utf8"),{window:offline});
    await page.evaluate(images=>{window.CHARACTER_SOURCES=images;},offline.CHARACTER_SOURCES);
    await page.addScriptTag({path:path.join(root,"game/race-portraits.js")});
    await page.evaluate(async()=>{
      await RacePortraits.ready;
      for(const race of Object.keys(REALM_RACES))for(const height of [64,96]){
        const img=new Image();
        img.src=CHARACTER_SOURCES["assets/characters/portraits_64x"+height+"/"+race+".png"];
        await img.decode();
        const ref=document.createElement("canvas");
        ref.width=64;ref.height=height;
        ref.getContext("2d").drawImage(img,0,0);
        const p={race,body:"male"};
        const preview=CharacterArt.portrait(p,height).toDataURL();
        const female=CharacterArt.portrait({race,body:"female"},height).toDataURL();
        if(female===preview||CharacterArt.portrait(p,height).toDataURL()!==preview)
          throw Error(race+" body toggle failed at "+height);
        if(preview!==ref.toDataURL())throw Error(race+" portrait "+height);
        for(const appearance of [{hair:"blue"},{skin:"deep"},{eyes:"green"}]){
          if(CharacterArt.portrait({race,body:"female",appearance},height).toDataURL()===female)
            throw Error(race+" female unchanged "+JSON.stringify(appearance));
          const tinted=CharacterArt.portrait({...p,appearance},height);
          if(tinted.toDataURL()===preview)throw Error(race+" unchanged "+JSON.stringify(appearance));
          const pixels=c=>c.getContext("2d").getImageData(0,0,64,height).data;
          const before=pixels(ref),after=pixels(tinted);
          let changed=0;
          for(let i=0;i<before.length;i+=4){
            if(before[i+3]!==after[i+3])throw Error(race+" tint changed silhouette");
            if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2])changed++;
          }
          if(appearance.eyes&&changed>50)throw Error(race+" eye tint escaped the irises");
        }
      }
    });
    await page.evaluate(()=>{
      // Sample the cap, mushroom spot, skin, jacket and face in the source art.
      for(const [race,appearance,x,y] of [
        ["kokiri",{hair:"red"},34,12],["toad",{hair:"black"},32,20],
        ["human",{hair:"blue"},32,34],["human",{skin:"deep"},38,52],
        ["zora",{hair:"white"},26,34],["gerudo",{hair:"blue"},30,48]
      ]){
        const pixel=appearance=>CharacterArt.portrait({race,body:"male",appearance},96)
          .getContext("2d").getImageData(x,y,1,1).data;
        const original=pixel({}),tinted=pixel(appearance);
        if(!original[3]||!original.every((v,i)=>v===tinted[i]))
          throw Error(race+" recoloured unrelated detail at "+x+","+y);
      }
    });
    console.log("Both portrait sizes switch bodies across 17 races and retain original art and color controls.");
    await page.evaluate(async()=>{
      const path="assets/sprites/trainers/back/player_character.png";
      for(const race of Object.keys(REALM_RACES)){
        for(const body of ["male","female"]){
          const source=race+"-"+body;
          const reference=new Image();
          reference.src=CHARACTER_SOURCES["assets/characters/throws/"+source+".png"];
          await reference.decode();
          const strip=document.createElement("canvas");
          strip.width=64;strip.height=320;
          strip.getContext("2d").drawImage(reference,0,0);
          const p={look:"custom",race,body};
          if(await CharacterStyle.url(path,p)!==strip.toDataURL())
            throw Error(race+" "+body+" does not use the supplied battle strip");
          if(race==="kokiri"||race==="hylian"){
            const [x,y]=RacePortraits.release(p);
            const pixels=strip.getContext("2d").getImageData(0,0,64,320).data;
            if(!pixels[4*((128+y)*64+x)+3])throw Error(source+" releases off the hand");
            const dyed=new Image();
            dyed.src=await CharacterStyle.url(path,{...p,appearance:{skin:"deep",hair:"blue"}});
            await dyed.decode();
            strip.getContext("2d").drawImage(dyed,0,0);
            const after=strip.getContext("2d").getImageData(0,0,64,320).data;
            for(let f=0;f<2;f++){
              let reds=0;
              for(let i=f*16384;i<(f+1)*16384;i+=4){
                if(pixels[i]<=150||pixels[i+1]>=90||pixels[i+2]>=90)continue;
                reds++;
                if(after[i]!==pixels[i]||after[i+1]!==pixels[i+1]||after[i+2]!==pixels[i+2])
                  throw Error(source+" dyed the ball in frame "+f);
              }
              if(!reds)throw Error(source+" missing ball in frame "+f);
            }
          }
          for(const dir of [1,2]){
            const pose=CharacterArt.figure(p,dir).toDataURL();
            const art=window.RacePortraits;
            try{
              window.RacePortraits=undefined;
              if(CharacterArt.figure(p,dir).toDataURL()===pose)
                throw Error(race+" still using fallback pose "+dir);
            }finally{window.RacePortraits=art;}
          }
        }
      }
    });
    console.log("All supplied five-frame battle strips match the in-game trainer sprites.");
    const sheets=["player_custom","player_custom_run"].map(name=>{
      const spritePath="assets/world/sprites/"+name+".png";
      return {spritePath,src:"data:image/png;base64,"+fs.readFileSync(path.join(root,spritePath),"base64")};
    });
    const checked=await page.evaluate(async sources=>{
      // The pose indices are the ones requested by ui/overworld.js.
      // Each row lists idle, first stride and second stride for a facing.
      const poses=[[[0,3,4],[1,5,6],[2,7,8]],[[0,1,2],[3,4,5],[6,7,8]]];
      let frames=0;
      for(const [mode,src] of sources.entries()){
        const img=Object.assign(new Image(),src);
        await img.decode();
        for(const race of Object.keys(REALM_RACES))for(const body of ["male","female"]){
          const p={look:"custom",race,body};
          const g=CharacterStyle.render(img,p).getContext("2d",{willReadFrequently:true});
          for(const [dir,indices] of poses[mode].entries()){
            const distinct=new Set();
            const idle=CharacterArt.figure(p,dir).getContext("2d").getImageData(0,0,16,13).data;
            if(body==="female"&&CharacterArt.figure({...p,body:"male"},dir).toDataURL()===CharacterArt.figure(p,dir).toDataURL())
              throw Error(race+" reused male field frame "+dir);
            for(const [pose,index] of indices.entries()){
              const expected=CharacterArt.figure(p,dir,[0,1,-1][pose],0,mode===1)
                .getContext("2d").getImageData(0,0,16,24).data;
              const actual=g.getImageData(index*16,7,16,24).data;
              if(!actual.every((value,i)=>value===expected[i]))
                throw Error([race,body,src.spritePath,"incorrect facing or stride",index].join(" "));
              if(!idle.every((v,i)=>actual[i]===v))throw Error([race,body,dir,index,"head moved"].join(" "));
              // Flood from the collar through the jacket to both shoes.
              const opaque=k=>actual[4*k+3]>0;
              const seen=new Set([16*14+8]);
              for(const k of seen)for(const delta of [-16,16,-1,1]){
                const next=k+delta;
                if(Math.abs(k%16-next%16)<=1&&opaque(next))seen.add(next);
              }
              if(!opaque(16*14+8)||![...seen].some(k=>k>=23*16))
                throw Error([race,body,dir,index,"no planted foot"].join(" "));
              for(let k=19*16;k<384;k++)if(opaque(k)&&!seen.has(k))
                throw Error([race,body,dir,index,"disconnected",k].join(" "));
              distinct.add(actual.join(","));
              frames++;
            }
            if(distinct.size!==3)throw Error([race,body,dir,mode,"missing stride"].join(" "));
          }
        }
      }
      return frames;
    },sheets);
    console.log(checked+" custom walk and run frames passed.");
    for(const file of ["game/mining.js","game/berry-picking.js","ui/berry-picking.js"])
      await page.addScriptTag({path:path.join(root,file)});
    await page.evaluate(async source=>{
      window.CHARACTER_SOURCES={[source.spritePath]:source.src};
      const player={look:"custom",race:"human",body:"female",appearance:{hair:"blue",skin:"tan"}};
      const root=document.createElement("div");
      for(const [facing,t,step] of [["up",0,0],["left",8,1],["right",24,-1]]){
        // Freeze the round on a specific stride and compare the pixels below the basket.
        const game=Object.assign(BerryPicking.create(Math.random,1),{over:true,facing,t});
        await BerryPickingScreen.run(root,game,0,player);
        const board=root.querySelector("canvas").getContext("2d");
        const actual=board.getImageData(game.x-8,BerryPicking.CATCH_Y,16,24).data;
        const expected=CharacterArt.figure(player,facing==="up"?1:2,step)
          .getContext("2d").getImageData(0,0,16,24).data;
        for(let y=7;y<24;y++)for(let x=0;x<16;x++){
          const i=4*(16*y+x),j=4*(16*y+(facing==="right"?15-x:x));
          if(expected[i+3]&&!expected.slice(i,i+4).every((v,k)=>actual[j+k]===v))
            throw Error("Berry picker differs from the field sprite facing "+facing+" at "+x+","+y);
        }
      }
    },sheets[0]);
    console.log("Berry picking uses the customized field sprite in all three directions.");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
