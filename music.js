/* Soft ambient music, generated live in the browser (Web Audio): nothing to download, nothing copyrighted.
   Slow pads on a calm chord cycle (D major 7 → B minor 7 → G major 7 → A 6/9) plus a few sparse bell notes,
   through a long reverb. Browsers do not allow sound before the visitor touches the page, so it starts on
   the first tap, click or key press, fades in over four seconds, and the speaker button turns it off or on. */
(function () {
  'use strict';
  var btn = document.getElementById('sound');
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !AC) { if (btn) btn.hidden = true; return; }

  var KEY = 'im-sound';
  var wantOn = true;
  try { if (localStorage.getItem(KEY) === 'off') wantOn = false; } catch (e) {}

  var ctx = null, master = null, verb = null, timers = [], started = false, step = 0;
  var hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };

  // MIDI notes: pads low and warm, bells from the D pentatonic scale
  var CHORDS = [[50, 54, 57, 61], [47, 50, 54, 57], [43, 47, 50, 54], [45, 52, 54, 59]];
  var BELLS = [74, 76, 78, 81, 83, 86];
  var CHORD_SECONDS = 9;

  function impulse(seconds) {
    var rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    var buf = ctx.createBuffer(2, len, rate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return buf;
  }

  function build() {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    var comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    verb = ctx.createConvolver(); verb.buffer = impulse(4.5);
    var wet = ctx.createGain(); wet.gain.value = 0.55;
    verb.connect(wet); wet.connect(master);
  }

  function pad(midi, when, dur) {
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = 0.3;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(0.045, when + 3);
    g.gain.setValueAtTime(0.045, when + dur - 2.5);
    g.gain.linearRampToValueAtTime(0, when + dur + 3);
    lp.connect(g); g.connect(master); g.connect(verb);
    [-5, 5].forEach(function (cents, i) {
      var o = ctx.createOscillator();
      o.type = i ? 'triangle' : 'sine';
      o.frequency.value = hz(midi); o.detune.value = cents;
      o.connect(lp); o.start(when); o.stop(when + dur + 3.2);
    });
  }

  function bell(midi, when) {
    var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hz(midi);
    o2.type = 'sine'; o2.frequency.value = hz(midi) * 2.0; // a quiet octave shimmer
    var g2 = ctx.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.05, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 4);
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(master); g.connect(verb);
    o.start(when); o2.start(when); o.stop(when + 4.2); o2.stop(when + 4.2);
  }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    var now = ctx.currentTime + 0.1;
    var chord = CHORDS[step % CHORDS.length]; step++;
    chord.forEach(function (n) { pad(n, now, CHORD_SECONDS); });
    var t = 1.5 + Math.random() * 1.5;
    while (t < CHORD_SECONDS - 1) {
      bell(BELLS[Math.floor(Math.random() * BELLS.length)], now + t);
      t += 2.2 + Math.random() * 3.2;
    }
    timers.push(setTimeout(schedule, CHORD_SECONDS * 1000));
  }

  function fade(to, seconds) {
    var t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + seconds);
  }

  function ui() {
    var playing = wantOn && started && ctx && ctx.state === 'running';
    btn.setAttribute('aria-pressed', String(!!playing));
    btn.setAttribute('aria-label', playing ? 'Turn the music off' : 'Turn the music on');
    btn.classList.toggle('is-playing', !!playing);
    btn.classList.toggle('is-waiting', wantOn && !playing);
  }

  function play() {
    if (!ctx) build();
    var go = function () {
      if (!started) { started = true; schedule(); }
      fade(0.55, 4);
      ui();
    };
    if (ctx.state === 'running') go(); else ctx.resume().then(go).catch(ui);
  }

  function stop() {
    if (!ctx) return;
    fade(0, 1.2);
    setTimeout(function () { if (!wantOn && ctx) ctx.suspend().then(function () { started = false; timers.forEach(clearTimeout); timers = []; ui(); }); }, 1400);
  }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    wantOn = !(wantOn && started && ctx && ctx.state === 'running');
    try { localStorage.setItem(KEY, wantOn ? 'on' : 'off'); } catch (err) {}
    if (wantOn) play(); else { ui(); stop(); }
    ui();
  });

  // Browsers allow sound only after a gesture: start on the first one (wheel and scroll do not count).
  var events = ['pointerdown', 'keydown', 'touchend'];
  var first = function (e) {
    if (e.target && e.target.closest && e.target.closest('#sound')) return;
    events.forEach(function (n) { window.removeEventListener(n, first, true); });
    if (wantOn) play();
  };
  events.forEach(function (n) { window.addEventListener(n, first, true); });

  document.addEventListener('visibilitychange', function () {
    if (!ctx || !wantOn || !started) return;
    if (document.hidden) { fade(0, 0.6); setTimeout(function () { if (document.hidden) ctx.suspend(); }, 700); }
    else ctx.resume().then(function () { fade(0.55, 2); ui(); });
  });

  ui();
})();
