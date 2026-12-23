// Conch Street, the night before the player's first dive.
window.BikiniStory = (() => {
  "use strict";
  const cowboy = [
    "...####...", "...#yy#...", "..##yy##..", ".#bbbbbb#.", "..#sssk#..",
    "..#ssss#..", "...#rr#..#", ".##bwwb##s", ".#sbwwb#.#", "..#bbbb#..",
    "...#dd#...", "..#d##d#..", ".#bb##bb#."
  ];
  const robot = [
    ".....r.....", ".....#.....", "..#######..", "..#wwwwa#..", ".a#krrkk#a.",
    "..#aaaaa#..", "...#####...", ".##wwwa##..", "#a#araaa#a#", "w.#aaaa#..w",
    "...####....", "...a..a....", "..##..##..."
  ];
  const colors={"#":"#242842",k:"#151830",y:"#ffca48",b:"#974725",s:"#ffc284",
    r:"#ff3838",w:"#fffbee",a:"#76b6d6",d:"#3866a9"};
  function toy(g,rows,x,y){
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++)if(row[i]!=="."){
        g.fillStyle=colors[row[i]];
        g.fillRect(x+2*i,y+2*j,2,2);
      }
    });
  }
  const lines=[
    "SpongeBob: Sheriff SquarePants to the rescue! Put down that stagecoach!",
    "Patrick: Beep boop! I can’t. It’s stuck to my magnet.",
    "SpongeBob: Imagine if our toy robots were real, Patrick!",
    "Patrick: I wish they were! Then we could BOTH be cowboys.",
    "SpongeBob: I wish they were real, too!",
    "Somewhere beneath the waves, a motor sputtered to life..."
  ];
  async function wish(say){
    const art=new Image();
    art.src="assets/bikini-bottom/wish.png";
    const stage=document.createElement("canvas");
    stage.width=240;
    stage.height=192;
    stage.className="world";
    stage.style.position="absolute";
    stage.style.inset="0";
    const g=stage.getContext("2d");
    g.imageSmoothingEnabled=false;
    let frame,beat=0;
    function draw(ms){
      const t=ms/160, wishing=beat>=3;
      g.drawImage(art,40,30,160,96,0,0,240,144);
      g.fillStyle="rgba(22,25,92,.24)";
      g.fillRect(0,0,240,144);
      for(const x of [65,175,103,137]){
        g.beginPath();
        g.ellipse(x,x===65||x===175?104:126,14,4,0,0,2*Math.PI);
        g.fill();
      }
      const bob=n=>beat===n?Math.round(5*Math.abs(Math.sin(t))):0;
      g.drawImage(art,0,128,22,39,48,46-bob(0),33,59);
      g.drawImage(art,24,128,27,55,155,22-bob(1),41,83);
      const step=wishing?0:Math.round(6*Math.sin(t/2));
      toy(g,cowboy,93+step,100-bob(0)*2);
      toy(g,robot,126-step,100-bob(1)*2);
      if(wishing){
        for(let i=0;i<9;i++){
          const x=87+(i*29)%67,y=85-Math.floor((ms/24+13*i)%80);
          const size=2+Math.round(Math.sin(t+i));
          g.fillStyle=i%2?"#fff7a0":"#ffffff";
          g.fillRect(x-size,y,2*size+1,1);
          g.fillRect(x,y-size,1,2*size+1);
        }
      }
      if(beat===5){
        g.fillStyle="rgba(4,10,38,.78)";
        g.fillRect(0,0,240,144);
        g.fillStyle="#ff4232";
        g.fillRect(134,108,4,2);
      }
      frame=requestAnimationFrame(draw);
    }
    try{
      // Dialogue still works if the scene art cannot be decoded.
      if(await art.decode().then(()=>true,()=>false)){
        document.querySelector("#world").after(stage);
        draw(performance.now());
      }
      for(beat=0;beat<lines.length;beat++)await say(lines[beat]);
    }finally{
      cancelAnimationFrame(frame);
      stage.remove();
      Screen.say("");
    }
  }
  async function pineapple(r,say){
    if(r.bikiniStory!=="wish")return;
    await Overworld.shake(6,{x:2});
    await say([
      "CLANK! CRASH!",
      "SpongeBob: Duck! ...Oh, good. It went out the window.",
      "SpongeBob: Last night Patrick and I wished for real robots. This morning one tried to vacuum up Gary!",
      "Gary: Meow.",
      "SpongeBob: Right! My Golden Spatula! It flew under the couch when I swatted that robot.",
      "SpongeBob: Could you check under the red couch? I’ll keep an eye on that window."
    ]);
    r.bikiniStory="search";
  }
  return {wish,pineapple};
})();
