// Kamurocho counters share the street inventory and use the existing GBA controls.
window.KamurochoShop=(()=>{
  "use strict";
  const icons={
    "Staminan Light":"staminan","Staminan X":"staminan","Staminan XX":"staminan_spark","Staminan Royale":"staminan_royale",
    "Tauriner":"tauriner","Tauriner +":"tauriner_plus","Tauriner ++":"tauriner_maxx",
    "Toughness Light":"toughness_zero","Toughness Z":"toughness_zero","Toughness ZZ":"toughness_infinity",
    "Toughness Emperor":"toughness_infinity","Fried Chicken":"fried_chicken","Egg and Tuna Sandwich":"sandwich",
    "Sandwich Set":"sandwich","Bento Lunch Set":"bento","Pork Cutlet Bento":"bento",
    "Salmon Onigiri":"rice_ball","Seaweed Onigiri":"rice_ball","Tuna Onigiri":"rice_ball"
  };
  const yen=n=>"¥"+n.toLocaleString("en-US");
  const ink="#14132b",purple="#322950",gold="#ffda78",aqua="#6bf5df",white="#fff9ec",red="#ff869b";
  async function open(canvas,player,venue){
    const r=player.realms,dining=KamurochoStreets.dineIn(venue.id);
    const K=KamurochoStreets,offers=K.shops[venue.id],g=canvas.getContext("2d");
    const groups=Object.entries(KAMUROCHO_STOCK[venue.id]),art={};
    for(const name of offers.keys()){
      const file=icons[name];
      if(file&&!art[file]){
        const img=art[file]=new Image();
        img.src="assets/kamurocho/items/"+file+".png";
      }
    }
    const pageSize=7;
    let tab=0,row=0,quantity=0,notice="";
    function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
    function text(str,x,y,size=9,color=white,align="left",width=224){
      g.fillStyle=color;g.font="bold "+size+"px sans-serif";g.textAlign=align;g.fillText(str,x,y,width);
    }
    function draw(){
      const [title,rows]=groups[tab],name=rows[row][0],price=Barter.buy(player,offers.get(name).price);
      const top=Math.floor(row/pageSize)*pageSize;
      box(0,0,240,192,ink);
      box(0,0,4,19,"#"+venue.accent);
      text(venue.title,9,14,11,gold,"left",140);
      text(yen(r.yen),233,14,10,aqua,"right",82);
      box(0,20,240,17,purple);
      text(groups.length>1?"◀  "+title+"  ▶":title,8,32,9);
      text((row+1)+" / "+rows.length,232,32,9,white,"right");
      rows.slice(top,top+pageSize).forEach(([item,base],j)=>{
        const cost=Barter.buy(player,base);
        const y=39+14*j,chosen=top+j===row;
        box(4,y,232,14,chosen?gold:j%2?"#211e3b":ink);
        text(item,9,y+10,9,chosen?ink:white,"left",154);
        text(yen(cost),231,y+10,9,chosen?ink:cost>r.yen?red:aqua,"right",66);
      });
      box(0,139,240,35,purple);
      const img=art[icons[name]],x=img?.naturalWidth?39:8;
      if(x===39)g.drawImage(img,7,144,24,24);
      const food=K.meal(venue.id,name);
      const detail=food?"Party health +"+food.hp+"%"+(food.mp?" · Energy +"+food.mp+"%":""):K.describe(name);
      text(notice||detail,x,152,9,notice?gold:white,"left",234-x);
      text(dining?"Eat here · Entire party":"Owned   "+(r.streetItems?.[name]||0),x,166,8,aqua);
      text(price>r.yen?"Not enough yen":"After one   "+yen(r.yen-price),232,166,8,price>r.yen?red:white,"right");
      if(quantity){
        box(9,55,222,71,gold);box(11,57,218,67,ink);
        text(name,120,73,10,white,"center",206);
        text("◀   "+quantity+"   ▶       "+yen(quantity*price),120,94,12,gold,"center");
        text("Balance after purchase   "+yen(r.yen-quantity*price),120,113,9,aqua,"center");
      }
      text(quantity?"← → Quantity     A "+(dining?"Eat":"Buy")+"     B Cancel":
        "↑ ↓ Browse    "+(rows.length>pageSize?"START Page    ":"")+"A Select    B Leave",120,187,8,white,"center");
    }
    canvas.dataset.shop=String(venue.id);
    canvas.classList.remove("hidden");
    g.save();g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=false;
    try{
      for(const img of Object.values(art))img.onload=draw;
      draw();
      await GbaMenus.keys((key,e)=>{
        if(e.repeat&&key==="start")return;
        const rows=groups[tab][1],name=rows[row][0],price=Barter.buy(player,offers.get(name).price);
        const max=Math.min(99,Math.floor(r.yen/price),dining?99:Player.MAX_REALM_BALANCE-(r.streetItems?.[name]||0));
        notice="";
        if(quantity){
          if(key==="b")quantity=0;
          else if(key==="a"){
            if(dining){
              const gain=K.eat(player,venue.id,name,quantity);
              notice=!gain?"Order declined":gain.health||gain.energy?
                "Party +"+gain.health+" HP"+(gain.energy?" · +"+gain.energy+" energy":""):"No effect · No charge";
            }else{
              notice=K.buy(r,venue.id,name,quantity,player)?"Bought "+quantity+" × "+name:"Purchase declined";
            }
            quantity=0;
          }else{
            const step=({left:-1,right:1,up:10,down:-10})[key]||0;
            quantity=Math.max(1,Math.min(max,quantity+step));
          }
        }else if(key==="b")return true;
        else if(key==="a"){
          if(max>0)quantity=1;
          else notice=price>r.yen?"Not enough yen":"Inventory full";
        }else if(key==="up"||key==="down")row=(row+rows.length+(key==="up"?-1:1))%rows.length;
        else if(key==="start")row=row+pageSize<rows.length?row+pageSize:0;
        else if(groups.length>1&&(key==="left"||key==="right")){
          tab=(tab+groups.length+(key==="left"?-1:1))%groups.length;
          row=0;
        }
        GbaMenus.se();draw();
      });
    }finally{
      for(const img of Object.values(art))img.onload=null;
      g.restore();delete canvas.dataset.shop;canvas.classList.add("hidden");
    }
  }
  return {open};
})();
