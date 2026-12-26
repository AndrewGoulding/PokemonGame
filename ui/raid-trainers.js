// Sheet, release frame, hand coordinates and waist crop in a 64px cell.
window.RaidTrainers = (() => {
  const guests = new Map(Object.entries({
    Red:["red",2,51,33,44], Leaf:["leaf",2,49,29,44], Blue:["blue",2,49,27,42],
    Brock:["brock",2,50,25,41], Misty:["misty",2,47,39,42], "Lt. Surge":["surge",3,51,22,39],
    Erika:["erika",2,54,25,45], Koga:["koga",3,50,23,41], Sabrina:["sabrina",3,49,24,45],
    Blaine:["blaine",3,54,25,43], Giovanni:["giovanni",2,47,39,43],
    Lorelei:["lorelei",2,48,19,39], Bruno:["bruno",2,53,22,39],
    Agatha:["agatha",2,54,26,43], Lance:["lance",3,52,24,40]
  }));
  function local(name) {
    if (/girl|lady|lass|beauty|sister|picnicker|aroma|kimono|madame|idol|cowgirl|waitress|nurse/i.test(name)) return "raid_may";
    if (/hiker|black belt|sailor|biker|swimmer|juggler|roughneck|cue ball|officer/i.test(name)) return "wes";
    return "raid_brendan";
  }
  // The older local trainer sheets already show the upper body. Fit their
  // 47–51 visible rows to the same roughly 58px height as a cropped guest.
  function upperBody(x,y,key) {
    return RacePortraits.trainerFrame(120,64,x,y,(key==="raid_may"?80:74)/64);
  }
  function pose(name) {
    const guest=guests.get(name);
    const key=guest ? "raid/"+guest[0] : local(name);
    const [,release,x,y,crop]=guest || (key==="wes" ? [key,2,55,26] : [key,3,58,41]);
    const frame=guest ? RacePortraits.trainerFrame(120,crop,x,y) : upperBody(x,y,key);
    return {sheet:"assets/sprites/trainers/back/"+key+".png", release, frame};
  }
  return {pose,upperBody};
})();
