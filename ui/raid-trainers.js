// Texture, zero-based release frame and throwing hand in 64px frame coordinates.
window.RaidTrainers = (() => {
  const guests = new Map(Object.entries({
    Red:["red",2,51,33], Leaf:["leaf",2,49,29], Blue:["blue",2,49,27],
    Brock:["brock",2,50,25], Misty:["misty",2,47,39], "Lt. Surge":["surge",3,51,22],
    Erika:["erika",2,54,25], Koga:["koga",3,50,23], Sabrina:["sabrina",3,49,24],
    Blaine:["blaine",3,54,25], Giovanni:["giovanni",2,47,39],
    Lorelei:["lorelei",2,48,19], Bruno:["bruno",2,53,22],
    Agatha:["agatha",2,54,26], Lance:["lance",3,52,24]
  }));
  function local(name) {
    if (/girl|lady|lass|beauty|sister|picnicker|aroma|kimono|madame|idol|cowgirl|waitress|nurse/i.test(name)) return "raid_may";
    if (/hiker|black belt|sailor|biker|swimmer|juggler|roughneck|cue ball|officer/i.test(name)) return "wes";
    return "raid_brendan";
  }
  // The player and guests share the same bottom-aligned 240x112 field.
  const size = 86, left = (240 - size) / 2;
  const origin = (x,y) => [(left+x*size/64)/2.4, (112-size+y*size/64)/1.12];
  function layout(field) {
    field.style.setProperty("--raid-trainer-left", left/2.4+"%");
    field.style.setProperty("--raid-trainer-width", size/2.4+"%");
  }
  function pose(name) {
    const guest=guests.get(name);
    const key=guest ? "raid/"+guest[0] : local(name);
    const [,release,x,y]=guest || (key==="wes" ? [key,2,55,26] : [key,3,58,41]);
    return {sheet:"assets/sprites/trainers/back/"+key+".png", release,
      origin:origin(x,y)};
  }
  return {pose,layout,origin};
})();
