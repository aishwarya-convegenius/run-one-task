// Registered now (before saa-kit.js loads) so this page's own gate message runs before the
// kit's shared Next lock; the check itself is set up on DOMContentLoaded below.
document.addEventListener('click', function (e) { if (window.__mc2Gate) { window.__mc2Gate(e); } }, true);

// Decompose and Run One Task: 11 slides. The learner picks one safe task, plans 3 to 6 steps
// (input, action, output, source, check), fixes the order, runs the steps one by one with a
// check on each, reflects and downloads the evidence. Nothing is saved or sent anywhere.
document.addEventListener('DOMContentLoaded', function () {
  var SOURCES = ['My notes', 'The approved manual', 'My instructor', 'My syllabus', 'The real notice or form', 'Another person'];
  var MIN_STEPS = 3, MAX_STEPS = 6;
  var FLAG_MSG = 'Remove the private detail first. Use general words, with no names or numbers.';
  var sid = 0;
  function newStep() { sid++; return { id: sid, action: '', input: '', output: '', source: '', check: '' }; }

  var state = {
    arena: '', task: '', outcome: '', level: '',
    steps: [newStep(), newStep(), newStep()], cur: 0,
    orderSnap: null, origPlan: null, orderOk: false,
    runs: {}, runCur: 0, match: '', downloaded: false
  };

  function $(id) { return document.getElementById(id); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function val(id) { var e = $(id); return e ? e.value.trim() : ''; }
  function words(s) { return (s || '').split(/\s+/).filter(function (w) { return /\w/.test(w); }).length; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function looksPrivate(s) {
    return /\d[\d\s-]{5,}\d/.test(s) || /@/.test(s) || /password|passcode|\botp\b|aadhaar|aadhar|account number|\bpan card\b/i.test(s);
  }
  function today() { try { return new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return new Date().toDateString(); } }

  // ---------- slide deck ----------
  var pages = $$('.page');
  var backBtn = $('deck-back'), nextBtn = $('deck-next'), restartBtn = $('deck-restart');
  var dotsWrap = $('deck-dots'), count = $('deck-count');
  var total = pages.length, current = 0;
  pages.forEach(function () { var d = document.createElement('span'); d.className = 'progress-dot'; dotsWrap.appendChild(d); });
  var dots = dotsWrap.querySelectorAll('.progress-dot');

  function showPage(i) {
    current = Math.max(0, Math.min(total - 1, i));
    pages.forEach(function (p, n) { p.hidden = n !== current; p.classList.toggle('active', n === current); });
    dots.forEach(function (d, n) { d.classList.toggle('done', n < current); d.classList.toggle('active', n === current); });
    count.textContent = (current + 1) + ' / ' + total;
    backBtn.classList.toggle('is-hidden', current === 0);
    backBtn.disabled = current === 0;
    var last = current === total - 1;
    nextBtn.hidden = last; restartBtn.hidden = !last;
    onShow(current);
    refreshGates();
  }
  backBtn.addEventListener('click', function () { showPage(current - 1); });
  nextBtn.addEventListener('click', function () { showPage(current + 1); });
  restartBtn.addEventListener('click', function () { window.__mc2Leaving = true; location.reload(); });

  function onShow(i) {
    if (i === 5) { state.cur = Math.min(state.cur, state.steps.length - 1); renderPlan(); }
    if (i === 6) { renderChain(); }
    if (i === 7) { renderRun(); }
    if (i === 8) { $('mc2-want').textContent = state.outcome || '-'; }
    if (i === 9) { renderEvidence(); }
    if (i === 10) { $('mc2-done-task').textContent = state.task || '-'; }
  }

  // ---------- slide 5: pick one safe task ----------
  function pressed(group, attr, v) {
    $$('[data-' + attr + ']', group).forEach(function (b) {
      var on = b.getAttribute('data-' + attr) === v;
      b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  $('mc2-arena-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-arena]'); if (!b) { return; }
    state.arena = b.getAttribute('data-arena'); pressed($('mc2-arena-seg'), 'arena', state.arena); refreshGates();
  });
  $('mc2-level-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-level]'); if (!b) { return; }
    state.level = b.getAttribute('data-level'); pressed($('mc2-level-seg'), 'level', state.level);
    var fb = $('mc2-level-fb');
    if (state.level === '3') { fb.className = 'mc2-fb saa-k-why bad'; fb.textContent = 'Do not delegate means an AI tool should not do this task. Pick a task from level 1 or 2.'; }
    else { fb.className = 'mc2-fb saa-k-why ok'; fb.textContent = state.level === '1' ? 'Good. A small mistake is easy to fix.' : 'Good. You will check every fact.'; }
    refreshGates();
  });
  $('mc2-task').addEventListener('input', function (e) { state.task = e.target.value.trim(); });
  $('mc2-outcome').addEventListener('input', function (e) { state.outcome = e.target.value.trim(); });

  // ---------- slide 6: plan the steps ----------
  var plan = $('mc2-plan');
  function stepOk(s) { return words(s.action) >= 3 && words(s.input) >= 2 && words(s.output) >= 2 && !!s.source && words(s.check) >= 3 && ![s.action, s.input, s.output, s.check].some(looksPrivate); }
  function planDone() { return state.steps.filter(stepOk).length; }
  function planOk() { return state.steps.length >= MIN_STEPS && planDone() === state.steps.length; }
  function planChanged() { state.orderSnap = null; state.origPlan = null; state.orderOk = false; var c = $('mc2-order-ok'); if (c) { c.checked = false; } }
  function planChips() {
    return state.steps.map(function (s, i) {
      var d = stepOk(s);
      return '<button type="button" class="mc2-chip' + (d ? ' done' : '') + (i === state.cur ? ' cur' : '') + '" data-chip="' + i + '" aria-label="Step ' + (i + 1) + (d ? ', done' : ', not done') + '">' + (i + 1) + (d ? '<span aria-hidden="true"> ✓</span>' : '') + '</button>';
    }).join('');
  }
  function renderPlan() {
    var s = state.steps[state.cur], prev = state.cur > 0 ? state.steps[state.cur - 1] : null;
    plan.innerHTML =
      '<div class="mc2-chips" id="mc2-plan-chips" role="group" aria-label="Steps">' + planChips() +
        (state.steps.length < MAX_STEPS ? '<button type="button" class="mc2-chip add" data-add="1" aria-label="Add a step">+ Add</button>' : '') + '</div>' +
      '<div class="mc2-task-card">' +
        '<p class="mc2-tn">Step ' + (state.cur + 1) + ' of ' + state.steps.length + '</p>' +
        '<label class="mc2-gl" for="pl-action">Action: what do I do?</label>' +
        '<input type="text" id="pl-action" class="mc2-t" data-f="action" maxlength="120" value="' + esc(s.action) + '" placeholder="Example: write a list of parts">' +
        '<label class="mc2-gl" for="pl-input">Input: what do I start with?</label>' +
        '<input type="text" id="pl-input" class="mc2-t" data-f="input" maxlength="120" value="' + esc(s.input) + '" placeholder="Example: my job notes">' +
        (prev && prev.output ? '<button type="button" class="mc2-link" data-useprev="1">Use the output of step ' + state.cur + '</button>' : '') +
        '<label class="mc2-gl" for="pl-output">Output: what do I get?</label>' +
        '<input type="text" id="pl-output" class="mc2-t" data-f="output" maxlength="120" value="' + esc(s.output) + '" placeholder="Example: a parts list">' +
        '<label class="mc2-gl" for="pl-source">Source: what do I check against?</label>' +
        '<select id="pl-source" data-f="source"><option value="">Choose one</option>' + SOURCES.map(function (o) { return '<option' + (s.source === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' +
        '<label class="mc2-gl" for="pl-check">Check: how do I check it?</label>' +
        '<input type="text" id="pl-check" class="mc2-t" data-f="check" maxlength="120" value="' + esc(s.check) + '" placeholder="Example: match each part to the manual">' +
        '<div class="mc2-nav"><button type="button" class="saa-btn-secondary" data-step="-1"' + (state.cur === 0 ? ' disabled' : '') + '>Previous step</button>' +
        (state.steps.length > MIN_STEPS && state.cur === state.steps.length - 1 ? '<button type="button" class="mc2-link" data-remove="1">Remove this step</button>' : '') +
        '<button type="button" class="saa-btn-secondary" data-step="1"' + (state.cur === state.steps.length - 1 ? ' disabled' : '') + '>Next step</button></div>' +
      '</div>';
    updatePlanStatus();
  }
  function updatePlanStatus() {
    var c = $('mc2-plan-chips');
    if (c) { c.innerHTML = planChips() + (state.steps.length < MAX_STEPS ? '<button type="button" class="mc2-chip add" data-add="1" aria-label="Add a step">+ Add</button>' : ''); }
    $('mc2-plan-status').textContent = planDone() + ' of ' + state.steps.length + ' steps done';
  }
  plan.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { return; }
    if (b.hasAttribute('data-chip')) { state.cur = +b.getAttribute('data-chip'); renderPlan(); return; }
    if (b.hasAttribute('data-step')) { state.cur = Math.max(0, Math.min(state.steps.length - 1, state.cur + (+b.getAttribute('data-step')))); renderPlan(); return; }
    if (b.hasAttribute('data-add')) { state.steps.push(newStep()); state.cur = state.steps.length - 1; planChanged(); renderPlan(); return; }
    if (b.hasAttribute('data-remove')) { state.steps.pop(); state.cur = state.steps.length - 1; planChanged(); renderPlan(); return; }
    if (b.hasAttribute('data-useprev')) { state.steps[state.cur].input = state.steps[state.cur - 1].output; planChanged(); renderPlan(); return; }
  });
  plan.addEventListener('input', function (e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-f');
    if (f) { state.steps[state.cur][f] = e.target.value; planChanged(); updatePlanStatus(); }
  });
  plan.addEventListener('change', function (e) {
    if (e.target.getAttribute('data-f') === 'source') { state.steps[state.cur].source = e.target.value; planChanged(); updatePlanStatus(); }
  });

  // ---------- slide 7: check the order ----------
  function ensureSnap() {
    if (!state.orderSnap) {
      state.orderSnap = state.steps.map(function (s) { return s.id; });
      state.origPlan = JSON.parse(JSON.stringify(state.steps));
    }
  }
  function renderChain() {
    ensureSnap();
    $('mc2-chain').innerHTML = state.steps.map(function (s, i) {
      return '<li><span class="mc2-li-n">' + (i + 1) + '</span><span class="mc2-chain-t"><b>' + esc(s.action) + '</b><small>Needs: ' + esc(s.input) + ' &middot; Gives: ' + esc(s.output) + '</small></span>' +
        '<span class="mc2-move"><button type="button" data-up="' + i + '" aria-label="Move step ' + (i + 1) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" data-down="' + i + '" aria-label="Move step ' + (i + 1) + ' down"' + (i === state.steps.length - 1 ? ' disabled' : '') + '>↓</button></span></li>';
    }).join('');
    $('mc2-order-ok').checked = state.orderOk;
  }
  $('mc2-chain').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) { return; }
    var i = b.hasAttribute('data-up') ? +b.getAttribute('data-up') : +b.getAttribute('data-down');
    var j = b.hasAttribute('data-up') ? i - 1 : i + 1;
    var t = state.steps[i]; state.steps[i] = state.steps[j]; state.steps[j] = t;
    state.orderOk = false; renderChain(); refreshGates();
    var nb = $$('[data-' + (b.hasAttribute('data-up') ? 'up' : 'down') + '="' + j + '"]', $('mc2-chain'))[0]; if (nb && !nb.disabled) { nb.focus(); }
  });
  $('mc2-order-ok').addEventListener('change', function (e) { state.orderOk = e.target.checked; refreshGates(); });
  function orderChanged() { return !!state.orderSnap && state.orderSnap.some(function (id, i) { return state.steps[i] && state.steps[i].id !== id; }); }

  // ---------- slide 8: run the steps ----------
  var runBox = $('mc2-run');
  function runOf(id) { if (!state.runs[id]) { state.runs[id] = { got: '', result: '', fix: '' }; } return state.runs[id]; }
  function runOk(s) {
    var r = runOf(s.id);
    return words(r.got) >= 3 && !!r.result && (r.result !== 'fixed' || words(r.fix) >= 4) && !looksPrivate(r.got) && !looksPrivate(r.fix);
  }
  function runDone() { return state.steps.filter(runOk).length; }
  function locked(i) { for (var j = 0; j < i; j++) { if (!runOk(state.steps[j])) { return true; } } return false; }
  function runChips() {
    return state.steps.map(function (s, i) {
      var d = runOk(s), l = locked(i);
      return '<button type="button" class="mc2-chip' + (d ? ' done' : '') + (i === state.runCur ? ' cur' : '') + (l ? ' lock' : '') + '" data-chip="' + i + '"' + (l ? ' aria-disabled="true"' : '') + ' aria-label="Step ' + (i + 1) + (d ? ', done' : l ? ', locked' : ', not done') + '">' + (i + 1) + (d ? '<span aria-hidden="true"> ✓</span>' : l ? '<span aria-hidden="true"> \u{1F512}</span>' : '') + '</button>';
    }).join('');
  }
  function renderRun() {
    if (state.runCur >= state.steps.length) { state.runCur = 0; }
    if (locked(state.runCur)) { state.runCur = 0; }
    var s = state.steps[state.runCur], r = runOf(s.id);
    runBox.innerHTML =
      '<div class="mc2-chips" id="mc2-run-chips" role="group" aria-label="Steps">' + runChips() + '</div>' +
      '<div class="mc2-task-card">' +
        '<p class="mc2-tn">Step ' + (state.runCur + 1) + ' of ' + state.steps.length + '</p>' +
        '<p class="mc2-tname">' + esc(s.action) + '</p>' +
        '<ul class="mc2-plan-sum"><li><b>Start with</b> ' + esc(s.input) + '</li><li><b>You should get</b> ' + esc(s.output) + '</li><li><b>Check against</b> ' + esc(s.source) + '</li><li><b>How</b> ' + esc(s.check) + '</li></ul>' +
        '<label class="mc2-gl" for="rn-got">What I got</label>' +
        '<input type="text" id="rn-got" class="mc2-t" data-rf="got" maxlength="140" value="' + esc(r.got) + '" placeholder="Write what you made, in a few words">' +
        '<span class="mc2-gl">My check</span>' +
        '<div class="mc2-seg" role="group" aria-label="My check"><button type="button" class="mc2-pill' + (r.result === 'passed' ? ' selected' : '') + '" data-result="passed" aria-pressed="' + (r.result === 'passed') + '">Passed</button><button type="button" class="mc2-pill' + (r.result === 'fixed' ? ' selected' : '') + '" data-result="fixed" aria-pressed="' + (r.result === 'fixed') + '">Found an error and fixed it</button></div>' +
        (r.result === 'fixed' ? '<label class="mc2-gl" for="rn-fix">What was wrong, and what did I do?</label><input type="text" id="rn-fix" class="mc2-t" data-rf="fix" maxlength="140" value="' + esc(r.fix) + '" placeholder="Example: a part was missing, so I added it">' : '') +
        '<p class="mc2-warn saa-k-why" id="mc2-run-hint" aria-live="polite"></p>' +
        '<div class="mc2-nav"><button type="button" class="saa-btn-secondary" data-step="-1"' + (state.runCur === 0 ? ' disabled' : '') + '>Previous step</button><button type="button" class="saa-btn-secondary" data-step="1"' + (state.runCur === state.steps.length - 1 || !runOk(s) ? ' disabled' : '') + '>Next step</button></div>' +
      '</div>';
    updateRunStatus();
  }
  function updateRunStatus() {
    var c = $('mc2-run-chips'); if (c) { c.innerHTML = runChips(); }
    $('mc2-run-status').textContent = runDone() + ' of ' + state.steps.length + ' steps done';
    var n = runBox.querySelector('[data-step="1"]');
    if (n) { n.disabled = state.runCur === state.steps.length - 1 || !runOk(state.steps[state.runCur]); }
  }
  runBox.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { return; }
    if (b.hasAttribute('data-chip')) {
      var i = +b.getAttribute('data-chip');
      if (locked(i)) { var h = $('mc2-run-hint'); if (h) { h.textContent = 'Finish the earlier step first.'; } return; }
      state.runCur = i; renderRun(); return;
    }
    if (b.hasAttribute('data-step')) { state.runCur = Math.max(0, Math.min(state.steps.length - 1, state.runCur + (+b.getAttribute('data-step')))); renderRun(); return; }
    if (b.hasAttribute('data-result')) { runOf(state.steps[state.runCur].id).result = b.getAttribute('data-result'); renderRun(); return; }
  });
  runBox.addEventListener('input', function (e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-rf');
    if (f) { runOf(state.steps[state.runCur].id)[f] = e.target.value; updateRunStatus(); }
  });

  // ---------- slide 9: reflection ----------
  $('mc2-match-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-match]'); if (!b) { return; }
    state.match = b.getAttribute('data-match'); pressed($('mc2-match-seg'), 'match', state.match); refreshGates();
  });

  // ---------- slide 10: evidence ----------
  function renderEvidence() {
    var n = state.steps.length, done = runDone();
    var changed = orderChanged();
    var rows = [
      ['Original plan', (state.origPlan ? state.origPlan.length : n) + ' steps planned, with input, action, output, source and check', !!state.origPlan && planOk()],
      ['Sequence', changed ? 'The order was changed before the run' : 'The order was not changed', true],
      ['Outputs', done + ' of ' + n + ' steps have an output', done === n],
      ['Verification notes', state.steps.filter(function (s) { return !!runOf(s.id).result; }).length + ' of ' + n + ' checks recorded', state.steps.every(function (s) { return !!runOf(s.id).result; })]
    ];
    $('mc2-ev').innerHTML = rows.map(function (r) {
      return '<li class="' + (r[2] ? 'ok' : 'todo') + '"><span class="mc2-ev-s">' + (r[2] ? 'Done' : 'Not done') + '</span><span><b>' + r[0] + '</b><small>' + esc(r[1]) + '</small></span></li>';
    }).join('');
  }
  function fileText() {
    var L = ['DECOMPOSE AND RUN ONE TASK', 'AAI-E-MC2-S01-LAB02 | PC 1.1 to 1.4, PC 2.1 to 2.5', 'Date: ' + today(), '',
      'TASK', 'Arena: ' + (state.arena || '-'), 'Task: ' + (state.task || '-'), 'Final result wanted: ' + (state.outcome || '-'), 'Level if the AI is wrong: ' + (state.level || '-'), ''];
    L.push('ORIGINAL PLAN');
    (state.origPlan || state.steps).forEach(function (s, i) {
      L.push((i + 1) + '. Action: ' + (s.action || '-'), '   Input: ' + (s.input || '-'), '   Output: ' + (s.output || '-'), '   Source: ' + (s.source || '-'), '   Check: ' + (s.check || '-'));
    });
    L.push('', 'SEQUENCE', orderChanged() ? 'Order changed before the run. Final order:' : 'Order not changed. Final order:');
    state.steps.forEach(function (s, i) { L.push('  ' + (i + 1) + '. ' + (s.action || '-')); });
    L.push('', 'RUN LOG');
    state.steps.forEach(function (s, i) {
      var r = runOf(s.id);
      L.push((i + 1) + '. ' + (s.action || '-'), '   Planned output: ' + (s.output || '-'), '   What I got: ' + (r.got || '-'),
        '   Check: ' + (r.result === 'passed' ? 'Passed' : r.result === 'fixed' ? 'Found an error and fixed it' : '-') + (r.result === 'fixed' ? ' | ' + (r.fix || '-') : ''));
    });
    L.push('', 'REFLECTION', 'Did I get my final result? ' + (state.match || '-'), 'What I would change: ' + (val('mc2-change') || '-'));
    L.push('', 'EVIDENCE CHECK FOR THE FACILITATOR');
    L.push((planOk() ? '[x]' : '[ ]') + ' Plan with input, action, output, source and check for each step');
    L.push('[x] Sequence recorded (' + (orderChanged() ? 'changed' : 'not changed') + ')');
    L.push((runDone() === state.steps.length ? '[x]' : '[ ]') + ' Every step run, with its output written');
    L.push((state.steps.every(function (s) { return !!runOf(s.id).result; }) ? '[x]' : '[ ]') + ' A check recorded for every step');
    return L.join('\r\n');
  }
  function download() {
    var blob = new Blob([fileText()], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'decompose-and-run-one-task-evidence.txt';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    state.downloaded = true;
    var fb = $('mc2-ev-fb'); fb.className = 'mc2-fb saa-k-why ok'; fb.textContent = 'Your file is downloaded. Show it to your facilitator.';
  }
  function fallbackCopy(text) {
    var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.top = '0'; t.style.left = '0'; t.style.opacity = '0';
    document.body.appendChild(t); t.focus(); t.select();
    try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
    document.body.removeChild(t);
  }
  function copyText(text, btn) {
    function ok() { var l = btn.querySelector('.cp-l'), old = l.textContent; btn.classList.add('copied'); l.textContent = 'Copied'; setTimeout(function () { btn.classList.remove('copied'); l.textContent = old; }, 1500); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, function () { fallbackCopy(text); ok(); }); } else { fallbackCopy(text); ok(); }
  }
  $('mc2-download').addEventListener('click', download);
  $('mc2-download-2').addEventListener('click', download);
  $('mc2-copy').addEventListener('click', function () { copyText(fileText(), $('mc2-copy')); });

  // ---------- private-detail check on every free-text field ----------
  function updateFlags(target) {
    if (!target || !target.classList || !target.classList.contains('mc2-t')) { return; }
    var bad = looksPrivate(target.value);
    target.classList.toggle('is-flag', bad);
    if (bad) { target.setAttribute('aria-invalid', 'true'); } else { target.removeAttribute('aria-invalid'); }
    var page = target.closest('.page'), line = page.querySelector('.mc2-flagline');
    var any = !!page.querySelector('.mc2-t.is-flag');
    if (any && !line) {
      line = document.createElement('p'); line.className = 'mc2-flagline saa-k-why bad'; line.setAttribute('aria-live', 'polite');
      line.textContent = FLAG_MSG; page.appendChild(line);
    } else if (!any && line) { line.parentNode.removeChild(line); }
  }
  document.addEventListener('input', function (e) { updateFlags(e.target); refreshGates(); });

  // ---------- gates ----------
  var gates = $$('.ga-gate');
  function noFlag(page) { return !page.querySelector('.mc2-t.is-flag'); }
  function gateOk(g) {
    var kind = g.getAttribute('data-gate'), page = g.closest('.page');
    if (kind === 'task') { return !!state.arena && words(val('mc2-task')) >= 3 && words(val('mc2-outcome')) >= 4 && (state.level === '1' || state.level === '2') && noFlag(page); }
    if (kind === 'plan') { return planOk(); }
    if (kind === 'order') { return planOk() && state.orderOk; }
    if (kind === 'run') { return state.steps.length >= MIN_STEPS && runDone() === state.steps.length; }
    if (kind === 'reflect') { return !!state.match && words(val('mc2-change')) >= 4 && noFlag(page); }
    return true;
  }
  function refreshGates() {
    gates.forEach(function (g) {
      var d = gateOk(g);
      if (d !== g.classList.contains('is-done')) {
        g.classList.toggle('is-done', d);
        if (d) { g.removeAttribute('data-saa-locked'); } else { g.setAttribute('data-saa-locked', ''); }
        if (d) { g.textContent = ''; try { g.dispatchEvent(new CustomEvent('saa:done', { bubbles: true })); } catch (e) {} }
      }
    });
  }
  document.addEventListener('click', function () { setTimeout(refreshGates, 0); });
  document.addEventListener('change', refreshGates);
  // runs before the kit's own Next lock (registered at the top of this file)
  window.__mc2Gate = function (e) {
    if (!(e.target.closest && e.target.closest('#deck-next'))) { return; }
    refreshGates();
    var g = gates.filter(function (x) { return !x.classList.contains('is-done') && x.offsetParent !== null; })[0];
    if (!g) { return; }
    e.preventDefault(); e.stopImmediatePropagation();
    var page = g.closest('.page');
    g.textContent = page.querySelector('.mc2-t.is-flag') ? FLAG_MSG : g.getAttribute('data-msg');
    g.classList.remove('ga-shake'); void g.offsetWidth; g.classList.add('ga-shake');
    var f = page.querySelector('.mc2-t.is-flag') || $$('input.mc2-t, textarea.mc2-t', page).filter(function (x) { return !x.value.trim(); })[0];
    if (f) { try { f.focus(); } catch (x) {} }
  };

  // typed work is lost on a refresh: ask first
  window.addEventListener('beforeunload', function (e) {
    if (window.__mc2Leaving) { return; }
    var typed = $$('input.mc2-t, textarea.mc2-t').some(function (t) { return t.value.trim(); }) || state.steps.some(function (s) { return s.action; });
    if (typed && !state.downloaded) { e.preventDefault(); e.returnValue = ''; }
  });

  showPage(0);
});

// start screen: the steps picture above the title (the overlay is built by the layer)
document.addEventListener('DOMContentLoaded', function () {
  setTimeout(function () {
    var mid = document.querySelector('#saa-start .saa-mid');
    if (!mid || mid.querySelector('.mc2-start-hero')) { return; }
    var img = document.createElement('img');
    img.className = 'ga5-start-hero mc2-start-hero';
    img.src = 'assets/hero-run-steps.svg';
    img.alt = 'One task split into steps, each checked before the next.';
    mid.insertBefore(img, mid.firstChild);
  }, 0);
});
