// Widen the existing room to the east. Keep all original warps and actors
// in place, including the chairman and his Bike Voucher event.
window.PokemonClub = (() => {
  const name="VermilionCity_PokemonFanClub", room=WORLD_MAPS[name];
  const members=[
    ["youngster","Finn","My Charmander burns through Energy fast. Can you keep up?",0],
    ["lass","Mira","I like to have two Krabby on my Bench before I evolve one. Want to play?",2],
    ["sailor","Reed","My deck hits hard even with a single Energy. Up for a match?",1],
    ["scientist","Iris","I'm testing how fast I can get Alakazam into play. Care to help?","base1-1"]
  ];
  const columns=[...Array(32)].map((_,x)=>x===31?11:x===0?0:1+(x-1)%10);
  for(const key of ["collision","elevation","behavior","encounter"]){
    const old=room[key];
    room[key]=Array.from({length:room.height},(_,y)=>columns.map((sx,x)=>
      old[y*room.width+(x>10&&x<31&&y>=9?2:sx)])).flat();
  }
  room.width=columns.length;
  members.forEach(([sprite],i)=>{
    const left=i%2===0;
    room.people.push({id:room.people.length,x:14+(left?0:3)+10*Math.floor(i/2),y:5,
      movement:left?"face_right":"face_left",rangeX:0,rangeY:0,
      script:"PokemonClub_"+i,flag:null,sprite,width:16,height:32,frames:10});
  });
  return {name,members};
})();
