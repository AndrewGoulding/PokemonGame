window.RestaurantScreen=(()=>{
  "use strict";
  const dishes=["Cookie","Lemonade","Malasada","Milk"];
  function picture(path){
    const image=new Image();
    image.src="assets/"+path+".png";
    return image;
  }
  function run(root,shop,player){
    const R=CeladonRestaurant,s=R.open(shop,player);
    const count=s.tables.length,widths=[s.cols,s.cols,s.foods],starts=[0,s.cols,count];
    const food=["lava-cookie","lemonade","big-malasada","moomoo-milk"].map(id=>picture("sprites/items/medicine/"+id));
    const people=["boy","beauty","man","worker_m","woman_1","cooltrainer_m","chef"].map(id=>picture("world/sprites/"+id));
    root.innerHTML='<div class="dig" style="padding:0"><canvas class="dig-top" width="480" height="384" aria-label="Celadon restaurant shift" style="display:block;width:100%;image-rendering:pixelated;touch-action:none"></canvas></div>';
    const canvas=root.firstChild.firstChild,g=canvas.getContext("2d");
    g.imageSmoothingEnabled=false;
    g.translate(0,64);
    const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    function label(text,x,y,c="#422738",size=15){
      g.font="bold "+size+"px monospace";
      g.textAlign="center";g.fillStyle=c;g.fillText(text,x,y);
    }
    function person(i,x,y,width=32){
      const p=people[i];
      if(p.naturalWidth)g.drawImage(p,0,0,16,32,x,y,width,width*2);
    }
    function plate(i,x,y,size=44){
      const rim=Math.round(size/10);
      box(x+rim,y+rim,size-2*rim,size-rim,"#d7aea0");
      box(x,y+rim,size,size-4*rim,"#fff");
      box(x+rim,y,size-2*rim,size-2*rim,"#fff");
      if(food[i].naturalWidth)g.drawImage(food[i],x,y-rim,size,size);
    }
    // Reflow table contents without squeezing the sprites or the kitchen.
    const layout={
      3:{guest:32,dish:44,padding:12,font:15},
      4:{guest:24,dish:38,padding:9,font:14},
      5:{guest:20,dish:30,padding:6,font:12}
    }[s.cols];
    let quitting=false,cursor=count+1,feedback="",until=s.time;
    function draw(){
      box(0,-64,480,384,"#233b40");
      box(0,-64,480,58,"#14675f");
      box(0,-9,480,3,"#f0b95b");
      label("CELADON",81,-38,"#ffdf84",24);
      label("RESTAURANT",81,-19,"white",15);
      label("STREAK",247,-42,"#bcefe2",14);
      label("×"+s.streak,247,-17,"white",23);
      label("NEXT ORDER",390,-42,"#bcefe2",14);
      label("₽"+R.nextTip(s),390,-17,"#ffdf84",23);
      label("Time",49,22,"#ffdf84",18);
      label(Math.ceil(s.time/1000)+"s",145,22,s.time<10000?"#ff907c":"white",19);
      label("Served "+s.served,242,22,"white");
      label("Tips ₽"+s.tips,390,22,"#ffdf84");
      for(let i=0;i<24;i++){
        box(i*20,31,20,10,i%2?"#fff2cf":"#db5551");
        box(i*20+2,41,16,3,i%2?"#e8c997":"#b83e43");
      }
      for(let y=44;y<204;y+=20)for(let x=0;x<480;x+=20)
        box(x,y,20,20,(x+y-44)%40?"#e6b67b":"#f4cc95");
      box(0,204,480,78,"#875040");
      for(let i=0;i<count+s.foods;i++){
        const row=i>=count?2:Math.floor(i/s.cols);
        g.save();
        const cell=480/widths[row],w=cell-12;
        g.translate((i-starts[row])*cell,48+80*row);
        const x=6,y=0,t=s.tables[i];
        const selected=cursor===i;
        box(x,y+4,w,68,"#733e37");
        box(x,y,w,68,selected?"#14494d":"#b37452");
        box(x+4,y+4,w-8,60,selected?"#ffdf68":t?"#fff1d0":"#c9eee0");
        if(t){
          if(t.wait>0){
            const {guest,dish,padding,font}=layout;
            person(i%6,x+padding,49-guest*2,guest);
            plate(t.dish,x+padding+guest,29-Math.floor(dish/2),dish);
            label("#"+(i+1),x+w-Math.max(17,2*padding+2),34,"#422738",font);
            const bar=w-2*padding;
            box(x+padding,52,bar,7,"#e2c3a8");
            box(x+padding,52,Math.ceil(bar*Math.min(1,t.wait/t.limit)),7,t.wait<4500?"#ce4246":"#25977d");
          }else if(t.autoTip && t.wait<-2000){
            label("Waitress",cell/2,30,"#14675f",layout.font);
            label("+₽"+t.autoTip,cell/2,50,"#14675f",layout.font+2);
          }else label("Table "+(i+1),cell/2,39,"#997566",layout.font);
        }else{
          plate(i-count,cell/2-22,y+6);
          label(dishes[i-count],cell/2,y+60);
        }
        if(selected){
          const marker=t?x+w-12:x+12;
          box(marker-7,y+5,14,14,"#14494d");
          label("▶",marker,y+17,"white",12);
        }
        g.restore();
      }
      person(6,4,250);
      label("Tray: "+(s.tray===null?"Empty":dishes[s.tray]),113,306,"#fff");
      label(s.time>until?feedback:"A Pick / serve",293,306,"#ffdf84");
      label("B End",440,306,"#fff");
      if(quitting){
        box(0,-64,480,384,"#142332aa");
        box(58,54,364,142,"#ffdf84");
        box(62,58,356,134,"#233b40");
        label("End this shift?",240,91,"white",23);
        label("You keep ₽"+s.tips+" in tips.",240,120,"#ffdf84",16);
        box(78,138,156,40,"#14675f");box(246,138,156,40,"#ad453d");
        label("B  Resume",156,164,"white",18);label("A  End shift",324,164,"white",18);
      }
    }
    return new Promise(resolve=>{
      let last=performance.now(),frame;
      function finish(){
        cancelAnimationFrame(frame);
        document.removeEventListener("keydown",key,true);
        canvas.removeEventListener("pointerdown",tap);
        resolve(s);
      }
      function update(now){
        if(!quitting)R.advance(s,Math.min(250,now-last));
        last=now;
        if(!s.time)return finish();
        draw();
        frame=requestAnimationFrame(update);
      }
      function action(){
        feedback=R.serve(s,cursor);
        until=s.time-1100;
        window.GameAudio?.se(feedback.startsWith("+")?"se_pin":feedback==="Wrong order!"?"se_failure":"se_select");
        draw();
      }
      function key(e){
        const delta={ArrowUp:-3,ArrowDown:3,ArrowLeft:-1,ArrowRight:1}[e.key];
        const a=["z","Z"," ","Enter"].includes(e.key);
        if(!delta&&!a&&!["x","X","Escape","Backspace"].includes(e.key))return;
        e.preventDefault();e.stopImmediatePropagation();
        if(e.repeat)return;
        if(quitting){
          if(a)return finish();
          if(!delta)quitting=false;
        }else if(delta){
          const row=cursor>=count?2:Math.floor(cursor/s.cols),col=cursor-starts[row];
          if(Math.abs(delta)===3){
            const next=(row+delta/3+3)%3;
            cursor=starts[next]+Math.min(col,widths[next]-1);
          }else cursor=starts[row]+(col+delta+widths[row])%widths[row];
        }else if(a)return action();
        else quitting=true;
        draw();
      }
      function tap(e){
        e.preventDefault();
        const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*480/r.width,y=(e.clientY-r.top)*384/r.height-64;
        if(quitting){
          if(y>=138&&y<178){
            if(x>=246&&x<402)return finish();
            if(x>=78&&x<234)quitting=false;
          }
          return;
        }
        if(y>=282&&x>=400){quitting=true;return draw();}
        if(y<44||y>=282)return;
        const row=Math.floor((y-48)/80);
        if(row<0)return;
        cursor=starts[row]+Math.floor(x*widths[row]/480);
        action();
      }
      document.addEventListener("keydown",key,true);
      canvas.addEventListener("pointerdown",tap);
      frame=requestAnimationFrame(update);
    });
  }
  return {run};
})();
