/* spill-lyd.js - chiptune-style sound effects for the elf workshop demo.
 * Everything is synthesized with the Web Audio API (no assets, works offline / file://).
 * Usage: Lyd.slaaPaa() from a user gesture, then Lyd.spill('pakke', { tonehoyde: 2 }).
 * Background music: Lyd.musikk(true|false), Lyd.duck(true|false), Lyd.musikkVolum.
 */
(function () {
  'use strict';

  var ctx = null, master = null, noiseBuf = null;
  var shift = 0;          // semitone offset for the sound currently being scheduled
  var lastStep = -1;      // time of last footstep (throttling)
  var out = null;         // destination for new voices (null = master; music sets its own bus)
  function noop() {}

  var Lyd = { paa: false, volum: 0.35, musikkVolum: 0.12 };

  // Lazily create (or resume) the shared AudioContext. Returns true when usable.
  function init() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = clampVol();
      master.connect(ctx.destination);
      // One second of white noise, shared by all noise voices (looped).
      var len = Math.floor(ctx.sampleRate);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended' && ctx.resume) {
      var p = ctx.resume();
      if (p && p.catch) p.catch(noop);
    }
    return ctx.state !== 'closed';
  }

  function clampVol() {
    var v = Number(Lyd.volum);
    return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.35;
  }

  // MIDI note -> Hz, including the current pitch shift. 69 = A4 = 440 Hz.
  function hz(m) { return 440 * Math.pow(2, (m + shift - 69) / 12); }

  // Attack/decay envelope on a gain node.
  function env(g, t, dur, vol, attack) {
    var a = Math.min(attack || 0.005, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(vol, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  function cleanup(src, nodes) {
    src.onended = function () {
      for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
    };
  }

  // Oscillator voice. f in Hz; optional f2 = exponential pitch slide target.
  function tone(type, f, t, dur, vol, f2, attack) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, dur, vol, attack);
    o.connect(g); g.connect(out || master);
    o.start(t); o.stop(t + dur + 0.02);
    cleanup(o, [o, g]);
  }

  // Filtered noise voice. ftype: 'lowpass' | 'highpass' | 'bandpass'; f2 = filter sweep target.
  function noise(t, dur, vol, ftype, freq, f2, attack) {
    var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    fl.type = ftype; fl.frequency.setValueAtTime(freq, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, dur, vol, attack);
    s.connect(fl); fl.connect(g); g.connect(out || master);
    s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
    cleanup(s, [s, fl, g]);
  }

  // Note sequence (MIDI numbers, null = rest), one note per step.
  function seq(type, notes, t, step, vol, len) {
    for (var i = 0; i < notes.length; i++) {
      if (notes[i] != null) tone(type, hz(notes[i]), t + i * step, step * (len || 0.9), vol);
    }
  }

  // Sleigh-bell shimmer: short bursts of high noise.
  function bells(t, count, gap, vol) {
    for (var i = 0; i < count; i++) noise(t + i * gap, 0.05, vol * (1 - i / (count + 2)), 'highpass', 7000 + (i % 3) * 900);
  }

  // Heavy rubber-stamp thud (not pitch shifted).
  function thud(t) {
    tone('triangle', 170, t, 0.2, 0.38, 45);
    noise(t, 0.12, 0.22, 'lowpass', 700, 150);
  }

  // One strike of a metal bell: fundamental plus inharmonic partials, fast decay.
  function strike(t, f, vol, dur) {
    tone('triangle', f, t, dur, vol, null, 0.002);
    tone('sine', f * 2.32, t, dur * 0.7, vol * 0.6, null, 0.002);
    tone('sine', f * 3.91, t, dur * 0.45, vol * 0.3, null, 0.002);
  }

  // Glockenspiel note (f in Hz): sine with the bar's 2.76x overtone.
  function glock(t, f, vol) {
    tone('sine', f, t, 0.5, vol, null, 0.002);
    tone('sine', f * 2.76, t, 0.12, vol * 0.35, null, 0.002);
  }

  var SOUNDS = {
    start: function (t) {
      seq('square', [76, 79, 84, 79, 81, 83, 84], t, 0.11, 0.07);
      tone('square', hz(88), t + 0.77, 0.45, 0.07);
      tone('triangle', hz(48), t, 0.4, 0.12);
      tone('triangle', hz(55), t + 0.44, 0.33, 0.12);
      tone('triangle', hz(60), t + 0.77, 0.45, 0.12);
      bells(t, 6, 0.22, 0.03);
    },
    nedtelling: function (t) { tone('square', hz(81), t, 0.16, 0.08); },
    kjor: function (t) {
      tone('square', hz(93), t, 0.38, 0.08);
      tone('triangle', hz(88), t, 0.38, 0.08);
    },
    pakke: function (t) {
      tone('triangle', 150, t, 0.15, 0.25, 50);
      noise(t, 0.08, 0.1, 'lowpass', 500);
      tone('square', hz(88), t + 0.08, 0.07, 0.045);
      tone('square', hz(91), t + 0.14, 0.12, 0.045);
      noise(t + 0.08, 0.06, 0.025, 'highpass', 7500);
    },
    kast: function (t) { noise(t, 0.22, 0.1, 'bandpass', 500, 3500, 0.09); },
    fang: function (t) { tone('square', hz(84), t, 0.07, 0.06, hz(96)); },
    steg: function (t) {
      if (t - lastStep < 1 / 12) return;   // max ~12 steps per second
      lastStep = t;
      noise(t, 0.03, 0.03, 'lowpass', 700 + Math.random() * 400);
    },
    verktoy: function (t) { seq('square', [72, 76, 79, 84], t, 0.04, 0.05); },
    hammer: function (t) {
      noise(t, 0.06, 0.09, 'highpass', 3000);
      tone('square', 1800, t, 0.05, 0.035);
      tone('square', 2730, t, 0.09, 0.02);
    },
    mynt: function (t) {
      tone('square', hz(83), t, 0.07, 0.06);
      tone('square', hz(88), t + 0.07, 0.3, 0.06);
    },
    levert: function (t) {
      seq('square', [72, 76, 79], t, 0.09, 0.06);
      tone('square', hz(84), t + 0.27, 0.3, 0.06);
      tone('triangle', hz(60), t, 0.55, 0.1);
    },
    avvist: function (t) {
      tone('square', 110, t, 0.12, 0.05);
      tone('square', 117, t, 0.12, 0.04);
      tone('square', 98, t + 0.15, 0.18, 0.05);
      tone('square', 104, t + 0.15, 0.18, 0.04);
    },
    github: function (t) {
      noise(t, 0.25, 0.08, 'bandpass', 300, 2500, 0.08);
      tone('triangle', 200, t, 0.2, 0.07, 900, 0.05);
      tone('triangle', hz(91), t + 0.25, 0.5, 0.11);
      tone('square', hz(103), t + 0.25, 0.2, 0.015);
    },
    stempel_slem: function (t) {
      thud(t);
      seq('square', [67, 63, 62], t + 0.2, 0.18, 0.05);
      tone('square', hz(60), t + 0.74, 0.55, 0.05, hz(59));
      tone('triangle', hz(36), t + 0.2, 1.0, 0.12);
    },
    stempel_snill: function (t) {
      thud(t);
      seq('square', [72, 76, 79, 84, 88], t + 0.15, 0.07, 0.05);
      tone('square', hz(91), t + 0.5, 0.45, 0.05);
      tone('triangle', hz(84), t + 0.5, 0.45, 0.08);
      tone('triangle', hz(60), t + 0.5, 0.45, 0.08);
      bells(t + 0.15, 9, 0.06, 0.035);
    },
    stempel_usikker: function (t) {
      thud(t);
      tone('square', hz(74), t + 0.2, 0.15, 0.05);
      tone('square', hz(79), t + 0.38, 0.28, 0.05, hz(81));
    },
    seier: function (t) {
      seq('square', [72, 76, 79, 84, 79, 84, 88], t, 0.12, 0.07);
      tone('square', hz(91), t + 0.84, 0.6, 0.07);
      tone('triangle', hz(48), t, 0.45, 0.12);
      tone('triangle', hz(55), t + 0.48, 0.36, 0.12);
      tone('triangle', hz(60), t + 0.84, 0.6, 0.12);
      bells(t + 0.84, 8, 0.07, 0.03);
    },
    // Old wall telephone: clapper trilling between two bells, two bursts.
    telefon: function (t) {
      for (var b = 0; b < 2; b++) {
        var t0 = t + b * 0.65;
        for (var i = 0; i < 12; i++) {
          var k = t0 + i * 0.042;
          strike(k, i % 2 ? hz(88.6) : hz(86.6), 0.03 * (1 - i / 30), 0.12);
          noise(k, 0.02, 0.012, 'highpass', 5000);
        }
      }
    },
    // Handset lifted off the hook: click + plastic clunk + tiny bell tick.
    opp: function (t) {
      noise(t, 0.015, 0.12, 'highpass', 2500);
      tone('sine', 1400, t + 0.005, 0.05, 0.015);
      tone('triangle', 220, t + 0.01, 0.08, 0.2, 80);
      noise(t + 0.01, 0.06, 0.08, 'lowpass', 900, 200);
      noise(t + 0.09, 0.012, 0.05, 'highpass', 3000);
    },
    // Sleigh bells: a handful of shakes, each a cluster of bright noise + bell partials.
    bjeller: function (t) {
      var shakes = [0, 0.12, 0.24, 0.36, 0.5, 0.62, 0.8];
      var fs = [3520, 4180, 4700, 5270];
      for (var i = 0; i < shakes.length; i++) {
        var k = t + shakes[i], v = 1 - i / 10, last = i === shakes.length - 1;
        bells(k, 3, 0.018, 0.05 * v);
        noise(k, last ? 0.25 : 0.1, 0.02 * v, 'bandpass', 6500);
        tone('sine', fs[i % 4], k, last ? 0.3 : 0.16, 0.014 * v, null, 0.002);
        tone('sine', fs[(i + 2) % 4] * 1.5, k + 0.01, last ? 0.22 : 0.1, 0.008 * v, null, 0.002);
      }
    },
    // Soft whooshes for camera moves (filtered noise sweep + faint sine).
    zoom_inn: function (t) {
      noise(t, 0.35, 0.08, 'bandpass', 400, 3000, 0.22);
      tone('sine', 300, t, 0.35, 0.02, 900, 0.22);
    },
    zoom_ut: function (t) {
      noise(t, 0.35, 0.08, 'bandpass', 3000, 400, 0.05);
      tone('sine', 900, t, 0.35, 0.02, 300, 0.05);
    },
    // Low ominous growl: detuned buzz beating against a sub drone, rumble underneath.
    krampus: function (t) {
      tone('sawtooth', hz(45), t, 0.8, 0.045, hz(42), 0.04);
      tone('square', hz(45.9), t, 0.8, 0.03, hz(42.8), 0.04);
      tone('triangle', hz(33), t, 0.8, 0.16, hz(30), 0.03);
      noise(t, 0.7, 0.1, 'lowpass', 320, 110, 0.06);
    }
  };

  /* ---------- Background music ----------
   * Original 16-bar loop in F major, 108 BPM, eighth-note grid (8 steps per bar).
   * Chords: F Dm Bb C | F Am Bb C | Dm Bb F C | Bb C F C7.
   * Lead = square + triangle, bass = triangle bounce, glockenspiel counter-line,
   * sleigh-bell shaker on every eighth. Scheduled with a lookahead timer.
   */
  var BPM = 108, STEP = 60 / BPM / 2, STEPS_PER_BAR = 8;
  var _ = 0, R = -1;   // _ = hold previous note, R = rest
  var MELODI = [
    [72, _, 69, 72, 77, _, 76, 74],
    [74, _, _, 69, 74, 77, _, R],
    [74, _, 70, 74, 77, _, 79, 77],
    [76, _, _, _, 72, R, R, R],
    [72, _, 69, 72, 77, _, 81, _],
    [79, _, 76, _, 72, _, 76, 79],
    [77, _, 74, 70, 74, _, 77, 74],
    [72, _, _, _, _, R, 67, 69],
    [70, _, 69, 70, 74, _, 72, 70],
    [69, _, _, 65, 70, _, 69, 67],
    [69, _, 72, _, 77, _, 76, 77],
    [79, _, _, _, 76, R, 72, R],
    [74, _, 77, 74, 70, _, 74, _],
    [76, _, 79, 76, 72, _, 76, _],
    [77, _, 81, _, 79, 77, 76, 74],
    [72, _, _, _, 70, _, 67, R]
  ];
  var F = [65, 69, 72], DM = [62, 65, 69], BB = [62, 65, 70], C = [64, 67, 72],
      AM = [64, 69, 72], C7 = [64, 70, 72];
  var AKKORD = [F, DM, BB, C, F, AM, BB, C, DM, BB, F, C, BB, C, F, C7];
  var BASS = [41, 38, 46, 48, 41, 45, 46, 48, 38, 46, 41, 48, 46, 48, 41, 48];
  var TOTAL_STEPS = MELODI.length * STEPS_PER_BAR;

  var musikkBus = null;   // GainNode: musikkVolum x duck -> master
  var okt = null;         // GainNode for the current playback session (fade in/out)
  var timer = null, stepNr = 0, nesteTid = 0;
  var musikkOnsket = false, ducket = false, busMaal = -1;

  function clampMusikk() {
    var v = Number(Lyd.musikkVolum);
    return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.12;
  }

  // Smoothly move the music bus to musikkVolum (x0.4 while ducked).
  function oppdaterBus(tc) {
    if (!musikkBus) return;
    var maal = clampMusikk() * (ducket ? 0.4 : 1);
    if (maal === busMaal) return;
    busMaal = maal;
    musikkBus.gain.setTargetAtTime(maal, ctx.currentTime, tc || 0.08);
  }

  function spillSteg(i, t) {
    var bar = Math.floor(i / STEPS_PER_BAR) % MELODI.length, s = i % STEPS_PER_BAR;
    var mel = MELODI[bar], akk = AKKORD[bar], j, len;
    // Lead: note length = 1 step + following holds.
    if (mel[s] > 0) {
      for (len = 1, j = s + 1; j < STEPS_PER_BAR && mel[j] === _; j++) len++;
      tone('square', hz(mel[s]), t, len * STEP * 0.9, 0.2, null, 0.01);
      tone('triangle', hz(mel[s]), t, len * STEP * 0.9, 0.22, null, 0.01);
    }
    // Bass bounce: root, fifth, octave, fifth on the quarter notes.
    if (s % 2 === 0) {
      tone('triangle', hz(BASS[bar] + [0, 7, 12, 7][s / 2]), t, STEP * 1.7, 0.5, null, 0.01);
    }
    // Glockenspiel counter-line: offbeat chord tones, busier in the second half,
    // a rising arpeggio fill at the end of every 4-bar phrase.
    var g = null;
    if (bar % 4 === 3 && s >= 4) g = [akk[0], akk[1], akk[2], akk[0] + 12][s - 4];
    else if (bar >= 8 && s % 2 === 1) g = [akk[0], akk[1], akk[2], akk[1]][(s - 1) / 2];
    else if (s === 3) g = akk[2];
    else if (s === 7) g = akk[1];
    if (g != null) glock(t, hz(g + 24), 0.1);
    // Sleigh-bell shaker, accented offbeats; a jingle at the top of each phrase.
    noise(t, 0.035, s % 2 ? 0.14 : 0.07, 'highpass', 7500);
    if (bar % 4 === 0 && s === 0) bells(t, 5, 0.035, 0.12);
  }

  function tikk() {
    try {
      if (!okt || !ctx) { stoppMusikk(false); return; }
      if (ctx.state !== 'running') return;
      var naa = ctx.currentTime;
      if (nesteTid < naa - 0.1) nesteTid = naa + 0.05;   // timer was throttled: resync, don't burst
      oppdaterBus();
      var forrigeOut = out, forrigeShift = shift;
      out = okt; shift = 0;
      try {
        while (nesteTid < naa + 0.2) {
          spillSteg(stepNr, nesteTid);
          nesteTid += STEP;
          stepNr = (stepNr + 1) % TOTAL_STEPS;
        }
      } finally { out = forrigeOut; shift = forrigeShift; }
    } catch (e) { stoppMusikk(false); }
  }

  function startMusikk() {
    if (okt || !Lyd.paa || !ctx || ctx.state === 'closed') return;
    if (!musikkBus) {
      musikkBus = ctx.createGain();
      busMaal = clampMusikk() * (ducket ? 0.4 : 1);
      musikkBus.gain.value = busMaal;
      musikkBus.connect(master);
    }
    var naa = ctx.currentTime;
    okt = ctx.createGain();
    okt.gain.setValueAtTime(0.0001, naa);
    okt.gain.linearRampToValueAtTime(1, naa + 0.15);
    okt.connect(musikkBus);
    stepNr = 0;
    nesteTid = naa + 0.05;
    timer = setInterval(tikk, 25);
    tikk();
  }

  // fade = true: ramp the session to silence over 0.3 s, then disconnect it.
  function stoppMusikk(fade) {
    if (timer) { clearInterval(timer); timer = null; }
    var g = okt;
    okt = null;
    if (!g) return;
    try {
      if (fade && ctx && ctx.state === 'running') {
        var naa = ctx.currentTime;
        g.gain.cancelScheduledValues(naa);
        g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), naa);
        g.gain.linearRampToValueAtTime(0.0001, naa + 0.3);
        setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 400);
      } else {
        g.disconnect();
      }
    } catch (e) { try { g.disconnect(); } catch (e2) {} }
  }

  Lyd.slaaPaa = function () {
    try { Lyd.paa = init(); } catch (e) { Lyd.paa = false; }
    try { if (Lyd.paa && musikkOnsket) startMusikk(); } catch (e) {}
    return Lyd.paa;
  };

  Lyd.slaaAv = function () {
    Lyd.paa = false;
    musikkOnsket = false;
    try { stoppMusikk(false); } catch (e) {}
    try {
      if (ctx && ctx.state === 'running' && ctx.suspend) {
        var p = ctx.suspend();
        if (p && p.catch) p.catch(noop);
      }
    } catch (e) {}
    return false;
  };

  Lyd.veksle = function () { return Lyd.paa ? Lyd.slaaAv() : Lyd.slaaPaa(); };

  Lyd.spill = function (navn, valg) {
    try {
      if (!Lyd.paa || !ctx || ctx.state === 'closed') return;
      if (!Object.prototype.hasOwnProperty.call(SOUNDS, navn)) return;
      if (ctx.state === 'suspended') init();
      var p = valg && Number(valg.tonehoyde);
      shift = isFinite(p) ? Math.max(-24, Math.min(24, p)) : 0;
      master.gain.setValueAtTime(clampVol(), ctx.currentTime);
      SOUNDS[navn](ctx.currentTime + 0.01);
    } catch (e) { /* never throw into the animation loop */ }
    shift = 0;
  };

  // Start/stop the looping background music. A request made before slaaPaa()
  // is remembered and honoured once sound is enabled. Returns the requested state.
  Lyd.musikk = function (paa) {
    musikkOnsket = !!paa;
    try {
      if (musikkOnsket) {
        if (Lyd.paa && ctx && ctx.state !== 'closed') {
          if (ctx.state === 'suspended') init();
          startMusikk();
        }
      } else {
        stoppMusikk(true);
      }
    } catch (e) {}
    return musikkOnsket;
  };

  // Lower the music to ~40 % (smooth ramp) for close-ups and phone calls.
  Lyd.duck = function (paa) {
    ducket = !!paa;
    try { if (ctx) oppdaterBus(0.1); } catch (e) {}
    return ducket;
  };

  window.Lyd = Lyd;
})();
