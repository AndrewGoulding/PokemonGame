"use strict";
const T=require("./lib"),assert=require("node:assert/strict"),fs=require("node:fs");
// Pass hylian or kokiri to exercise each body in single and double battles.
const race=process.argv[2]||"human";
assert(["human","hylian","kokiri"].includes(race));
const out="/tmp/"+race+"-throws";
(async()=>{
  const s=await T.start(p=>{
    p.look="custom";p.body="male";p.race=race;
    p.party.push(Party.create("Mew",40));
  },{map:"PalletTown",x:10,y:10},{out,storage:{"pokemon-options":JSON.stringify({textSpeed:2,battleScene:0,sound:2})}});
  try{
    for(const body of ["male","female"]){
      if(body==="female")await s.page.reload();
      await s.boot();
      const hand=await s.eval(({race,body})=>RacePortraits.release({race,body}),{race,body});
      const count=await s.eval(({race,body})=>{
        const canvas=(width,height)=>Object.assign(document.createElement("canvas"),{width,height});
        function render(appearance){
          const strip=RacePortraits.portrait({race,body,appearance},320,canvas);
          return new Uint32Array(strip.getContext("2d").getImageData(0,0,64,320).data.buffer);
        }
        const base=render({});
        function check(label,look){
          const pixels=render(look);
          for(let f=0;f<5;f++){
            const start=f*4096;
            if(!pixels.subarray(start,start+4096).some((v,i)=>v!==base[start+i]))
              throw Error(body+" unchanged "+label+" pose "+f);
          }
        }
        check("hair",{hair:"blue"});
        check("skin",{skin:"deep"});
        if(race==="human"){
          const dyed=render({skin:"deep",hair:"blue"});
          const ball=body==="male"?84*64+16:84*64+17;
          const fingers=body==="male"?86*64+14:87*64+15;
          if(base[ball]!==dyed[ball]||base[fingers]===dyed[fingers])
            throw Error(body+" skin tone must stop at the ball");
        }
        const items=KalosFashion.allItems();
        for(const item of items)check(item.id,{clothing:{[item.category]:item.id}});
        return items.length;
      },{race,body});
      console.log(body,count,"items on all five frames");
      const url=await s.eval(async ({race,body})=>{
        const p=Game.player,items=KalosFashion.allItems(),female=body==="female";
        Object.assign(p,{race,body,look:"custom",appearance:{hair:female?"red":"blue",skin:female?"tan":"deep"}});
        const clothing={};
        for(const [category,color] of Object.entries({shirt:"Green",pants:"Blue",hat:"Red",socks:"Yellow",shoes:"Red",bag:"Brown",accessory:"White"})){
          const options=items.filter(i=>i.category===category);
          const item=category==="pants"?options.find(i=>(female?/Skirt/:/Short/).test(i.name)):options.find(i=>i.color===color);
          clothing[category]=(item||options[0]).id;
        }
        p.flags.kalos={activities:{appearance:{clothing}}};
        const src="assets/sprites/trainers/back/player_character.png";
        const url=await CharacterStyle.url(src,p);
        window.releases=[];
        const animate=Element.prototype.animate;
        Element.prototype.animate=function(frames,opts){
          if(this.id.startsWith("throw-ball")&&frames.length===17){
            const t=document.getElementById("trainer-back");
            releases.push([t.style.backgroundImage.includes(url),t.style.backgroundPositionY,parseFloat(frames[0].left),parseFloat(frames[0].top)]);
          }
          return animate.call(this,frames,opts);
        };
        if(female)Game.wildDoubleBattle(["Pidgey","Rattata"],5);
        else Game.wildBattle("Pidgey",5);
        return url;
      },{race,body});
      fs.writeFileSync(out+"/"+body+".png",Buffer.from(url.split(",")[1],"base64"));
      await s.page.waitForSelector("#trainer-back:not(.hidden)",{timeout:15000});
      await s.wait(1250);
      await s.shot(body+"-battle");
      const box=await s.eval(()=>{
        const field=document.getElementById("field").getBoundingClientRect();
        const t=document.getElementById("trainer-back").getBoundingClientRect();
        return [t.width,(t.left-field.left),(t.top-field.top)].map(v=>v*240/field.width);
      });
      const [size,x,y]=box;
      assert(Math.abs(size-128)<.1 && Math.abs(x+size/2-70)<.1);
      for(let n=0;n<120&&!(await s.eval(()=>!!GbaMenus.showing));n++)await s.press("z",65);
      const releases=await s.eval(()=>window.releases);
      console.log(body,releases);
      assert.equal(releases.length,body==="male"?1:2);
      for(const [matched,frame,left,top] of releases){
        assert(matched);
        assert(hand);
        assert.equal(frame,"50%");
        assert(Math.abs(left-(x+hand[0]*size/64)/2.4)<.05);
        assert(Math.abs(top-(y+hand[1]*size/64)/1.12)<.05);
      }
      assert(await s.eval(()=>!!GbaMenus.showing));
    }
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")),[]);
  }finally{await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
