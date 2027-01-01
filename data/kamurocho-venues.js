// Keys are the original survey's landmark numbers. Coordinates describe the
// footprint of each furnishing in tiles, shared by artwork and collisions.
window.KamurochoVenues=({city,blocks,names,district,serena})=>{
  const venues={};
  const plans={
    circuit:[[2,3,7,4,"circuit"],[11,4,3,1,"parts"],[11,7,2,1,"trophy"]],
    market:[[1,3,4,1,"till"],[10,3,4,1,"cooler"],[2,6,4,1,"goods"],[9,6,4,1,"goods"]],
    cages:[[1,3,3,4,"cage"],[5,3,3,4,"cage"],[9,3,3,4,"cage"],[13,4,1,2,"balls"]],
    dance:[[1,3,4,1,"speakers"],[6,3,3,1,"decks"],[10,3,4,1,"speakers"],[1,6,3,1,"sofa"],[11,6,3,1,"sofa"]],
    grill:[[1,3,5,1,"kitchen"],[2,6,3,1,"grill"],[10,4,3,1,"grill"],[10,7,3,1,"grill"]],
    pool:[[1,3,5,1,"bar"],[2,6,4,2,"pool"],[9,4,4,2,"pool"],[11,7,3,1,"sofa"]],
    lanes:[[1,3,3,4,"lane"],[5,3,3,4,"lane"],[9,3,3,4,"lane"],[13,4,1,2,"balls"]],
    arcade:[[1,3,5,1,"games"],[9,3,5,1,"games"],[2,6,3,1,"games"],[10,6,3,1,"crane"]],
    diner:[[1,3,8,1,"kitchen"],[2,6,3,1,"table"],[11,4,3,1,"table"],[11,7,3,1,"table"]],
    ring:[[4,3,7,4,"ring"],[1,4,2,1,"seats"],[12,4,2,1,"seats"],[12,6,2,1,"seats"]],
    forge:[[1,3,5,1,"weapons"],[10,3,4,1,"fire"],[2,6,2,1,"anvil"],[10,6,4,1,"weapons"]],
    karaoke:[[1,3,4,1,"sofa"],[6,3,3,1,"tv"],[10,3,4,1,"sofa"],[2,6,3,1,"table"],[10,6,3,1,"table"]],
    video:[[1,3,3,1,"till"],[6,3,3,1,"tv"],[10,3,4,1,"tapes"],[2,6,3,1,"tapes"],[10,6,3,1,"tapes"]],
    pub:[[1,3,9,1,"bar"],[12,3,2,1,"jukebox"],[1,6,4,1,"sofa"],[10,6,3,1,"table"]],
    noodles:[[2,3,9,1,"kitchen"],[2,5,1,2,"kitchen"],[10,5,1,2,"kitchen"],[13,5,1,1,"plant"]],
    office:[[1,3,3,1,"files"],[10,3,4,1,"files"],[5,5,5,1,"desk"],[1,7,3,1,"sofa"],[11,7,1,1,"plant"]],
    cafe:[[1,3,4,1,"cakes"],[10,3,3,1,"table"],[2,6,3,1,"table"],[10,6,3,1,"table"],[13,8,1,1,"plant"]],
    sushi:[[2,3,11,1,"sushi"],[2,5,1,2,"sushi"],[11,6,3,1,"table"]],
    pharmacy:[[1,3,6,1,"medicine"],[10,3,4,1,"till"],[2,6,4,1,"medicine"],[10,6,3,1,"medicine"]],
    shrine:[[2,3,1,1,"lantern"],[5,3,5,1,"altar"],[12,3,1,1,"lantern"],[1,6,2,1,"plant"],[12,6,2,1,"plant"]],
    pawn:[[1,3,5,1,"case"],[9,3,5,1,"till"],[2,6,3,1,"trophy"],[10,6,3,1,"case"]],
    mahjong:[[2,3,3,2,"tiles"],[10,3,3,2,"tiles"],[2,6,3,2,"tiles"],[10,6,3,2,"tiles"]],
    department:[[1,3,5,1,"goods"],[9,3,5,1,"goods"],[1,6,2,1,"till"],[5,6,1,2,"goods"],[9,6,1,2,"goods"],[11,6,3,1,"goods"]],
    phone:[[1,3,4,1,"phones"],[6,3,3,1,"phones"],[10,3,4,1,"phones"],[1,6,4,1,"sofa"],[11,6,3,1,"sofa"]],
    luxury:[[1,3,4,1,"case"],[10,3,4,1,"case"],[2,6,2,1,"bag"],[11,6,2,1,"bag"],[7,3,1,1,"plant"]]
  };
  // Venue layout, marquee, accent, host and a local detail.
  const activities={
    1:["circuit"],7:["pool","darts"],9:["road","flight"],28:["moto","wings"],
    11:["ring","arena"],12:["search"],16:["club"],17:["poker","blackjack","roulette","baccarat"],
    20:["office"],24:["river","sea"],27:["shogi","chess"],29:["chohan","ceelo","koi","kabu"],35:["phone"]
  };
  const guide={
    1:["circuit","POCKET CIRCUIT","e94143","man","Brake before the bends and save your boosts for the straights."],
    2:["market","M STORE","24b59a","clerk","Today's papers are by the register. Half the front page is real estate."],
    3:["cages","YOSHIDA","2981b8","man","Watch the curve. Swing when the ball reaches the plate."],
    5:["dance","MAHARAJA","dc429b","beauty","The DJ saves the best records for the last train crowd."],
    6:["grill","KANRAI","c84138","chef","Hear that sizzle? Give the beef one more turn."],
    7:["pool","VINCENT","29836c","gentleman","The green table by the wall rolls a little to the left."],
    8:["lanes","MACH BOWL","e57b2e","woman_1","Lane two is freshly waxed. Watch your footing."],
    9:["arcade","SEGA • THEATER","2364cd","man","That high score has stood since the summer. Think you can beat it?"],
    10:["diner","AKAUSHIMARU","de4939","chef","Our beef bowls are the last hot meal on Tenkaichi before dawn."],
    11:["ring","JCC","bd244f","beauty","The ring is quiet between bouts. You should hear this room on a full card."],
    12:["forge","DRAGON & TIGER","bc733d","man","See that ripple in the steel? Every blade has its own grain."],
    13:["karaoke","HEROINE","b951bc","woman_1","Pick a song from the book. The microphone with the red cord works best."],
    14:["diner","AKAUSHIMARU","e58326","chef","The Taihei crowd likes extra ginger. We go through jars of it."],
    15:["video","GANDHARA","524bb3","clerk","Please rewind the tapes. The next customer will thank you."],
    16:["pub","EARTH ANGEL","af3971","woman_1","We keep the light on for the regulars in the Champion District."],
    17:["pub","SHELLAC","256e91","gentleman","Pick a record. I was about to put on some jazz."],
    18:["grill","GINDACO","d4542f","chef","Let the octopus balls cool a little. The inside stays hot."],
    19:["noodles","FUJI SOBA","258576","chef","A bowl of soba takes less time than waiting for the light outside."],
    20:["office","SUGITA","507dab","woman_1","These files cover every parcel in the district. Even the tiny ones."],
    21:["market","POPPO • TENKAICHI","e4652d","clerk","The hot buns sell out fast when the clubs close."],
    23:["cafe","CAFÉ ALPS","a56c47","woman_1","The window seats are perfect for watching Tenkaichi Street."],
    24:["sushi","SUSHI GIN","3179a8","chef","The tuna came in at dawn. I saved the best cut for tonight."],
    25:["pharmacy","KOTOBUKI","209c9d","clerk","The tonics are on the left. Read the label before you take one."],
    26:["diner","SMILE BURGER","ea6332","clerk","Fresh fries coming up. You can smell them from the boulevard."],
    27:["shrine","拝殿","b53531","old_man_1","Two bows, two claps, then one last bow. Take your time."],
    28:["arcade","SEGA • NAKAMICHI","7941cf","woman_1","Aim for the middle of the toy. We have six different ones to collect."],
    29:["pub","YORONOTAKI","bd5d2a","man","The regulars leave their names on the bottles behind the counter."],
    30:["pawn","EBISU","267a83","clerk","People bring in watches at the end of the month and buy them back on payday."],
    31:["mahjong","ORCHID PALACE","9b4679","gentleman","We play East rounds here. Take a seat!"],
    32:["department","DON QUIJOTE","255bc2","clerk","Mind the boxes. A whole shipment came in just before closing."],
    33:["market","POPPO • SHOWA","379763","woman_1","Taxi drivers stop here for coffee before the night shift."],
    34:["grill","TENGOKUKEN","b03f30","chef","We keep the charcoal going all night."],
    35:["phone","TELTEL BOYS","cd498c","clerk","Pick up the receiver when the lamp on your booth lights up."],
    36:["noodles","RINGER HUT","d88c31","chef","The vegetables go in last. That keeps them crisp."],
    37:["luxury","Le Marche","906694","beauty","Those leather bags are hand stitched. Look closely at the handles."],
    38:["noodles","SHOTEN","417e9d","chef","That broth has been simmering since yesterday morning."]
  };
  for(const b of blocks){
    const id=b.shops[0];
    if(!id)continue;
    const door=city.signs.find(s=>s.text===names[id]);
    const facing=b.side==="north"?"up":b.side||"down";
    const [dx,dy]={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[facing];
    const outside={map:city.name,x:door.x+dx,y:door.y+dy,facing};
    const inside=id===22?serena:{map:"KamurochoVenue"+id,x:7,y:8,facing:"up"};
    const venue=venues[inside.map]={id,inside,outside};
    door.script="Kamurocho_Enter";
    door.destination=inside.map;
    if(id===22)continue;
    const [kind,title,accent,sprite,text]=guide[id];
    const layout=plans[kind];
    const activity=({arcade:"ufo",lanes:"bowling",dance:"disco",karaoke:"karaoke",cages:"batting",mahjong:"mahjong"})[kind];
    Object.assign(venue,{kind,title,accent,layout,activity,activities:activities[id]});
    const m=district(inside.map,names[id],15,10,["arcade","dance","karaoke","circuit"].includes(kind)?"mus_game_corner":"mus_celadon");
    m.fixedCamera=true;m.top=false;
    for(let y=3;y<=8;y++)for(let x=1;x<=13;x++)m.collision[y*15+x]=0;
    for(const [x,y,w,h] of layout)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)m.collision[j*15+i]=1;
    m.signs.push({x:7,y:9,script:"Kamurocho_Exit"});
    const [x,y]=({circuit:[10,5],lanes:[9,7],cages:[9,7],ring:[3,6],office:[5,4],mahjong:[5,4],shrine:[4,4],
      sushi:[6,4],noodles:[5,4],pub:[5,4],department:[3,7]})[kind]||[4,4];
    m.people.push({id:1,localId:"HOST_"+id,sprite,width:16,height:32,frames:9,x,y,
      movement:"face_down",rangeX:0,rangeY:0,script:activity?"Kamurocho_Play":"Kamurocho_Read",text,flag:null});
    if(activity||venue.activities)for(const [a,b,w,h,item] of layout){
      const extra=venue.activities&&["circuit","pool","games","ring","fire","table","desk","altar","phones","sofa","sushi"].includes(item);
      if(!extra&&(!activity||!["crane","lane","decks","tv","cage","tiles"].includes(item)))continue;
      for(let j=b;j<b+h;j++)for(let i=a;i<a+w;i++){
        if([-15,15,-1,1].some(d=>!m.collision[j*15+i+d] && j*15+i+d!==y*15+x))
          m.signs.push({x:i,y:j,script:extra?"Kamurocho_Leisure":"Kamurocho_Play"});
      }
    }
  }
  return venues;
};
