// node tools/pack-karaoke.js <asset-name> <mp3>
// Use lazy scripts so a game opened directly from disk can decode the audio.
const fs=require("node:fs");
const [name,path]=process.argv.slice(2);
if(!/^[a-z0-9-]+$/.test(name)||!path)throw Error("Expected an asset name and MP3 path");
const data=fs.readFileSync(path).toString("base64");
fs.writeFileSync("assets/audio/karaoke/"+name+".js",
  'document.currentScript.audio="'+data+'";\n');
