// Exercise the new game script and actual sprite pixels, with scripted menu inputs.
"use strict";
const assert = require("node:assert/strict");
const T = require("./lib");
(async () => {
  const s = await T.start(null, null, {out: "/tmp/oak-test", init: () => {
    localStorage.removeItem("pokemon-game-save");
    window.dialogue = [];
    window.previews = [];
    Object.defineProperty(window, "Intro", {configurable:true, set(api) {
      Object.defineProperty(window,"Intro",{value:api});
      api.movie = async () => {};
      api.titleScreen = async () => "start";
      GbaMenus.mainMenu = async () => "new";
      Screen.read = async text => dialogue.push(text);
      Screen.prompt = async text => dialogue.push(text);
      Screen.say = text => { if(text) dialogue.push(text); };
      Screen.yesNo = async text => { dialogue.push(text); return true; };
      const colors = ["Blue","Deep","Green"];
      GbaMenus.multichoice = async (_, options) => {
        const choice = options.items.indexOf(colors.shift());
        options.onMove(choice);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        previews.push(document.querySelector("#intro").toDataURL());
        return choice;
      };
      const gifts = [["potion",1],["poke-ball",5],["town-map",1],["oran-berry",2],["antidote",2]];
      let step = 0;
      Overworld.explore = async ({player}) => {
        if (!gifts.length && step === 0) {
          step++;
          return {type:"talk",person:{script:"Route1_EventScript_MartClerk",text:["Take this."]}};
        }
        if (!gifts.length && step <= 2) {
          player.party = [Party.create("Mew",50)];
          player.flags.registered = "fishing-rod";
          player.bag["fishing-rod"] = 1;
          player.bag.pearl = step++ === 1 ? 0 : 999;
          player.location = {map:"Route22", x:10, y:10, facing:"down"};
          Overworld.ahead = () => ({fishable:true});
          Overworld.rod = Overworld.emote = Overworld.resume = () => {};
          Fishing.encounter = () => ({species:"Magikarp", level:5, rod:"old-rod", slot:0});
          FishingGameScreen.run = async () => ({over:"escaped"});
          FishingGame.result = () => ({landed:false, treasure:"pearl"});
          return {type:"select"};
        }
        if (!gifts.length) { window.rewardsDone = true; return new Promise(() => {}); }
        const [item, quantity] = gifts.shift();
        if (item === "antidote") player.bag[item] = 998; // partial add rolls back
        return {type:"hidden",hidden:{item,quantity,flag:"gift-"+item}};
      };
      NamingScreen.create = opts => {
        window.namingIcon = opts.icon;
        return {start(){}, step(){return true;}, draw(){}, done:Promise.resolve("MIA")};
      };
    }});
  }});
  try {
    await s.page.waitForFunction(() => window.rewardsDone, null, {timeout:90000});
    const rewards = await s.eval(() => dialogue.filter(t=>t.includes("Bag")));
    assert.deepEqual(rewards, [
      "MIA put the Potion in the Bag's Medicine Pocket.",
      "MIA put the Poké Balls in the Bag's Poké Balls Pocket.",
      "MIA put the Town Map in the Bag's Key Items Pocket.",
      "MIA put the Oran Berries in the Bag's Berries Pocket.",
      "Your Bag is full.",
      "MIA put the Potion in the Bag's Medicine Pocket.",
      "MIA put the Pearl in the Bag's Items Pocket.",
      "Your Bag is full."
    ]);
    assert.equal(await s.eval(() => dialogue.filter(t => t === "MIA fished up a Pearl!").length), 1);
    const result = await s.eval(async () => {
      const p = Game.player, restored = Player.load(JSON.parse(Player.serialize(p))).player;
      const img = new Image();
      img.src = "assets/world/sprites/player_custom.png";
      await img.decode();
      const styled = CharacterStyle.render(img, restored);
      const pixels = styled.getContext("2d");
      return { first: dialogue[0] === INTRO_TEXT.gOakSpeech_Text_WelcomeToTheWorld[0],
        names: dialogue.filter(t => t === INTRO_TEXT.gOakSpeech_Text_SoYourNameIsPlayer[0].replace("{PLAYER}", "MIA")).length,
        previews: new Set(previews).size, appearance: restored.appearance,
        icon: namingIcon === styled.toDataURL(),
        eyes: Array.from(pixels.getImageData(6,21,1,1).data).slice(0,3),
        hair: Array.from(pixels.getImageData(7,20,1,1).data).slice(0,3),
        skin: Array.from(pixels.getImageData(7,21,1,1).data).slice(0,3) };
    });
    assert.deepEqual(result,{first:true,names:1,previews:3,appearance:{hair:"blue",skin:"deep",eyes:"green"},
      icon:true,eyes:[36,140,70],hair:[53,90,188],skin:[118,74,52]});
    console.log("Oak, name confirmation, three previews, saved sprite colors, item receipts and full Bag passed.");
    // File-mode sheets should match the originals byte for byte and be
    // readable by the same canvas renderer without a local web server.
    const offline = {location:{protocol:"file:"}};
    const fs = require("node:fs");
    const path = require("node:path");
    const root = path.join(__dirname, "../..");
    require("node:vm").runInNewContext(fs.readFileSync(path.join(root,"data/character-sources.js"),"utf8"),{window:offline});
    for (const [file,url] of Object.entries(offline.CHARACTER_SOURCES))
      assert.equal(url, "data:image/png;base64,"+fs.readFileSync(path.join(root,file),"base64"), file);
    assert(await s.eval(async sources => {
      window.CHARACTER_SOURCES = sources;
      for (const [path,src] of Object.entries(sources)) {
        const image = new Image();
        image.src = src;
        await image.decode();
        const styled = CharacterStyle.render(image, Game.player);
        if (styled === image || !styled.toDataURL().startsWith("data:image/png")) return false;
      }
      return true;
    },offline.CHARACTER_SOURCES));
    assert.deepEqual(s.errors.filter(e=>!e.startsWith("Failed to load resource:")), []);
  } finally { await s.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
