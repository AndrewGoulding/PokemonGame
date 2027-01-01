// B24E GS223 and naming_screen. Keep the interview independent of the field HUD.
window.RescueOpening=(()=>{
  "use strict";
  const {keys,glyphs,planes,palettes,delay,intro,prompts}=RescueOpeningData;
  const substitutes={"…":"⋯","•":"*","—":"-","–":"-","−":"-","→":">","←":"<","★":"*","▶":">"};
  const glyph=c=>glyphs[c]||glyphs[substitutes[c]]||glyphs["?"],width=s=>Array.from(s).reduce((n,c)=>n+glyph(c)[0],0);
  const gold="#ffdf56",white="#fff",ink="#101830",blue="#72e8ff";
  function wrap(text,max){
    const lines=[];
    for(const part of text.split("\n")){
      let line="";
      for(const word of part.split(" ")){
        if(line&&width(line+" "+word)>max){lines.push(line);line="";}
        if(line)line+=" ";
        for(const c of word){
          if(width(line+c)>max){lines.push(line);line="";}
          line+=c;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  // Decode only for the interview. S01 changes its 15 colors every eight
  // frames. The ground map scrolls half a pixel per frame, with 8:8 blending.
  function portal(g){
    const [back,front]=planes.map(runs=>{
      const data=new Uint8Array(480*384);
      let n=0;
      for(const run of runs){data.fill((run&15)-1,n,n+(run>>4));n+=run>>4;}
      return data;
    });
    const image=g.createImageData(240,192),out=new Uint32Array(image.data.buffer);
    const blend=palettes.map(p=>p.flatMap(a=>p.map(b=>0xff000000|((a&b)+(((a^b)&0xfefefe)>>1)))));
    return frame=>{
      const colors=blend[Math.floor(frame/delay)%blend.length],scroll=(frame>>1)%384;
      for(let y=0,i=0;y<192;y++){
        let a=(y+480-scroll)%384*480+120,b=(y+96+scroll)%384*480+120;
        for(let x=0;x<240;x++)out[i++]=colors[back[a++]*15+front[b++]];
      }
      g.putImageData(image,0,0);
    };
  }
  const border=new Image();
  border.src="assets/world/rescue/presentation/window.png";
  const arrows=new Image();
  arrows.src="assets/world/rescue/presentation/cursors.png";
  function painter(g){
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    function box(x,y,w,h,dungeon=false){
      if(!dungeon)rect(x+2,y+2,w,h,"#07132dbb");
      const color=window.Game?.player?.realms?.rescue?.windows||0;
      rect(x+2,y+2,w-4,h-4,["#204868","#803820","#288048"][color]+(dungeon?"88":""));
      if(!border.naturalWidth)return;
      g.imageSmoothingEnabled=false;
      for(let j=0;j<3;j++)for(let i=0;i<3;i++)if(i!==1||j!==1)
        g.drawImage(border,8*i,8*j,8,8,x+[0,8,w-8][i],y+[0,8,h-8][j],
          i===1?w-16:8,j===1?h-16:8);
    }
    function text(s,x,y,color=white,center=false){
      if(center)x-=width(s)>>1;
      for(const c of s){
        const data=glyph(c);
        for(let j=0;j<12;j++)for(let bits=data[j+1],i=0;bits;bits>>=1,i++){
          if(bits&1){rect(x+i+1,y+j+1,1,1,ink);rect(x+i,y+j,1,1,color);}
        }
        x+=data[0];
      }
    }
    function pointer(x,y,tile=4,flip=false){
      if(!arrows.naturalWidth)return;
      g.save();
      g.translate(x,y+(flip?10:2));
      if(flip)g.scale(1,-1);
      g.drawImage(arrows,tile*8,0,8,8,0,0,8,8);
      g.restore();
    }
    function message(lines=[]){
      const y=g.canvas.height-40;
      box(8,y,224,40,true);
      lines.forEach((line,i)=>text(line,20,y+2+12*i));
      return y;
    }
    return {rect,box,text,pointer,message};
  }
  let storyAtlas;
  function storyFace(info){
    if(!info)return;
    const [mode,value]=info.cue;
    const id=Object.keys(RescueOpeningData.portraitSlots).find(i=>RescueLearnsets.species[i]?.[0]===info.name);
    const cell=RescueOpeningData.portraitSlots[id]?.[value&63];
    if(cell==null)return;
    if(!storyAtlas){
      storyAtlas=new Image();
      storyAtlas.src="assets/world/rescue/scenes/portraits.png";
    }
    const [x,y,flip]=RescueDirection.facePositions[mode];
    return {cell,x:x*8,y:y*8,flip};
  }
  // Only the foreground view owns the message area, including nested menus.
  const views=[];
  function display(interview,speaker,field=false){
    const canvas=Object.assign(document.createElement("canvas"),{width:240,height:192,className:"rescue-opening"});
    canvas.setAttribute("role","group");
    const g=canvas.getContext("2d"),background=interview?portal(g):null;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const {rect,box,text,pointer,message}=painter(g);
    const story=field&&storyFace(window.RescueDirector?.portrait);
    const shop=speaker==="Kecleon"||speaker==="PurpleKecleon";
    const normal=speaker==="Gulpin"?61:shop?(speaker==="Kecleon"?57:59):speaker?RescueDirection.clientFaces.indexOf(speaker):-1;
    let faceIndex=normal;
    const faces=new Image();
    if(faceIndex>=0)faces.src="assets/world/rescue/scenes/clients.png";
    function storageMessage(lines){
      const y=160-Math.max(2,lines.length)*12-8;
      if(faces.naturalWidth){
        townPanel(8,y-58,56,48);
        g.drawImage(faces,(faceIndex%8)*40,(faceIndex>>3)*40,40,40,16,y-38,40,40);
      }
      townPanel(8,y,224,168-y);
      lines.forEach((line,i)=>fit(line,20,24+y+i*12,200));
      return y;
    }
    function portrait(y){
      if(!faces.naturalWidth)return;
      box(10,y-50,48,48);
      g.drawImage(faces,(faceIndex%8)*40,(faceIndex>>3)*40,40,40,14,y-46,40,40);
    }
    let draw=()=>{},id,start=performance.now(),mode="intro",fade=0;
    function render(){
      const frame=reduced?delay*40:Math.floor((performance.now()-start)*.06);
      if(background&&mode!=="intro")background(frame);
      else{g.clearRect(0,0,240,192);if(!field)rect(0,0,240,192,interview?"black":"#030b1b99");}
      draw(frame);
      if(fade)rect(0,0,240,192,"rgba(0,0,0,"+fade+")");
    }
    function tick(){render();id=requestAnimationFrame(tick);}
    document.querySelector(".screen").append(canvas);
    if(views.length)views.at(-1).style.visibility="hidden";
    views.push(canvas);
    tick();
    function show(kind,label,paint){
      mode=canvas.dataset.mode=kind;
      canvas.removeAttribute("aria-description");
      canvas.classList.toggle("naming-canvas",mode==="name");
      canvas.setAttribute("aria-label",label);
      draw=paint;render();
    }
    async function transition(out){
      if(!out){
        start=performance.now();
        fade=reduced?0:1;
        show("portal","",()=>{});
      }
      if(reduced)return;
      for(let i=0;i<=30;i++){
        fade=out?i/30:1-i/30;
        await new Promise(r=>requestAnimationFrame(r));
      }
    }
    const wait=()=>GbaMenus.keys(k=>k==="a"||k==="b"?true:undefined);
    async function say(pages,opening=false,center=false){
      const dungeon=field&&!story&&!opening&&Game.player?.realms?.rescue?.run;
      for(const page of [].concat(pages)){
        let visible="",firstRow=0;
        for(const part of page.split("#W")){
          visible+=part;
          const rows=wrap(visible,field||story?200:216),pageSize=dungeon?3:field?(story?4:6):10;
          // A wait extends the current text window. Do not replay earlier
          // windows when a long team name has already forced a page break.
          for(let i=firstRow;i<rows.length;i+=pageSize){
            firstRow=i;
            const lines=rows.slice(i,i+pageSize),firstPage=i===0;
            show(opening?"intro":"dialogue",visible,frame=>{
              // Keep staged speech inside the original 160-line picture.
              const y=story?153-Math.max(2,lines.length)*14:field?175-lines.length*14:speaker?172-lines.length*14:96-lines.length*7;
              if(story&&storyAtlas.naturalWidth){
                const {cell,x,flip}=story,top=Math.min(story.y,y-58);
                box(x-4,top-4,48,48);
                g.save();
                g.translate(x+(flip?40:0),top);
                if(flip)g.scale(-1,1);
                g.drawImage(storyAtlas,(cell%16)*40,(cell>>4)*40,40,40,0,0,40,40);
                g.restore();
                canvas.dataset.portrait=String(cell);
              }
              if(speaker===115&&!dungeon)return storageMessage(lines);
              if(speaker)portrait(y-9);
              if(dungeon)return message(lines);
              if(story)box(8,y-5,224,165-y);
              else if(!opening)box(4,y-9,232,lines.length*14+22);
              lines.forEach((line,i)=>{
                const split=story&&!i&&firstPage?line.indexOf(":"):-1;
                if(split<0)text(line,field&&!center?20:120,y+14*i,white,!field||center);
                else{
                  const name=line.slice(0,split+1);
                  text(name,20,y,gold);
                  text(line.slice(split+1),20+width(name),y);
                }
              });
              const top=(story?151:y+14*lines.length+2)+((frame>>4)&1);
              pointer(116,top-2,0);
            });
            await wait();
          }
        }
      }
    }
    const portraits=new Image();
    if(interview&&window.RESCUE_PORTRAITS)portraits.src=window.RESCUE_PORTRAITS;
    async function reveal(name){
      const image=new Image();
      image.src=RescueOpeningData.revealImage;
      await image.decode();
      const line=RescueOpeningData.reveal.replace("$m0",name);
      show("reveal",line,()=>{
        box(95,46,50,50);
        g.drawImage(image,0,40*RescueQuiz.names.indexOf(name),40,40,100,51,40,40);
        box(10,113,220,32);
        text(line,120,123,gold,true);
      });
      await wait();
    }
    function balances({money,bank}){
      const labels=RescueDirection.bankLabels;
      box(8,16,224,30);
      text(labels.money,22,25);
      text(String(money),104-width(String(money)),25,gold);
      text(labels.savings,119,25);
      text(String(bank),218-width(String(bank)),25,gold);
    }
    // B24E 0x8013aa0: five slots, only the significant places of the
    // maximum are selectable. The selected place changes the whole amount.
    function bankAmount(account,deposit,limit){
      const labels=RescueDirection.bankLabels,title=deposit?labels.deposit:labels.withdraw;
      const digits=String(limit).length;
      let value=limit,place=digits-1;
      const label=()=>title+" "+value+" Poké";
      show("amount",label(),frame=>{
        balances(account);
        box(128,57,104,58);
        text(title,180,64,white,true);
        const amount=String(value).padStart(digits,"*");
        for(let i=0;i<5;i++){
          const x=207-12*i;
          rect(x-5,98,11,1,blue);
          if(i<digits)text(amount[digits-i-1],x,86,i===place?gold:white,true);
          if(i===place){
            const dy=(frame>>3)&1;
            for(let j=0;j<4;j++){
              rect(x-j,80+j-dy,1+2*j,1,gold);
              rect(x-j,105-j+dy,1+2*j,1,gold);
            }
          }
        }
      });
      return GbaMenus.keys(k=>{
        if(k==="a")return value;
        if(k==="b")return 0;
        if(k==="left"||k==="right")place=(place+digits+(k==="left"?1:-1))%digits;
        if(k==="up"||k==="down")value=Math.max(1,Math.min(limit,value+(k==="up"?1:-1)*10**place));
        canvas.setAttribute("aria-label",label());
      });
    }
    // The club uses ten entries per page for both the price and species lists.
    function linkList(title,items,{cursor=0,rows,fee}){
      let shift=false;
      show("link",title+"\n"+items.join("\n"),frame=>{
        box(6,6,228,26);text(title,16,13,blue);
        if(fee)text("Fee 150 Poké",147,13,gold);
        box(6,35,228,113);
        rows.forEach(({pp,linked,active},i)=>{
          const y=45+i*25;
          if(i===cursor)pointer(12+((frame>>4)&1),y);
          if(active)text("*",24,y,blue);
          if(linked){
            rect(36,y-13,2,20,blue);rect(36,y+5,8,2,blue);
          }
          text(items[i],linked?48:34,y,i===cursor?gold:white);
          text(pp,220-width(pp),y,blue);
        });
        box(6,151,228,36);
        text(shift?"Up/Down: Move    A: Switch link":"R + Up/Down: Move    R + A: Link",120,155,white,true);
        text("A: Menu    B: Back    START: Info",120,170,white,true);
      });
      return GbaMenus.keys(k=>{
        if(k==="r"){shift=!shift;return;}
        if(k==="select")return {cursor,action:"Toggle"};
        if(k==="b")return -1;
        if(k==="start")return {cursor,action:"Info"};
        if(k==="a")return shift?{cursor,action:"Switch"}:cursor;
        if(k==="up"||k==="down"){
          const delta=k==="up"?-1:1;
          if(shift)return {cursor,delta};
          do{cursor=(cursor+items.length+delta)%items.length;}while(rows[cursor].linked);
        }
      },{shoulders:true,linkShop:true});
    }
    // B24E pelipper_board and wonder_mail_802C4C8 use four two-line entries.
    // B01P01 group 2. Fit the flight to the browser's 240px yard camera.
    async function delivery(){
      const d=RescueRecordData.delivery;
      if(reduced||!await RescueSprites.load("Pelipper")?.ready)return;
      const approach=160,descend=approach+d.turn+d.pause,land=descend+d.high-d.low;
      const drop=land+d.release,rise=drop+d.hold,turn=rise+d.high-d.low+d.pause;
      const depart=turn+d.turn,end=depart+108;
      const start=performance.now();
      let frame=0;
      show("delivery",d.flap,()=>{
        g.clearRect(0,0,240,192);
        const height=d.high-Math.min(d.high-d.low,Math.max(0,frame-descend))+Math.min(d.high-d.low,Math.max(0,frame-rise));
        const dir=frame<approach?6:frame<approach+d.turn?7:frame<turn?0:frame<depart?7:6;
        const x=80+Math.max(0,approach-frame)-Math.max(0,frame-depart);
        const landing=frame>=land&&frame<rise;
        RescueSprites.draw(g,"Pelipper",x,163-height,dir,landing?RescuePresentation.poses[d.pose]&255:0,
          landing?frame-land:frame,!landing);
        const sound=frame<approach||frame>=depart?d.flap:frame>=drop&&frame<rise?d.drop:"";
        if(sound){
          box(76,12,88,26);
          text(sound,120,19,gold,true);
        }
        if(canvas.getAttribute("aria-label")!==sound)canvas.setAttribute("aria-label",sound);
      });
      await new Promise(resolve=>{
        function advance(now){
          frame=Math.floor((now-start)*.06);
          if(frame<end)requestAnimationFrame(advance);
          else resolve();
        }
        requestAnimationFrame(advance);
      });
    }
    async function newspaper(title,pages){
      const colors={2:blue,4:"#88f870",5:"#ff9696",6:gold,D:"#e1acff"};
      for(const [i,page] of pages.entries()){
        let color=white;
        const lines=page.split("\n").map(line=>{
          const runs=[];
          for(const part of line.split(/(#C.|#R|#\+)/)){
            if(part==="#R")color=white;
            else if(part.startsWith("#C"))color=colors[part[2]]||white;
            else if(part&&part!=="#+")runs.push([part,color]);
          }
          return {center:line.startsWith("#+"),runs};
        });
        show("newspaper",title+"\n"+page.replace(/#C.|#R|#\+/g,""),frame=>{
          box(5,9,230,174);
          text(title,15,18,gold);
          rect(14,34,212,1,blue);
          lines.forEach(({center,runs},j)=>{
            let x=center?120-(runs.reduce((n,[v])=>n+width(v),0)>>1):14;
            for(const [value,tint] of runs){text(value,x,43+15*j,tint);x+=width(value);}
          });
          if(pages.length>1)text((i+1)+" / "+pages.length,120,164,blue,true);
          if(i+1<pages.length)pointer(215+((frame>>4)&1),164,3);
        });
        if(await GbaMenus.keys(k=>k==="a"?true:k==="b"?false:undefined)===false)break;
      }
    }
    function jobPages(title,rows,cursor,archive=false){
      const size=archive?8:4,pages=Math.ceil(rows.length/size);
      const paint=()=>{
        const page=Math.floor(cursor/size),start=page*size;
        const label=[title,...rows.slice(start,start+size).map(row=>[row.status,row.title,row.location,row.grade].join(" "))];
        show(archive?"news-list":"missions",label.join("\n"),frame=>{
          if(!archive){
            // B24E 0802C10C: four two-line notices with a sliding page tab.
            townTab(title,208,120,page,pages);
            rows.slice(start,start+size).forEach((row,i)=>{
              const y=49+i*26;
              if(start+i===cursor)pointer(15+((frame>>4)&1),y);
              text(row.status?"*":"-",26,y,row.status?gold:white);
              fit(row.title,37,y,154,white);
              text(row.grade,196,y,gold);
              const end=row.status?204-width(row.status):210;
              fit(row.location,45,y+12,end-48,gold);
              if(row.status)text(row.status,210-width(row.status),y+12,"#58f858");
            });
            return;
          }
          box(4,3,232,185);
          fit(title,14,9,145,blue);
          text("< "+(page+1)+" / "+pages+" >",194,9,gold,true);
          rect(13,24,214,1,blue);
          rows.slice(start,start+size).forEach((row,i)=>{
            const y=29+i*16,selected=start+i===cursor;
            if(selected)pointer(11+((frame>>4)&1),y);
            const end=row.status?216-width(row.status):222;
            text("📰",22,y,blue);
            fit(row.title,35,y,end-35,row.status?gold:white);
            if(row.status)text(row.status,222-width(row.status),y,blue);
          });
          rect(13,161,214,1,blue);
          text("A  Read",14,168,blue);
          text(rows.length+" / 56",192,168,gold,true);
        });
      };
      paint();
      return GbaMenus.keys(k=>{
        if(k==="b")return -1;
        if(k==="a")return cursor;
        if(k==="start")return {info:cursor};
        if(k==="up"||k==="down")cursor=(cursor+rows.length+(k==="up"?-1:1))%rows.length;
        if(k==="left"||k==="right"){
          const page=(Math.floor(cursor/size)+pages+(k==="left"?-1:1))%pages;
          cursor=Math.min(page*size+cursor%size,rows.length-1);
        }
        paint();
      });
    }
    // B24E dungeon inventory has two ten-slot pages followed by single items.
    // Dungeon windows use a 12-pixel baseline and share a border with
    // their title tab. A second choice window leaves the list visible.
    function panel(x,y,w,h){
      const border=["#7868f8","#f87050","#58c888"][Game.player?.realms?.rescue?.windows||0];
      rect(x+2,y,w-4,h,border);
      rect(x,y+2,2,h-4,border);
      rect(x+w-2,y+2,2,h-4,border);
      g.clearRect(x+7,y+3,w-14,h-6);
      rect(x+7,y+3,w-14,h-6,"#08183888");
      rect(x+7,y+3,w-14,1,"#282058");
      rect(x+7,y+h-4,w-14,1,"#b8c0ff");
    }
    const badge=["0000000110000000","1100001221000011","3211012222101123","2223132222313222",
      "1222122222212221","4145122222215414","2222122222212222","3225152222515223",
      "1144145555414411","0322514554152230","0155111111115510","0011001111001100"];
    // Ground menus use an opaque window with an eight-pixel gutter. Centre
    // the 240x160 playfield on the host's taller screen.
    function townPanel(x,y,w,h,green=false){
      const theme=green?2:Game.player.realms.rescue.windows||0;
      const [rim,edge,inner]=[
        ["#a8c0e0","#6080f8","#4820f8"],["#f8c0a8","#f87050","#c03020"],
        ["#a0f8a8","#58f858","#10c018"]
      ][theme];
      y+=16;
      function rounded(left,top,w,h,r,color){
        rect(left,top+r,w,h-r*2,color);
        for(let i=1;i<=r;i++){
          rect(left+i,top+r-i,w-i*2,1,color);
          rect(left+i,top+h-r+i-1,w-i*2,1,color);
        }
      }
      rounded(x,y,w,h,3,rim);
      rounded(x+1,y+1,w-2,h-2,2,edge);
      rounded(x+6,y+3,w-12,h-6,2,inner);
      rounded(x+7,y+4,w-14,h-8,1,"#204868");
    }
    function townTab(title,w,h,page=0,pages=1,green=false){
      const x=16+Math.min(page,Math.min(9,(w-120)>>3))*8;
      for(let i=Math.min(9,(w-120)>>3,pages-1);i>=0;i--)if(i!==page)townPanel(16+8*i,10,112,22,green);
      townPanel(x,10,112,22,green);
      townPanel(8,26,w,h,green);
      fit(title,x+10,31,90);
      if(pages>1)text(String(page+1),x+91,31);
    }
    function townList(title,items,opts){
      const {marked,disabled=[],storage,ground}=opts;
      let cursor=opts.cursor||0;
      const pages=Math.ceil(items.length/10);
      const underlay=draw;
      const renderList=frame=>{
        const page=Math.floor(cursor/10),start=page*10;
        const y=ground==="board"?24:32;
        if(ground==="board")townPanel(16,16,112,40);
        else if(ground==="actions"){
          underlay(frame);
          townPanel(152,26,80,12*items.length+14);
        }else{
          const caption=ground==="items"?"Team Toolbox "+String.fromCharCode(65+page):storage?(storage.deposit?"Team Toolbox "+String.fromCharCode(65+page):"Storage"):title;
          townTab(caption,opts.w||144,storage||ground==="items"?134:Math.min(10,items.length)*12+16,page,pages,opts.green||!!storage?.deposit);
        }
        for(let i=start;i<Math.min(start+10,items.length);i++){
          const x=ground==="actions"?168:ground==="board"?32:24;
          const top=16+(ground==="actions"?32:y)+(i-start)*12;
          if(marked?.has(i))rect(x-1,top,124,11,"#506888");
          if(i===cursor)pointer(x-9+((frame>>4)&1),top);
          const color=disabled.includes(i)?"#f88848":marked?.has(i)?gold:opts.colors?.[i]||white;
          if(storage){
            fit(storage.names[i],x,top,96,color);
            const amount=String(storage.counts[i]);
            if(!storage.deposit||amount!=="1")text(amount,142-width(amount),top,color);
          }else fit(items[i],x,top,ground==="actions"?57:ground==="board"?88:(opts.w||144)-26,color);
        }
        if(opts.footer){
          townPanel(8,128,224,32);
          fit(opts.footer(cursor),20,154,200);
        }
      };
      show("choice",title||items[cursor],renderList);
      if(ground==="others")canvas.setAttribute("aria-label",items[cursor]);
      return GbaMenus.keys(k=>{
        if(k==="b")return -1;
        if(k==="a"&&!disabled.includes(cursor))return cursor;
        if(marked&&(["l","r","select"].includes(k)||pages===1&&["left","right"].includes(k))){
          if(marked.has(cursor))marked.delete(cursor);else marked.add(cursor);
        }else if(k==="up"||k==="down")cursor=(cursor+items.length+(k==="up"?-1:1))%items.length;
        else if(k==="left"||k==="right"){
          const page=(Math.floor(cursor/10)+pages+(k==="left"?-1:1))%pages;
          cursor=Math.min(items.length-1,page*10+cursor%10);
        }
        canvas.setAttribute("aria-label",ground==="others"?items[cursor]:[title,items[cursor]].filter(Boolean).join(" "));
      },{shoulders:!!marked});
    }
    function amount(label,max){
      let value=1,place=1;
      show("quantity",label,frame=>{
        townPanel(32,48,176,32);
        fit(label,45,74,105);
        text(String(value).padStart(String(max).length,"0"),158,74);
        const x=158+(String(max).length-String(place).length)*width("0");
        pointer(x,62+((frame>>4)&1),0,true);pointer(x,84,0);
        canvas.setAttribute("aria-label",label+" "+value+" / "+max);
      });
      return GbaMenus.keys(k=>{
        if(k==="b")return 0;
        if(k==="a")return value;
        if(k==="left"&&place*10<=max)place*=10;
        if(k==="right"&&place>1)place/=10;
        if(k==="up")value=value===max?1:Math.min(max,value+place);
        if(k==="down")value=value===1?max:Math.max(1,value-place);
      });
    }
    function fit(label,x,y,max,color=white){
      g.save();g.translate(x,y);g.scale(Math.min(1,max/Math.max(1,width(label))),1);
      text(label,0,0,color);g.restore();
    }
    function tab(title,w=96,index=0,count=1){
      for(let i=count-1;i>=0;i--)if(i!==index)panel(16+i*8,10,w,22);
      panel(16+index*8,10,w,22);
      fit(title,25+index*8,14,w-18);
    }
    function side(actions,choice,frame,x=168,disabled=[]){
      panel(x,24,232-x,12+actions.length*12);
      actions.forEach((a,i)=>{
        if(choice===i)pointer(x+7+((frame>>4)&1),30+i*12);
        fit(a,x+16,30+i*12,208-x,disabled.includes(a)?"#8496ae":white);
      });
    }
    function dungeonList(title,items,opts){
      let cursor=opts.cursor||0,choice=-1,shift=false;
      const {moves,team,settings}=opts,shown=Math.min(items.length,opts.shown||11);
      const actions=()=>opts.actions?.[cursor];
      show("choice",title,frame=>{
        if(opts.underfoot){
          tab(title);
          panel(8,24,160,32);text(opts.underfoot,24,34);
          side(items,cursor,frame);
          return;
        }
        const start=Math.min(items.length-shown,Math.max(0,cursor-shown+1));
        const w=team?128:settings?208:opts.w||160;
        if(!team)tab(title,moves?120:96);
        panel(8,team?16:24,w,moves?64:Math.max(opts.minHeight||0,16+shown*12));
        items.slice(start,start+shown).forEach((label,j)=>{
          const i=j+start,y=(team?24:32)+j*12;
          if(i===cursor)pointer(15+((frame>>4)&1),y);
          if(moves){
            const {pp,active,linked}=moves[i];
            if(active)text("*",24,y,gold);
            fit(label,linked?38:32,y,linked?72:78,"#58f858");
            text(pp,151-width(pp),y);
          }else if(opts.marks){
            if(opts.marks[i])text("*",24,y,gold);
            fit(label,32,y,124);
          }else if(team){
            if(!i)text("*",24,y,gold);
            fit(label,32,y,71,"#f8f800");
            ["0110110","1111111","1111111","0111110","0011100","0001000"].forEach((bits,y1)=>{
              for(let j=0;j<7;j++)if(bits[j]==="1")rect(106+j,y+3+y1,1,1,team[i]);
            });
          }else if(settings){
            const row=settings[i];
            text(label,24,y);
            row.values.forEach((v,j)=>{
              const x=96+Math.floor(112*j/row.values.length);
              text(v,x,y);
              if(j===row.value)rect(x,y+11,width(v),1,white);
            });
          }else fit(label,24,y,w-26,opts.disabled?.includes(i)?"#8496ae":white);
        });
        if(moves){
          if(opts.multiple){
            g.save();g.translate(150,0);g.scale(-1,1);pointer(4,19);g.restore();
            pointer(153,19);
          }
          if(choice<0){
            panel(8,104,224,40);
            text(shift?"Up / Down: Shift moves":"R + Up / Down: Shift moves",20,111);
            text("SELECT: Switch set moves",20,123);
          }
        }
        if(choice>=0)side(actions(),choice,frame,team?136:168,opts.unavailable?.[cursor]);
      });
      return GbaMenus.keys(k=>{
        if(choice>=0){
          if(k==="b")choice=-1;
          else if(k==="a"&&!opts.unavailable?.[cursor]?.includes(actions()[choice]))return {cursor,action:actions()[choice]};
          else if(k==="up"||k==="down")choice=(choice+actions().length+(k==="up"?-1:1))%actions().length;
          return;
        }
        if(k==="b")return -1;
        if(k==="a"&&!opts.disabled?.includes(cursor)){
          if(actions())choice=0;
          else return cursor;
        }
        if(k==="left"||k==="right"){
          const delta=k==="left"?-1:1;
          if(moves)return {page:delta};
          opts.adjust?.(cursor,delta);
        }
        if(moves&&k==="r")shift=!shift;
        if(moves&&k==="select")return {cursor,action:"Toggle"};
        if((moves||opts.marks)&&k==="start")return {cursor,action:"Info"};
        if(k==="up"||k==="down"){
          const delta=k==="up"?-1:1;
          if(shift)return {cursor,delta};
          do{cursor=(cursor+items.length+delta)%items.length;}while(moves?.[cursor].linked);
          canvas.dataset.cursor=cursor;
          canvas.setAttribute("aria-label",title+" "+items[cursor]);
        }
      },{linkShop:!!moves});
    }
    async function dungeonItems(pages,icon,page=0,underfoot=false){
      let cursor=0,choice=underfoot?0:-1;
      const current=()=>pages[page].rows[cursor];
      function paint(){
        const {title,rows}=pages[page],row=current();
        const actions=row.actions;
        show(choice<0?"items":"item-actions",[title,row.name,...(choice<0?[]:actions)].join("\n"),frame=>{
          const toolbox=pages[page].toolbox;
          tab(title,title==="Ground"?64:120);
          panel(8,24,160,toolbox?136:Math.max(32,16+rows.length*12));
          if(!underfoot&&pages.length>1){
            g.save();g.translate(150,0);g.scale(-1,1);pointer(4,19);g.restore();
            pointer(153,19);
          }
          rows.forEach((v,i)=>{
            const y=(toolbox?32:34)+i*12;
            if(!underfoot&&i===cursor)pointer(15+((frame>>4)&1),y);
            if(v.id)icon(g,v.id,21,y-2);
            fit(v.name,38,y,v.qty>1?96:118,v.sticky?"#ffa097":white);
            if(v.qty>1)text(String(v.qty),157-width(String(v.qty)),y,blue);
          });
          if(choice>=0)side(actions,choice,frame,168,row.disabled);
        });
      }
      for(;;){
        paint();
        const result=await GbaMenus.keys(k=>{
          const row=current(),n=pages[page].rows.length;
          if(k==="b"){
            if(underfoot||choice<0)return false;
            choice=-1;
          }else if(k==="select"&&choice<0&&pages[page].toolbox){
            return {action:"Sort"};
          }else if(k==="a"){
            if(!row.actions)return {row};
            if(choice<0)choice=0;
            else if(!row.disabled?.includes(row.actions[choice]))return {row,action:row.actions[choice]};
          }else if(k==="start"&&row.id)return {row,action:"Info"};
          else if(k==="up"||k==="down"){
            const d=k==="up"?-1:1;
            if(choice<0)cursor=(cursor+n+d)%n;
            else choice=(choice+row.actions.length+d)%row.actions.length;
          }else if(choice<0&&(k==="left"||k==="right")){
            page=(page+pages.length+(k==="left"?-1:1))%pages.length;
            cursor=Math.min(cursor,pages[page].rows.length-1);
          }
          paint();
        },{linkShop:true});
        if(result?.action!=="Info")return result;
        const {row}=result,body=RescueCombat.items[row.id].description.replace(/#C.|#R/g,"").replace(/~93/g,"“").replace(/~94/g,"”");
        const lines=wrap(body,210);
        for(let i=0;i<lines.length;i+=9){
          show("item-info",row.name+"\n"+body,()=>{
            tab(row.name,144);
            panel(8,24,224,128);
            lines.slice(i,i+9).forEach((line,j)=>fit(line,20,32+12*j,198));
            if(i+9<lines.length)pointer(215,136,0);
          });
          if(await GbaMenus.keys(k=>k==="a"?false:k==="b"?true:undefined))break;
        }
        choice=underfoot?0:-1;
      }
    }
    async function jobInfo(row){
      const l=RescueMissionData.letters;
      const fields=l.fields.map((name,i)=>name+" "+row.values[i]);
      const lines=wrap(row.body,211);
      show("mission-info",[l.description,row.status,row.body,...fields].join("\n"),()=>{
        townTab(l.description,224,120);
        text(row.status,124,32,gold);
        lines.forEach((line,i)=>fit(line,26,48+12*i,193));
        const top=48+Math.max(28,lines.length*12+2);
        l.fields.forEach((name,i)=>{
          const y=top+i*12;
          fit(name,26,y,56);
          fit(row.values[i],84,y,134,i===2?gold:white);
        });
      });
      await wait();
    }
    function pagedList(title,items,opts){
      const {prices,money,states,numbers,courses}=opts;
      let cursor=opts.cursor;
      const pages=Math.ceil(items.length/10);
      show(courses?"courses":"club",title,frame=>{
        const page=Math.floor(cursor/10);
        box(6,3,228,186);
        text(title,16,10,blue);
        const header=courses?courses.filter(Boolean).length+" / "+items.length:prices?money+" Poké":opts.sortName;
        text(header,222-width(header),10,gold);
        rect(15,25,210,1,blue);
        for(let i=page*10;i<Math.min(items.length,page*10+10);i++){
          const y=30+14*(i%10);
          if(i===cursor)pointer(14+((frame>>4)&1),y);
          if(courses){
            if(courses[i])text("★",26,y,gold);
            text(items[i],41,y,courses[i]?"#88f870":white);
          }else if(prices){
            const price=prices[i]+" Poké",color=prices[i]>money?"#ff9696":white;
            text(items[i],26,y,color);
            text(price,220-width(price),y,color);
          }else{
            const color=states[i]===2?blue:states[i]===1?"#88f870":white;
            text(numbers[i],32,y,color);
            text(items[i],63,y,color);
          }
        }
        rect(15,170,210,1,blue);
        text(courses?"★ Cleared":prices?"START  Info":"SELECT  Sort",16,173,blue);
        text("< "+(page+1)+" / "+pages+" >",184,173,gold,true);
      });
      return GbaMenus.keys(k=>{
        if(k==="b")return -1;
        if(k==="a")return cursor;
        if(k==="start"&&prices)return {info:cursor};
        if(k==="select"&&!prices&&!courses)return {sort:cursor};
        if(k==="up"||k==="down")cursor=(cursor+items.length+(k==="up"?-1:1))%items.length;
        if(k==="left"||k==="right"){
          const page=(Math.floor(cursor/10)+pages+(k==="left"?-1:1))%pages;
          cursor=Math.min(page*10+cursor%10,items.length-1);
        }
      });
    }
    async function clubInfo(area,description,residents){
      const lines=wrap(description,216);
      show("area-info",[area,description,...residents.map(v=>v.name)].join("\n"),()=>{
        box(6,4,228,184);
        text(area,120,11,gold,true);
        lines.forEach((line,i)=>text(line,120,29+i*13,white,true));
        rect(15,89,210,1,blue);
        text("Inhabitants",120,94,gold,true);
        residents.forEach(({name,recruited},i)=>{
          text(name,48+72*(i%3),110+12*Math.floor(i/3),recruited?blue:white,true);
        });
      });
      await wait();
    }
    async function clubUnlock(){
      if(reduced)return;
      // Two gold pulses, followed by the shop's 30-frame pause.
      let tick=0;
      show("club-unlock","Friend Area unlocked",()=>{
        if(tick<32)rect(0,0,240,192,"rgba(255,237,98,"+(Math.sin(Math.PI*(tick%16)/16)*.48)+")");
      });
      for(;tick<62;tick++)await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    async function choose(prompt,left,top,items,opts={}){
      if(opts.ground)return townList(prompt,items,opts);
      if(opts.dungeon)return dungeonList(prompt,items,opts);
      const dungeon=field&&!story&&Game.player?.realms?.rescue?.run&&prompt&&!opts.battle&&!opts.prices&&!opts.render;
      const promptRows=dungeon?wrap(prompt,200):null;
      while(promptRows?.length>3)await say(promptRows.splice(0,3).join("\n"));
      if(dungeon&&items.length===2&&items[0]==="Yes"&&items[1]==="No"){
        let cursor=opts.cursor||0;
        show("choice",prompt,frame=>{
          const y=message(promptRows);
          panel(184,y-40,48,40);
          pointer(191+((frame>>4)&1),y-33+12*cursor);
          items.forEach((v,i)=>text(v,200,y-33+12*i));
        });
        return GbaMenus.keys(k=>{
          if(k==="a")return cursor;
          if(k==="b")return -1;
          if(k==="up"||k==="down")cursor=1-cursor;
        });
      }
      if(opts.rows)return linkList(prompt,items,opts);
      if(opts.club||opts.courses)return pagedList(prompt,items,opts);
      if(opts.questionId!=null){
        const pages=RescueOpeningData.questions[opts.questionId].split("#P");
        const last=pages.pop().split("#W");
        await say(pages);
        if(last.length>1)await say(last.slice(0,-1).join("#W"));
        prompt=last.join("");
      }
      let cursor=Math.min(items.length-1,Math.max(0,opts.cursor||0));
      if(opts.render){
        // Destination atlas and journal pages share the Rescue Team font.
        const surface={g,rect,box,text,width,panel,tab,fit,pointer};
        const describe=()=>{
          if(opts.describe)canvas.setAttribute("aria-description",opts.describe(cursor));
        };
        show("pages",items[cursor],()=>opts.render(surface,cursor));
        describe();
        return GbaMenus.keys(k=>{
          if(k==="a")return cursor;
          if(k==="b"&&!opts.ignoreB)return -1;
          const d=opts.horizontal?["left","right"]:["up","down"];
          if(opts.scroll&&["up","down"].includes(k))opts.scroll(cursor,k==="up"?-1:1);
          if(d.includes(k))cursor=(cursor+items.length+(k===d[0]?-1:1))%items.length;
          canvas.setAttribute("aria-label",items[cursor]);
          describe();
        });
      }
      const lines=prompt?wrap(prompt,214):[];
      let moved=performance.now();
      const y=dungeon?152:lines.length?182-14*lines.length-16:192;
      const shown=Math.min(items.length,opts.shown||items.length,Math.max(1,Math.floor((y-14)/14)));
      const w=opts.prices?220:Math.min(232,Math.max(65,...items.map(item=>width(item)+(opts.marked?36:26)))),h=shown*14+10;
      const disabled=i=>opts.disabled?.includes(i);
      show("choice",prompt||items[cursor],frame=>{
        if(speaker===115&&field){
          const top=storageMessage(wrap(prompt,200))-12-items.length*12;
          townPanel(160,top,72,12+items.length*12);
          items.forEach((label,i)=>{
            const y=top+22+i*12;
            if(i===cursor)pointer(167+((frame>>4)&1),y);
            text(label,176,y);
          });
          return;
        }
        if(opts.battle){
          // Scripted fights share the field HUD and lower battle window.
          const w=Math.min(156,Math.max(104,...items.map(label=>width(label)+28)));
          box(16,10,w,20,true);
          text(prompt,24,14,gold);
          box(8,26,w+8,items.length*12+12,true);
          items.forEach((label,i)=>{
            const y=32+i*12,[move,pp]=label.split("  ");
            if(i===cursor)pointer(15+((frame>>4)&1),y);
            text(move,25,y,pp?"#58f858":white);
            if(pp)text(pp,6+w-width(pp),y);
          });
          return;
        }
        const face=opts.portraits?.[cursor]||opts.portraits?.[0];
        const x=face||opts.prices?10:speaker?232-w:Math.floor((240-w)/2),topY=opts.prices?32:opts.account?Math.max(51,Math.floor((y-h)/2)):Math.floor((y-h)/2);
        if(opts.account)balances(opts.account);
        if(opts.cash!=null){
          box(10,8,101,25);text(opts.cash+" Poké",60,15,gold,true);
        }
        if(opts.prices){
          box(10,5,220,25);
          text(prompt,20,11,blue);
          const balance=opts.money+" Poké";
          text(balance,220-width(balance),11,gold);
        }
        if(speaker&&x>60)portrait(y);
        box(x,topY,w,h);
        const start=Math.min(Math.max(0,cursor-shown+1),items.length-shown);
        for(let i=0;i<shown;i++){
          const selected=start+i===cursor,ty=topY+5+14*i;
          if(selected)pointer(x+6+((frame>>4)&1),ty);
          if(opts.prices){
            const price=opts.prices[start+i];
            const amount=price?price+" Poké":"---";
            text(amount,214-width(amount),ty,selected?gold:blue);
          }
          if(opts.marked?.has(start+i))text("*",x+15,ty,blue);
          const left=x+(opts.marked?25:16),label=items[start+i],space=x+w-left-9;
          const excess=Math.max(0,width(label)-space);
          const shift=selected&&excess?Math.min(excess,Math.max(0,Math.floor((performance.now()-moved)*.03)%(excess+80)-30)):0;
          g.save();g.beginPath();g.rect(left,ty,space,14);g.clip();
          text(label,left-shift,ty,disabled(start+i)?"#8496ae":selected?gold:white);
          g.restore();
        }
        if(start)pointer(x+w-12,topY+3,0,true);
        if(start+shown<items.length)pointer(x+w-12,topY+h-15,0);
        if(face){
          const t=Math.floor(y/2)-44;
          const {hp,atk}=RescueProgress.stats(face,5),move=RescueMoves.wild(face,5)[0];
          const pp=RescueMoves.info.get(move).pp;
          box(119,t,114,88);
          if(portraits.naturalWidth)g.drawImage(portraits,0,40*RescueQuiz.names.indexOf(face),40,40,127,t+7,40,40);
          text("HP "+hp,174,t+12,white);
          text("ATK "+atk,174,t+27,white);
          text(face,176,t+51,gold,true);
          text(move+"  "+pp+" PP",176,t+67,blue,true);
        }
        if(opts.prices){
          box(10,158,220,27);
          text(items[cursor]+"   "+(cursor+1)+"/"+items.length,120,165,gold,true);
          return;
        }
        if(!lines.length)return;
        if(dungeon)return message(promptRows);
        box(4,y,232,14*lines.length+16);
        lines.forEach((line,i)=>text(line,120,y+8+i*14,white,true));
      });
      return GbaMenus.keys(k=>{
        if(opts.marked&&["l","r","left","right","select"].includes(k)){
          if(opts.marked.has(cursor))opts.marked.delete(cursor);
          else opts.marked.add(cursor);
          return;
        }
        if(opts.adjust&&(k==="left"||k==="right"))opts.adjust(cursor,k==="left"?-1:1);
        if(k==="a"&&!disabled(cursor))return cursor;
        if(k==="b"&&!opts.ignoreB)return -1;
        if(k==="up"||k==="down"){
          cursor=(cursor+items.length+(k==="up"?-1:1))%items.length;
          moved=performance.now();
          canvas.dataset.cursor=cursor;
          canvas.setAttribute("aria-label",[prompt,items[cursor]].filter(Boolean).join(" "));
        }
      },{shoulders:!!opts.marked});
    }
    async function name(value,max,question){
      const letters=Array.from(value).slice(0,max);
      let cursor=6,pos=Math.min(letters.length,max-1),insert=false;
      show("name",question,frame=>{
        box(28,36,184,48);box(4,92,232,80);
        text(question,120,45,white,true);
        const left=120-7*max;
        for(let i=0;i<max;i++){
          const x=left+i*14;
          rect(x+1,74,12,1,i===pos?gold:blue);
          if(i===pos)rect(x+1,75,12,1,gold);
          if(letters[i])text(letters[i],x+7,60,gold,true);
        }
        keys.forEach(([,,,,x,y,c],i)=>{
          if(i<3)return;
          const label=i===3?(insert?"INS":"OVR"):i===4?"DEL":i===5?"END":c===" "?"_":c;
          const cx=x+14,cy=y+96;
          if(cursor===i){
            const half=i<6?14:7;
            rect(cx-half,cy,half*2,11,(frame&8)?"#c57226":"#a85318");
          }
          text(label,cx,cy,cursor===i?white:i<6?gold:y>=47?blue:white,true);
        });
      });
      return GbaMenus.keys(k=>{
        const dir=["up","down","left","right"].indexOf(k);
        if(dir>=0)cursor=keys[cursor][dir];
        else if(k==="start")cursor=5;
        else if(k==="l")pos=Math.max(0,pos-1);
        else if(k==="r")pos=Math.min(letters.length,max-1,pos+1);
        else if(k==="b"||(k==="a"&&cursor===4)){
          if(pos===letters.length&&pos)pos--;
          letters.splice(pos,1);
        }else if(k==="a"){
          if(cursor===5)return letters.join("");
          if(cursor===3)insert=!insert;
          else{
            letters.splice(pos,insert?0:1,keys[cursor][6]);
            if(letters.length>max)letters.pop();
            if(pos<max-1)pos++;else cursor=5;
          }
        }
      },{shoulders:true});
    }
    async function commands(items,cursor,s){
      cursor=Math.max(0,Math.min(cursor,items.length-1));
      const r=s.run,leader=RescueFriends.leader(s);
      const map=Game.player.location.map;
      const heading=r?Rescue.zones[r.zone].name:map===Rescue.base||map===Rescue.room?
        (s.teamName||"Rescue")+" Team Base":WORLD_MAPS[map].title;
      const party=r?RescueFriends.party(s).slice(0,4):[];
      function dungeonMenu(frame){
        panel(8,16,64,72);
        items.forEach((item,i)=>{
          const y=24+12*i;
          if(i===cursor)pointer(15+((frame>>4)&1),y);
          text(item.label,24,y);
        });
        panel(72,24,152,32);
        fit(heading,148-Math.min(130,width(heading))/2|0,33,130);
        panel(8,96,224,64);
        party.forEach((n,i)=>{
          const max=RescueProgress.stats(n,RescueFriends.level(s,n),s).hp;
          const hp=n===leader?r.hp:r.recruitHP?.[n]??r.allyHP?.[n]??max;
          fit(RescueStory.displayName(s,n),19,103+12*i,62);
          const value=hp+"/"+max;
          fit(value,124-Math.min(42,width(value)),103+12*i,42);
        });
        const minutes=Math.floor((window.Game.player.playTimeMs||0)/60000);
        ["Belly "+r.belly+"/"+r.maxBelly,"Money "+s.money+" P","Weather: "+RescueEffects.label(r),
          "Play: "+Math.floor(minutes/60)+":"+String(minutes%60).padStart(2,"0")].forEach((line,i)=>fit(line,131,103+12*i,92));
      }
      const setCursor=()=>{
        canvas.dataset.cursor=cursor;
        canvas.setAttribute("aria-label",items[cursor].label);
      };
      show("start",heading,frame=>{
        if(r)return dungeonMenu(frame);
        // B24E: base menu, including the badge at (24,115).
        townPanel(8,16,80,16+8*Math.ceil(1.5*items.length));
        items.forEach((item,i)=>{
          const y=40+12*i;
          if(i===cursor)pointer(15+((frame>>4)&1),y);
          text(item.label,24,y);
        });
        townPanel(88,24,144,32);
        fit(heading,160-(Math.min(124,width(heading))>>1),50,124);
        townPanel(8,104,224,48);
        const points=s.missions?.points||0,rank=RescueMissions.rank(points);
        const palette=["","#181818","#f0f0f0","#b8b8b8","#804830","#f88868"];
        badge.forEach((row,j)=>{
          for(let i=0;i<16;i++)if(row[i]!=="0")rect(24+i,131+j,1,1,palette[row[i]]);
        });
        const label=RescueMissions.ranks[rank]+" Rank ";
        text(label,48,131);
        const x=48+width(label);
        text(String(points),x,131,"#00f8f8");
        text(" Pts.",x+width(String(points)),131);
        text("Money: ",48,145);
        const mx=48+width("Money: ");
        text(String(s.money),mx,145,"#00f8f8");
        text(" Poké",mx+width(String(s.money)),145);
      });
      setCursor();
      return GbaMenus.keys(k=>{
        if(k==="a")return {key:items[cursor].key,cursor};
        if(k==="b"||k==="start")return {key:"exit",cursor};
        if(k==="up"||k==="down"){
          cursor=(cursor+items.length+(k==="up"?-1:1))%items.length;
          setCursor();
        }
      });
    }
    return {commands,amount,say,choose,dungeonItems,delivery,newspaper,jobPages,jobInfo,clubInfo,clubUnlock,expression(angry){faceIndex=normal+Number(angry);},bankAmount,name,reveal,transition,close(){
      cancelAnimationFrame(id);
      canvas.remove();
      const index=views.indexOf(canvas);
      if(index>=0)views.splice(index,1);
      if(views.length)views.at(-1).style.visibility="";
    }};
  }
  async function run(state){
    const view=display(true),audio=window.GameAudio,previous=audio?.now();
    try{
      audio?.music(null);
      await view.say(intro,true);
      audio?.music("rescue_12");
      await view.transition(false);
      return await RescueScreen.quiz(state,view.choose,view.say,{
        descriptions:RescueOpeningData.descriptions,reveal:view.reveal,
        enterTeamName:(value,max)=>view.name(value,max,prompts[2]),
        confirm:async q=>await view.choose(q,0,0,["Yes","No"])===0
      });
    }finally{
      await view.transition(true);
      view.close();
      audio?.music(previous);
    }
  }
  async function hero(value,max){
    const view=display(false);
    try{return await view.name(value,max,prompts[0]);}
    finally{view.close();}
  }
  // Use the same input ownership markers as the host so the overworld
  // cannot handle a menu keystroke as a movement or attack.
  async function field(mode,fn){
    const view=display(false,null,true),previous=GbaMenus.showing;
    GbaMenus.showing=mode;
    try{return await fn(view);}
    finally{view.close();GbaMenus.showing=previous;}
  }
  const say=pages=>field("dialogue",v=>v.say(pages));
  const confirm=q=>field("yesno",async v=>await v.choose(q,0,0,["Yes","No"])===0);
  const choose=(...args)=>field("multichoice",v=>v.choose(...args));
  async function start(items,cursor,s){
    return field("start",async view=>{
      for(;;){
        const result=await view.commands(items,cursor,s);
        if(result.key!=="townOthers")return result;
        cursor=result.cursor;
        const choices=items[cursor].choices;
        const index=await view.choose("Others",0,0,choices.map(row=>row.label),{ground:"others",w:120});
        if(index>=0)return {key:choices[index].key,cursor};
      }
    });
  }
  async function options(rows,update){
    const labels=rows.map(row=>row.name+(row.values?"   "+row.values[row.value]:""));
    function adjust(i,delta){
      const row=rows[i];
      if(!row.values)return;
      row.value=(row.value+delta+row.values.length)%row.values.length;
      labels[i]=row.name+"   "+row.values[row.value];
      update(i,row.value);
    }
    return field("option",async view=>{
      if(Game.player?.realms?.rescue?.run){
        const select=(title,items,opts={})=>view.choose(title,0,0,items,{dungeon:true,...opts});
        let group=0;
        for(;;){
          group=await select("Game Options",["Dungeon","Others","Default","System"],{cursor:group,w:120});
          if(group<0)return;
          if(group===2){
            if(await view.choose("Reset the options to their default settings?",0,0,["Yes","No"],{cursor:1})===0)
              Rescue.dungeonOptions.forEach((row,i)=>{rows[i].value=row[3];update(i,row[3]);});
            continue;
          }
          const first=group===0?0:group===1?5:6,subset=rows.slice(first,[5,6,6,rows.length][group]);
          if(group!==3){
            const draft=subset.map(row=>({...row}));
            const choice=await select(group?"Others":"Dungeon",draft.map(row=>row.name),{
              settings:draft,w:208,adjust(i,d){
                const row=draft[i],count=row.values.length;
                row.value=(row.value+count+d)%count;
              }
            });
            if((choice>=0||draft.some((row,i)=>row.value!==subset[i].value))&&
              await view.choose("Change the settings?",0,0,["Yes","No"])===0){
              draft.forEach(({value},i)=>{subset[i].value=value;update(first+i,value);});
            }
            continue;
          }
          let cursor=0;
          for(;;){
            cursor=await select("System",labels.slice(first),{cursor,adjust:(i,d)=>adjust(first+i,d),w:208});
            if(cursor<0)break;
            if(!subset[cursor].values)return subset[cursor].action;
            adjust(first+cursor,1);
          }
        }
      }
      let cursor=0;
      for(;;){
        cursor=await view.choose("Options  •  Left / Right to change",0,0,labels,{cursor,adjust});
        if(cursor<0||!rows[cursor].values)return rows[cursor]?.action;
        adjust(cursor,1);
      }
    });
  }
  return {get overlay(){return views.length>0;},wrap,field,say,confirm,choose,start,options,run,hero,painter,width,toolbox:(speaker,field=false)=>display(false,speaker,field)};
})();
