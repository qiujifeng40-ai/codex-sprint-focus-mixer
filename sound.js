/* Procedural stereo soundscape. Levels are smoothed at the channel, transport
   and master buses independently. Event envelopes use the audio clock. */
class Soundscape {
  constructor(onThunder) {
    this.onThunder = onThunder;
    this.levels = Array(10).fill(0);
    this.bus = [];
    this.due = [];
    this.volume = .68;
    this.playing = false;
    this.chordIndex = 0;
  }

  unlock() {
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return Promise.reject(new Error('无法在此浏览器中播放'));
      this.ctx = new Context({latencyHint:'playback'});
      this.init();
    }
    return this.ctx.state === 'running' ? Promise.resolve() : this.ctx.resume();
  }

  gain(dest, amount=1) {
    const g=this.ctx.createGain();
    g.gain.value=amount;
    g.connect(dest);
    return g;
  }

  filter(dest, type, freq, q=.7) {
    const f=this.ctx.createBiquadFilter();
    f.type=type;
    f.frequency.value=freq;
    f.Q.value=q;
    f.connect(dest);
    return f;
  }

  init() {
    const c=this.ctx;
    const limit=c.createDynamicsCompressor();
    limit.threshold.value=-13;
    limit.knee.value=12;
    limit.ratio.value=14;
    limit.attack.value=.004;
    limit.release.value=.36;
    // Bounded transfer curve catches even short transients ahead of the compressor attack.
    const ceiling=c.createWaveShaper();
    ceiling.curve=Float32Array.from({length:2049},(_,i)=>.86*Math.tanh((i/1024-1)*1.35));
    limit.connect(ceiling).connect(c.destination);
    this.master=this.gain(this.filter(limit,'highpass',30),this.volume);
    this.transport=this.gain(this.master,0);
    const white=this.noise('white'), pink=this.noise('pink'), brown=this.noise('brown');
    this.buffers={white,pink,brown};
    for (let i=0;i<10;i++) {
      const b=this.gain(this.transport,0);
      this.bus.push(b);
      b.gain.value=this.levels[i];
    }
    // Narrow reflections of keys and bowl. An exponentially decaying stereo impulse.
    const ir=c.createBuffer(2,Math.floor(c.sampleRate*2.35),c.sampleRate);
    for(let k=0;k<2;k++){
      const data=ir.getChannelData(k);
      for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,4.2);
    }
    this.reverb=c.createConvolver();
    this.reverb.buffer=ir;
    this.reverb.connect(this.gain(this.transport,.23));
    // Effects are fed after each independent fader.
    this.bus[8].connect(this.reverb);
    this.bus[9].connect(this.reverb);

    this.bed(0,'white','bandpass',2600,.18,.089,.032);
    this.bed(0,'pink','lowpass',1250,.49,.151,.07);
    this.bed(2,'brown','lowpass',350,.31,.25,.1);
    this.bed(2,'pink','bandpass',920,.19,.43,.06);
    this.bed(3,'pink','lowpass',620,.62,.084,.24,325);
    this.bed(3,'pink','bandpass',430,.32,.134,.16,170,2.2);
    this.bed(4,'brown','lowpass',240,.44,.091,.22);
    this.bed(4,'pink','bandpass',1150,.48,.104,.39,550);
    this.bed(4,'white','lowpass',2900,.09,.091,.08,1700);
    this.bed(5,'pink','highpass',2200,.064,.4,.019);
    this.bed(6,'brown','lowpass',300,.58,1.57,.046);
    this.bed(6,'pink','bandpass',1220,.18,.31,.045);
    this.bed(7,'pink','bandpass',540,.74,.33,.1);
    this.bed(7,'pink','bandpass',1150,.28,.18,.077);
    // A single look-ahead scheduler drives sparse events in every active track.
    this.job=setInterval(()=>this.schedule(),125);
  }

  noise(kind) {
    const c=this.ctx, b=c.createBuffer(2,Math.floor(c.sampleRate*5.83),c.sampleRate);
    for(let chan=0;chan<2;chan++) {
      let x=0,y=0,z=0;
      const data=b.getChannelData(chan);
      for(let i=0;i<data.length;i++) {
        const n=Math.random()*2-1;
        if(kind==='pink') {
          x=.99765*x+n*.099046;
          y=.963*y+n*.2965164;
          z=.57*z+n*1.0526913;
          data[i]=.13*(x+y+z+.1848*n);
        } else if(kind==='brown') {
          x=.993*x+.045*n;
          data[i]=x;
        } else data[i]=n;
      }
      // Bring the integrated noise back to zero at the seam.
      if(kind!=='white') for(let j=0;j<128;j++) {
        data[j]*=j/128;
        data[data.length-1-j]*=j/128;
      }
    }
    return b;
  }

  modulate(param, hz, amount) {
    const lfo=this.ctx.createOscillator();
    lfo.frequency.value=hz;
    lfo.connect(this.gain(param,amount));
    lfo.start();
  }

  bed(index,kind,type,frequency,level,hz,variation,sweep=0,q=.65) {
    const dest=this.gain(this.bus[index],level);
    const filter=this.filter(dest,type,frequency,q);
    const src=this.ctx.createBufferSource();
    src.buffer=this.buffers[kind];
    src.loop=true;
    src.playbackRate.value=.87+.23*Math.random();
    src.connect(filter);
    src.start(0,Math.random()*4);
    this.modulate(dest.gain,hz,variation);
    if(sweep) this.modulate(filter.frequency,hz*.94,sweep);
  }

  envelope(dest,t,attack,decay,amp,pan=0) {
    if(pan && this.ctx.createStereoPanner){
      const p=this.ctx.createStereoPanner();
      p.pan.value=pan;
      p.connect(dest);
      dest=p;
    }
    const g=this.gain(dest,0);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(amp,t+attack);
    g.gain.exponentialRampToValueAtTime(.00001,t+attack+decay);
    return g;
  }

  tone(dest,t,hz,amp,attack,decay,pan=0,ending=0) {
    const osc=this.ctx.createOscillator();
    osc.frequency.setValueAtTime(hz,t);
    if(ending) osc.frequency.exponentialRampToValueAtTime(ending,t+attack+decay*.4);
    osc.connect(this.envelope(dest,t,attack,decay,amp,pan));
    osc.start(t);
    osc.stop(t+attack+decay+.03);
  }

  burst(dest,t,kind,hz,amp,attack,decay,q,pan=0) {
    const src=this.ctx.createBufferSource();
    src.buffer=this.buffers[kind];
    src.loop=true;
    const f=this.filter(this.envelope(dest,t,attack,decay,amp,pan),'bandpass',hz,q);
    src.connect(f);
    src.start(t,Math.random()*4.5);
    src.stop(t+attack+decay+.02);
  }

  bowl(dest,t,note=220,strength=1) {
    // Close partials beat slowly against one another.
    [[1,.124,8],[1.003,.059,8.4],[2.006,.035,5.5],[2.71,.014,4],[4.08,.005,2.6]]
      .forEach(([ratio,vol,duration],i)=>this.tone(dest,t,note*ratio,vol*strength,.065,duration,i%2?.19:-.19));
  }

  chime() {
    if(this.ctx) this.bowl(this.master,this.ctx.currentTime+.05,261.63,.8);
  }

  event(i,t) {
    const r=Math.random, b=this.bus[i], pan=(r()-.5)*1.54;
    switch(i) {
      case 0: { // droplets against glass
        const f=500+r()*1700;
        this.burst(b,t,'white',f,.15+r()*.27,.002,.07+r()*.16,3.6,pan);
        if(r()<.3) this.tone(b,t,f*.68,.006,.004,.105,pan,f*.87);
        return .025+r()*.127;
      }
      case 1: {
        this.burst(b,t,'brown',80,.91,.51,6.2,.95,pan*.45);
        this.burst(b,t+.25,'pink',145,.57,.22,4,.78,-pan);
        this.burst(b,t+1.08,'brown',61,.73,.42,4.2,.93,-pan*.6);
        setTimeout(()=>{
          if(this.playing && this.levels[1] && this.volume) this.onThunder(this.levels[1]);
        },Math.max(0,(t-this.ctx.currentTime)*1000-60));
        return 11+(1-this.levels[1])*10+r()*13;
      }
      case 2: {
        const hz=460+r()*2600;
        this.burst(b,t,'white',hz,.2+r()*.28,.002,.045+r()*.12,1.2,pan);
        this.burst(b,t+.005,'pink',220,.31,.004,.1+r()*.09,1,pan);
        return .037+r()**2*.67;
      }
      case 3:
        this.burst(b,t,'pink',280+r()*330,.42,1.8,4.8,1.35,pan);
        return 3+r()*4;
      case 4:
        this.burst(b,t,'pink',820,.66,1.8,6,.72,pan*.58);
        this.burst(b,t+1.2,'white',2400,.15,.9,3.8,.8,-pan*.6);
        return 6+r()*4;
      case 5: {
        const f=2810+r()*1020;
        for(let n=0;n<3+Math.floor(r()*4);n++){
          this.tone(b,t+n*.072,f,.012,.013,.065,pan,f*1.035);
          this.tone(b,t+n*.072,f*.76,.005,.013,.065,pan,f*.78);
        }
        return .58+r()*1.45;
      }
      case 6:
        for(const d of [0,.125,.633,.758]){
          this.burst(b,t+d,'pink',170,.68,.008,.34,.87,d<.6?-.23:.23);
          this.burst(b,t+d,'white',1100,.14,.007,.112,1.2);
          this.tone(b,t+d,88,.06,.012,.24,pan*.32,60);
        }
        return 1.42;
      case 7: { // soft vowel formants in small, overlapping clusters
        const base=115+r()*115;
        const vowel=[[420,1500],[610,1100],[390,910],[580,1800]][Math.floor(r()*4)];
        for(let j=0;j<3;j++){
          const start=t+j*.21;
          this.burst(b,start,'pink',vowel[0],.34,.095,.55,3.3,pan);
          this.burst(b,start,'pink',vowel[1],.13,.12,.4,4,pan);
          this.tone(b,start,base*(1+r()*.18),.014,.13,.44,pan,base*.91);
        }
        if(r()<.046) this.tone(b,t,1250,.012,.006,.65,-pan);
        return .1+r()*.25;
      }
      case 8:
        this.bowl(b,t,r()>.5?196:293.665,.76);
        return 9+r()*6;
      case 9: {
        // Dm9 – G13 – Cmaj9 – Am9. Gentle voice leading, with a soft tine and a quiet detuned copy.
        const notes=[[38,53,57,60,64],[43,53,57,59,64],[36,52,55,59,62],[45,52,55,59,60]][this.chordIndex++%4];
        notes.forEach((m,j)=>{
          const hz=440*2**((m-69)/12), start=t+.034*j+r()*.016, x=(j-2)*.19;
          const amp=j===0?.079:.049;
          this.tone(b,start,hz,amp,.048,5.4,x);
          this.tone(b,start,hz*1.002,amp*.32,.09,4.5,-x);
          this.tone(b,start,hz*2,amp*.19,.02,2,x);
          this.tone(b,start,hz*3.01,amp*.052,.018,1.4,x);
        });
        return 3.84;
      }
    }
  }

  schedule() {
    if(!this.playing || this.ctx.state!=='running') return;
    const now=this.ctx.currentTime;
    this.levels.forEach((level,i)=>{
      if(!level) return;
      if(!this.due[i] || this.due[i]<now) this.due[i]=now+(i===1?1.65:.045);
      while(this.due[i]<now+.85) this.due[i]+=this.event(i,this.due[i]);
    });
  }

  mix(levels) {
    levels.forEach((value,i)=>{
      const vol=value/100;
      if(!this.levels[i] && vol) this.due[i]=0;
      this.levels[i]=vol;
      if(this.ctx) this.bus[i].gain.setTargetAtTime(vol,this.ctx.currentTime,.09);
    });
    if(this.ctx) this.schedule();
  }

  setMaster(value) {
    this.volume=value/100;
    if(this.ctx) this.master.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.045);
  }

  play(on) {
    this.playing=on;
    if(!this.ctx) return;
    this.transport.gain.setTargetAtTime(on?1:0,this.ctx.currentTime,on?.27:.075);
    this.schedule();
  }
}
