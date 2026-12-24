// Embervale — tiny WebAudio synth: no audio files, everything is oscillators.
// The context is only created after a user gesture, so ?shot= staging and
// first paint never need (or trigger) sound. M toggles mute.

export class Sound {
  constructor(){
    this.ctx = null; this.master = null; this.muted = false; this.birdTimer = 0;
  }
  ensure(){
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.wind();
  }
  toggleMute(){
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
  tone(freq, dur, { type='sine', vol=0.2, slide=0, delay=0 } = {}){
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq+slide), t+dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  // Soft looping wind: filtered noise with a slow breathing LFO.
  wind(){
    const ctx = this.ctx, len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++){ last = last*0.98 + (Math.random()*2-1)*0.02; data[i] = last*8; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.05;
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
    lfo.frequency.value = 0.09; lfoG.gain.value = 0.025;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start(); lfo.start();
  }
  chirp(){ // occasional birdsong while exploring
    if (!this.ctx || this.muted) return;
    const base = 2200 + Math.random()*1400;
    for (let i = 0; i < 3; i++)
      this.tone(base + Math.random()*500, 0.11, { vol:0.045, slide:600, delay:i*0.14 });
  }
  update(dt){
    if (!this.ctx || this.muted) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0){ this.chirp(); this.birdTimer = 4 + Math.random()*7; }
  }
  step(onRoad){ this.tone(onRoad ? 140 : 95, 0.07, { type:'triangle', vol:0.05, slide:-40 }); }
  pickup(){ this.tone(880, 0.16, { vol:0.16 }); this.tone(1318, 0.22, { vol:0.14, delay:0.07 }); }
  chime(){ // a shrine catches light: warm bell arpeggio
    [523,659,784,1046].forEach((f,i) =>
      this.tone(f, 1.1, { type:'triangle', vol:0.18, delay:i*0.11 }));
  }
  mount(){ this.tone(196, 0.18, { type:'triangle', vol:0.14 }); this.tone(294, 0.22, { type:'triangle', vol:0.12, delay:0.1 }); }
  deliver(){ [659,784,988].forEach((f,i) => this.tone(f, 0.5, { vol:0.15, delay:i*0.1 })); }
  win(){ [523,659,784,1046,784,1046,1318].forEach((f,i) =>
    this.tone(f, 0.9, { type:'triangle', vol:0.18, delay:i*0.16 })); }
  click(){ this.tone(660, 0.08, { type:'triangle', vol:0.1 }); }
}
