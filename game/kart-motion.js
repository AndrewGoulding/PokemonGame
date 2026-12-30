// AMKE (US) file offsets. One step is one GBA video frame.
// Speed is signed 16.16, angles wrap at 65536. Map units are four pixels.
window.KartMotion=(()=>{
  const rom=KART_ROM, Q=65536, hz=16777216/280896;
  function setup(driver,engine=1){
    const spec=rom.drivers[driver===8?0:driver];
    // 3c1d0–3c2ea. Class 2 scales the acceleration curve by 3/2.
    return {spec,gripBonus:driver===3||driver===6?1:0,reduced:rom.reduced[engine],limit:spec.limit+rom.engine[engine],
      gas:spec.gas.map(n=>n*(engine===2?24:16)),
      surface:spec.surface.map(n=>16*n+rom.engine[engine]),
      velocity:0,accel:0,steer:0,heading:0,travel:0,previousSlip:0,slip:0,skid:0,sliding:false,engine};
  }
  function coinBonus(n){
    // 37fe6–3803a
    if(n>64)return 0;
    return n<5?n/2:n<=20?2*n-10:n<=36?n+18:n/2+34;
  }
  // 3901c–391be and 39690. Slip changes travel direction relative to
  // the nose of the kart. Countersteering unwinds it faster.
  function slide(m,turn,profile){
    const [,build,limit,rate,release,counter]=rom.skid[profile];
    if(turn){
      const opposite=turn*m.slip>0||(turn===1&&m.slip===0);
      m.skid+=turn*(opposite?-build-224:build);
      m.slip-=turn*(opposite?counter:rate);
      m.slip=Math.max(-limit,Math.min(limit,m.slip));
    }else{
      // 396fa–3972e skips the store when release would cross zero.
      if(Math.abs(m.slip)>=release)m.slip-=Math.sign(m.slip)*release;
      m.skid=Math.sign(m.skid)*Math.max(0,Math.abs(m.skid)-build-224);
    }
  }
  // At the start of a frame the displacement is already committed. The
  // next vector uses the old heading and slip, then yaw and throttle update.
  function displacement(m){
    const speed=(m.vectorSpeed??m.velocity)>>16,a=Math.trunc((m.travel<<16>>16)/64);
    return {dx:Math.trunc(speed*rom.sine[a&1023]/32768)/1024,
      dy:Math.trunc(-speed*rom.sine[(256-a)&1023]/32768)/1024};
  }
  function step(m,input,tile,coins,boost,grip=0,air=false,shrink=false,landing=false){
    const {spec}=m,turn=+!!input.right-+!!input.left;
    const limit=m.limit+coinBonus(coins);
    m.vectorSpeed=null;
    m.velocity=Math.max(0,Math.min(2016*Q,m.velocity+m.accel));
    const v=m.velocity>>16;
    m.travel=(m.heading+m.previousSlip)&65535;
    m.previousSlip=m.slip;
    m.previousSteer=m.steer;
    // A standing hop builds steering in the air. A slow landing uses
    // the low-speed yaw table and starts a fresh steering input.
    const slow=v<112&&(grip!==2||landing);
    const yaw=slow?turn*rom.slow[v>>4]:Math.trunc(m.steer/8);
    m.heading=(m.heading+yaw)&65535;
    // 38afc–38bee, including the faster countersteer rate.
    const [max,reverse,rate,center]=spec.steering[grip];
    const signed=m.steer*turn;
    if(turn)m.steer=turn*(signed<0?signed+reverse:signed>=max?max:signed+rate);
    else m.steer=Math.abs(m.steer)<=center?0:m.steer-Math.sign(m.steer)*center;

    if(slow)m.steer=grip===2?turn*rate:0;

    // 3876c–388d8. The braking paths replace the high halfword only.
    const band=(v>>8)&7, lower=m.accel&65535;
    const cap=m.surface[(tile-0x54)>>1];
    // The timer reaches zero one frame before regular throttle resumes.
    if(boost==="turboEnd")return;
    if(boost==="spin"){
      m.accel=m.velocity<16*Q?0:-16*Q;
      if(!m.accel){m.vectorSpeed=m.velocity;m.velocity=0;}
    }else if(boost==="ramp"){
      m.accel=lower;
    }else if(boost==="dash"){
      // 384f4–38524
      m.accel=v>=2016?lower:50*Q+lower;
    }else if(boost==="turbo"){
      // 385d8–38626. Mini-turbos retain the fractional acceleration.
      if(m.velocity>=(limit+224)*Q){
        m.velocity=(limit+192)*Q;
        m.accel=lower;
      }else m.accel=3*Q+lower;
    }else if(boost){
      // 38922–3895e
      if(m.velocity>(limit+192)*Q){
        m.velocity=(limit+192)*Q;
        m.accel=lower;
      }else m.accel=8*Q+lower;
    }else if(input.brake)m.accel=(input.a?rom.both:rom.brake)[band]*Q+lower;
    else if(!input.a)m.accel=spec.coast[band]*Q+lower;
    else if(!air&&cap>=0&&v>cap)m.accel=rom.brake[band]*Q+lower;
    else if(m.velocity>=limit*Q||(shrink&&v>=m.reduced)){
      // 3db4c, eight bands above the coin-adjusted limit.
      m.accel=rom.excess[(Math.min(511,(m.velocity-limit*Q)>>16)>>6)&7]*Q+lower;
    }else{
      // 38640–38704
      const drag=rom.drag[Math.max(0,Math.min(7,(v-768)>>5))];
      m.steer+=Math.trunc(m.steer*drag/Q);
      m.accel=air?0xc000:m.gas[Math.min(v,1023)>>6]<<8;
    }
    if(!input.a&&m.velocity>0&&m.velocity<=-m.accel){
      m.vectorSpeed=m.velocity;m.velocity=0;
    }
    if(!m.velocity&&m.accel<0)m.accel=0;
  }

  // AMKE 0xec1e8. Peach and Toad use the next grippier row.
  function profile(m,tile){
    const row=rom.traction[(tile-0x40)>>1]??2;
    return Math.max(0,row-m.gripBonus);
  }
  function recovering(m,profile){
    return m.resetSlide?Math.abs(m.slip)>rom.skid[0][4]:
      m.sliding&&(!profile||m.velocity+m.accel<256*Q);
  }
  // 38ef4–38f5a. A hard turn can break traction below the normal
  // threshold. The skid state begins on the following frame.
  function traction(m,turn,profile,coins=0){
    // 38fc8 and 3955e. Loss of grip or dropping below 256 puts
    // the kart into neutral slide recovery (state 14).
    if(m.resetSlide){
      m.resetSlide=Math.abs(m.slip)>rom.skid[0][4];
      slide(m,0,0);
      return;
    }
    if(m.sliding&&(!profile||m.velocity<256*Q)){
      m.sliding=false;
      m.resetSlide=true;
      return;
    }
    if(m.sliding){
      slide(m,turn,profile);
      if(!turn&&!m.slip)m.sliding=false;
    }else{
      const excess=m.velocity/Q+(m.engine===2?288:0)-m.limit-coinBonus(coins);
      m.sliding=m.velocity>=256*Q&&(excess>=0||
        (excess>=rom.skid[profile][0]&&Math.abs(m.previousSteer)>=768));
      m.skid=0;
      if(m.slip)slide(m,0,profile);
    }
  }
  // 39bb6 and 38462 both advance the turn counter. The second
  // increment is suspended during the hop and on the landing frame.
  function drift(r,turn,held,profile,gas){
    const m=r.motion;
    // Compare the velocity that step() will integrate on this frame.
    const required=120;
    const fast=m.velocity+m.accel>=(m.limit+coinBonus(r.coins)-128)*Q;
    // Landing returns the kart to normal throttle. A second hop
    // during a mini-turbo can start charging again on that landing.
    if(r.boost&&!r.dash&&r.wasAirborne&&!r.hopping&&!r.air)r.boost=0;
    if(r.boost){
      r.driftTime=turn&&held&&r.hopping?1:0;
    }else if(turn&&held){
      // Without throttle the grounded counter resets before the
      // steering update. An airborne hop still adds a single tick.
      if(!gas&&!r.wasAirborne)r.driftTime=0;
      r.driftTime+=r.driftTime&&!r.wasAirborne?2:1;
      if(r.driftTime>=required&&fast)r.charged=true;
    }else r.driftTime=0;
    // 396fa–397ce. Neutral steering must unwind the remaining slip
    // before the boost can fire, even if the hop button stays down.
    if(r.charged&&!turn&&Math.abs(m.slip)<rom.skid[profile][4]&&!r.wasAirborne&&!r.air){
      if(fast&&!r.dash)r.boost=rom.timers.skid;
      r.charged=false;
    }
    r.charge=r.charged?1:Math.min(required-1,r.driftTime)/required;
  }
  // 3a374, 38bf4 and 39254. Fast contact first makes the kart
  // wobble. Straight braking can regain control before the spin.
  function spin(k,tile,input){
    const m=k.motion,speed=m.velocity+m.accel;
    if(!k.spinTime&&!k.spinAngle&&!k.air&&!k.hopping&&!k.ramp&&!k.star&&
       (tile===0x18||tile===0x1c)&&speed>=768*Q){
      k.spinTime=60;
      m.steer=m.slip=0;
    }
    if(k.spinTime){
      if(input.brake&&!input.left&&!input.right){
        k.spinTime=k.spinAngle=0;
        return false;
      }
      const frame=60-(--k.spinTime);
      if(k.spinTime){
        const phase=frame%16;
        k.spinAngle=frame>40?0:1536*(4-Math.abs((phase+4)%16-8));
        return true;
      }
    }else if(!k.spinAngle)return false;
    const angle=k.spinAngle||0;
    k.spinAngle=(angle+1152)&65535;
    if(speed<384*Q&&angle>0xfb80){
      k.spinAngle=0;
      return false;
    }
    return true;
  }
  // 39aa4 (hop), 39904 (resolve the launch vector), 3a58c (gravity).
  // Height and vertical speed are in 1/256 pixel units.
  function launch(k,tile,theme){
    const m=k.motion,{hop,angles}=rom.jump;
    let v=m.velocity>>16;
    if(tile===0x12&&v<384)return;
    k.hopping=tile==null;
    if(tile===0x10||tile===0x12){
      m.vectorSpeed=m.velocity;
      k.ramp=true;
      if(tile===0x10){
        v=Math.min(theme===12?928:2016,Math.max(736,v));
        if(v!==(m.velocity>>16))m.velocity=v*Q;
      }
      const a=angles[(tile-16)/2]>>6;
      k.vz=Math.trunc(v*rom.sine[a]/32768);
      m.velocity=(Math.trunc(v*rom.sine[256-a]/32768)<<16)|(m.velocity&65535);
      k.air=tile===0x10?640:0;
    }else{
      k.vz=hop;
      k.air=0;
    }
  }
  function fall(k){
    if(k.pendingHop){
      k.pendingHop=false;
      if(!k.air)launch(k);
      return;
    }
    if(!k.air&&!k.hopping&&!k.ramp)return;
    k.vz-=rom.jump.gravity;
    k.air=Math.max(0,k.air+k.vz);
    if(!k.air){k.vz=0;k.hopping=k.ramp=false;}
  }
  // AMKE 3bd68–3be34. The low two bits of each waypoint select a
  // target in the current pace row. CPU throttle has 16 bands per driver.
  const impactBrake=[-4,-8,-16,-24,-36,-56,-64,-85];
  function cpuStep(m,engine,driver,pace,waypoint,coins,hit,boost,air,shrink,tile){
    if(hit||boost){
      step(m,{a:!hit},tile,coins,boost,0,air,shrink);
      return (m.velocity>>16)/1024;
    }
    // A hit or boost can leave a one-frame displacement override.
    m.vectorSpeed=null;
    const table=rom.cpu[engine];
    const target=table.speed[driver*20+pace*4+(waypoint&3)]*16+2*Math.min(coins,16);
    function throttle(){
      const v=m.velocity>>16,excess=v-target;
      return excess>0?(m.accel&65535)+Q*rom.cpuBrake[Math.min(excess,511)>>6]:
        table.gas[driver*16+Math.min(v>>6,15)]*4096;
    }
    // The grid already has a throttle value queued. After each move
    // compute the acceleration to apply on the next unblocked frame.
    m.velocity=Math.max(0,m.velocity+(m.accel||throttle()));
    if(m.impactAngle){
      // 3be92: unwind 1/64 turn per tick. Leave the last acceleration
      // queued on the tick that clears the spin.
      const remaining=Math.abs(m.impactAngle)-1024;
      if(m.velocity<256*Q||remaining<=0)m.impactAngle=0;
      else{
        m.impactAngle=Math.sign(m.impactAngle)*remaining;
        m.accel=impactBrake[Math.min(7,remaining>>11)]*Q;
      }
    }else m.accel=throttle();
    return (m.velocity>>16)/1024;
  }
  // 3285c: first truncate to tiles, then halve the signed difference.
  // The stored route coordinates are tile centers in map units.
  function cpuAim(x,y,point){
    const dx=Math.trunc(((point[0]-1)/2-Math.trunc(x/2))/2);
    const dy=Math.trunc(((point[1]-1)/2-Math.trunc(y/2))/2);
    return dx||dy?Math.atan2(dy,dx):-Math.PI/2;
  }
  // 3bb4c. Aim in 1/256 turns and wrap the error as a signed halfword.
  function cpuTurn(m,engine,pace,angle){
    const target=Math.round((angle+Math.PI/2)*32768/Math.PI)&0xff00;
    const delta=((target-m.heading+32768)&65535)-32768;
    const rate=rom.cpu[engine].turn[pace*8+7]*16;
    m.travel=m.heading=(m.heading+(delta>=512?rate:delta< -512?-rate:delta))&65535;
    return m.heading*Math.PI/32768-Math.PI/2;
  }
  // Convert the rebound vector to 16-bit turns with GBA fixed-point
  // arctangent rounding. Work in the first octant before restoring signs.
  function direction(x,y){
    const ax=Math.abs(x),ay=Math.abs(y);
    // BIOS ArcTan2 evaluates a signed ratio. Negating after the
    // polynomial loses one angle unit in two quadrants.
    const ratio=Math.trunc((ax>=ay?y/x:x/y)*16384)||0;
    const a=-((ratio*ratio)>>14);
    let poly=0xa9;
    for(const c of [0x390,0x91c,0xfb6,0x16aa,0x2081,0x3651,0xa2f9])
      poly=((poly*a)>>14)+c;
    const angle=(ratio*poly)>>16;
    return (ax>=ay?(x<0?49152:16384)+angle:(y<0?0:32768)-angle)&65535;
  }
  // AMKE 3b5bc–3b694. The first frame reflects the incoming components.
  // The next applies surface damping, a low-speed kick or high-speed loss.
  function rebound(m,wall){
    const {x,y,vertical}=wall;
    const speed=Math.max(Math.abs(x),Math.abs(y));
    function damp(v,axis){
      if(speed<192)return Math.sign(v)*256;
      if(m.velocity>=1280*Q)return Math.trunc(v/4);
      return Math.trunc(v*rom.wall[axis][vertical?0:2]/256);
    }
    wall.x=damp(x,0);wall.y=damp(y,1);
    impact(m,wall.x,wall.y);
  }
  function impact(m,x,y){
    m.travel=direction(x,y);
    m.slip=(m.travel-m.heading)<<16>>16;
    m.velocity=Math.max(Math.abs(x),Math.abs(y))*Q;
    m.sliding=m.resetSlide=false;m.skid=0;
    m.previousSlip=m.slip;
    m.vectorSpeed=null;
    m.recoil=!!m.slip;
  }
  return {direction,impact,setup,profile,recovering,spin,drift,displacement,traction,step,cpuStep,cpuAim,cpuTurn,rebound,slide,hz,coinBonus,launch,fall};
})();
