/* =====================================================================
   study.js  ·  shared study tools
   ---------------------------------------------------------------------
   Three reusable tools. Each page keeps its own questions in a <script>
   at the bottom and calls one of these:

     Study.flashcards(element, cards, saveKey)
        cards: [{ q: "front", a: "back (HTML ok)" }]

     Study.quiz(element, questions)
        multiple choice / true-false / fill in the blank with options:
          { q, options: [...], answer: <index>, hint, explain }
        fill in the blank (typed answer):
          { q, accept: ["answer", "other spelling"], hint, explain }

     Study.problems(element, problems)
        { q, hints: [...], answer, explain }   (HTML ok)
   ===================================================================== */
(function () {
  'use strict';

  /* ----- small helpers ----- */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function btn(label, cls) {
    var b = el('button', 'study-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    return b;
  }

  // keep keyboard focus off the face of the card you can't see
  function setFlipped(card, front, back, flipped) {
    card.classList.toggle('flipped', flipped);
    front.inert = flipped;
    back.inert = !flipped;
    front.setAttribute('aria-hidden', flipped ? 'true' : 'false');
    back.setAttribute('aria-hidden', flipped ? 'false' : 'true');
  }

  // browser storage can be blocked (private windows, etc.): never let that break the page
  var storage = (function () {
    try {
      var k = '__study_test__';
      window.localStorage.setItem(k, k);
      window.localStorage.removeItem(k);
      return window.localStorage;
    } catch (e) { return null; }
  })();

  function load(key, fallback) {
    if (!storage || !key) return fallback;
    try {
      var v = storage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }

  function save(key, value) {
    if (!storage || !key) return;
    try { storage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  function normalize(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9%$.]+/g, ' ').trim().replace(/^(the|a|an) /, '');
  }

  /* =================================================================
     FLASHCARDS
     ================================================================= */
  function flashcards(root, cards, saveKey) {
    var missed = load(saveKey, []).filter(function (i) { return i >= 0 && i < cards.length; });
    var mode = 'all';
    var pos = 0;

    var modeBanner = el('div', 'fc-mode', 'Practicing missed cards');
    modeBanner.hidden = true;

    var deck = el('div', 'fc-deck');
    var card = el('button', 'flip-card fc-card');
    card.type = 'button';
    var inner = el('span', 'flip-inner');
    var front = el('span', 'flip-face flip-front');
    var back = el('span', 'flip-face flip-back');
    var frontText = el('span', 'card-text');
    var backText = el('span', 'card-text');
    front.appendChild(el('span', 'card-side', 'Question'));
    front.appendChild(frontText);
    front.appendChild(el('span', 'card-tap', 'Click the card to see the answer'));
    back.appendChild(el('span', 'card-side', 'Answer'));
    back.appendChild(backText);
    back.appendChild(el('span', 'card-tap', 'Click the card to see the question'));
    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);

    var markRow = el('div', 'study-row');
    var gotBtn = btn('&#10003; Got it', 'fc-got');
    var learnBtn = btn('Still learning', 'fc-learning');
    markRow.appendChild(gotBtn);
    markRow.appendChild(learnBtn);

    var controls = el('div', 'study-controls');
    var prevBtn = btn('&larr; Back');
    var counter = el('span', 'study-counter');
    counter.setAttribute('aria-live', 'polite');
    var nextBtn = btn('Next &rarr;');
    controls.appendChild(prevBtn);
    controls.appendChild(counter);
    controls.appendChild(nextBtn);

    deck.appendChild(card);
    deck.appendChild(markRow);
    deck.appendChild(controls);

    var empty = el('div', 'fc-empty',
      '<strong>No missed cards &mdash; nice work!</strong>' +
      'Mark a card &ldquo;Still learning&rdquo; to practice it here.');
    empty.hidden = true;

    var bottomRow = el('div', 'study-row');
    var practiceBtn = btn('Practice missed cards');
    var allBtn = btn('&larr; Back to all cards');
    allBtn.hidden = true;
    var resetBtn = btn('Reset progress', 'quiet');
    bottomRow.appendChild(practiceBtn);
    bottomRow.appendChild(allBtn);
    bottomRow.appendChild(resetBtn);

    var status = el('div', 'study-status');
    status.setAttribute('aria-live', 'polite');

    [modeBanner, deck, empty, bottomRow, status].forEach(function (n) { root.appendChild(n); });
    if (!storage) {
      root.appendChild(el('div', 'study-status',
        'Your progress can&rsquo;t be saved in this browser, so it resets when you leave the page.'));
    }

    function list() {
      if (mode === 'all') return cards.map(function (_, i) { return i; });
      return missed.slice().sort(function (a, b) { return a - b; });
    }

    function render() {
      var ids = list();
      if (pos > ids.length - 1) pos = Math.max(0, ids.length - 1);
      modeBanner.hidden = mode !== 'missed';
      practiceBtn.hidden = mode === 'missed';
      allBtn.hidden = mode !== 'missed';
      practiceBtn.textContent = 'Practice missed cards (' + missed.length + ')';

      if (ids.length === 0) {
        deck.hidden = true;
        empty.hidden = false;
        return;
      }
      deck.hidden = false;
      empty.hidden = true;

      var c = cards[ids[pos]];
      frontText.innerHTML = c.q;
      backText.innerHTML = c.a;
      setFlipped(card, front, back, false);
      counter.textContent = 'Card ' + (pos + 1) + ' of ' + ids.length;
      prevBtn.disabled = pos === 0;
      nextBtn.disabled = pos === ids.length - 1;
    }

    function mark(isMissed) {
      var id = list()[pos];
      var at = missed.indexOf(id);
      if (isMissed && at === -1) missed.push(id);
      if (!isMissed && at !== -1) missed.splice(at, 1);
      save(saveKey, missed);
      status.textContent = isMissed ? 'Added to your missed cards.' : 'Nice! Marked as got it.';
      // in "missed" mode a card you got drops out of the list, so stay put
      if (mode === 'all' || isMissed) {
        if (pos < list().length - 1) pos++;
      }
      render();
    }

    card.addEventListener('click', function () {
      setFlipped(card, front, back, !card.classList.contains('flipped'));
    });
    gotBtn.addEventListener('click', function () { mark(false); });
    learnBtn.addEventListener('click', function () { mark(true); });
    prevBtn.addEventListener('click', function () { if (pos > 0) { pos--; status.textContent = ''; render(); } });
    nextBtn.addEventListener('click', function () { pos++; status.textContent = ''; render(); });
    practiceBtn.addEventListener('click', function () { mode = 'missed'; pos = 0; status.textContent = ''; render(); });
    allBtn.addEventListener('click', function () { mode = 'all'; pos = 0; status.textContent = ''; render(); });
    resetBtn.addEventListener('click', function () {
      missed = [];
      save(saveKey, missed);
      mode = 'all';
      pos = 0;
      render();
      status.textContent = 'Progress reset. Starting from card 1.';
    });

    render();
  }

  /* =================================================================
     QUIZ  (multiple choice, true/false, fill in the blank)
     ================================================================= */
  function quiz(root, questions) {
    var LETTERS = 'ABCDEFGH';
    var state, pos;

    function fresh() {
      pos = 0;
      state = questions.map(function () {
        return { tried: [], correct: false, firstTry: null, hint: false, flipped: false, typed: '' };
      });
    }
    fresh();

    var top = el('div', 'q-top');
    var count = el('span');
    var score = el('span');
    top.appendChild(count);
    top.appendChild(score);

    var card = el('div', 'flip-card q-card');
    var inner = el('div', 'flip-inner');
    var front = el('div', 'flip-face flip-front');
    var back = el('div', 'flip-face flip-back');
    var qText = el('div', 'q-text');
    var options = el('div', 'q-options');
    var inputRow = el('form', 'q-input-row');
    var input = el('input', 'q-input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Your answer');
    var checkBtn = btn('Check');
    checkBtn.type = 'submit';
    inputRow.appendChild(input);
    inputRow.appendChild(checkBtn);
    var feedback = el('div', 'q-feedback');
    feedback.setAttribute('aria-live', 'polite');
    var hintBox = el('div', 'q-hint');
    front.appendChild(qText);
    front.appendChild(options);
    front.appendChild(inputRow);
    front.appendChild(feedback);
    front.appendChild(hintBox);

    var answerText = el('div', 'q-answer');
    var explainText = el('div', 'q-explain');
    var backActions = el('div', 'back-actions');
    var unflipBtn = btn('&#8634; Back to question', 'small');
    backActions.appendChild(unflipBtn);
    back.appendChild(el('span', 'card-side', 'Answer'));
    back.appendChild(answerText);
    back.appendChild(explainText);
    back.appendChild(backActions);
    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);

    var tools = el('div', 'study-row');
    var hintBtn = btn('&#128161; Hint');
    var answerBtn = btn('Answer');
    tools.appendChild(hintBtn);
    tools.appendChild(answerBtn);

    var controls = el('div', 'study-controls');
    var prevBtn = btn('&larr; Back');
    var resetBtn = btn('Reset', 'quiet');
    var nextBtn = btn('Next &rarr;');
    controls.appendChild(prevBtn);
    controls.appendChild(resetBtn);
    controls.appendChild(nextBtn);

    var done = el('div', 'q-done');
    done.setAttribute('aria-live', 'polite');

    [top, card, tools, controls, done].forEach(function (n) { root.appendChild(n); });

    function correctText(q) {
      if (q.accept) return q.accept[0];
      var letter = q.options.length > 2 ? LETTERS[q.answer] + '. ' : '';
      return letter + q.options[q.answer];
    }

    function render() {
      var q = questions[pos];
      var s = state[pos];
      count.textContent = 'Question ' + (pos + 1) + ' of ' + questions.length;
      var answered = state.filter(function (x) { return x.firstTry !== null; }).length;
      var right = state.filter(function (x) { return x.firstTry === true; }).length;
      score.textContent = 'Score: ' + right + ' / ' + answered;

      qText.innerHTML = q.q;
      options.innerHTML = '';
      if (q.options) {
        inputRow.hidden = true;
        q.options.forEach(function (opt, i) {
          var b = el('button', 'q-option');
          b.type = 'button';
          var showLetter = q.options.length > 2;
          b.innerHTML = (showLetter ? '<span class="q-letter">' + LETTERS[i] + '.</span>' : '') +
                        '<span>' + opt + '</span>';
          if (s.tried.indexOf(i) !== -1) {
            b.classList.add(i === q.answer ? 'correct' : 'wrong');
            b.disabled = true;
          }
          if (s.correct) b.disabled = true;
          b.addEventListener('click', function () { choose(i); });
          options.appendChild(b);
        });
      } else {
        inputRow.hidden = false;
        input.value = s.typed;
        input.disabled = s.correct;
        checkBtn.disabled = s.correct;
      }

      if (s.correct) {
        feedback.className = 'q-feedback good';
        feedback.textContent = s.firstTry ? 'Correct!' : 'Correct (on a retry).';
      } else if (s.tried.length) {
        feedback.className = 'q-feedback bad';
        feedback.textContent = 'Not quite. Try again, use a hint, or press Answer.';
      } else {
        feedback.className = 'q-feedback';
        feedback.textContent = '';
      }

      hintBox.innerHTML = '<strong>Hint:</strong> ' + q.hint;
      hintBox.hidden = !s.hint;
      hintBtn.disabled = s.hint;

      answerText.innerHTML = correctText(q);
      explainText.innerHTML = q.explain || '';
      setFlipped(card, front, back, s.flipped);
      answerBtn.innerHTML = s.flipped ? 'Show question' : 'Answer';

      prevBtn.disabled = pos === 0;
      nextBtn.disabled = pos === questions.length - 1;

      if (answered === questions.length) {
        done.hidden = false;
        done.textContent = 'Finished! You got ' + right + ' of ' + questions.length +
          ' right on the first try. Press Reset to take it again.';
      } else {
        done.hidden = true;
      }
    }

    function record(isRight, key) {
      var s = state[pos];
      if (s.firstTry === null) s.firstTry = isRight;
      if (isRight) s.correct = true;
      else if (key != null && s.tried.indexOf(key) === -1) s.tried.push(key);
    }

    function choose(i) {
      var q = questions[pos];
      var s = state[pos];
      if (s.correct) return;
      if (s.tried.indexOf(i) === -1) s.tried.push(i);
      record(i === q.answer, i);
      render();
    }

    inputRow.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = questions[pos];
      var s = state[pos];
      var guess = normalize(input.value);
      if (!guess || s.correct) return;
      s.typed = input.value;
      var ok = q.accept.some(function (a) { return normalize(a) === guess; });
      if (!ok) s.tried.push(guess);
      record(ok, null);
      render();
      if (!ok) input.focus();
    });

    hintBtn.addEventListener('click', function () { state[pos].hint = true; render(); });
    answerBtn.addEventListener('click', function () {
      var s = state[pos];
      s.flipped = !s.flipped;
      // looking at the answer before trying counts as a miss for scoring
      if (s.flipped && s.firstTry === null) s.firstTry = false;
      render();
    });
    unflipBtn.addEventListener('click', function () { state[pos].flipped = false; render(); answerBtn.focus(); });
    prevBtn.addEventListener('click', function () { if (pos > 0) { pos--; render(); } });
    nextBtn.addEventListener('click', function () { if (pos < questions.length - 1) { pos++; render(); } });
    resetBtn.addEventListener('click', function () { fresh(); render(); });

    render();
  }

  /* =================================================================
     WORD PROBLEMS
     ================================================================= */
  function problems(root, list) {
    var pos, state;

    function fresh() {
      pos = 0;
      state = list.map(function () { return { hints: 0, flipped: false, explain: false }; });
    }
    fresh();

    var top = el('div', 'q-top');
    var count = el('span');
    top.appendChild(count);

    var card = el('div', 'flip-card p-card');
    var inner = el('div', 'flip-inner');
    var front = el('div', 'flip-face flip-front');
    var back = el('div', 'flip-face flip-back');
    var qText = el('div', 'card-text');
    var hintsBox = el('div', 'p-hints');
    front.appendChild(el('span', 'card-side', 'Problem'));
    front.appendChild(qText);
    front.appendChild(hintsBox);

    var answerText = el('div', 'card-text');
    var explainBox = el('div', 'p-explain');
    var backActions = el('div', 'back-actions');
    var unflipBtn = btn('&#8634; Back to problem', 'small');
    backActions.appendChild(unflipBtn);
    back.appendChild(el('span', 'card-side', 'Answer'));
    back.appendChild(answerText);
    back.appendChild(explainBox);
    back.appendChild(backActions);
    inner.appendChild(front);
    inner.appendChild(back);
    card.appendChild(inner);

    var tools = el('div', 'study-row');
    var hintBtn = btn('&#128161; Hint');
    var answerBtn = btn('Reveal answer');
    var explainBtn = btn('Answer explanation');
    tools.appendChild(hintBtn);
    tools.appendChild(answerBtn);
    tools.appendChild(explainBtn);

    var controls = el('div', 'study-controls');
    var prevBtn = btn('&larr; Back');
    var resetBtn = btn('Reset', 'quiet');
    var nextBtn = btn('Next problem &rarr;');
    controls.appendChild(prevBtn);
    controls.appendChild(resetBtn);
    controls.appendChild(nextBtn);

    [top, card, tools, controls].forEach(function (n) { root.appendChild(n); });

    function render() {
      var p = list[pos];
      var s = state[pos];
      count.textContent = 'Problem ' + (pos + 1) + ' of ' + list.length;
      qText.innerHTML = p.q;

      if (s.hints > 0) {
        hintsBox.hidden = false;
        hintsBox.innerHTML = '<strong>Hints</strong><ol>' +
          p.hints.slice(0, s.hints).map(function (h) { return '<li>' + h + '</li>'; }).join('') + '</ol>';
      } else {
        hintsBox.hidden = true;
      }
      var left = p.hints.length - s.hints;
      hintBtn.disabled = left === 0;
      hintBtn.innerHTML = '&#128161; Hint' + (p.hints.length > 1 ? ' (' + Math.min(s.hints + 1, p.hints.length) + ' of ' + p.hints.length + ')' : '');

      answerText.innerHTML = p.answer;
      explainBox.innerHTML = '<h3>Explanation</h3>' + p.explain;
      explainBox.hidden = !s.explain;
      setFlipped(card, front, back, s.flipped);
      answerBtn.textContent = s.flipped ? 'Show problem' : 'Reveal answer';
      explainBtn.textContent = s.explain ? 'Hide explanation' : 'Answer explanation';

      prevBtn.disabled = pos === 0;
      nextBtn.disabled = pos === list.length - 1;
    }

    hintBtn.addEventListener('click', function () {
      var s = state[pos];
      if (s.hints < list[pos].hints.length) s.hints++;
      render();
    });
    answerBtn.addEventListener('click', function () { state[pos].flipped = !state[pos].flipped; render(); });
    explainBtn.addEventListener('click', function () {
      var s = state[pos];
      s.explain = !s.explain;
      if (s.explain) s.flipped = true; // the explanation lives on the back of the card
      render();
    });
    unflipBtn.addEventListener('click', function () { state[pos].flipped = false; render(); answerBtn.focus(); });
    prevBtn.addEventListener('click', function () { if (pos > 0) { pos--; render(); } });
    nextBtn.addEventListener('click', function () { if (pos < list.length - 1) { pos++; render(); } });
    resetBtn.addEventListener('click', function () { fresh(); render(); });

    render();
  }

  window.Study = { flashcards: flashcards, quiz: quiz, problems: problems };
})();
