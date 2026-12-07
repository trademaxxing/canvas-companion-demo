// Canvas Companion demo: answers the page's requests from demo-data.json instead of a server.
// The data is a made-up student ("Alex") at a made-up school. Nothing is sent anywhere or saved.
(function () {
  'use strict';
  window.CC_DEMO = true; // hides personal-only parts of the page (e.g. the Writing tools card)
  var xhr = new XMLHttpRequest();
  xhr.open('GET', 'demo-data.json', false); // small file, loaded before the app's own script runs
  xhr.send();
  var DATA = JSON.parse(xhr.responseText);

  // Freeze "today" at the moment the demo was recorded, so due dates and the plan line up.
  var RealDate = Date, offset = RealDate.parse(DATA._capturedAt) - RealDate.now();
  function DemoDate() {
    var a = Array.prototype.slice.call(arguments);
    var d = a.length ? new (Function.prototype.bind.apply(RealDate, [null].concat(a)))() : new RealDate(RealDate.now() + offset);
    Object.setPrototypeOf(d, DemoDate.prototype);
    return this instanceof DemoDate ? d : d.toString();
  }
  DemoDate.prototype = Object.create(RealDate.prototype);
  DemoDate.prototype.constructor = DemoDate;
  DemoDate.now = function () { return RealDate.now() + offset; };
  DemoDate.parse = RealDate.parse; DemoDate.UTC = RealDate.UTC;
  window.Date = DemoDate;

  // Nothing is saved: the page's storage lives in memory, so a reload starts the demo over.
  function memoryStorage() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; },
      clear: function () { m = {}; },
      key: function (i) { return Object.keys(m)[i] || null; },
      get length() { return Object.keys(m).length; },
    };
  }
  try {
    Object.defineProperty(window, 'localStorage', { value: memoryStorage(), configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: memoryStorage(), configurable: true });
  } catch (e) {}

  var DEMO_MSG = 'This is the demo, so nothing is saved or sent. Install Canvas Companion to use this with your own classes.';
  var OK_QUIET = ['/api/seen', '/api/flashcards/review', '/api/plan/task', '/api/ui/courses', '/api/me/look', '/api/plan/settings', '/api/settings/saver', '/api/notebook/save'];
  var ANSWERS = [
    [/grade|final|need/i, 'You have an **87.5% (B+)** in ACCT 201. Counting what\'s graded so far, **81% on the final keeps your B+**, and an A- would take about **95%**.\n\nThe missing Ch 7 Homework is the cheapest fix: turn it in late if Connect still allows it.'],
    [/depreci|long-term|asset|acct/i, '**Straight-line depreciation** spreads the cost evenly: (Cost - Salvage) / Life.\n\nExample from your Ch 8 slides: a $50,000 van with $5,000 salvage and a 5-year life is **$9,000 a year**.\n\nYour Quiz 4 next week covers Ch 7 and 8, so this is worth 10 minutes tonight. Want flashcards on it?'],
    [/hypothes|p-value|stat|hw 6/i, 'For HW 6, every problem follows the same five steps: H0 and Ha, pick z or t, compute the statistic, get the p-value, then say what it means **in context**.\n\nFrom your class notes: the coffee cup example (t = -3.0, p < 0.01) is a good model for 9.12.'],
    [/npv|irr|case|bayline|fin/i, 'Start the Bayline case with the cash-flow table: year 0 is the cost of the second store, years 1-5 are the extra cash it brings in. Discount at the case\'s 9% cost of capital.\n\n**If NPV > 0, open the store.** Lead your memo with that sentence.'],
  ];
  function answerFor(q) {
    for (var i = 0; i < ANSWERS.length; i++) if (ANSWERS[i][0].test(q)) return ANSWERS[i][1];
    return 'In the real app, Claude answers from everything in your Canvas classes: slides, readings, announcements and your own notes.\n\nIn this demo, try asking about **depreciation**, **hypothesis tests**, **NPV** or **what you need on the final**.';
  }
  var lastQuestion = '';

  function respond(body, status, type) {
    return Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body),
      { status: status || 200, headers: { 'Content-Type': type || 'application/json' } }));
  }
  function localPath(u) {
    var url = new URL(u, location.href);
    if (url.origin !== location.origin) return null; // other sites are never answered from the recording
    var i = url.pathname.search(/\/(api|file|audio)(\/|$)/);
    return i < 0 ? null : url.pathname.slice(i) + url.search;
  }
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var p = localPath(typeof input === 'string' ? input : input.url);
    if (!p) {
      // Only this site's own files (fonts are a stylesheet link, not fetch). Nothing goes to other servers.
      if (new URL(typeof input === 'string' ? input : input.url, location.href).origin !== location.origin) return Promise.reject(new TypeError('The demo does not contact other sites.'));
      return realFetch(input, init);
    }
    var method = (init && init.method) || 'GET';
    if (method === 'POST') {
      var path = p.split('?')[0], b = {};
      try { b = JSON.parse(init.body || '{}'); } catch (e) {}
      if (path === '/api/ask') { lastQuestion = b.question || ''; return respond({ ok: true, id: 'demo', model: 'Sonnet' }); }
      if (OK_QUIET.indexOf(path) >= 0) return respond({ ok: true, demo: true });
      return respond({ ok: false, error: DEMO_MSG });
    }
    if (p.indexOf('/api/ask?id=') === 0) return respond({ status: 'done', answer: answerFor(lastQuestion), seconds: 3, cost: 0 });
    if (p.indexOf('/api/calendar') === 0) return respond(DATA['/api/calendar']);
    var hit = DATA[p];
    if (hit === undefined) return respond({ error: 'Not part of the demo.' }, 404);
    if (hit && hit.text !== undefined && hit.type) return respond(hit.text, 200, hit.type);
    return respond(hit);
  };

  // Study pages open in a new tab, from the recording, inside a sandboxed frame (no scripts run).
  var realOpen = window.open.bind(window);
  function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  window.open = function (u, t, f) {
    var p = u && localPath(u);
    if (p && DATA[p] && DATA[p].text !== undefined) {
      var isHtml = /html/.test(DATA[p].type || '');
      // The recorded page may not load anything from anywhere: inline styles only.
      var CSP = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">';
      var page = '<!doctype html><meta charset="utf-8">' + CSP + '<title>Canvas Companion demo</title><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style>' +
        '<iframe sandbox="" ' + (isHtml ? 'srcdoc="' + escAttr(CSP + DATA[p].text) + '"' : 'srcdoc="<pre style=&quot;white-space:pre-wrap;font:15px/1.5 system-ui;padding:20px&quot;>' + escAttr(escAttr(DATA[p].text)) + '</pre>"') + '></iframe>';
      return realOpen(URL.createObjectURL(new Blob([page], { type: 'text/html' })), t, f);
    }
    var target;
    try { target = new URL(u, location.href); } catch (e) { return null; }
    if (target.protocol !== 'https:' && target.protocol !== 'http:') return null; // no javascript:, data: or file links
    return realOpen(target.href, t, f);
  };

  // Dictation would send speech to the browser's speech service; the demo leaves it off.
  try { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; } catch (e) {}
  window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined;

  // Read-aloud uses only voices built into the device (some browser voices are online services).
  if ('speechSynthesis' in window) {
    var synth = window.speechSynthesis, realVoices = synth.getVoices.bind(synth), realSpeak = synth.speak.bind(synth);
    var localVoices = function () { return realVoices().filter(function (v) { return v.localService; }); };
    synth.getVoices = localVoices;
    synth.speak = function (u) {
      var local = localVoices();
      if (!local.length) { // no on-device voice: stop the player and say why, rather than use an online voice
        try {
          if (typeof LS !== 'undefined') LS.playing = false;
          if (typeof renderNowPlaying === 'function') renderNowPlaying();
          if (typeof renderMini === 'function') renderMini();
          if (typeof toast === 'function') toast('The demo reads aloud only with voices built into your device, and this one has none.');
        } catch (e) {}
        return;
      }
      if (!u.voice || !u.voice.localService) u.voice = local.filter(function (v) { return /^en/i.test(v.lang); })[0] || local[0];
      realSpeak(u);
    };
  }

  // A small banner so nobody mistakes the demo for a real account.
  document.addEventListener('DOMContentLoaded', function () {
    var bar = document.createElement('div');
    bar.setAttribute('role', 'note');
    bar.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:9999;background:#16634a;color:#fff;font:600 13px/1.3 system-ui,sans-serif;padding:8px 14px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.18);max-width:calc(100vw - 32px);text-align:center';
    bar.textContent = 'Demo with a made-up student. Nothing you type leaves your browser.';
    var x = document.createElement('button');
    x.textContent = '×'; x.setAttribute('aria-label', 'Hide this note');
    x.style.cssText = 'margin-left:10px;background:none;border:0;color:#fff;font-size:16px;cursor:pointer';
    x.onclick = function () { bar.remove(); };
    bar.appendChild(x);
    document.body.appendChild(bar);
  });
})();
