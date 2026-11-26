// audio.js - all sound is synthesised with WebAudio: a two-oscillator
// engine whose pitch follows the throttle, filtered wind noise that
// follows airspeed, and small chimes for rings, warnings and landings.
// No audio files, nothing to load, silent until the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let windGain = null;
  let windFilter = null;
  let started = false;

  function start() {
    if (started) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return; // no audio device: the game stays silent, never broken
    }
    started = true;

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    wind.start();
  }

  // Called every frame with the live flight state.
  function update(throttle, speedRatio, running) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const rpm = 26 + throttle * 58 + speedRatio * 9;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.08);
    engineGain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    windFilter.frequency.setTargetAtTime(320 + speedRatio * 980, t, 0.1);
    windGain.gain.setTargetAtTime(running ? speedRatio * speedRatio * 0.075 : 0, t, 0.12);
  }

  function tone(freq, when, dur, type, vol, slideTo) {
    if (!started || !ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + when + dur);
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  return {
    start,
    update,
    ringChime() {
      tone(880, 0, 0.16, 'sine', 0.16);
      tone(1318, 0.07, 0.22, 'sine', 0.14);
    },
    warning() {
      tone(196, 0, 0.14, 'square', 0.07);
      tone(196, 0.2, 0.14, 'square', 0.07);
    },
    gearClunk() {
      tone(140, 0, 0.1, 'triangle', 0.18, 70);
    },
    touchdown() {
      tone(90, 0, 0.25, 'triangle', 0.22, 45);
      tone(1240, 0.02, 0.05, 'sine', 0.05);
    },
    crash() {
      tone(120, 0, 0.6, 'sawtooth', 0.24, 30);
      tone(55, 0.05, 0.7, 'triangle', 0.26, 24);
    },
    fanfare() {
      tone(523, 0, 0.16, 'triangle', 0.16);
      tone(659, 0.14, 0.16, 'triangle', 0.16);
      tone(784, 0.28, 0.2, 'triangle', 0.16);
      tone(1046, 0.44, 0.34, 'triangle', 0.18);
    },
    click() {
      tone(660, 0, 0.06, 'sine', 0.08);
    },
  };
}
