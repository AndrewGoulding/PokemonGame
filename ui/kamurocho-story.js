// Stage the opening on the street so the player can watch from the edge of the lot.
window.KamurochoStory=(()=>{
  "use strict";
  const move=(who,...moves)=>Overworld.act([{who,moves}]);
  const steps=(n,dir)=>Array(n).fill("walk_"+dir);
  const pager="Kiryu: (This is where Nishiki said he’d meet me. Guess I beat him here. 724106, huh? That’s code for “Whatcha up to?” …I’m waiting for your slow ass to show up. May as well have a look around and see if I can find him.)";
  const searching=r=>r.debtCollected===true&&!r.metNishiki;
  const local=sprite=>({sprite,width:16,height:32,frames:9});
  async function stage(run){
    const actors=new Set();
    function add(id,x,y,facing,look){
      actors.add(id);
      Overworld.addObject(id,{x,y,facing},look);
    }
    function remove(id){
      Overworld.removeObject(id);
      actors.delete(id);
    }
    Overworld.clearPatrol();
    Overworld.follower.hide(true);
    try{
      await run(add,remove);
    }finally{
      for(const id of actors)remove(id);
      Overworld.follower.refresh();
      Overworld.follower.hide(false);
    }
  }
  async function collect(player,say){
    if(player.realms.debtCollected || player.location.map!=="Kamurocho")return;
    const {x,y}=Overworld.position();
    if(!KAMUROCHO.inLot(x,y))return;
    const {cast}=KAMUROCHO;
    await stage(async(add,remove)=>{
      // Saves from before the trigger was added can start anywhere in the lot.
      await move("player",...steps(Math.abs(50-x),x>50?"left":"right"),
        ...steps(Math.abs(54-y),y>54?"up":"down"),"face_up");
      add("debtor",49,53,"left",{...cast.debtor.look,prone:true});
      add("kiryu",47,53,"right",cast.kiryu.look);
      Overworld.showAreaName("Kamurocho");
      await move("kiryu","walk_right");
      await say(["Businessman: Stop… P-Please… No more… I’m sorry… Sorry!",
        "Yakuza: When you pick a fight in this town, you’d better pick carefully. Especially when you’re carrying a wad of cash."]);
      await move("kiryu","walk_in_place_right","delay_24");
      await say("He takes the money out of the guy’s wallet.");
      await move("kiryu","walk_up",...steps(3,"right"));
      await say(["“Kamurocho 21st Century Redevelopment Plan Begins”","December 9, 1988\nKamurocho, Tokyo"]);

      add("yoshio",52,52,"down",local("cooltrainer_m"));
      add("emi",53,54,"up",local("beauty"));
      add("friend",54,54,"left",local("man"));
      await move("player","face_right");
      await say(["Drunk Student: Emi-chan, you can’t bail yet! Besides, you could wave cash around forever and not find a taxi at this hour!",
        "Emi: Oh, hush you! If you really cared, you’d pay my cab fare!",
        "Drunk Student: Aw, why don’t I book us a suite at the Plaza instead? You and me can get it on till the break of dawn! Eh? Eh?"]);
      await Overworld.act([
        {who:"yoshio",moves:["walk_faster_down","face_up","emote_exclamation_mark"]},
        {who:"kiryu",moves:["walk_fast_right","walk_right"]}
      ]);
      await say("Drunk Student: What the hell!? That friggin’ hurt, man!");
      await move("kiryu","walk_right");
      await move("friend","face_up");
      await say("Student’s Friend: Yo, get your ass back here!");
      await move("friend","emote_double_excl_mark");
      await say(["Drunk Student: Hey, asshole. You gonna just walk away after plowing into me like that? I believe you owe me an apology! Get down on your knees, punk!",
        "Student’s Friend: Yoshio, don’t. Not this guy!","Yoshio: Huh?"]);
      await move("kiryu","face_left","delay_24");
      await say("Student’s Friend: (bowing) Sorry to bother you, sir.");

      // Follow at a distance to the open east-west lane beside the lot.
      await Overworld.act([
        {who:"kiryu",moves:["walk_right","walk_down","face_down"]},
        {who:"player",moves:["walk_down",...steps(4,"right"),"walk_down","face_up"]}
      ]);
      await Overworld.fadeToBlack();
      remove("friend");
      remove("emi");
      remove("yoshio");
      await Overworld.fadeFromBlack();
      await say("10:43 PM");
      add("limo",62,56,"left",{sprite:"kmr_limo",width:32,height:32,frames:9,inanimate:true});
      await move("limo",...steps(6,"fast_left"));
      add("president",56,55,"left",{...cast.president.look,profileRight:true});
      await move("kiryu","walk_down","walk_down","face_right");
      await say("Loan Shark: Hey. How’d it go, huh?");
      await move("kiryu","walk_in_place_right");
      await say(["Kiryu: It’s done. Pardon the loose change. I didn’t bring an envelope.",
        "Loan Shark: Don’t sweat it. Cash is cash. Spends just fine without an envelope. You Dojima boys work fast. Sure makes my life easier. Anyway. Here’s your cut. Ten percent, as promised.",
        "Kiryu: Thanks."]);
      await move("president","walk_in_place_left");
      await say(["Loan Shark: Also, here’s a little bonus from me. Consider it a gift to commemorate our first job together.",
        "Kiryu: That isn’t necessary…",
        "Loan Shark: Most heavies take half these days. I’ve got you working cut-rate. Getting real yakuza at this price? You’re the one doing me a favor here, trust me.",
        "Kiryu: Still…",
        "Loan Shark: Look around you. Other kids your age are waving 10G bills at cabs. A proper yakuza’s got to keep up appearances. Consider it a gift to commemorate our first job together. Here. Take it.",
        "Kiryu: …Thank you.",
        "Loan Shark: Just don’t make my mistake and lend it to an idiot. 300 grand’s a drop in the bucket, sure… But if I don’t collect, it sends the wrong message. Right?",
        "Kiryu: I guess so.",
        "Loan Shark: Lend money in this town long enough, you learn a thing or two. The world these days… Hardly anyone knows what money’s worth anymore. You may not have book smarts, kid… But knowing the street’ll get you further in life than a fancy degree. Am I right?",
        "Kiryu: I really couldn’t say. Will that be all then?"]);
      await move("president","delay_24");
      await say(["Loan Shark: Hey. Why don’t you come work for me, son? A man with your skills could really rake in the cash. And a lot easier than on a yakuza payroll. Every meal a feast, every night an orgy… And that’s just the beginning. Money makes the world go ‘round. It can even buy happiness, if you spend it wisely. It takes a long time to make it as a yakuza. But money’s a good shortcut. Come work for me, and you’ll get places quicker.",
        "Kiryu: Three years ago, I might have taken you up on that offer. But once you’re yakuza… There’s no turning back.",
        "Loan Shark: That’s your answer, then?",
        "Kiryu: I wonder if being a yakuza can lead to a fulfilling life too…",
        "Loan Shark: Heh, beats me. I’ve never been a yakuza. I couldn’t tell you. Well, call me if you change your mind. See ya around."]);
      await move("president","face_down","delay_16");
      remove("president");
      await move("limo",...steps(7,"faster_right"));
      remove("limo");
      await say("Kiryu: What an asshole… Waste of my time.");
      await move("kiryu","walk_up","emote_exclamation_mark");
      await say(pager);
      await move("kiryu",...steps(3,"down"),...steps(7,"right"));
      player.realms.debtCollected=true;
    });
    await move("player","walk_right");
  }
  async function findNishiki(player,say,fight){
    if(player.location.map!=="Kamurocho"||!searching(player.realms))return;
    const {x,y}=Overworld.position();
    if(!KAMUROCHO.inAlley(x,y))return;
    const {cast}=KAMUROCHO;
    await stage(async(add,remove)=>{
      await move("player",...steps(58-y,"down"),"face_right");
      add("student",62,57,"left",local("boy"));
      add("yocchan",61,57,"right",{...local("kmr_grunt_purple"),profileRight:true});
      add("kenji",62,56,"left",{...local("kmr_biker"),profileRight:true});
      await say(["Yocchan: C’mon, hand over the money. I told you I’d pay you back when I can, didn’t I?",
        "Meek Student: B-But you won’t! Please, just leave me alone.",
        "Yocchan: Quit your whining, nerd! Just fork over your wallet!"]);
      await move("student","lock_facing_direction","walk_fast_right","unlock_facing_direction","emote_exclamation_mark");
      await say("Meek Student: Please… Somebody help me!");

      // Step between the student and Yocchan before either ally intervenes.
      await move("player",...steps(3,"fast_right"));
      await move("kenji","face_down");
      await say("Kenji-kun: Hey, somebody’s coming.");
      await move("yocchan","face_down");
      await say("Yocchan: What do you want? This ain’t a show!");
      await move("player","walk_right","walk_up","face_left");
      await move("yocchan","face_right","emote_exclamation_mark");
      add("kiryu",56,57,"right",cast.kiryu.look);
      add("nishiki",55,57,"right",cast.nishiki.look);
      await Overworld.act([
        {who:"kiryu",moves:["walk_right","emote_exclamation_mark"]},
        {who:"nishiki",moves:["walk_right","face_right"]}
      ]);
      await say("Kiryu: (Running shakedowns on our turf? Somebody needs to set them straight before they try anything really stupid.)");
      await Overworld.act([
        {who:"kiryu",moves:steps(3,"fast_right")},
        {who:"nishiki",moves:steps(3,"fast_right")},
        {who:"kenji",moves:["face_left"]},
        {who:"yocchan",moves:["face_left"]}
      ]);
      await say(["Kenji-kun: Wait, are you sure he’s not yakuza?",
        "Yocchan: So what if he is? He’s our age. If he’s yakuza, he’s probably just an errand boy.",
        "Kiryu: You guys new in town?",
        "Yocchan: And what if we are?",
        "Kiryu: My family runs this part of Kamurocho. If you were regulars, you’d know better than to do anything stupid here.",
        "Yocchan: Excuse you!? Where’s a piece of yakuza trash get off lecturing us!?"]);
      const foes=[Ultimax.yakuza("Yocchan",1,"grunt_purple"),Ultimax.yakuza("Kenji-kun",1,"biker")];
      if(!await fight(foes,["kiryu","nishiki"])){
        await move("player","walk_down",...steps(5,"fast_left"),"face_right");
        return;
      }
      await Overworld.act([
        {who:"kenji",moves:[...steps(4,"fast_right"),...steps(6,"fast_up")]},
        {who:"yocchan",moves:["delay_16","walk_fast_up",...steps(4,"fast_right"),...steps(6,"fast_up")]}
      ]);
      remove("kenji");remove("yocchan");
      await move("player","face_right");
      await say("Meek Student: Um… Thank you very much!");
      await move("student","walk_up","face_down");
      await move("player","walk_down",...steps(4,"left"),"face_right");
      await move("kiryu","walk_right","face_left");
      await move("nishiki","walk_right");
      await say("???: Well, well… I see it’s still all or nothing with you.");
      await say(["Kiryu: Nishiki.",
        "Nishikiyama: You kept me waiting so long I was beginning to think I’d been stood up.",
        "AKIRA NISHIKIYAMA of the Dojima Family.",
        "Kiryu: That’s my line. You were so late I had to find a way to kill time.",
        "Nishikiyama: You’re picking fights to kill time… Go get a massage. Be an adult for once and do something for your “health.”",
        "Kiryu: I’m not interested.",
        "Nishikiyama: Uptight’s what you are. Let’s get to the drinking then. We’re going all night tonight, right?",
        "Kiryu: Sure."]);
      await say(["Meek Student: Er, no, I mean… I wanted to say… Thanks for, uh, coming…",
        "Kiryu: Let’s go, Nishiki."]);
      await say("Kiryu and Nishiki joined your party!");
      await Overworld.act([
        {who:"kiryu",moves:[...steps(4,"right"),"face_left"]},
        {who:"nishiki",moves:steps(4,"right")},
        {who:"player",moves:steps(5,"right")}
      ]);
      Overworld.showAreaName("Kamurocho");
      await say(["Nishikiyama: I’ll admit, though, you’re finally starting to look the part. You make a pretty convincing yakuza. You’re done with collections today, right?",
        "Kiryu: Yeah.",
        "Nishikiyama: Good. That should put Kazama-san’s mind at easy a bit.",
        "Kiryu: Heh, dunno about that. But he always knew all I could do is fight. You’re the one who’s good at the dance.",
        "Nishikiyama: Please. You see the times we’re living in? You’d be crazy not to enjoy all this, bro! Learn to use your head a bit.",
        "Kiryu: Once the new year rolls around, Kazama-san gets out of prison. I’ll try to learn a few new tricks by then."]);
      await Overworld.act([
        {who:"kiryu",moves:[...steps(3,"down"),"face_left"]},
        {who:"nishiki",moves:[...steps(3,"down"),"face_right"]},
        {who:"player",moves:["delay_32","walk_right","face_down"]}
      ]);
      await say(["Nishikiyama: Yeah? How about we start with those rags you’re wearing?",
        "Kiryu: Huh?",
        "Nishikiyama: Try sporting a suit that runs 500 grand for once. Trust me, you’ll see the world in a whole new light.",
        "Kiryu: Fashion’s not my thing. Besides, Kazama-san never wore flashy clothes.",
        "Nishikiyama: You do realize he’s the family captain, right? Number two in the whole Dojima operation? You get to that level, you can wear whatever you damn well please. But for the rest of us, “flashy” is part of the business.",
        "Kiryu: So that fancy new car you bought was just “business”.",
        "Nishikiyama: Yeah, and that fancy lighter of mine, too. Which you still haven’t given back.",
        "Kiryu: You want to play the rich guy, quit being so stingy.",
        "Nishikiyama: But you get what I’m saying, right? People see the expensive car, the designer jacket, and the gleam of that little Dojima pin, they pay attention. A yakuza’s only as good as his image.",
        "Kiryu: If you say so.",
        "Nishikiyama: I do say so. Take your buddy today. These squeaky-clean idiots, borrowing money just to blow on tits and booze… Nobody in this town gives a crap about substance. What you see is what you get.",
        "Kiryu: Fine, I get it already. Are we going drinking tonight, or are you gonna keep ranting?",
        "Nishikiyama: Hell yeah, we’re drinking. What say we mix things up, hit Pink Street tonight? I know a nice little spot over there. Let’s go."]);
      await Overworld.act([
        {who:"nishiki",moves:steps(8,"down")},
        {who:"kiryu",moves:steps(3,"down")},
        {who:"player",moves:steps(4,"down")}
      ]);
      player.realms.metNishiki=true;
    });
    if(player.realms.metNishiki)await move("player","walk_down","walk_down");
  }
  const headingForDrinks=r=>r.metNishiki===true&&!r.pinkStreetFight&&!r.nishikiLeft;
  async function pinkStreet(player,say){
    if(player.location.map!=="Kamurocho"||!headingForDrinks(player.realms))return;
    const {x,y}=Overworld.position();
    if(!KAMUROCHO.onPinkStreetRoute(x,y))return;
    const {cast}=KAMUROCHO;
    await stage(async(add,remove)=>{
      await move("player",...steps(x-64,"left"),"face_down");
      add("nishiki",65,80,"left",cast.nishiki.look);
      add("kiryu",66,80,"left",cast.kiryu.look);
      await say("Nishikiyama: You been trying all these places out? Some are great, some not so much. We gotta know which is which. Be boring, tuck all your money away if you want. But these are fast times we live in, bro. Spend it smart and you can double it overnight. You want in on the next hot tip, though, you’ve gotta get around and keep that antenna up. That’s how you make it big in this city.");
      add("man",65,84,"down",local("man"));
      add("youth",65,85,"up",local("cooltrainer_m"));
      await Overworld.act(["player","nishiki","kiryu"].map(who=>({who,moves:steps(2,"down")})));
      await move("nishiki","face_right");
      await move("kiryu","face_left");
      await say("They tell you it’s a buffet of college babes, but you get there and it’s hag salad? They say it’s just ¥5,000, then gouge you? All part of the learning experience, my man. I mean, what’s the alternative? You’d go crazy! …What? Look, that was just an example. I’m not talking from personal experience here. Anyway, forget that. Tonight’s my treat! You gotta learn to chill out! Have some fun!");
      await move("player","walk_down","face_right");
      await Overworld.act([
        {who:"man",moves:["walk_in_place_down","emote_double_excl_mark"]},
        {who:"youth",moves:["walk_in_place_up","walk_in_place_up"]},
        {who:"kiryu",moves:["face_down"]},
        {who:"nishiki",moves:["face_down","emote_exclamation_mark"]}
      ]);
      await say(["Nishikiyama: What is this, a fight?",
        "Kiryu: Looks like it.",
        "Nishikiyama: Come on, you’re in the way!"]);
      await move("man","face_up");
      await say(["Middle-aged Man: Whatser… What’s yer problem, bro? You got a… a problem? We’re in the middle of some… ‘portant business!",
        "Trendy Youth: Hey, old man! Quit talking to those… them! We’re not done here! …Urp!"]);
      await move("man","face_down");
      await say(["Middle-aged Man: Who’s an old man!? You snot-nose little… punk!",
        "Trendy Youth: Who’s a snot… Whatever you said!?"]);
      await move("youth","walk_in_place_faster_up");
      await move("man","lock_facing_direction","walk_fast_up","unlock_facing_direction");
      await move("nishiki","emote_exclamation_mark");
      await say(["Middle-aged Man: Gah!",
        "Nishikiyama: Oof!",
        "Middle-aged Man: Ohhh, NOW you’ve done it!",
        "Trendy Youth: Yeah? C’mon, grampa… Take yer best shot!"]);
      await move("nishiki","face_right");
      await move("kiryu","face_left");
      await say(["Nishikiyama: Screw it, they’re completely wasted. It’s not worth the trouble. Let’s take a different road.",
        "Kiryu: No need. I’ve got a faster way to fix this.",
        "Nishikiyama: Oh?",
        "Kiryu: Yeah. I just need to sober them up a bit… with my fists.",
        "Nishikiyama: Again? I can’t tell if you’re a sadist or a charity worker."]);
      await move("man","face_right");
      await say(["Middle-aged Man: What’re you blabbin’ about… Stay outta this!",
        "Trendy Youth: Yeah, butt out, you… butts!"]);
      await move("nishiki","face_down");
      for(const [target,recoil] of [["man","down"],["youth","left"]]){
        await move("kiryu",...steps(target==="man"?1:2,"fast_down"),"walk_in_place_faster_left");
        await move(target,"face_right","lock_facing_direction","walk_faster_"+recoil,"unlock_facing_direction","emote_x");
      }
      await move("kiryu","walk_up","face_left");
      await move("man","face_down","emote_question_mark");
      await move("youth","face_up");
      await say(["Middle-aged Man: Huh, wha…? Where am I?",
        "Trendy Youth: What was I doing here? …And who are you?",
        "Kiryu: Sounds like that sobered them up.",
        "Nishikiyama: Must be your delicate touch.",
        "Trendy Youth: I remember watching music videos at that bar… to talking about which idols we liked… Then we got…",
        "Middle-aged Man: Yeah, then some smartass started making fun of poor, sweet Shoko-chan, and then… Rgh, my head’s throbbing. I can’t remember past that.",
        "Nishikiyama: I think you two have had enough for tonight. Go home.",
        "Middle-aged Man: Y-Yeah. …Owww.",
        "Trendy Youth: Whoa, you okay, mister? Here, I’ll walk you to the train. Take it slow."]);
      await move("youth","walk_up","face_right");
      await move("man","face_left");
      await say("Middle-aged Man: Oof, thanks. You’re awful considerate for a kid your age.");
      await Overworld.act(["man","youth"].map(who=>({who,moves:steps(5,"down")})));
      remove("man");
      remove("youth");
      await move("player","face_right");
      await move("kiryu","walk_up","face_left");
      await say(["Nishikiyama: All’s well that ends well. Let’s hit that bar.","Kiryu: Yeah."]);
      await say("Head to Heroine Karaoke Bar.\nCheck the red marker on the map.");
      player.realms.pinkStreetFight=true;
    });
  }

  // The two venue doors are checkpoints. Ordinary visits use the same doors
  // before the fight and after each part of the night has played.
  const needsPhone=r=>!!(r.heroineKaraoke&&r.nishikiLeft);
  function destination(r){
    if(!r.pinkStreetFight||r.nishikiLeft)return null;
    return r.heroineKaraoke?KAMUROCHO.venues.KamurochoVenue34:KAMUROCHO.venues.KamurochoVenue13;
  }
  function nightObjective(r){
    const venue=destination(r);
    if(!venue&&!needsPhone(r))return null;
    const point=venue?KAMUROCHO.landmarks[venue.id-1]:KAMUROCHO.payphone;
    return {point,title:venue?point.name:"Find A Payphone",contains:(x,y)=>x===point.x&&y===point.y};
  }
  async function enter(player,venue,say,warp,sfx){
    if(player.location.map!=="Kamurocho"||venue!==destination(player.realms))return warp(venue.inside);
    const {kiryu,nishiki}=KAMUROCHO.cast;
    const {x,y}=venue.outside;
    if(venue.id===13){
      await stage(async(add,remove)=>{
        await move("player","face_down");
        add("nishiki",x+3,y+1,"left",nishiki.look);
        add("kiryu",x+3,y+2,"left",kiryu.look);
        add("drunk",x-3,y+1,"up",local("man"));
        await Overworld.act(["kiryu","nishiki"].map(who=>({who,moves:steps(3,"left")})));
        await move("drunk","walk_in_place_up","emote_x");
        await say(["Nishikiyama: Ready to head out? It’s this way. There he is. C’mon, stay close. (sees a vomiting guy) Stay classy, Kamurocho…",
          "Kiryu: Ha. Isn’t that part of the draw? This town’s a perfect fit for the newly-minted rich playboys this economy’s churned out. They come thirsty for booze and women, and Kamurocho’s got both in spades.",
          "Nishikiyama: When did you start waxing poetic? Not that you’re wrong.",
          "Kiryu: You impressed?"]);
        add("madoka",x-5,y+2,"right",local("beauty"));
        add("yui",x-5,y+3,"right",local("woman_1"));
        await say("?: Nishikiyama-kun!");
        await Overworld.act([
          {who:"madoka",moves:[...steps(3,"right"),"face_up"]},
          {who:"yui",moves:[...steps(4,"right"),"face_up"]},
          {who:"nishiki",moves:["walk_left","face_down"]}
        ]);
        await say(["Nishikiyama: Yo, ladies!",
          "Kiryu: Who are they?",
          "Nishikiyama: Heh, “college-girl-slash-hostesses,” Madoka-chan and Yui-chan.",
          "Kiryu: What?",
          "Yui the Hostess: I’ve been ringing your pager, but you never call me back! When are you coming back to the club?",
          "Nishikiyama: Tonight. I’ll drop by in a bit.",
          "Madoka the Hostess: You promise?",
          "Nishikiyama: What, you don’t trust me?",
          "Madoka the Hostess: Well, I WANT to…"]);
        await move("nishiki","walk_in_place_down");
        await say(["Nishikiyama: Aw, don’t be like that. (pulls out some money) Here, buy yourselves something nice.",
          "Yui the Hostess: Yaaay! I trust you with my life!",
          "Kiryu: These two have got this down…",
          "Madoka the Hostess: Thanks! We’ll see you later.",
          "Yui the Hostess: Don’t keep us waiting, Nishikiyama-kun!"]);
        await Overworld.act(["madoka","yui"].map(who=>({who,moves:steps(5,"fast_left")})));
        remove("madoka");
        remove("yui");
        await move("kiryu","walk_up","face_left");
        await move("nishiki","face_right");
        await say(["Kiryu: When did you get so popular with the ladies, Nishiki?",
          "Nishikiyama: Wait, don’t tell me you think I just let those two play me for 40 grand. It’s not like that. Building connections with girls is important.",
          "Kiryu: Oh?",
          "Nishikiyama: I’ll let you in on something. The guys higher up the chain than us in the family? Not very popular with the ladies. One look and anybody with eyes can tell they’re yakuza, and not the fun kind.",
          "Kiryu: Yeah, so?",
          "Nishikiyama: So, if you show up with a pack of girls every time the bosses invite you drinking, they remember you. Half the time they give me cash on the spot. If you’re in this business, you’ve gotta claw your way up that ladder using any means possible. Right?",
          "Kiryu: Yeah, maybe you’ve got a point."]);
        await move("nishiki","walk_up","face_up");
        await say("Nishikiyama: All right, this is the place. Hope you’re ready, because I’m not stopping till morning.");
      });
      await warp(venue.inside);
      await stage(async add=>{
        add("kiryu",6,6,"right",kiryu.look);
        add("nishiki",8,6,"left",nishiki.look);
        await say(["Kiryu: You come here a lot?",
          "Nishikiyama: Hm? This makes twice. Why?",
          "Kiryu: You’ve got a personal bottle here. I thought maybe you were a regular.",
          "Nishikiyama: Looks a lot cooler than sitting around ordering beers, doesn’t it? Helps the staff remember you, too. But mostly I just can’t stand being taken for a bum.",
          "Kiryu: Heh, makes sense. You’re a big, important man with a big, important image to uphold.",
          "Nishikiyama: And if you hope to get anywhere in this world, you could stand to follow my lead a little."]);
        await move("kiryu","face_down","delay_16");
        await say(["Kiryu: ……..",
          "Nishikiyama: But I guess you’re just not the type, huh?",
          "Kiryu: I… I entered this life chasing after Kazama-san. You and I were just a couple of orphans, and he took us in. I’d do anything to repay him, but all I can give is my life.",
          "Nishikiyama: You know, maybe you’re fine just the way you are.",
          "Kiryu: Hm?",
          "Nishikiyama: You keep pulling your weight under Kazama-san, maybe he’ll bring you with him when he makes it really big. That’s just as legit an approach as mine. Just remember, you’re technically not one of Kazama-san’s boys. You’re in the Dojima Family. Why do you figure the old man didn’t take us on as Kazama Family men? Sure, the Dojima Family’s higher up the pecking order, but still…",
          "Kiryu: Doesn’t matter. I’m sure he had his reasons."]);
        await move("nishiki","face_up","emote_exclamation_mark");
        await say(["Nishikiyama: Yeah, you’re probably right. Anyway! That’s enough serious talk for one night! Let’s get crazy on some karaoke! C’mon!",
          "Kiryu: Heh. Yeah, okay. I did sign up for anything tonight."]);
        await move("kiryu","walk_right","walk_up","face_up");
        await move("nishiki","face_left");
        for(const dir of ["left","right","up"]){
          sfx("se_pin");
          await move("kiryu","walk_in_place_"+dir);
        }
        await move("nishiki","emote_double_excl_mark");
        await say("Kiryu finishes his song. A high score flashes on the screen!");
        await move("kiryu","walk_down","face_right");
        await say(["Nishikiyama: Ha. I never knew you took karaoke so seriously.",
          "Kiryu: Hey, you’re the one who said to get crazy. I was just trying to humor you.",
          "Nishikiyama: Suuure. And you loved every minute of it. Do you sneak off and practice on the sly? You so do.",
          "Kiryu: Come on, quit busting my balls.",
          "Nishikiyama: All that singing worked up an appetite. How about we move this party to the ramen shop?",
          "Kiryu: You’re hungry again? I’m still full, man.",
          "Nishikiyama: So? You can watch me eat, then. Tengokuken work for you?",
          "Kiryu: Yeah, all right, fine…"]);
      });
      await warp(venue.outside);
      await stage(async(add,remove)=>{
        add("kiryu",x-1,y,"down",kiryu.look);
        add("nishiki",x+1,y,"down",nishiki.look);
        await say("Nishikiyama: Ready to head out?");
        add("passerby",x+4,y+2,"left",local("gentleman"));
        await Overworld.act([
          {who:"passerby",moves:steps(3,"fast_left")},
          {who:"nishiki",moves:["walk_down","emote_exclamation_mark"]}
        ]);
        await say("Passerby: Hey, watch out, man!");
        await move("passerby",...steps(7,"fast_left"));
        remove("passerby");
        await move("kiryu","walk_down","face_right");
        await move("nishiki","face_left");
        await say(["Nishikiyama: I ever tell you what a great voice you have? You pick songs like an old man would, though.",
          "Kiryu: Sue me. I don’t know what’s popular now.",
          "Nishikiyama: Then you gotta learn. Girls like a man who’s living in the current decade, bro.",
          "Kiryu: Heh. That so?",
          "Nishikiyama: I’ll admit I’m still learning about the male idol scene, though. I just nod along and pretend I know what’s what.",
          "Kiryu: And you think everybody doesn’t know that?"]);
        await Overworld.act(["kiryu","player","nishiki"].map(who=>({who,moves:steps(2,"down")})));
        await say(["Nishikiyama: Maybe. Who needs guy idols anyway? Girls or forget it. Some of these new girls are seriously cute.",
          "Kiryu: Oh yeah? Huh.",
          "Nishikiyama: Yeah. Do some research. It’s worth the time. Watch it become your new obsession. Then you’ll be telling ME who to watch.",
          "Kiryu: Heh, it could happen.",
          "Nishikiyama: Before long, both of us are gonna be at some concert, screaming along to all the lyrics.",
          "Kiryu: …That’s a mental image I don’t need."]);
      });
      player.realms.heroineKaraoke=true;
      await say("Head to Tengokuken.\nCheck the red marker on the map.");
      return;
    }

    await stage(async add=>{
      add("kiryu",x-2,y,"right",kiryu.look);
      add("nishiki",x-1,y,"up",nishiki.look);
      await say("Nishikiyama: Yeaaah… Here we are. This is the spot.");
    });
    await warp(venue.inside,["6:50 AM"]);
    await stage(async add=>{
      add("kiryu",9,5,"right",kiryu.look);
      add("nishiki",9,6,"up",nishiki.look);
      await say(["Nishikiyama: Hm? Hey, come on. You’ve barely touched that.",
        "Kiryu: I told you I wasn’t hungry. So you buy me an extra large like an ass.",
        "Nishikiyama: Aw, quit whining. You gonna wuss out?"]);
      await move("nishiki","face_up","emote_exclamation_mark");
      await say(["Newscaster: 11:00 PM last night, the body of a young male was found severely beaten in a quiet corner of Kamurocho. Police are investigating the case as a homicide. We have a breaking update-- Authorities have released the victim’s identity. The deceased was a resident of Tokyo. Taichi Kurihara-san, age 32. Police say Kurihara-san carried debts from several loan companies. Questioning will begin with these leads.",
        "Nishikiyama: Kiryu, look."]);
      await move("kiryu","face_down");
      await say(["Kiryu: Hm?",
        "Nishikiyama: A murder in Kamurocho.",
        "Kiryu: It’s hardly the first.",
        "Nishikiyama: No, wait. Your job last night… You said you roughed him up pretty bad, right?"]);
      await move("kiryu","face_up");
      await say("Reporter: Kurihara-san’s body was found here.");
      await move("kiryu","emote_double_excl_mark");
      await say(["Kiryu: That’s… That’s the place.",
        "Nishikiyama: Wait, wait… Are you serious!?",
        "Kiryu: It’s not like I beat the guy to death, though.",
        "Reporter: This lot is just a few steps removed… from Kamurocho’s busy, neon-lit streets. Nestled between the tall buildings, this odd, inconspicuous lot feels anything but peaceful. This rare remaining pocket of undeveloped land is where Kurihara-san’s body was discovered.",
        "Kiryu: It’s him."]);
      await Overworld.fadeToBlack();
      try{
        await say("Businessman: (in Kiryu’s memories) Please… No more…");
      }finally{await Overworld.fadeFromBlack();}
      await move("kiryu","face_down");
      await say(["Kiryu: That’s the guy I worked over.",
        "Nishikiyama: Hold up. You’re SURE that’s him?",
        "Kiryu: …Yeah.",
        "Nishikiyama: The fuck were you thinking!? It was just a collections job!"]);
      sfx("se_pin");
      await move("kiryu","emote_exclamation_mark");
      sfx("se_pin");
      await say("Kiryu’s pager beeps.");
      await say(["Nishikiyama: Who is it? HQ?",
        "Kiryu: Yeah. They’re already calling me in. I’m gonna go call in.",
        "Nishikiyama: You think… It’s gotta be about what they were saying on the news, right? This is bad. You’re obviously screwed, but this also paints a giant target on Kazama-san’s back.",
        "Kiryu: What?",
        "Nishikiyama: They’re gonna use this to bring him down.",
        "Kiryu: How do you figure?",
        "Nishikiyama: Everybody in the Dojima Family knows it was Kazama-san who brought us in. That means our screw-ups become his responsibility, too.",
        "Kiryu: What? But this was my mistake. He had nothing to do with it.",
        "Nishikiyama: That’s not how it works. Murder is a big deal. Everybody with an eye on his position is going to come at this with everything they’ve got. The three Dojima lieutenants, for starters."]);
      await move("kiryu","face_left","delay_16");
      await say(["Kiryu: Shit…",
        "Nishikiyama: Rumor has it, it was one of them that sold Kazama-san out to the cops and got him pinched six months back.",
        "Kiryu: Wait, what?",
        "Nishikiyama: The gambling hall he was running never stayed in the same place, but then they suddenly get hit with a raid? The only way that happens is if somebody with family info tips them off. And the way I hear it told, it was one of the lieutenants that talked… Kuze.",
        "Kiryu: You really think Kuze sold Kazama-san out to the cops?",
        "Nishikiyama: Well, it’s not like I’ve got hard proof. But you know Kuze’s been on a power trip ever since the old man got locked up. And where there’s smoke…"]);
      await move("kiryu","face_down");
      await say(["Kiryu: Either way, I’ve got no choice but to call them back… Right?",
        "Nishikiyama: Yeah… I guess not. All right, you go. I’ll see if I can get some advice.",
        "Kiryu: Thanks."]);
      await move("kiryu","walk_left",...steps(3,"down"));
    });
    player.realms.nishikiLeft=true;
    await warp(venue.outside);
    await say("Kiryu: (I’ve got to call Dojima Family HQ. There should be a pay phone around here…)");
    await say("Find A Payphone");
  }
  function companion(player,map){
    return UltimaxParty.companions(player.realms).includes("kiryu") && WORLD_MAPS[map]?.realm==="kamurocho" ? KAMUROCHO.cast.kiryu.look : null;
  }
  function talk(say,r){
    const objective=nightObjective(r);
    if(objective)return say(objective.title+"\nCheck the red marker on the map.");
    return say(searching(r)?"Help the student\nCheck the red marker on the map.":"Pink Street");
  }
  return {collect,companion,talk,searching,findNishiki,headingForDrinks,pinkStreet,enter,nightObjective,needsPhone};
})();
