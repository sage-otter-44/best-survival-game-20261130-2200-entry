// audio.js — every sound is synthesised with WebAudio: no audio files,
// no network, nothing to load. A tiny helper builds short blips and
// filtered noise bursts; the ambient drone is two detuned oscillators
// through a low-pass filter, quiet enough to sit under the game.

export function createAudio() {
  let ctx = null;
  let master = null;
  let drone = null;
  let muted = false;

  function ensureContext() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (!ensureContext()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noiseBurst(0.09, 0.5, 900);
      tone(180, 0.08, 'triangle', 0.25, 90);
    },
    rockHit() {
      noiseBurst(0.07, 0.45, 2400);
      tone(320, 0.06, 'square', 0.12, 160);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.3, 990);
    },
    craft() {
      tone(440, 0.1, 'triangle', 0.3, 660);
      setTimeout(() => tone(660, 0.12, 'triangle', 0.3, 880), 90);
    },
    eat() {
      tone(300, 0.08, 'sine', 0.25, 420);
      setTimeout(() => tone(380, 0.08, 'sine', 0.22, 500), 110);
    },
    hurt() {
      tone(140, 0.22, 'sawtooth', 0.3, 70);
    },
    houndDie() {
      tone(220, 0.3, 'sawtooth', 0.22, 50);
      noiseBurst(0.18, 0.2, 500);
    },
    howl() {
      tone(520, 0.9, 'sine', 0.12, 780);
      tone(524, 0.9, 'sine', 0.08, 700);
    },
    fireLight() {
      noiseBurst(0.35, 0.3, 700);
      tone(196, 0.25, 'triangle', 0.2, 294);
    },
    click() {
      tone(880, 0.05, 'sine', 0.18, 880);
    },
    dawn() {
      tone(392, 0.5, 'triangle', 0.15, 523);
      setTimeout(() => tone(523, 0.6, 'triangle', 0.15, 659), 200);
    },
    gameOver() {
      tone(330, 0.4, 'triangle', 0.25, 220);
      setTimeout(() => tone(220, 0.7, 'triangle', 0.25, 110), 350);
    },
    startDrone() {
      if (!ensureContext() || drone) return;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'sine';
      oscB.type = 'sine';
      oscA.frequency.value = 55;
      oscB.frequency.value = 55.7;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      oscA.start();
      oscB.start();
      drone = { oscA, oscB, gain };
    },
    setNightDrone(isNight) {
      if (drone) drone.gain.gain.value = isNight ? 0.075 : 0.04;
    },
  };
}
