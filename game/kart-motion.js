// AMKE (US) file offsets. One step is one GBA video frame.
// Speed is signed 16.16, angles wrap at 65536. Map units are four pixels.
window.KartMotion=(()=>{
  const rom=KART_ROM, Q=65536, hz=16777216/280896;
  function setup(driver,engine=1){
    const spec=rom.drivers[driver===8?0:driver];
    // 3c1d0–3c2ea. Class 2 scales the acceleration curve by 3/2.
    return {spec,reduced:rom.reduced[engine],limit:spec.limit+rom.engine[engine],
      gas:spec.gas.map(n=>n*(engine===2?24:16)),
      surface:spec.surface.map(n=>16*n+rom.engine[engine]),
      velocity:0,accel:0,steer:0,heading:0,slip:0,skid:0};
  }
  function coinBonus(n){
    // 37fe6–3803a
    if(n>64)return 0;
    return n<5?n/2:n<=20?2*n-10:n<=36?n+18:n/2+34;
  }
  // 3901c–391be and 39690. Slip changes travel direction relative to
  // the nose of the kart. Countersteering unwinds it faster.
  function slide(m,turn,profile){
    const [,build,limit,rate,,counter,release]=rom.skid[profile];
    if(turn){
      const opposite=turn*m.slip>0;
      m.skid+=turn*(build+(opposite?224:0));
      m.slip-=turn*(opposite?counter:rate);
      m.slip=Math.max(-limit,Math.min(limit,m.slip));
    }else{
      m.slip=Math.sign(m.slip)*Math.max(0,Math.abs(m.slip)-release);
      m.skid=Math.sign(m.skid)*Math.max(0,Math.abs(m.skid)-build-224);
    }
  }
  function step(m,input,tile,coins,boost,grip=0,air=false,shrink=false){
    const {spec}=m,turn=+!!input.right-+!!input.left;
    let v=m.velocity>>16;
    const limit=m.limit+coinBonus(coins);
    // 38afc–38bee, including the faster countersteer rate.
    const [max,reverse,rate,center]=spec.steering[grip];
    const signed=m.steer*turn;
    if(turn)m.steer=turn*(signed<0?signed+reverse:signed>=max?max:signed+rate);
    else m.steer=Math.sign(m.steer)*Math.max(0,Math.abs(m.steer)-center);

    // 3876c–388d8. The braking paths replace the high halfword only.
    const band=(v>>8)&7, lower=m.accel&65535;
    const cap=m.surface[(tile-0x54)>>1];
    if(boost==="dash"){
      // 384f4–38524
      m.accel=v>=2016?lower:50*Q+lower;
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
    // 38628, 38a08 and 38200. Truncate signed products toward zero.
    if(m.velocity+m.accel<=0)m.velocity=m.accel=0;
    const yaw=v<112?turn*rom.slow[v>>4]:Math.trunc(m.steer/8);
    if(v<112)m.steer=0;
    m.heading=(m.heading+yaw)&65535;
    m.velocity=Math.min(2016*Q,m.velocity+m.accel);
    v=m.velocity>>16;
    const a=Math.trunc(((m.heading+m.slip)<<16>>16)/64);
    return {dx:Math.trunc(v*rom.sine[a&1023]/32768)/1024,
      dy:Math.trunc(-v*rom.sine[(256-a)&1023]/32768)/1024};
  }
  // 39aa4 (hop), 39904 (resolve the launch vector), 3a58c (gravity).
  // Height and vertical speed are in 1/256 pixel units.
  function launch(k,tile,theme){
    const m=k.motion,{hop,angles}=rom.jump;
    let v=m.velocity>>16;
    if(tile===0x12&&v<384)return;
    if(tile===0x10||tile===0x12){
      if(tile===0x10)v=Math.min(theme===12?928:2016,Math.max(736,v));
      const a=angles[(tile-16)/2]>>6;
      k.vz=Math.trunc(v*rom.sine[a]/32768);
      m.velocity=(Math.trunc(v*rom.sine[256-a]/32768)<<16)|(m.velocity&65535);
      k.air=tile===0x10?640:1;
    }else{
      k.vz=hop;
      k.air=1;
    }
  }
  function fall(k){
    if(!k.air)return;
    k.vz-=rom.jump.gravity;
    k.air=Math.max(0,k.air+k.vz);
    if(!k.air)k.vz=0;
  }
  return {setup,step,slide,hz,coinBonus,launch,fall};
})();
