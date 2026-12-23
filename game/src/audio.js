(function () {
  'use strict';

  var root = typeof Solaris === 'object' && Solaris ? Solaris : (typeof window !== 'undefined' ? (window.Solaris = {}) : {});
  if (typeof Solaris === 'undefined' && root) {
    Solaris = root;
  }

  var Audio = {
    context: null,
    master: null,
    compressor: null,
    noiseBuffer: null,
    engineVoice: null,
    driftVoice: null,
    muted: false,
    unlocked: false,

    // Context creation is deferred until the first trusted user gesture.
    unlock: function () {
      try {
        if (!this.context) {
          var Context = window.AudioContext || window.webkitAudioContext;
          if (!Context) return;
          this.context = new Context();
          this.compressor = this.context.createDynamicsCompressor();
          this.compressor.threshold.value = -20;
          this.compressor.knee.value = 18;
          this.compressor.ratio.value = 3;
          this.compressor.attack.value = 0.012;
          this.compressor.release.value = 0.22;
          this.master = this.context.createGain();
          this.master.gain.value = this.muted ? 0 : 0.5;
          this.master.connect(this.compressor);
          this.compressor.connect(this.context.destination);
          this.makeNoiseBuffer();
          this.makePersistentVoices();
        }
        if (this.context.state === 'suspended') this.context.resume();
        this.unlocked = this.context.state === 'running';
      } catch (error) {
        this.unlocked = false;
      }
    },

    makeNoiseBuffer: function () {
      var length = Math.max(1, Math.floor(this.context.sampleRate * 1.25));
      var buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      var channel = buffer.getChannelData(0);
      var seed = 0x51f15e;
      for (var i = 0; i < length; i += 1) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        channel[i] = (seed / 4294967296) * 2 - 1;
      }
      this.noiseBuffer = buffer;
    },

    makePersistentVoices: function () {
      var ctx = this.context;
      var engine = { oscillators: [], gains: [], filter: ctx.createBiquadFilter(), output: ctx.createGain() };
      engine.filter.type = 'lowpass';
      engine.filter.frequency.value = 420;
      engine.filter.Q.value = 0.7;
      engine.output.gain.value = 0;
      engine.filter.connect(engine.output);
      engine.output.connect(this.master);
      var specs = [
        { type: 'sawtooth', frequency: 54, detune: -5, level: 0.34 },
        { type: 'sawtooth', frequency: 54, detune: 5, level: 0.17 },
        { type: 'sine', frequency: 27, detune: 0, level: 0.36 }
      ];
      specs.forEach(function (spec) {
        var oscillator = ctx.createOscillator();
        var gain = ctx.createGain();
        oscillator.type = spec.type;
        oscillator.frequency.value = spec.frequency;
        oscillator.detune.value = spec.detune;
        gain.gain.value = spec.level;
        oscillator.connect(gain);
        gain.connect(engine.filter);
        oscillator.start();
        engine.oscillators.push(oscillator);
        engine.gains.push(gain);
      });
      this.engineVoice = engine;

      var driftSource = ctx.createBufferSource();
      driftSource.buffer = this.noiseBuffer;
      driftSource.loop = true;
      var driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 680;
      driftFilter.Q.value = 1.2;
      var driftGain = ctx.createGain();
      driftGain.gain.value = 0;
      driftSource.connect(driftFilter);
      driftFilter.connect(driftGain);
      driftGain.connect(this.master);
      driftSource.start();
      this.driftVoice = { source: driftSource, filter: driftFilter, gain: driftGain };
    },

    ready: function () {
      return !!(this.context && this.master && this.context.state === 'running');
    },

    ramp: function (param, value, time) {
      if (!this.ready() || !param) return;
      var now = this.context.currentTime;
      param.setTargetAtTime(value, now, time || 0.035);
    },

    startEngine: function () {
      if (!this.ready() || !this.engineVoice) return;
      this.ramp(this.engineVoice.output.gain, 0.48, 0.14);
    },

    stopEngine: function () {
      if (!this.engineVoice) return;
      this.ramp(this.engineVoice.output.gain, 0, 0.12);
    },

    engine: function (speedRatio, boosting, drifting) {
      if (!this.ready() || !this.engineVoice || !this.driftVoice) return;
      var speed = Math.max(0, Math.min(1.15, Number(speedRatio) || 0));
      var pitch = 48 + speed * 94;
      var overtone = boosting ? 1.32 : 1;
      var now = this.context.currentTime;
      this.engineVoice.oscillators[0].frequency.setTargetAtTime(pitch * overtone, now, 0.06);
      this.engineVoice.oscillators[1].frequency.setTargetAtTime(pitch * overtone * 1.012, now, 0.06);
      this.engineVoice.oscillators[2].frequency.setTargetAtTime(pitch * 0.5, now, 0.07);
      this.engineVoice.filter.frequency.setTargetAtTime(260 + speed * 1250 + (boosting ? 520 : 0), now, 0.08);
      this.engineVoice.gains[1].gain.setTargetAtTime(boosting ? 0.29 : 0.17, now, 0.08);
      this.engineVoice.output.gain.setTargetAtTime(boosting ? 0.56 : 0.43, now, 0.09);
      this.driftVoice.filter.frequency.setTargetAtTime(520 + speed * 820, now, 0.08);
      this.driftVoice.gain.gain.setTargetAtTime(drifting ? 0.105 : 0, now, 0.07);
    },

    note: function (type, startFrequency, endFrequency, duration, gain, delay) {
      if (!this.ready()) return;
      try {
        var ctx = this.context;
        var start = ctx.currentTime + (delay || 0);
        var oscillator = ctx.createOscillator();
        var envelope = ctx.createGain();
        oscillator.type = type || 'sine';
        oscillator.frequency.setValueAtTime(Math.max(1, startFrequency), start);
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + Math.min(0.025, duration * 0.22));
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(envelope);
        envelope.connect(this.master);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
        oscillator.onended = function () { oscillator.disconnect(); envelope.disconnect(); };
      } catch (error) {
        return;
      }
    },
    noiseBurst: function (duration, filterType, startFrequency, endFrequency, gain, delay) {
      if (!this.ready() || !this.noiseBuffer) return;
      try {
        var ctx = this.context;
        var start = ctx.currentTime + (delay || 0);
        var source = ctx.createBufferSource();
        var filter = ctx.createBiquadFilter();
        var envelope = ctx.createGain();
        source.buffer = this.noiseBuffer;
        filter.type = filterType || 'bandpass';
        filter.frequency.setValueAtTime(Math.max(20, startFrequency), start);
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
        filter.Q.value = filterType === 'lowpass' ? 0.65 : 1.1;
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + Math.min(0.03, duration * 0.25));
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        source.connect(filter);
        filter.connect(envelope);
        envelope.connect(this.master);
        source.start(start);
        source.stop(start + duration + 0.03);
        source.onended = function () { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
      } catch (error) {
        return;
      }
    },

    setMuted: function (value) {
      this.muted = !!value;
      if (!this.ready()) return;
      this.ramp(this.master.gain, this.muted ? 0 : 0.5, 0.08);
    },

    driftTier: function (tier) {
      var level = Math.max(1, Math.min(3, Math.floor(Number(tier) || 1)));
      var base = 500 + level * 155;
      this.note('triangle', base, base * 1.48, 0.19, 0.11, 0);
      this.note('sine', base * 1.5, base * 1.9, 0.16, 0.045, 0.045);
    },

    boost: function (tier) {
      var level = Math.max(1, Math.min(3, Math.floor(Number(tier) || 1)));
      var intensity = 0.075 + level * 0.018;
      this.noiseBurst(0.42, 'lowpass', 1700 + level * 300, 260, intensity, 0);
      this.note('sawtooth', 210 + level * 55, 520 + level * 125, 0.36, 0.09 + level * 0.018, 0.025);
    },

    pickup: function () {
      this.note('sine', 740, 990, 0.14, 0.1, 0);
      this.note('sine', 990, 1480, 0.2, 0.085, 0.12);
    },

    useItem: function () {
      this.noiseBurst(0.22, 'bandpass', 1200, 320, 0.07, 0);
      this.note('square', 180, 360, 0.2, 0.055, 0.015);
    },

    hit: function () {
      this.noiseBurst(0.19, 'lowpass', 760, 90, 0.17, 0);
      this.note('sine', 145, 48, 0.24, 0.16, 0);
    },

    shieldUp: function () {
      this.note('sine', 520, 620, 0.34, 0.07, 0);
      this.note('sine', 780, 930, 0.36, 0.055, 0.035);
      this.note('triangle', 1040, 1240, 0.31, 0.035, 0.07);
    },

    spinOut: function () {
      this.note('sawtooth', 680, 95, 0.62, 0.095, 0);
      this.note('sine', 510, 72, 0.58, 0.075, 0.025);
    },

    count: function (final) {
      if (final) {
        this.note('sine', 660, 990, 0.48, 0.13, 0);
        this.note('sine', 990, 1320, 0.44, 0.07, 0.08);
      } else {
        this.note('triangle', 420, 420, 0.17, 0.095, 0);
      }
    },
    finish: function (win) {
      if (win) {
        this.note('sine', 523, 523, 0.22, 0.09, 0);
        this.note('sine', 659, 659, 0.22, 0.085, 0.14);
        this.note('sine', 784, 784, 0.25, 0.09, 0.28);
        this.note('sine', 1046, 1046, 0.42, 0.1, 0.42);
      } else {
        this.note('triangle', 520, 410, 0.25, 0.075, 0);
        this.note('triangle', 410, 300, 0.3, 0.07, 0.2);
      }
    },

    click: function () {
      this.note('sine', 880, 620, 0.055, 0.035, 0);
    },

    lap: function () {
      this.note('sine', 660, 660, 0.16, 0.075, 0);
      this.note('sine', 880, 1040, 0.23, 0.075, 0.13);
    },

    finalLap: function () {
      this.note('triangle', 740, 920, 0.15, 0.075, 0);
      this.note('triangle', 920, 1120, 0.15, 0.08, 0.12);
      this.note('sine', 1120, 1480, 0.24, 0.095, 0.24);
    }
  };

  root.Audio = Audio;
})();
