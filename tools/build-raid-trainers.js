// Draw costume and hair layers in the moving head's local coordinates.
// The project's FireRed, Emerald and Colosseum throw strips supply the poses.
"use strict";
const {readPng,writePng}=require("./lib/png");
const folder="assets/sprites/trainers/back/";
const anchors={
  wally:[[0,0],[6,-2],[6,-2],[-6,-1],[2,0]],
  wes:[[0,0],[5,1],[-6,2],[4,-1],[4,-1]],
  lorelei:[[0,0],[-2,4],[5,2],[-3,-1],[-1,3]],
  old_man:[[0,0],[-9,2],[-9,2],[3,-2],[-8,-3]],
  may:[],brendan:[]
};
const ramps={
  wally:["416a18 629431 94ac4a bdcd62","736a83 9c94ac b4b4cd dedee6 ffffff"],
  wes:["404050 687080 8890a0 a8b0c0 b0b8c8 d8e0e8 f8f8f8","182038 303040 283050 384068 484860 485078 505880 687098"],
  lorelei:["781e2e b42939 e6735a","414a52 5a6273","9c73cd cda4ff"],
  old_man:["736a83 9c94ac bdb4cd ded5ee eee6f6","946a20 c58b39 9c836a bdac8b decd9c"],
  may:[],brendan:[]
};
const ink="221928";
function build(name,base,...shades){
  const src=readPng(folder+base+".png"),out=Buffer.alloc(64*320*4),colors={};
  for(let j=0;j<shades.length;j++){
    const replacements=shades[j].split(" ");
    ramps[base][j].split(" ").forEach((key,i)=>colors[key]=replacements[i]);
  }
  for(let f=0;f<5;f++){
    const frame=src.height===256?[0,1,1,2,3][f]:f;
    const [dx,dy]=anchors[base][f]||[0,0];
    function put(x,y,c){
      x+=dx;y+=dy;
      if(x>=0&&x<64&&y>=0&&y<64)out.writeUInt32BE(c?parseInt(c+"ff",16):0,(f*4096+y*64+x)*4);
    }
    // Integer coverage for hard, single-pixel silhouettes and seams.
    function line(c,...pts){
      for(let i=2;i<pts.length;i+=2){
        const [x,y,u,v]=pts.slice(i-2,i+2),n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
        for(let k=0;k<=n;k++)put(Math.round(x+(u-x)*k/n),Math.round(y+(v-y)*k/n),c);
      }
    }
    function shape(c,...p){
      const ys=p.filter((_,i)=>i%2);
      for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
        const xs=[];
        for(let i=0;i<p.length;i+=2){
          const x=p[i],v=p[i+1],u=p[(i+2)%p.length],w=p[(i+3)%p.length];
          if((v>y)!==(w>y))xs.push(x+(u-x)*(y-v)/(w-v));
        }
        xs.sort((a,b)=>a-b);
        for(let j=0;j<xs.length;j+=2)for(let x=Math.ceil(xs[j]);x<=xs[j+1];x++)put(x,y,c);
      }
      line(c,...p,p[0],p[1]);
    }
    if(name==="lance"){
      shape(ink,33,44,14,45,-6,57,-6,70,41,70);
      shape("732a3e",32,45,14,46,-6,59,-6,70,41,70);
      shape("b83d43",23,46,2,55,-6,65,8,61);
    }
    if(name==="bruno"){
      shape(ink,20,25,12,22,7,14,2,11,6,12,3,7,12,9,15,13,15,18,24,20);
      shape("474263",19,23,13,21,9,14,5,12,10,13,6,9,12,11,14,19);
    }
    for(let i=0;i<4096;i++){
      const j=frame*4096+i;
      if(!src.px[j])continue;
      const key=Buffer.from(src.rgba?src.rgba.subarray(j*4,j*4+3):src.palette[src.px[j]]).toString("hex");
      let c=colors[key]||key;
      const x=i%64-dx,y=(i>>6)-dy;
      if(base==="wally"&&name==="brock"){
        if(x>=14&&x<25&&y<=42&&x<Math.max(20,22+(y-39)))continue;
        c=({ffeed5:"eab077",deb4a4:"bc744e",bd9473:"97583f","7b5a52":"56323a"})[key]||c;
      }
      if(base==="lorelei"&&name!=="misty"&&x<=21&&y>=31&&
         (colors[key]&&key!=="414a52"&&key!=="5a6273"||key==="000000"&&x<=20&&y<59))continue;
      if(name==="surge"&&y<36&&x>=10&&x<20)continue;
      if(name==="bruno"&&y>=40&&key==="000000")c="382434";
      put(x,y,c);
    }
    if(name==="erika"||name==="sabrina"){
      // Restore the edge of the arm uncovered by removing the ponytail.
      for(let y=1;y<63;y++)for(let x=1;x<63;x++){
        const j=(f*4096+y*64+x)*4;
        if(out[j+3])continue;
        if([-4,4,-256,256].some(k=>[0xffe6b4,0xdebd9c].includes(out.readUIntBE(j+k,3))))
          put(x-dx,y-dy,"7b5a52");
      }
    }
    if(base==="wally"){
      if(name==="brock"){
        shape(ink,21,36,16,30,20,30,16,22,23,24,22,16,28,20,30,12,35,19,41,15,41,22,46,23,42,29,31,30,25,40,22,41);
        shape("634034",22,35,18,31,22,32,18,24,25,26,23,18,29,22,30,15,34,21,40,17,39,23,44,24,40,29,35,26,33,32,31,30,24,39,23,36);
        shape("94654a",21,26,26,28,25,21,30,25,31,18,34,23,38,20,37,25,41,25,35,28,34,25,30,29,29,26,26,31);
        line("c3885b",28,25,30,27,32,22);
        line("392332",37,37,40,36);
        line("eb9c39",26,47,34,49,36,48);
        line("ffc15a",26,48,34,50,36,49);
      }else{
        shape(ink,21,26,15,20,25,22,23,13,30,19,34,10,37,19,45,17,40,23,47,25,42,28,32,24);
        shape("b15b25",22,25,18,22,27,24,25,16,31,21,34,13,36,21,42,19,38,24,45,25,41,27,33,23);
        line("f9b752",23,24,28,25,27,21,30,24,34,18);
        line("e7cf79",26,49,32,51,36,49);
      }
    }
    if(base==="wes"){
      const [dark,mid,light]=({koga:["111729","263258","516697"],lance:["712439","c44335","ff8754"],bruno:["241f32","403a54","605679"],surge:["916338","eab656","ffdf83"]})[name];
      if(name==="surge"){
        shape(ink,19,27,18,16,22,18,23,11,27,15,32,10,33,15,40,12,39,17,44,15,42,23,39,26,24,29);
        shape(mid,20,26,19,18,23,21,24,14,27,17,31,12,33,17,38,14,38,19,42,17,41,22,37,24);
        line(light,21,20,25,22,25,18,27,21,31,16,32,20,38,18);
        line(dark,20,28,31,26,40,22);
        shape(ink,33,30,42,27,41,32,38,33,37,30);
        line("857458",39,30,41,29);
      }else{
        const peak=name==="lance"?5:10;
        shape(ink,16,24,10,12,20,16,21,peak,26,14,33,peak-2,33,13,42,peak,39,16,47,14,41,23,36,24,29,18);
        shape(mid,17,23,12,14,21,18,22,peak+3,26,16,32,peak+1,32,15,40,peak+3,37,18,45,16,40,22,36,23,29,17);
        shape(light,16,17,22,20,23,14,26,19,31,13,30,18,36,15,32,21,27,21,26,23,23,21,21,23);
        line(dark,17,28,24,25,21,30,30,25,28,29,36,24);
      }
      if(name==="koga"||name==="lance"){
        const tail=name==="koga"?"ac2f42":"342644";
        if(name==="koga"){
          shape(ink,30,41,14,36,5,30,-6,32,3,34,12,41,22,40);
          shape("d44b44",26,40,13,37,5,31,-5,32,5,34,12,40,18,39);
        }
        shape(ink,22,36,31,39,41,36,41,42,34,46,25,43);
        shape(tail,24,38,31,40,40,38,40,41,34,45,26,42);
        line(name==="koga"?"fb7354":"a296bd",27,40,34,42,40,39);
      }
    }
    if(base==="lorelei"){
      if(name==="misty"){
        shape(ink,21,33,10,31,5,26,1,26,6,23,4,19,10,20,15,25,13,19,18,23,20,30);
        shape("ee6c2d",19,31,10,30,6,25,3,26,8,23,6,21,10,21,16,28,15,22,17,24);
        line("ffc155",7,23,11,24,14,28);
        line("2852af",16,33,18,31,21,33,19,36);
      }else{
        const long=name==="sabrina",end=long?64:48,swing=f>=3?10:0;
        shape(ink,16,30,25,31,34,35,32,42,32-swing,end-3,30-swing,end-5,29-swing,end,24-swing,end-2,20-swing,end,15-swing,end-3,13,38);
        shape(long?"343456":"232335",17,31,24,32,33,36,30,43,30-swing,end-6,27-swing,end-2,24-swing,end-4,20-swing,end-1,16-swing,end-4,14,38);
        for(const x of [17,21,26])line(long?"555785":"434051",x,34,x-1,39,x-swing,end-5);
        if(!long){
          line("8b283d",14,32,19,27,28,24,37,26);
          line("ec5151",14,33,19,28,28,25,37,27);
          line("fd8367",16,32,21,28,29,26,37,28);
        }else{
          shape(ink,16,37,13,36,14,33,18,33,19,36);
          line("e66564",14,35,16,34,18,35);
          put(15,34,"ffddb0");
        }
      }
    }
    if(name==="bruno"&&f===0){
      // Bare shoulders, spine and shoulder blades over the jacket seam.
      shape("c38265",28,48,35,44,43,45,50,49,47,61,44,63,28,63,24,52);
      shape("a86852",28,48,34,45,45,46,38,49,35,54);
      shape("e7aa87",26,52,31,49,34,54,30,58,27,56);
      shape("e7aa87",37,53,42,48,48,49,44,54,38,57);
      line("784640",34,50,36,54,34,63);
      line("a86852",29,59,33,60,34,62);
      line("a86852",38,59,44,55,46,52);
    }
    // Rest and wind-up frames have a ball tucked into the throwing hand.
    let hand;
    if(base==="wally"&&f<3)hand=f?[8,35]:[15,45];
    if(base==="wes"&&f===0)hand=[6,38];
    if(base==="old_man"&&(f===1||f===2))hand=[7,39];
    if(base==="lorelei"&&(f===1||f===2))hand=f===1?[5,39]:[6,28];
    if(hand){
      const ball=["..####..",".#hrrr#.","#hrrrro#","#roo##o#","####ww##","#wws##s#",".#sssS#.","..####.."];
      const palette={"#":ink,h:"ffbfa4",r:"f94c42",o:"ad2536",w:"fffdf4",s:"c0cadf",S:"7883a4"};
      ball.forEach((row,j)=>[...row].forEach((key,i)=>{
        if(palette[key])put(hand[0]-dx+i-4,hand[1]-dy+j-4,palette[key]);
      }));
    }
    if(name==="blaine"){
      shape(ink,44,26,53,24,54,28,51,30,48,29,48,27);
      line("9cb4cb",50,26,52,25);
      line("fffdef",49,32,54,31,56,34);
    }
    if(name==="agatha"){
      shape(ink,27,31,23,26,25,21,30,19,34,14,43,12,49,14,53,19,50,22,44,21,42,25,38,24,40,33,34,36);
      shape("ccc185",28,31,24,26,27,22,32,20,35,15,43,13,49,15,52,19,49,21,44,20,42,24,37,22,39,32,34,35);
      shape("fff4bb",26,26,30,22,35,21,36,16,43,14,49,16,51,19,43,17,40,21,37,19,32,25,30,24);
      line("827063",29,31,34,29,32,27,35,26);
      line("ffdb73",43,30,44,32,43,34);
    }
  }
  writePng(folder+"raid_"+name+".png",64,320,out);
}
build("blue","wally","5b2e26 904522 c97725 f3a43c","151a28 243343 33445f 414b63 7187a1");
build("brock","wally","382535 513331 794d3a 966344","242733 343640 494945 555651 868479");
build("misty","lorelei","aa3c29 ec6429 ffac46","263b87 4462c6","254cb3 51a7f5");
build("erika","lorelei","222131 353345 68637a","c68751 fde989","ab323e fcc85a");
build("sabrina","lorelei","25213f 44486c 8585b6","852b45 d14b5c","be3852 f6937e");
build("lance","wes","602038 762137 972539 b73830 dc543f ed6747 ffad68","19192b 251933 292642 363452 403450 50426a 534667 775784");
build("koga","wes","121526 1e2336 252b46 344165 394974 384363 515e82","171924 212a2c 223230 354941 3b5548 476754 536c5c 718172");
build("surge","wes","754327 8f5e32 ad783c ba8a40 d89d43 e7b85e ffd979","182719 24421a 284321 47732b 537d35 5c8e30 79ac38 bbe350");
build("bruno","wes","211c30 27223b 322b45 403951 453e5a 49415e 665672","462c35 623936 784640 a86852 aa725a c38265 d6916c e7aa87");
build("blaine","old_man","675859 948578 bca796 e1d7c6 fffbee","757691 a6adc9 b4b6d4 e0e1f1 fffdf5");
build("agatha","old_man","6f5054 92785d b5a575 dacc99 fffadc","55223c 932f55 913951 c45472 f09389");
build("may","may");
build("brendan","brendan");
