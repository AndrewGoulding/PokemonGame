// Street plan traced on a five-pixel grid over the supplied 1988 map.
// Bounds are inclusive. Keep the survey coordinates here and trim the legend at x=72.
window.KAMUROCHO = (() => {
  const street={map:"Kamurocho",x:28,y:100,facing:"up"};
  const sewer={map:"KamurochoSewer",x:7,y:7,facing:"up"};
  const hub=WORLD_MAPS.RealmHub;
  hub.top=true;
  const pc={x:13,y:3};
  for(const x of [pc.x,pc.x+1])hub.signs.push({x,y:pc.y,script:"RealmHub_PC"});
  for(const x of [7,8]) hub.signs.push({x,y:3,script:"RealmHub_Kamurocho"});
  function district(name,title,width,height,music) {
    const blank=()=>Array(width*height).fill(0);
    return WORLD_MAPS[name]={name,title,width,height,music,realm:"kamurocho",type:"indoor",
      cycling:false,showName:true,top:true,borderWidth:2,borderHeight:2,
      collision:blank().fill(1),elevation:blank(),behavior:blank(),encounter:blank(),
      connections:[],warps:[],signs:[],triggers:[],hidden:[],people:[],wild:null};
  }
  const below=district(sewer.map,"Kamurocho Sewers",15,12,"dp_spear_pillar");
  below.fixedCamera=true;below.top=false;
  for(let y=3;y<=8;y++)for(let x=2;x<=12;x++)
    if(x<4 || x>10 || Math.abs(x-7)<=1 || y===5 || y===6)below.collision[y*15+x]=0;
  below.signs.push({x:7,y:2,script:"Kamurocho_Ladder"});
  for(const x of [6,7,8])below.signs.push({x,y:9,script:"Kamurocho_Return"});
  const serena={map:"Serena",x:7,y:8,facing:"up"};
  const lounge=district(serena.map,"Serena",15,10,"mus_game_corner");
  lounge.fixedCamera=true;
  // Reina stands behind the counter. Guests on the floor draw in front.
  lounge.overTop=lounge.collision.map((_,i)=>i>=5*lounge.width);
  for(let y=5;y<=8;y++)for(let x=1;x<=13;x++)
    if(x<11 || y===8)lounge.collision[y*15+x]=0;
  lounge.signs.push({x:7,y:9,script:"Kamurocho_Exit"});
  for(let x=1;x<=9;x++)lounge.signs.push({x,y:4,script:"Kamurocho_Read",text:"Reina: Welcome to Serena!\nMake yourself at home."});
  const city=district(street.map,"Kamurocho",100,107,"mus_game_corner");
  const index=(x,y)=>y*city.width+x-72;
  for(let y=3;y<=103;y++){
    const left=y<22?Math.max(96,Math.ceil(110-1.6*y)):y<64?75:y<78?75+Math.floor((y-63)*.95):y<85?90:y<94?91:92;

    // Keep the alley bends continuous where the sloping city limits meet
    // rectangular buildings. Leave two tiles along the east side of Senryo.
    const west=y===76?86:left;
    const east=y<31?114:y<=70?166:y<=94?165:163;
    for(let x=west;x<=east;x++)city.collision[index(x,y)]=0;
  }
  // West Park, its south entrance and the northeast taxi rank.
  const inPark=(x,y)=>y>=3 && x>=115 && x<=159+Math.floor(y/6) && (y<=20 || x>=128 && y<=28);
  for(let y=3;y<=31;y++)for(let x=115;x<=159+Math.floor(y/6);x++)
    if(inPark(x,y) || x>=160)city.collision[index(x,y)]=0;
  const blocks=[];
  function block(x,y,r,b,...shops) {
    blocks.push({x,y,r,b,shops});
    for(let j=y;j<=b;j++)for(let i=x;i<=r;i++)city.collision[index(i,j)]=1;
  }
  // North of Shichifuku Street
  block(75,22,93,33,1); block(94,14,99,33,2);
  block(87,17,93,21); block(92,13,93,16); block(96,10,99,13);
  block(103,6,111,11); block(103,15,112,34,3);
  block(116,24,125,35,5); block(128,31,144,40,6);
  block(148,32,158,42,7);
  // Theater Square, the hotel district and the narrow lanes around the empty lot
  block(75,39,84,55,8); block(75,59,84,62);
  block(88,39,103,46,9); block(90,49,101,51);
  block(88,55,102,66,10);
  block(107,39,117,64,11); block(118,40,127,50);
  block(118,56,124,64,12); block(127,59,135,65,13);
  block(130,46,135,55); block(139,45,150,66,15);
  // Champion District
  block(154,46,166,49); block(154,53,158,60,16);
  block(161,53,166,60,17); // South passage from Champion District to East Taihei Boulevard.
  block(154,63,158,68); block(161,63,166,68);
  // Taihei Boulevard down to Showa Street
  block(87,70,98,75); block(102,70,108,79,18); block(109,70,114,79,19);
  block(118,69,125,79,26); block(128,70,136,73,14);
  block(128,76,131,79,27); block(132,76,136,79,25);
  block(140,70,149,80,34); block(153,72,163,92);
  block(90,79,94,84,20); block(95,79,98,84,21);
  block(91,85,98,93,22); block(92,94,98,100);
  block(102,83,113,92,23); block(102,93,113,100,24);
  block(118,82,123,89,28); block(124,82,135,84);
  block(127,87,135,89); block(118,92,122,94,29);
  block(123,92,128,94,30); block(129,92,135,94,31);
  block(118,95,125,100,32); block(126,97,135,100,33);
  block(139,83,148,92,35); block(139,93,143,100,36);
  block(144,95,148,100,37); block(151,96,162,100,38);
  const names=[null,"Pocket Circuit Stadium","M Store","Yoshida Batting Center","West Park",
    "Maharaja","Kanrai","Vincent","Mach Bowl","SEGA HI-TECH LAND, Theater Square",
    "Akaushimaru, Tenkaichi Street","JCC","The Dragon & Tiger","Heroine Karaoke Bar",
    "Akaushimaru, Taihei Boulevard","Gandhara","Earth Angel","Shellac","Gindaco Highball Tavern",
    "Fuji Soba","Sugita Building","Poppo, Tenkaichi Street","Serena","Café Alps","Sushi Gin",
    "Kotobuki Drugs","Smile Burger","Shrine","SEGA HI-TECH LAND, Nakamichi Street",
    "Yoronotaki","Ebisu Pawn","Orchid Palace Mahjong","Don Quijote","Poppo, Showa Street",
    "Tengokuken","Teltel Boys Club","Ringer Hut","Le Marche","Shoten","The Empty Lot"];
  function sign(x,y,text,script="Kamurocho_Read"){
    city.signs.push({x:x-72,y,text,script});
  }
  for(const b of blocks) {
    const id=b.shops[0];
    if(!id)continue;
    b.door=Math.floor((b.x+b.r)/2);
    const side=city.collision[index(b.door,b.b+1)];
    if(side){
      if(!city.collision[index(b.door,b.y-1)] && id!==23){
        b.side="north";
        sign(b.door,b.y,names[id]);
        continue;
      }
      const west=!city.collision[index(b.x-1,b.b-1)];
      b.side=west?"left":"right";
      sign(west?b.x:b.r,b.b-1,names[id]);
    }else sign(b.door,b.b,names[id]);
  }
  const venues=KamurochoVenues({city,blocks,names,district,serena});
  const outside=venues.Serena.outside;
  // The vacant plot opens to the east, between JCC and the shopping lanes.
  const lot={x:118,y:51,r:123,b:55};
  const inLot=(x,y)=>x+72>=lot.x && x+72<=lot.r && y>=lot.y && y<=lot.b;
  for(let y=lot.y;y<=lot.b;y++)for(let x=lot.x;x<=lot.r;x++)
    city.triggers.push({x:x-72,y,script:"Kamurocho_Collection"});
  sign(lot.x-1,53,names[39]);
  // Span the three walkable rows of the alley leading east to Pink Street.
  const shakedown={x:58,y:57};
  const inAlley=(x,y)=>x===shakedown.x&&Math.abs(y-shakedown.y)<=1;
  for(let y=shakedown.y-1;y<=shakedown.y+1;y++)
    city.triggers.push({x:shakedown.x,y,script:"Kamurocho_Nishiki"});
  const drinks={x:65,y:80};
  const onPinkStreetRoute=(x,y)=>y===drinks.y&&Math.abs(x-drinks.x)<=1;
  for(let x=drinks.x-1;x<=drinks.x+1;x++)
    city.triggers.push({x,y:drinks.y,script:"Kamurocho_Drinks"});
  function prop(x,y,text,script){
    city.collision[index(x,y)]=1;
    sign(x,y,text,script);
  }
  // Public phone mounted on the west end of Tengokuken's frontage.
  const payphone={x:68,y:80};
  sign(payphone.x+72,payphone.y,"Payphone","Kamurocho_Payphone");
  prop(99,100,null,"Kamurocho_Manhole");
  prop(98,100,"Tenkaichi Street");
  prop(102,100,"Tenkaichi Street");
  prop(127,20,names[4]);
  const benches=[[120,10],[130,16],[137,16],[149,10],[154,10],[151,24]];
  for(const [x,y] of benches)for(let i=0;i<2;i++)city.collision[index(x+i,y)]=1;
  const trees=[[118,8],[121,17],[134,9],[131,7],[138,18],[147,7],[151,17],[156,18],[159,9],[132,24]];
  for(const [x,y] of trees)city.collision[index(x,y)]=1;
  for(let x=117;x<=159;x+=3)for(const y of [5,x<128?19:27]){
    if(x===123 || x===141 || x===144)continue;
    trees.push([x,y]);city.collision[index(x,y)]=1;
  }
  for(const [x,y,sprite,text] of [
    [101,94,"man","Last train? You missed it.\nThe bars are still open, though."],
    [104,81,"woman_1","Serena is across Tenkaichi Street.\nLook for the red sign."],
    [95,53,"beauty","I came here to bowl. Now I’ve spent\nall my change at the arcade."],
    [115,68,"policeman","Taihei Boulevard runs east to west.\nHead south for Nakamichi Street."],
    [134,21,"old_man_1","Quiet up here, isn’t it? You can\nbarely hear the batting cages."],
    [159,51,"gentleman","One more drink at Earth Angel,\nthen I’m calling a cab."],
    [114,37,"woman_2","I can hear the bass from Maharaja\nall the way down the street."],
    [137,91,"man","I pawned my watch yesterday.\nGot the time?"]
  ])city.people.push({id:city.people.length+1,localId:"KMR_"+x,sprite,width:16,height:32,frames:9,
    x:x-72,y,movement:"face_down",rangeX:0,rangeY:0,script:"Kamurocho_Read",text,flag:null});
  // Street boundaries use the same survey grid as the blocks above. Give the
  // through roads priority over side lanes so passing a turn keeps one label.
  function streetAt(tileX,y){
    const x=tileX+72;
    if(city.collision[index(x,y)]!==0 || tileX<0 || tileX>=city.width)return null;
    if(y>=101)return "Showa Street";
    if((y>=67 && y<=69) || (y>=65 && y<=66 && x>=103 && x<=126))
      return "Taihei Boulevard";
    if(y>=70){
      if(x<=98)return "Tenkaichi Alley";
      if(x<=101)return "Tenkaichi Street";
      if(x<=113)return "Nakamichi Alley";
      if(x<=117)return "Nakamichi Street";
      if(x<=135)return "Nakamichi Alley";
      if(x<=138)return "Pink Street";
      if(x<=148)return "Pink Alley";
      if(x<=152 || y>=93)return "Senryo Avenue";
      return "Senryo Alley";
    }
    if(inPark(x,y))return names[4];
    if(x>=128 && y<=31)return "Park Boulevard";
    if(x>=159 && y<=42)return "Park Alley";
    if(y<=33 && x<115)return "Hotel District";
    if(y<=35 && x>=115 && x<128)return "Park Boulevard";
    if(y<=38 || (x>=126 && y<=44 && (x<=147 || y>=43)))
      return "Shichifuku Street";
    if(x<=87)return "Theater Alley";
    if(x<=106)return "Theater Square";
    if(inLot(tileX,y))return names[39];
    if(x<=129 && y<=55)return "Kamuro Shopping Area";
    if(x<=126)return "Kamuro Shopping Area";
    if(x<=138)return "Pink Street";
    if(x<=153)return "Senryo Avenue";
    return "Champion District";
  }

  // Convert the building survey to the city's zero-based tile coordinates.
  const landmarks=names.slice(1).map((name,i)=>{
    const sign=city.signs.find(s=>s.text===name);
    const block=i+1===39?lot:blocks.find(b=>b.shops.includes(i+1));
    const bounds=block&&{left:block.x-72,right:block.r-72,top:block.y,bottom:block.b};
    return {name,x:sign.x,y:sign.y,bounds};
  });
  const manhole=city.signs.find(s=>s.script==="Kamurocho_Manhole");
  landmarks.push({name:"Sewer entrance",x:manhole.x,y:manhole.y});
  function landmarkAt(x,y){
    // An entrance sign can sit on the neighbouring building (the Empty Lot).
    const marker=landmarks.find(p=>p.x===x&&p.y===y);
    if(marker)return marker;
    const building=landmarks.find(({bounds:b})=>b&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom);
    if(building)return building;
    if(inPark(x+72,y))return landmarks[3];
  }

  // The first 14 actors use archived sprites from 850f1773.
  // Share each actor's overworld look and Ultimax picture without spawning story NPCs.
  const cast={};
  for(const picture of [
    "kiryu","nishiki","majima","kuze","kashiwagi","awano","oda","shibusawa",
    "tachibana","president","dojima","debtor","bacchus","kamoji",
    "youda","reina","sera","sagawa","nishitani","lee","kazama","makoto"
  ]){
    const look={sprite:"kmr_"+picture,width:16,height:32,frames:9};
    // These two archived sheets use a right-facing profile.
    if(picture==="kiryu" || picture==="debtor")look.profileRight=true;
    if(window.WORLD_SPRITES) WORLD_SPRITES[look.sprite]=look;
    cast[picture]={look,picture};
  }
  lounge.people.push({id:1,localId:"SERENA_REINA",...cast.reina.look,x:5,y:4,offsetY:-8,
    movement:"face_down",rangeX:0,rangeY:0,script:"Kamurocho_Read",flag:null,text:lounge.signs[1].text});
  return {pc,payphone,landmarks,landmarkAt,venues,serena,outside,lot,inLot,shakedown,inAlley,drinks,onPinkStreetRoute,sewer,street,streetAt,blocks,trees,benches,names,cast};
})();
