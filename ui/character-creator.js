// Shared between Oak and the Time Machine. Edits stay local until confirmed.
window.CharacterCreator=(()=>{
  "use strict";
  async function choose(player){
    const canvas=document.getElementById("overlay-full"),g=canvas.getContext("2d");
    const {HAIR,SKIN,EYES}=CharacterStyle;
    const rows=[
      ["Race","race",REALM_RACES],
      ["Body","body",{male:{name:"Male"},female:{name:"Female"}}],
      ["Hair / crest","hair",HAIR],["Skin","skin",SKIN],["Eyes","eyes",EYES]
    ];
    const draft={race:player?.race||"human",body:player?.body||"male",
      appearance:{hair:"original",skin:"original",eyes:"original",...player?.appearance}};
    let row=0,review=false;
    const owner=k=>k==="body"||k==="race"?draft:draft.appearance;
    const gold="#ffcd79",white="#fff6e7",aqua="#76eadb",navy="#161a34";
    function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x*2,y*2,w*2,h*2);}
    function label(str,x,y,c=white,size=9,align="left",width=225){
      g.fillStyle=c;g.font="bold "+size*2+"px sans-serif";g.textAlign=align;
      g.fillText(str,x*2,y*2,width*2);
    }
    function draw(){
      const race=REALM_RACES[draft.race];
      box(0,0,240,192,navy);box(0,0,240,21,"#302d4e");box(0,20,240,1,"#f9737c");
      label(player?"CHANGE LOOK":"CREATE CHARACTER",8,14,gold,10);
      const races=Object.keys(REALM_RACES);
      label((races.indexOf(draft.race)+1)+" / "+races.length,231,14,white,9,"right");
      box(6,26,89,115,"#232846");
      // Keep dark outlines and light crests visible against the same backdrop.
      box(7,27,87,76,"#91abc5");
      box(7,65,87,25,"#a5bfd3");
      box(7,84,87,8,"#b9d0db");
      box(7,92,87,11,"#d3e2e4");
      box(7,103,87,1,race.color);
      for(const [x,w] of [[10,13],[31,39],[77,13]]){
        box(x,97,w,3,"#95abbf");
        box(x+2,96,w-4,5,"#95abbf");
      }
      // Keep the enlarged preview facing forward. Show the field scale
      // beside it so details on the back and profile can be checked too.
      g.drawImage(CharacterArt.portrait(draft,96),53,54,96,144);
      g.drawImage(CharacterArt.figure(draft,2),17,148,32,48);
      g.drawImage(CharacterArt.figure(draft,1),152,148,32,48);
      label(race.home,50,115,aqua,8,"center",85);
      label(race.elements.join(" / "),50,130,white,8,"center",85);
      rows.forEach(([title,k,opts],i)=>{
        const y=26+i*23,active=!review&&i===row,key=owner(k)[k];
        box(100,y,134,21,active?gold:"#292d4d");
        label(title,106,y+13,active?navy:aqua,8);
        const value=key==="original"?"Default":opts[key].name;
        if(k==="race" && value.endsWith(" Namekian")){
          label(value.slice(0,value.lastIndexOf(" ")),190,y+9,active?navy:white,8,"center",64);
          label("Namekian",190,y+18,active?navy:white,8,"center",64);
        }else label(value,190,y+14,active?navy:white,9,"center",64);
        if(active){label("‹",151,y+14,navy,12);label("›",224,y+14,navy,12);}
      });
      box(6,145,228,21,"#2a2e50");
      if(review)label("Keep this character?",120,159,gold,10,"center");
      else label("First ability    "+race.abilities[0].name,120,159,white,9,"center");
      label(review?"A   Confirm       B   Edit":"↑↓   Select     ‹ ›   Change     A   Review"+(player?"     B   Cancel":""),120,182,aqua,8,"center");
    }
    g.save();
    g.resetTransform();g.imageSmoothingEnabled=false;
    canvas.classList.remove("hidden");canvas.dataset.creator="true";
    try{
      draw();
      return await GbaMenus.keys(k=>{
        if(k==="a"||k==="start"){
          if(review)return draft;
          review=true;
        }else if(k==="b"){
          if(!review&&player)return null;
          review=false;
        }else if(review)return;
        else if(k==="up"||k==="down")row=(row+rows.length+(k==="up"?-1:1))%rows.length;
        else if(k==="left"||k==="right"){
          const [,key,opts]=rows[row],keys=Object.keys(opts),target=owner(key);
          target[key]=keys[(keys.indexOf(target[key])+keys.length+(k==="left"?-1:1))%keys.length];
        }else return;
        GbaMenus.se();draw();
      });
    }finally{
      g.restore();delete canvas.dataset.creator;canvas.classList.add("hidden");
    }
  }
  return {choose};
})();
