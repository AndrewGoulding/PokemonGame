// Sheet and throwing hand position in the 64px release frame. Wes-based
// poses extend an arm one frame sooner than FireRed's player.
window.RaidTrainers = (() => {
  const guests = new Map(Object.entries({
    Red:"red", Leaf:"leaf", Lorelei:"lorelei",
    Brock:"raid_brock", Misty:"raid_misty", "Lt. Surge":"raid_surge",
    Erika:"raid_erika", Koga:"raid_koga", Sabrina:"raid_sabrina",
    Blaine:"raid_blaine", Bruno:"raid_bruno", Agatha:"raid_agatha",
    Lance:"raid_lance", Blue:"raid_blue"
  }));
  function local(name) {
    if (/girl|lady|lass|beauty|sister|picnicker|aroma|kimono|madame|idol|cowgirl|waitress|nurse/i.test(name)) return "raid_may";
    if (/hiker|black belt|sailor|biker|swimmer|juggler|roughneck|cue ball|officer/i.test(name)) return "wes";
    return "raid_brendan";
  }
  function pose(name) {
    const key=guests.get(name)||local(name);
    const early=["wes","raid_koga","raid_surge","raid_lance","raid_bruno"].includes(key);
    const high=["lorelei","raid_misty","raid_erika","raid_sabrina"].includes(key);
    const [x,y]=early?[55,26]:high?[60,28]:[58,41];
    return {sheet:"assets/sprites/trainers/back/"+key+".png",
      origin:[(48+x)*100/240,(48+y)*100/112],delay:early?85:155};
  }
  return {pose};
})();
