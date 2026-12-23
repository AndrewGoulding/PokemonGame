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
  const shade=(rgb,m)=>"rgb("+rgb.map(n=>Math.round(n*m)).join(",")+")";
  const rgb=hex=>hex.match(/../g).map(v=>parseInt(v,16));
  function figure(p,dir=0,step=0,throwFrame=0,running=false){
    const c=draw(p,dir,step,throwFrame,running);
    const a=CharacterStyle.appearance(p);
    if(a.clothing && window.KalosFashionArt){
      const g=c.getContext("2d"),d=g.getImageData(0,0,16,24);
      KalosFashionArt.paint(d.data,16,24,a.clothing,"world:player_custom.png",CharacterStyle.SKIN[a.skin]?.rgb);
      g.putImageData(d,0,0);
    }
    return c;
  }
  function draw(p,dir,step,throwFrame,running){
    const race=p.race||"human",id=race==="dragonNamekian"?"namekian":race;
    const female=p.body==="female",side=dir===2,back=dir===1;
    const a=CharacterStyle.appearance(p),[base,crest,cloth,trim]=colors[race];
    const pick=(table,key,fallback)=>table[key]?.rgb||rgb(fallback);
    const skin=window.KalosActivities?.skin?.[a.skin]?.rgb||pick(CharacterStyle.SKIN,a.skin,base);
    const hair=window.KalosActivities?.hair?.[a.hair]?.rgb||pick(CharacterStyle.HAIR,a.hair,crest);
    const coat=window.KalosActivities?.outfits?.[a.outfit]?.rgb||rgb(cloth);
    const ink="#181628",white="#fff6df",gold="#"+trim;
    const pal={a:shade(coat,1.34),j:shade(coat,.43),o:shade(rgb(trim),.67),
      r:shade(hair,.45),u:shade(skin,.88),"#":ink,w:white,t:gold,s:shade(skin,1),d:shade(skin,.72),p:shade(skin,1.18),
      h:shade(hair,1),l:shade(hair,1.32),b:shade(hair,.65),c:shade(coat,1),v:shade(coat,.64),
      e:shade(pick(CharacterStyle.EYES,a.eyes,"33283c"),1)};
    const c=canvas(16,24),g=c.getContext("2d");
    const box=(x,y,w,h,k)=>{g.fillStyle=pal[k];g.fillRect(x,y,w,h);};
    const stamp=(x,y,...rows)=>rows.forEach((line,j)=>[...line].forEach((k,i)=>{if(k!==".")box(x+i,y+j,1,1,k);}));
    const short=["kokiri","toad","goomba"].includes(id);
    // Draw the far leg first. In profile the near shoe passes in front of
    // it, alternately reaching forward and kicking back on each stride.
    if(side){
      const stride=running?3:2;
      for(const d of [-1,1]){
        const swing=d*step,foot=5-swing*stride+(step?0:d);
        const y=swing<0?(running?18:19):20;
        if(swing>0)stamp(foot+1,18,"..####",".#vvv#","#vcv#.","#cv#..");
        stamp(foot,y,".###.",d>0?".#vc#":".#jv#",d>0?"#oot#":"#voo#","#####");
      }
    }else for(const d of [-1,1]){
      const lift=step*d>0?(running?2:1):0;
      stamp(d<0?3:9,19-lift,"####","#vj#","#cv#",lift?"#ov#":"#at#","####");
    }
    // Keep tall crests fixed instead of cropping their tips
    // during the upstroke.
    const tall=["saiyan","kai","majin","pianta"].includes(id);
    const bob=step&&!tall?-1:0;
    if(side&&step)box(6,18,4,3,"v");
    g.translate(0,bob+(short?1:0));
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
    if(longHair&&!side)for(const x of [2,11])stamp(x,9,"#hb","#hb","#hb","#bh",".#b");
    if(!side){
      for(const d of [-1,1]){
        const swing=d*step*(back?-1:1),x=d<0?(wide?0:1):(wide?12:11);
        stamp(x,13+swing,".##.","#ac#","#cv#","#vv#","#to#","#sd#",".##.");
        if(running&&swing<0)stamp(x,14,".##.","#ps#","#du#",".##.");
      }
    }
    // Tunic, belt and split hem. The left seam catches the light.
    stamp(3,12,"..######..",".#accccv#.",".#accccv#.",".#cccccv#.",".#accccv#.",".#ccccvv#.",".#oooooo#.",".#accvcv#.",".#vv##vv#.");
    if(side){
      stamp(3,13,".###","#ttt","#vo#","#vc#","#vc#","#vo#");
      if(!["koopa","pianta"].includes(id))stamp(10,13,".###","#ott#","#tww#","#oto#","#ovo#",".###");
      // Offset the hand in the opposite direction to the near foot.
      const hand=7+step*(running?3:2);
      stamp(7,13,".##.","#ac#","#cv#","#vv#");
      if(step)stamp(6+step,15,".###.","#acv#","#cvv#");
      stamp(hand,step&&running?15:16,".##.","#cv#","#to#","#ps#",".##.");
    }else if(back){
      stamp(5,14,"#tttt#","#twwt#","#obbo#","#ovvo#","#oooo#",".####.");
    }else{
      if(id==="android")stamp(4,14,"avvttvva","vccwtccv","vcttttcv","vcvttvcv");
      else if(armor)stamp(4,14,"twwwwwwt","octwwtco","vcttttcv","vvcoocvv");
      else if(id==="toad")stamp(4,14,"ottwwtto","atwsswtc","atwsswtc","vtwwwwtv");
      else if(id==="majin")stamp(4,14,"votwwtov","vccotccv","vcccvccv","tttwwttt");
      else if(id==="zora")stamp(4,14,"aawttwaa","vatwwtav","vcattacv","vccvvccv");
      else if(["hylian","kokiri","gerudo","kai"].includes(id))
        stamp(4,14,"attwwtto","cctwwoo.","cccoo..v","ccoo..vv");
      else stamp(4,14,"ttwwwwto","cctttovv","accotccv","vccotcvv");
      stamp(6,18,"otto",".vv.");
    }
    if((female||id==="kai")&&!side)stamp(3,18,".#otttto#.","#accvcccv#","#cvvcvvcv#",".###..###.");
    if(id==="pianta")stamp(2,17,".tttttttttt.","#hlhlhlhlhl#","#hbhlhbhlhb#",".#.#.##.#.#.");
    if(id==="koopa"&&(side||back))stamp(side?9:4,13,".#####.","#wtttw#","#thhht#","#thbht#","#thhht#","#wtttw#",".#####.");
    // Head and ears. Profiles face left, mirrored by the overworld for right.
    const x=side?1:2;
    if(side)stamp(1,4,"...######...","..#ppsssd#..",".#pssssssd#.",".#pssssssd#.",
      ".#ssssssssd#",".#sssssssud#",".#pssssssud#",".#ssusssudd#",".#ussssudd#.","..#duudd##..","...#####....");
    else stamp(2,4,"...######...","..#ppssud#..",".#pssssssd#.",".#pssssssud#",
      "#dssssssssu#","#sssssssssd#","#ussssssssd#","#dsssssssud#",".#usssssud#.","..#duuuud#..","...######...");
    const bald=["majin","namekian","arcosian","zora","pianta","koopa","toad"].includes(id);
    if(!back){
      for(const eye of side?[4]:[6,9]){
        const right=side||eye===9;
        stamp(eye-(right?0:1),9,right?"#w":"w#",right?"ew":"we",right?"eu":"ue");
        if(female)box(right?eye:eye-1,8,2,1,"#");
      }
      box(side?3:7,12,2,1,"d");
      if(!side){
        box(3,11,1,1,"d");box(12,11,1,1,"d");
        box(7,11,1,1,"p");
      }else stamp(9,9,"ps#","sd#","d#.");
    }
    if(!bald){
      if(back)stamp(2,2,"...######...","..#llhhhb#..",".#lhhhhlhb#.","#llhhhhhhhb#",
        "#hhhhhhhhhb#","#hhhbhhhbhb#","#bhhhhhhhbb#","#bbhhbhhbbb#",".#bbhhbbbr#.","..#rbbrrr#..","...##rr##...",".....##.....");
      else if(side)stamp(1,2,"...######....","..#llhhhh#...",".#llhhhhhb#..","#lhhhllhhhb#.",
        "#hhlhhhhhhhb#","#bhhbbhhbhbb#",".#b...bhhhbb#","......#bh#bb#",".......#..#b#","..........##.");
      else stamp(2,2,"...######...","..#llhhhb#..",".#llhhhhhb#.","#lhhhllhhhb#",
        "#hhllhhhhhbb","#bhhhbbhhbb#","#bb..b#..bb#","#b#.......b#",".#........#.");
      if(female)stamp(10,2,".###.","#ltb#","#hhb#",".#hh#","..#b#","...#.");
    }
    if(["hylian","kokiri","namekian","kai","zora"].includes(id)){
      if(!side)stamp(0,7,"##..","#ps#",".#sd","..##");
      stamp(side?9:12,7,"..##","#sp#","ds#.","##..");
    }
    switch(id){
      case "human":
        if(!back)stamp(side?1:3,4,".llhhlhh.","lhhhhhhbb","hhbhbhhb#","bb.b.#b#.");
        stamp(side?10:11,6,".tt#","to#.");
        if(!side&&!back)stamp(4,14,"otttttto",".vwooov.","..voott.","..v..to.");
        break;
      case "hylian":if(!back)stamp(side?2:6,5,"tttt",".tw.","..t.");break;
      case "kokiri":
        stamp(1,0,"..##....##","..#lh###l#","...#llhl#.",".###bhb#..","#llhhtttt#");
        if(!back)stamp(side?8:10,5,"..#a#.",".#ac#.","#acaat","..#t#.");
        break;
      case "sheikah":stamp(2,5,".##########.","#ccctwwtccc#",".vvvcttcvvv.");if(!back)stamp(x+2,11,"vvvvvvvv",".ccttcc.");break;
      case "gerudo":if(!back)stamp(side?1:5,4,"..##..",".#tt#.","ttwwtt","..tt..");for(const a of side?[10]:[2,13])box(a,11,1,3,"t");break;
      case "saiyan":stamp(1,0,".#....#....#..",".##..#h#..#h#.","#lh##lhh##hh#.","#lhhlhhhhhhh##",".#hhhlhhhhhbb#","..#hhhhhbhhb#.");break;
      case "kai":stamp(3,0,"...####..##","..#llhh##h#",".#llhhhhl#.","#lhhhhhh#..","#hhhlhhhb#.");break;
      case "android":stamp(side?8:11,6,".###.","#vtv#","#twt#","#vtv#",".###.");break;
      case "namekian":
        for(const n of side?[3,6]:[4,9])stamp(n,2,"##.","#l#",".#h","..#");
        stamp(3,13,".wwwwwwww.","wwttttttww",".ovwwwvoo.");
        break;
      case "majin":stamp(6,0,"..#####.",".#psssh#","#ps####.","#ss#....","#sd#....","ssd.....");break;
      case "arcosian":stamp(2,3,"..########..",".#wwllhhww#.","#wllhhhhhhw#","#whhhhhhbbw#",".#wbbbbbbw#.","..#wwwwww#..");break;
      case "zora":
        if(back||side)stamp(side?9:5,5,".####.","#llhh#","#lhhb#",".#hhb#",".#hbb#","..#hb#","..#hb#","..#lb#",".#llhb#","#ll#bb#","###.##.");
        if(!back)stamp(side?2:4,1,"...####..","..#lhhh#.",".#lhhbb#.","#lhhbb#..","hhhttthh.","bbttwttbb");
        break;
      case "toad":stamp(0,2,"....########....","..##wwhhhhww##..",".#wwwhhllhhwww#.","#hhwwhhllhhwwhh#","#hhwwwhhhhwwwhh#","#bbwwwwwwwwwwbb#",".##############.");break;
      case "pianta":stamp(1,0,"..###....###..","##llh####hll##","#bhhhlhhlhhhb#","...#hhllhh#...","..#hb#tt#bh#..","..##.#tt#.##..");
        if(!back)stamp(side?0:5,10,".####.","#ppssd#","#ssuud#",".####.");break;
      case "koopa":stamp(5,2,".###..","#lhh##",".#hhhb","..###.");if(!back)stamp(side?0:4,11,".pppppp.","#ssssssd","##dddd##");break;
    }
    if(longHair){
      if(side)stamp(11,5,".###.","#lhb#","#hhb#","#hhb#","#bhb#",".#hb#",".#hb#",".#hb#",".#b#.","..#..");
      if(back)stamp(5,7,".####.","#lhtth#","#bhhbh#",".#hhb#",".#lhb#",".#hhb#","..#hb#","..#b#.","...#..");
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
