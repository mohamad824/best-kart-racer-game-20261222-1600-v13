(function () {
  'use strict';

  var context = null;
  var master = null;
  var engineGain = null;
  var engineFilter = null;
  var engineOscA = null;
  var engineOscB = null;
  var noiseSource = null;
  var noiseFilter = null;
  var noiseGain = null;
  var initialized = false;
  var engineSpeed = 0;
  var engineDrifting = false;

  function safe(fn) {
    try {
      if (fn) fn();
    } catch (e) {
      // Audio is an optional enhancement; gameplay must remain available.
    }
  }

  function now() {
    return context ? context.currentTime : 0;
  }

  function setParam(param, value, duration) {
    if (!param || !context) return;
    var t = now();
    safe(function () {
      param.cancelScheduledValues(t);
      param.setTargetAtTime(value, t, duration || 0.035);
    });
  }

  function makeNoiseBuffer() {
    var length = Math.max(1, Math.floor(context.sampleRate * 1.5));
    var buffer = context.createBuffer(1, length, context.sampleRate);
    var data = buffer.getChannelData(0);
    var previous = 0;
    for (var i = 0; i < length; i += 1) {
      var white = Math.random() * 2 - 1;
      previous = previous * 0.82 + white * 0.18;
      data[i] = previous;
    }
    return buffer;
  }

  function init() {
    if (initialized) {
      safe(function () {
        if (context && context.state === 'suspended') context.resume();
      });
      return;
    }

    safe(function () {
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      context = new AudioCtor();

      master = context.createGain();
      master.gain.value = 0.24;
      master.connect(context.destination);

      engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 460;
      engineFilter.Q.value = 0.65;
      engineGain = context.createGain();
      engineGain.gain.value = 0.0001;

      engineOscA = context.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 58;
      engineOscB = context.createOscillator();
      engineOscB.type = 'triangle';
      engineOscB.frequency.value = 87;
      var engineBVolume = context.createGain();
      engineBVolume.gain.value = 0.28;

      engineOscA.connect(engineFilter);
      engineOscB.connect(engineBVolume);
      engineBVolume.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOscA.start();
      engineOscB.start();

      noiseFilter = context.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 760;
      noiseFilter.Q.value = 0.7;
      noiseGain = context.createGain();
      noiseGain.gain.value = 0.0001;
      noiseSource = context.createBufferSource();
      noiseSource.buffer = makeNoiseBuffer();
      noiseSource.loop = true;
      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      noiseSource.start();

      initialized = true;
      if (context.state === 'suspended') context.resume();
    });
  }

  function engine(speed01, drifting) {
    if (!initialized || !context) return;
    var speed = Math.max(0, Math.min(1, Number(speed01) || 0));
    engineSpeed = speed;
    engineDrifting = !!drifting;
    safe(function () {
      var fundamental = 48 + speed * 142 + (engineDrifting ? 17 : 0);
      setParam(engineOscA.frequency, fundamental, 0.06);
      setParam(engineOscB.frequency, fundamental * 1.49, 0.06);
      setParam(engineFilter.frequency, 260 + speed * 1100, 0.07);
      setParam(engineGain.gain, 0.025 + speed * 0.075, 0.08);
    });
  }

  function drift(on) {
    if (!initialized || !context) return;
    engineDrifting = !!on;
    safe(function () {
      setParam(noiseFilter.frequency, on ? 1050 : 640, 0.05);
      setParam(noiseGain.gain, on ? 0.085 : 0.0001, 0.045);
      setParam(engineFilter.frequency, 300 + engineSpeed * 850 + (on ? 190 : 0), 0.07);
    });
  }

  function oneShot(type, startFrequency, endFrequency, duration, volume, wave) {
    if (!initialized || !context) return;
    safe(function () {
      var t = now();
      var osc = context.createOscillator();
      var gain = context.createGain();
      osc.type = wave || type || 'sine';
      osc.frequency.setValueAtTime(Math.max(1, startFrequency), t);
      if (endFrequency !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), t + duration);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + duration + 0.035);
    });
  }

  function boost(tier) {
    if (!initialized || !context) return;
    var strength = Math.max(1, Math.min(3, Number(tier) || 1));
    safe(function () {
      var t = now();
      var osc = context.createOscillator();
      var filter = context.createBiquadFilter();
      var gain = context.createGain();
      osc.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260 + strength * 180, t);
      filter.frequency.exponentialRampToValueAtTime(2400 + strength * 700, t + 0.42);
      osc.frequency.setValueAtTime(95 + strength * 22, t);
      osc.frequency.exponentialRampToValueAtTime(760 + strength * 150, t + 0.44);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.11 + strength * 0.025, t + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  function item() {
    oneShot('sine', 360, 720, 0.16, 0.09, 'sine');
    if (!initialized || !context) return;
    safe(function () {
      var t = now() + 0.105;
      var notes = [540, 810, 1080];
      for (var i = 0; i < notes.length; i += 1) {
        var osc = context.createOscillator();
        var gain = context.createGain();
        osc.type = 'triangle';
        osc.frequency.value = notes[i];
        gain.gain.setValueAtTime(0.0001, t + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.055, t + i * 0.075 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.075 + 0.11);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t + i * 0.075);
        osc.stop(t + i * 0.075 + 0.13);
      }
    });
  }

  function hit() {
    if (!initialized || !context) return;
    safe(function () {
      var t = now();
      var osc = context.createOscillator();
      var gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.2);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  function countdown(final) {
    oneShot('sine', final ? 880 : 560, final ? 1320 : 650, final ? 0.3 : 0.16, 0.12, 'sine');
  }

  function finish(win) {
    if (!initialized || !context) return;
    safe(function () {
      var notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 293.66];
      var spacing = win ? 0.16 : 0.21;
      var base = now();
      for (var i = 0; i < notes.length; i += 1) {
        var osc = context.createOscillator();
        var gain = context.createGain();
        var t = base + i * spacing;
        osc.type = 'triangle';
        osc.frequency.value = notes[i];
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.09, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + spacing * 1.45);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + spacing * 1.5);
      }
    });
  }

  function click() {
    oneShot('sine', 660, 520, 0.07, 0.045, 'sine');
  }

  window.SolarisAudio = {
    init: init,
    engine: engine,
    drift: drift,
    boost: boost,
    item: item,
    hit: hit,
    countdown: countdown,
    finish: finish,
    click: click
  };
}());
