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
  const shade=(rgb,m)=>"rgb("+rgb.map(n=>Math.round(n*m)).join(",")+")";
  const rgb=hex=>hex.match(/../g).map(v=>parseInt(v,16));
  function figure(p,dir=0,step=0,throwFrame=0){
    const c=draw(p,dir,step,throwFrame);
    const a=CharacterStyle.appearance(p);
    if(a.clothing && window.KalosFashionArt){
      const g=c.getContext("2d"),d=g.getImageData(0,0,16,24);
      KalosFashionArt.paint(d.data,16,24,a.clothing,"world:player_custom.png",CharacterStyle.SKIN[a.skin]?.rgb);
      g.putImageData(d,0,0);
    }
    return c;
  }
  function draw(p,dir,step,throwFrame){
    const id=p.race||"human",female=p.body==="female",side=dir===2,back=dir===1;
    const a=CharacterStyle.appearance(p),[base,crest,cloth,trim]=colors[id];
    const pick=(table,key,fallback)=>table[key]?.rgb||rgb(fallback);
    const skin=window.KalosActivities?.skin?.[a.skin]?.rgb||pick(CharacterStyle.SKIN,a.skin,base);
    const hair=window.KalosActivities?.hair?.[a.hair]?.rgb||pick(CharacterStyle.HAIR,a.hair,crest);
    const coat=window.KalosActivities?.outfits?.[a.outfit]?.rgb||rgb(cloth);
    const ink="#201d34",white="#fff6df",gold="#"+trim;
    const pal={"#":ink,w:white,t:gold,s:shade(skin,1),d:shade(skin,.72),p:shade(skin,1.18),
      h:shade(hair,1),l:shade(hair,1.32),b:shade(hair,.65),c:shade(coat,1),v:shade(coat,.64),
      e:shade(pick(CharacterStyle.EYES,a.eyes,"33283c"),1)};
    const c=canvas(16,24),g=c.getContext("2d");
    const box=(x,y,w,h,k)=>{g.fillStyle=pal[k];g.fillRect(x,y,w,h);};
    const stamp=(x,y,...rows)=>rows.forEach((line,j)=>[...line].forEach((k,i)=>{if(k!==".")box(x+i,y+j,1,1,k);}));
    const boot="####",short=["kokiri","toad","goomba"].includes(id);
    const left=side?5-step*2:3,right=side?7+step*2:9;
    for(const [x,d] of [[left,step],[right,-step]]){
      stamp(x,20-Math.max(d,0),"#vv#","#vv#","#tt#",boot);
      if(d<0)box(x,23,4,1,"#");
    }
    g.translate(0,(step? -1:0)+(short?1:0));
    if(id==="goomba"){
      stamp(0,5,".....######.....","....#pppssd#....","...#pssssssd#...","..#pssssssssd#..",
        ".#psssssssssdd#.",".#sssssssssssdd#","#pssssssssssssd#","#ssssssssssssdd#",
        "#dswsssssssswdd#",".#dddddddddddd#.","..############..","....#tttttt#....","....#cccvvv#....","....#ccvvvv#....","....########....");
      if(!back)for(const x of side?[2]:[4,10])stamp(x,9,"##","we","we");
      stamp(female?9:3,4,".##.","#lh#",".#b#");
      if(female)stamp(9,6,"tt..tt","ltwwtl","tt..tt");
      // Toss from the crown with a hop, since this body has no arms.
      if(throwFrame===1||throwFrame===2)stamp(6,throwFrame===1?2:0,".##.","#tt#","#ww#",".##.");
      return c;
    }
    if(female)stamp(2,8,"#hhhhhhhhhh#","#hhhhhhhhhh#","#hhhhhhhhhh#","#hhhhhhhhhh#","#bbbbbbbbbb#",".##########.");
    const wide=["pianta","majin","saiyan"].includes(id);
    for(const d of [-1,1]){
      const x=side?6:d===1?(wide?12:11):(wide?0:1);
      if(side&&d===-1)continue;
      const y=13+d*step;
      stamp(x,y,".##.","#cc#","#cv#","#tt#","#sd#",".##.");
    }
    stamp(4,12,".######.","#tttttt#","#vccccc#","#vcccvc#","#vcccvc#","#vvvvvv#","#tttttt#","#ccvccv#","##v##vv#");
    if(!back){
      if(["saiyan","android","arcosian"].includes(id))stamp(4,14,"twwwwwwt","vttwwttv","vccttcvv");
      else stamp(side?5:7,14,"ww","tt","vt","vt");
    }
    if(female||id==="kai")stamp(3,17,".tttttttt.","#ccvccvcc#","#vvccvvcc#","##vvvvvv##");
    if(id==="pianta")stamp(2,17,".tttttttttt.","#hlhlhlhlhl#","#hbhlhbhlhb#",".#.#.##.#.#.");
    if(id==="koopa"&&(side||back))stamp(side?9:4,13,".#####.","#wtttw#","#thhht#","#thbht#","#thhht#","#wtttw#",".#####.");
    // Head and ears. Profiles face left, mirrored by the overworld for right.
    const x=side?1:2;
    stamp(x,4,"...######...","..#ppsssd#..",".#pssssssd#.",".#pssssssd#.","#dssssssssd#","#dssssssssd#",".#sssssssd#.",".#dssssssd#.","..#ddssdd#..","...######...");
    const bald=["majin","namekian","arcosian","zora","pianta","koopa","toad"].includes(id);
    if(!back){
      for(const eye of side?[3]:[5,10]){
        stamp(eye-1,9,"we","we");
        if(female)box(eye,8,2,1,"#");
      }
      box(side?2:7,12,2,1,"d");
    }
    if(!bald){
      stamp(x,2,"...######...","..#llhhhh#..",".#llhhhlhh#.","#lhhlhhhhhb#","#hhhhhhhhhbb","#bhhhbbhhbb#","#bh#..#b#.b#");
      if(back)stamp(2,7,"#hhhhhhhhhb#","#bhhhhhhbbb#","#bbhhhhhhbb#",".#bbbbbbbb#.","..#bb##bb#..","...##..##...");
      if(side)stamp(8,6,"hhhhb#","hhhhh#","bhhhb#","dhhbb#","sdbb#.","##b#..");
      if(female)stamp(side?11:10,2,".###.","#ltb#","#hhb#",".#hh#","..#b#","...#.");
    }
    if(["hylian","kokiri","namekian","kai","zora"].includes(id)){
      if(!side)stamp(0,7,"##..","#ps#",".#sd","..##");
      stamp(side?9:12,7,"..##","#sp#","ds#.","##..");
    }
    switch(id){
      case "human":stamp(x+1,6,".tttttttt.","tt......tt");break;
      case "hylian":stamp(6,6,"tttt",".tw.","..t.");break;
      case "kokiri":stamp(1,0,"..##....##","..#lh###l#","...#llhl#.",".###bhb#..","#llhhtttt#");break;
      case "sheikah":stamp(2,5,".##########.","#ccctwwtccc#",".vvvcttcvvv.");if(!back)stamp(x+2,11,"vvvvvvvv",".ccttcc.");break;
      case "gerudo":stamp(5,4,"..##..",".#tt#.","ttwwtt","..tt..");for(const a of side?[10]:[2,13])box(a,11,1,3,"t");break;
      case "saiyan":case "kai":stamp(1,0,".#....#....#..",".##..#h#..#h#.","#lh##lhh##hh#.","#lhhlhhhhhhh##",".#hhhlhhhhhbb#","..#hhhhhbhhb#.");break;
      case "android":stamp(10,6,".###.","#vtv#","#twt#","#vtv#",".###.");break;
      case "namekian":for(const n of [4,9])stamp(n,2,"##.","#h#",".#h","..#");box(4,13,8,2,"w");break;
      case "majin":stamp(6,0,"..#####.",".#psssh#","#ps####.","#ss#....","#sd#....","ssd.....");break;
      case "arcosian":stamp(2,3,"..########..",".#wwllhhww#.","#wllhhhhhhw#","#whhhhhhbbw#",".#wbbbbbbw#.","..#wwwwww#..");break;
      case "zora":stamp(4,1,"...####..","..#lhhh#.",".#lhhbb#.","#lhhbb#..","hhhttthh.","bbttwttbb");break;
      case "toad":stamp(0,2,"....########....","..##wwhhhhww##..",".#wwwhhllhhwww#.","#hhwwhhllhhwwhh#","#hhwwwhhhhwwwhh#","#bbwwwwwwwwwwbb#",".##############.");break;
      case "pianta":stamp(1,0,"..###....###..","##llh####hll##","#bhhhlhhlhhhb#","...#hhllhh#...","..#hb#tt#bh#..","..##.#tt#.##..");
        if(!back)stamp(side?0:5,10,".####.","#ppssd#","#ssssd#",".####.");break;
      case "koopa":stamp(5,2,".###..","#lhh##",".#hhhb","..###.");if(!back)stamp(side?0:4,11,".pppppp.","#ssssssd","##dddd##");break;
    }
    if(female && !side){
      stamp(11,7,".tt.","twt.",".t..");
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
      for(let i=0;i<5;i++){
        const pose=figure(p,1,0,i);
        const y=p.race==="goomba"?[0,1,3,4,1][i]:0;
        g.drawImage(pose,0,y,16,16,0,64*i,64,64);
      }
      return c;
    }
    if(h!==32)return img;
    const vehicle=/_(bike|wheelie|surf|fish|ride)\.png/.test(src),width=vehicle?32:16;
    for(let i=0;i<w/width;i++){
      const fishing=src.includes("_fish"),item=src.includes("_item");
      const dir=fishing?[2,1,0][Math.floor(i/4)]:/_(surf|wheelie)/.test(src)?Math.floor(i/2):
        item?[0,1,2,0,0,0,2,2,2][i]:i<3?i:Math.floor((i-3)/2);
      const step=i<3?0:i%2?1:-1;
      const x=i*width;
      const f=figure(p,dir,step,item&&i>2?2:0);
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
