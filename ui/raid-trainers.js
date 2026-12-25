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
  function pose(name) {
    const guest=guests.get(name);
    const key=guest ? "raid/"+guest[0] : local(name);
    const [,release,x,y]=guest || (key==="wes" ? [key,2,55,26] : [key,3,58,41]);
    return {sheet:"assets/sprites/trainers/back/"+key+".png", release,
      origin:[(48+x)*100/240,(48+y)*100/112]};
  }
  return {pose};
})();
