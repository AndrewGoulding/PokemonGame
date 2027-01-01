// Original 16 × 24 pixel figures. Field sheets, portraits and throwing poses
// share the same layers so a change in the mirror follows the player everywhere.
window.CharacterArt=(()=>{
  "use strict";
  // Skin, hair or crest, coat, trim.
  const colors={
    human:["ffc698","584758","20789b","ffae4e"],
    hylian:["ffd1a4","db8446","286b9d","ffe386"],
    kokiri:["ebb38a","82513e","409663","ffcb48"],
    zora:["80d6dc","336dba","29558b","ffe5a2"],
    gerudo:["ae684c","bf3549","76418e","ffc349"],
    sheikah:["e1aa87","d9d9e7","434277","fa4c67"],
    majin:["f597c4","cb458b","583781","fbc442"],
    saiyan:["d99665","393249","9a3045","fbd075"],
    dragonNamekian:["77b85b","356353","eee3c5","d7a33c"],
    namekian:["77b85b","356353","6e4294","eedca8"],
    android:["f5bb91","6196a8","344664","48eece"],
    arcosian:["ddd9f8","8960b9","50427d","69e6ff"],
    kai:["be91d9","faf3db","2d7388","ff9965"],
    toad:["efb681","358b93","bb533a","ffe286"],
    pianta:["77bcd0","278561","286f53","ffdb80"],
    goomba:["b56b4a","633951","446d82","ffdb83"],
    koopa:["ffc35a","41758c","a34d42","f7e9c2"]
  };
  function canvas(w,h){
    const c=document.createElement("canvas");
    c.width=c.naturalWidth=w;c.height=c.naturalHeight=h;
    c.complete=true;c.loaded=Promise.resolve();
    return c;
  }
  // Tint shadows toward violet and highlights toward warm ivory. Mixing
  // keeps the light band visible even on black hair and pale costumes.
  const mix=(base,target,t)=>"rgb("+base.map((n,i)=>Math.round(n+(target[i]-n)*t)).join(",")+")";
  const rgb=hex=>hex.match(/../g).map(v=>parseInt(v,16));
  function figure(p,dir=0,step=0,throwFrame=0,running=false){
    const pose=!throwFrame&&window.RacePortraits?.fieldPose(p,dir,step,running,canvas,draw);
    const c=pose||draw(p,dir,step,throwFrame,running);
    const a=CharacterStyle.appearance(p);
    if(a.clothing && window.KalosFashionArt){
      const g=c.getContext("2d"),d=g.getImageData(0,0,16,24);
      KalosFashionArt.paint(d.data,16,24,a.clothing,"world:player_custom.png",CharacterStyle.SKIN[a.skin]?.rgb,p.race||"human",dir);
      g.putImageData(d,0,0);
    }
    return c;
  }
  function draw(p,dir,step,throwFrame,running,head){
    const race=p.race||"human",id=race==="dragonNamekian"?"namekian":race;
    const female=p.body==="female",side=dir===2,back=dir===1;
    const a=CharacterStyle.appearance(p),[base,crest,cloth,trim]=colors[race];
    const pick=(table,key,fallback)=>table[key]?.rgb||rgb(fallback);
    const skin=window.KalosActivities?.skin?.[a.skin]?.rgb||pick(CharacterStyle.SKIN,a.skin,base);
    const hair=window.KalosActivities?.hair?.[a.hair]?.rgb||pick(CharacterStyle.HAIR,a.hair,crest);
    const coat=window.KalosActivities?.outfits?.[a.outfit]?.rgb||rgb(cloth);
    const shadow=[33,25,54],light=[255,245,216],accent=rgb(trim);
    const pal={
      "#":"#241e32",w:"#fff7e6",n:"#393650",m:"#5b5875",
      a:mix(coat,light,.38),c:mix(coat,light,0),v:mix(coat,shadow,.38),j:mix(coat,shadow,.7),
      t:"#"+trim,o:mix(accent,[88,37,56],.48),y:mix(accent,light,.6),
      p:mix(skin,light,.42),s:mix(skin,light,0),u:mix(skin,[155,65,76],.26),
      d:mix(skin,[99,44,65],.48),k:mix(skin,shadow,.74),
      l:mix(hair,light,.35),h:mix(hair,light,0),b:mix(hair,shadow,.34),r:mix(hair,shadow,.7),
      e:mix(pick(CharacterStyle.EYES,a.eyes,"463449"),shadow,.05)
    };
    const c=canvas(16,24),g=c.getContext("2d");
    const box=(x,y,w,h,k)=>{g.fillStyle=pal[k];g.fillRect(x,y,w,h);};
    const stamp=(x,y,...rows)=>rows.forEach((line,j)=>[...line].forEach((k,i)=>{if(k!==".")box(x+i,y+j,1,1,k);}));
    const short=["kokiri","toad","goomba"].includes(id);
    // All poses share the same hips and ground line. In profile each knee
    // bridges its hip to the moving ankle, even at maximum running extension.
    if(side){
      for(const d of [-1,1]){
        const swing=d*step,hip=d===1?6:7;
        const foot=step?6-swing*(running?4:3):6-d;
        const knee=Math.round((hip+foot)/2);
        const lift=swing<0?1:0;
        stamp(hip,18,"#nn#","#nn#");
        stamp(knee,19,"#nn#",d===1?"#mn#":"#nn#");
        stamp(foot,20-lift,"#nn#",d===1?"#mv#":"#nv#");
        if(lift)stamp(foot,20,"#nvo#","#vto#",".###.");
        else stamp(foot-1,21,".#vo#",d===1?"#wto#":"#too#","#####");
      }
    }else for(const d of [-1,1]){
      const lift=step*d>0?1:0,x=(d<0?3:8)+(running&&step&&!lift?d:0);
      const toe=back?"#oo#":lift?"#wo#":"#wt#";
      stamp(x,19-lift,"#mnn#","#nnn#",d<0?"#nv#.":".#vn#",d<0?toe+".":"."+toe,d<0?"####.":".####");
    }
    if(short&&!head)g.translate(0,1);
    if(head&&id==="goomba"){
      stamp(3,16,".##ottto#.","#actttocv#","#cvvccvvj#",".########.");
      g.resetTransform();g.drawImage(head,0,0);return c;
    }
    if(id==="goomba"){
      stamp(0,5,".....######.....","....#pppssd#....","...#pssssssd#...","..#pssssssssd#..",
        ".#psssssssssdd#.",".#sssssssssssdd#","#pssssssssssssd#","#ssssssssssssdd#",
        "#dswsssssssswdd#",".#dddddddddddd#.","..############..","....#otwwto#....","....#actocv#....","....#cvvcvj#....","....########....");
      if(!back)for(const x of side?[2]:[4,10])stamp(x,9,"##","we","we","u#");
      stamp(female?9:3,4,".##.","#lh#",".#b#");
      if(female)stamp(9,6,"tt..tt","ltwwtl","tt..tt");
      // Toss from the crown with a hop, since this body has no arms.
      if(throwFrame===1||throwFrame===2)stamp(6,throwFrame===1?2:0,".##.","#tt#","#ww#",".##.");
      return c;
    }
    const wide=["pianta","majin","saiyan"].includes(id);
    const armor=["saiyan","arcosian"].includes(id);
    const longHair=female&&["human","hylian","gerudo","sheikah","saiyan","android","kai"].includes(id);
    if(!head&&longHair&&!side)for(const x of [1,11])stamp(x,9,"rhhb","rhhb","rhb#","rbb#","rrr#");
    if(!side){
      for(const d of [-1,1]){
        const swing=d*step*(back?-1:1),x=d<0?(wide?0:1):(wide?12:11);
        stamp(x,14+swing,d<0?"..jj":"jj..",d<0?".jac":"caj.",d<0?"jacv":"vcaj",
          d<0?"#cvj":"jvc#","#vv#","kpsk",".kk.");
        if(running&&swing<0)stamp(x,14,".kk.","kpsk","ksdk",".kk.");
      }
    }
    stamp(3,13,".jjjjjjjj.","jvaaccccvj","jaccccvcvj","jcccvcvcvj","jaccvvcvvj","jvvvvvvvjj","jnnmnnnnn#");
    if(side){
      stamp(3,14,".jjj","jttt","jvo#","jvc#","jvc#","jvo#");
      if(!["koopa","pianta"].includes(id))stamp(10,14,".jjj.","jytto","jttto","jowoo","joto#","jooo#",".###.");
      const hand=7+step*(running?3:2);
      stamp(6,14,".jjj.","jaccj","jccvj","jvvvj");
      if(step)stamp(6+step,16,"jaccj","jccvj");
      stamp(hand,step&&running?15:16,".vcj","jcvj","jvv#","kpsk","ksdk",".kk.");
    }else if(back){
      stamp(4,14,".jjjjjj.","joyyytoj","jtttttoj","joowwooj","jotyytoj","jotttooj",".jjjjjj.");
    }else{
      if(id==="android")stamp(4,15,"avvttvva","vccwtccv","vcttttcv","vcvttvcv");
      else if(armor)stamp(4,15,"twwwwwwt","octwwtco","vcttttcv","vvcoocvv");
      else if(id==="toad")stamp(4,15,"ottwwtto","atwsswtc","atwsswtc","vtwwwwtv");
      else if(id==="majin")stamp(4,15,"votwwtov","vccotccv","vcccvccv","tttwwttt");
      else if(id==="zora")stamp(4,15,"aawttwaa","vatwwtav","vcattacv","vccvvccv");
      else if(["hylian","kokiri","gerudo","kai"].includes(id))
        stamp(4,15,"attwwtto","cctwwoo.","cccoo..v","ccoo..vv");
      else stamp(4,15,"ttwwwwto","cctttovv","accotccv","vccotcvv");
      stamp(6,19,"otto");
    }
    if((female||id==="kai")&&!side)stamp(3,18,"jvcaacvcvj","#cvccvccv#");
    if(id==="pianta")stamp(2,17,".tttttttttt.","#tytytytyty#","#tototototo#",".#.#.##.#.#.");
    if(id==="koopa"&&(side||back))stamp(side?9:4,13,".#####.","#wtttw#","#thhht#","#thbht#","#thhht#","#wtttw#",".#####.");
    // Lay the face over the collar. The jacket, hips and boots above are
    // drawn in one coordinate system for idle, walking and running.
    if(head){
      g.resetTransform();
      g.drawImage(head,0,0);
      return c;
    }
    // Head and ears. Profiles face left, mirrored by the overworld for right.
    const x=side?1:2;
    const bald=["majin","namekian","arcosian","zora","pianta","koopa","toad"].includes(id);
    if(side)stamp(1,3,"....kkkkkk....","..kkpssssdkk..",".kpppsssssudk.",".kppsssssssuk.",
      "kpsssssssssudk","kssssssssssudk","ksssssssuuuddk","kpssssssudddk.","kpssssssuddk..",".ksssssuudk...","..kuuuuddkk...","...kkkkkk.....");
    else stamp(1,3,"....kkkkkk....","..kkppsssukk..",".kpppsssssudk.","kppssssssssudk",
      "kpsssssssssudk","kssssssssssudk","kusssssssssudk","kdssssssssssdk",".kssssssssssk.","..kussssssuk..","...kduuuudk...","....kkkkkk....");
    if(!back){
      // Leave a full pixel of skin at each temple so the eyes read at 1×.
      if(side){
        stamp(2,9,"uuusss","ps#wss","psewsu","sseddu");
        stamp(8,9,".kk.","kpsk","ksdk",".kk.");
      }else{
        stamp(3,9,"uuuussuudu","ss#wssw#ss","psewsswesp","usepssuesu");
        if(female)stamp(4,10,"j#....#j");
      }
    }
    if(!bald){
      if(back)stamp(0,1,".....rrrrrr.....","...rrhhhhhbrr...","..rhhhhhhhhbbr..",".rhhhllhhhhhbbr.",
        ".rllllhhllhhbbr.","rhlhhhhhhhlhhbbr","rhhhhhhhhhhhhbbr","rhhbhhhhhhbhbbbr",
        ".rbbbhhbhhbbbb#.",".rbbbhbbbbbbbr#.","..rrbbbbbrbrr#..","...#rrbrrbr##...",".....#r##r#.....");
      else if(side)stamp(0,1,".....rrrrrr.....","...rrhhhhhbrr...","..rhhhhhbhhbbr..",".rhhllhhhhhhbbr.",
        ".rllhhllhhhhbbr.","rhhhhhhhllhhhbbr","rhhbhhhhhhhhhbbr","rbbhhbhbhhhbhbbr",
        "rr.bbrbhbrbbbbr.",".r....rb..rbbbr.","......rr..rbb#..","..........#br#..","...........##...");
      else stamp(0,1,".....rrrrrr.....","...rrhhhhhbrr...","..rhhhhhhbhbbr..",".rhhllhhhhhhbbr.",
        ".rllhhllhhllhbr.","rhhhhhhhhhhhhbbr","rhhhbhhhbhhhhbbr","rhbbhhbbhhbhbbbr",
        ".rbbhbbuhbubbbr.",".rbr..u.u...rb#.","..rb........br..","..rr........rr..");
      if(female){
        if(!back)stamp(side?0:1,5,".llhh.","rhhhhh","rhhhhb","rhhbb.","rhb...","rb....");
        stamp(11,2,".rrr.","rlhh#","rhhb#","ottr#",".rbb#","..r#.");
      }
    }
    if(["hylian","kokiri","namekian","kai","zora"].includes(id)){
      if(!side)stamp(0,7,"kk..","kpsk",".ksd","..kk");
      stamp(side?9:12,7,"..kk","kspk","dsk.","kk..");
    }
    switch(id){
      case "human":
        if(!back){
          stamp(side?2:4,6,"hhhlhhhb","hbhhhbhb","bhhbbhbh","bbu.bu.b");
          stamp(side?9:11,7,".oo.","oyto","too.");
        }
        if(!side&&!back)stamp(4,15,"oyytttto","tavttovo","ocjwwjto","vcjwwjvo","vjnmmnjv");
        break;
      case "hylian":
        if(!back)stamp(side?1:3,5,"hhllhhlhhh","hhbhtthbhh","hbhtwwthbh","bbhutthubb","bhussusuhb");
        break;
      case "kokiri":
        stamp(1,0,"..rr....rr","..rlhrrrlr","...rllhlr.",".rrrbhbr..","rllhhttttr");
        if(!back)stamp(side?8:10,5,"..#a#.",".#ac#.","#acaat","..#t#.");
        break;
      case "sheikah":stamp(2,5,".##########.","#ccctwwtccc#",".vvvcttcvvv.");if(!back)stamp(x+2,13,"vvvvvvvv",".ccttcc.");break;
      case "gerudo":
        stamp(side?9:5,0,".rrrrr.","rlhhhhh","rhhbbbr","ottytto");
        if(!back)stamp(side?0:3,5,"hhhbyybhhh","tttywwyttt","bbbuyyubbb","bbuussuubb","buussssuub");
        for(const a of side?[10]:[2,13])stamp(a,11,"t","y","o");
        break;
      case "saiyan":stamp(0,0,".rr....r.....rr.",".rhr..rhr..rrhr.","..rhrrhhlrrhhhr.","rrhlhhlhhhhhhbrr","rhhhhhhhhbhhhbbr",".rhbbhhhhbbhbbr.",".rbhhbhhbhbhbbr.","..rbbbhbbr.bbr..");break;
      case "kai":
        stamp(2,0,"....rrr....rr","..rrllhrrrrhr",".rllllhhhhhbr","rllhhhhhhbbr.","rhhhhhbbrrr..");
        if(!back)stamp(side?1:3,5,"lllhlhhbbb","hhhbhhbbrr","hhhbbrruuu","hbrruuusss","brusssssss");
        break;
      case "android":stamp(side?8:11,6,".###.","#vtv#","#twt#","#vtv#",".###.");break;
      case "namekian":
        for(const n of side?[3,6]:[4,9])stamp(n,2,"##.","#l#",".#h","..#");
        stamp(3,14,".wwwwwwww.","wwttttttww",".ovwwwvoo.");
        break;
      case "majin":stamp(6,0,"..#####.",".#psssh#","#ps####.","#ss#....","#sd#....","ssd.....");break;
      case "arcosian":stamp(2,3,"..########..",".#wwllhhww#.","#wllhhhhhhw#","#whhhhhhbbw#",".#wbbbbbbw#.","..#wwwwww#..");break;
      case "zora":
        if(back||side)stamp(side?9:5,5,".####.","#llhh#","#lhhb#",".#hhb#",".#hbb#","..#hb#","..#hb#","..#lb#",".#llhb#","#ll#bb#","###.##.");
        if(!back)stamp(side?2:4,1,"...####..","..#lhhh#.",".#lhhbb#.","#lhhbb#..","hhhttthh.","bbttwttbb");
        break;
      case "toad":stamp(0,2,"....########....","..##wwhhhhww##..",".#wwwhhllhhwww#.","#hhwwhhllhhwwhh#","#hhwwwhhhhwwwhh#","#bbwwwwwwwwwwbb#",".##############.");break;
      case "pianta":stamp(1,0,"..###....###..","##llh####hll##","#bhhhlhhlhhhb#","...#hhllhh#...","..#hb#tt#bh#..","..##.#tt#.##..");
        if(!back)stamp(side?0:5,11,".kkkk.","kppssdk","kssuudk",".kkkk.");break;
      case "koopa":stamp(5,2,".###..","#lhh##",".#hhhb","..###.");if(!back)stamp(side?0:4,12,".pppppp.","kssssssd","kkddddkk");break;
    }
    if(longHair){
      if(side)stamp(11,7,".rhh#","rhhb#","rhhb#","rbhb#",".rhb#",".rhb#",".rb#.","..#..");
      if(back)stamp(5,7,".####.","#lhtth#","#bhhbh#",".#hhb#",".#lhb#",".#hhb#","..#hb#","..#b#.","...#..");
    }
    if(female && !side){
      stamp(12,8,".t.","tyt",".o.");
      if(!bald)stamp(2,9,"#b","#h","#h","#b",".#");
    }
    if(throwFrame){
      const y=[0,14,10,7,12][throwFrame];
      box(11,y,3,17-y,"v");stamp(11,y,".##.","#ps#","#sd#",".##.");
      if(throwFrame<3)stamp(11,y-3,".##.","#tt#","#ww#",".##.");
    }
    return c;
  }
  function portrait(p,height=64){
    const front=window.RacePortraits?.portrait(p,height,canvas);
    if(front)return front;
    const c=canvas(64,height),g=c.getContext("2d"),scale=height===96?4:2;
    g.imageSmoothingEnabled=false;
    g.drawImage(figure(p),32-8*scale,height-24*scale,16*scale,24*scale);
    return c;
  }
  function sheet(img,p){
    const w=img.naturalWidth,h=img.naturalHeight,src=img.spritePath||img.src||"";
    if(w===64&&h<=96)return portrait(p,h);
    const c=canvas(w,h),g=c.getContext("2d");
    g.imageSmoothingEnabled=false;
    if(w===64&&h===320){
      const strip=window.RacePortraits?.portrait(p,h,canvas);
      if(strip)return strip;
      for(let i=0;i<5;i++){
        const pose=figure(p,1,0,i);
        const y=p.race==="goomba"?[0,1,3,4,1][i]:0;
        g.drawImage(pose,0,y,16,16,0,64*i,64,64);
      }
      return c;
    }
    if(h!==32)return img;
    const vehicle=/_(bike|wheelie|surf|fish|ride)\.png/.test(src),width=vehicle?32:16;
    // The overworld selects runs in three pose triplets. Walk and bike
    // sheets instead put all three idle directions before the stride pairs.
    const running=src.includes("_run"),fishing=src.includes("_fish"),item=src.includes("_item");
    const paired=/_(surf|wheelie)/.test(src);
    for(let i=0;i<w/width;i++){
      let dir,step=0;
      if(running){
        dir=Math.floor(i/3);
        step=[0,1,-1][i%3];
      }else if(fishing)dir=[2,1,0][Math.floor(i/4)];
      else if(paired)dir=Math.floor(i/2);
      else if(item)dir=[0,1,2,0,0,0,2,2,2][i];
      else {
        dir=i<3?i:Math.floor((i-3)/2);
        if(i>=3)step=i%2?1:-1;
      }
      const x=i*width;
      const f=figure(p,dir,step,item&&i>2?2:0,running);
      if(fishing){
        // Invert rodFrame's casting offsets so the feet stay planted.
        const dx=i>=1&&i<=3?16:8,dy=i===5?15:i>=10?-1:7;
        g.drawImage(f,x+dx,dy);
        const tip=[[28,7],[6,3],[0,12],[1,21],[16,2],[16,1],[16,1],[16,2],[16,5],[16,14],[16,30],[16,31]][i];
        const hand=dx+(dir===2?3:9);
        for(let t=0;t<=32;t++){
          const px=x+Math.round(hand+(tip[0]-hand)*t/32),py=Math.round(dy+17+(tip[1]-dy-17)*t/32);
          g.fillStyle=t<8?"#e0a555":"#6386bd";g.fillRect(px,py,1,1);
        }
      }else if(vehicle){
        // Retain the original bicycle or board around the new rider.
        g.drawImage(img,x,23,32,9,x,23,32,9);
        for(const a of [0,24])g.drawImage(img,x+a,0,8,23,x+a,0,8,23);
        g.drawImage(f,0,0,16,21,x+8,3,16,21);
      }else g.drawImage(f,x,7);
    }
    return c;
  }
  return {figure,portrait,sheet};
})();
