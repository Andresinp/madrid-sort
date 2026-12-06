/* Madrid sorting layer on top of near.js (Andrés, 6 Dec 2026): ♥ keeps the card in the middle, ✕ removes it, ↶ undoes.
   Picks live in localStorage on this phone ({id: "keep"|"drop"}, ids = p + index in Madrid saved_places.json),
   and "Copy my picks" puts them on the clipboard to paste to Claude. near.js calls SORT.visible(p) when it filters
   and SORT.ready(state) once the cards are built. */
(function () {
  'use strict';
  var K = 'madrid-picks-v1', picks = {}, hist = [], mode = 'todo', S = null;
  var $ = function (s) { return document.querySelector(s); };
  try { picks = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { picks = {}; }
  function save() { try { localStorage.setItem(K, JSON.stringify(picks)); } catch (e) { note('This browser is not saving picks (private mode?). Copy them before closing.'); } }
  function shown(p) { var v = picks[p.id]; return mode === 'all' || (mode === 'todo' ? !v : v === mode); }
  var noteT;
  function note(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(noteT); noteT = setTimeout(function () { t.classList.remove('show'); }, 1800); }
  function counts() {
    var c = { keep: 0, drop: 0 }; S.all.forEach(function (p) { if (picks[p.id]) c[picks[p.id]]++; });
    c.todo = S.all.length - c.keep - c.drop; return c;
  }
  function paint() {
    if (!S) return;
    var c = counts();
    $('#prog').textContent = (c.keep + c.drop) + ' of ' + S.all.length + ' sorted';
    $('#sum').innerHTML = '<b>' + c.keep + '</b> kept · <b>' + c.drop + '</b> removed · <b>' + c.todo + '</b> to sort';
    $('#smode').innerHTML = [['todo', 'To sort', c.todo], ['keep', '♥ Kept', c.keep], ['drop', '✕ Removed', c.drop], ['all', 'All', S.all.length]].map(function (m) {
      return '<button type="button" data-mode="' + m[0] + '" class="' + (mode === m[0] ? 'on' : '') + '">' + m[1] + ' <b>' + m[2] + '</b></button>';
    }).join('');
    S.all.forEach(function (p) {
      var el = S.markers[p.n] && S.markers[p.n].getElement().firstChild; if (!el) return;
      el.classList.toggle('pk', picks[p.id] === 'keep'); el.classList.toggle('pd', picks[p.id] === 'drop');
    });
    marks();
    var none = !S.list.length;
    $('#dNo').disabled = $('#dYes').disabled = none; $('#dUndo').disabled = !hist.length;
  }
  function marks() {   // "♥ Kept" / "✕ Removed" on the photo of cards already decided (seen in the Kept, Removed and All views)
    if (!S) return;
    document.querySelectorAll('#cards .card').forEach(function (el) {
      var p = S.all.find(function (q) { return q.n === +el.dataset.n; }); if (!p) return;
      el.classList.toggle('kept', picks[p.id] === 'keep'); el.classList.toggle('dropped', picks[p.id] === 'drop');
    });
  }
  function flyTo(p) {
    if (!p) return;
    S.map.easeTo({ center: [p.lon, p.lat], offset: [0, -$('#sheet').offsetHeight / 2 + 20], duration: 500 });
  }
  function show(n) {   // rebuild the cards for the current view, centred on place n (or the first)
    S.rebuild(n);
    paint();
    flyTo(S.list[S.active]);
    if (!S.list.length && mode === 'todo') note('All sorted! Tap “Madrid ▾” at the top to copy your picks.');
  }
  function decide(v) {
    var p = S.list[S.active]; if (!p) return;
    picks[p.id] = v; hist.push(p.id); save();
    var next = S.list[S.active + 1] || S.list[S.active - 1];
    show(shown(p) ? p.n : next ? next.n : null);
    note(v === 'keep' ? '♥ Kept: ' + p.name : '✕ Removed: ' + p.name);
  }
  function undo() {
    var id = hist.pop(); if (!id) return;
    delete picks[id]; save();
    var p = S.all.find(function (q) { return q.id === id; });
    if (p && !shown(p)) mode = 'todo';
    show(p ? p.n : null);
    note('Undone: ' + (p ? p.name : ''));
  }
  function text() {
    var ids = function (v) { return S.all.filter(function (p) { return picks[p.id] === v; }).map(function (p) { return p.id; }).join(' '); };
    var c = counts();
    return 'MADRID PICKS v1 · ' + new Date().toLocaleDateString('en-GB') + ' · ' + c.keep + ' kept, ' + c.drop + ' removed, ' + c.todo + ' not sorted\n' +
      'keep: ' + ids('keep') + '\nremove: ' + ids('drop');
  }
  window.SORT = {
    visible: shown,
    ready: function (state) {
      S = state;
      new MutationObserver(marks).observe($('#cards'), { childList: true });
      $('#dYes').addEventListener('click', function () { decide('keep'); });
      $('#dNo').addEventListener('click', function () { decide('drop'); });
      $('#dUndo').addEventListener('click', undo);
      $('#sbtn').addEventListener('click', function () {
        ['#filters', '#list'].forEach(function (s) { $(s).hidden = true; });
        $('#sp').hidden = !$('#sp').hidden; paint();
      });
      $('#sp').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.close != null) { $('#sp').hidden = true; return; }
        if (b.dataset.mode) { mode = b.dataset.mode; S.openSheet(true); show(null); $('#sp').hidden = true; return; }
        if (b.id === 'scopy') {
          var t = text(), out = $('#sout'); out.value = t; out.hidden = false; out.select();
          var done = function () { b.textContent = 'Copied ✓ Now paste it to Claude'; };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { b.textContent = 'Select the text below and copy it'; });
          else b.textContent = 'Select the text below and copy it';
        }
      });
      // the filter and list buttons close the sorting panel too
      ['#fbtn', '#lbtn'].forEach(function (s) { $(s).addEventListener('click', function () { $('#sp').hidden = true; }); });
      paint(); flyTo(S.list[S.active]);
    }
  };
})();
