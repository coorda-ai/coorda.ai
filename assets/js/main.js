(function () {
  'use strict';

  var SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwrDd0Ua5nAuRRivWb9dUv7tkqFpTK3PdrMC5ie_9aBxbN-LUSw1y0h6qgJCj8HyHX8Pw/exec';

  // --- Language Detection & Redirect ---
  // Only on English homepage, only if user hasn't manually chosen a language
  function readLang() {
    try { return window.localStorage.getItem('coorda-lang'); } catch (e) { return null; }
  }

  function saveLang(value) {
    try { window.localStorage.setItem('coorda-lang', value); } catch (e) { /* storage blocked: the choice is not remembered */ }
  }

  if (window.location.pathname === '/' && !readLang()) {
    var lang = navigator.language || navigator.userLanguage || '';
    if (lang.toLowerCase().startsWith('fr')) {
      window.location.replace('/fr/' + window.location.search);
      return;
    }
  }

  // --- Language Toggle ---
  var langOptions = document.querySelectorAll('.lang-option');
  langOptions.forEach(function (el) {
    el.addEventListener('click', function () {
      saveLang(el.getAttribute('data-lang'));
    });
  });

  // --- Smooth Scroll for CTA ---
  var ctaButtons = document.querySelectorAll('.cta-button');
  ctaButtons.forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var target = document.getElementById('signup-form');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  // --- Fixed call button on phones: shown once the hero form is out of view ---
  var sticky = document.querySelector('.home-sticky');
  var heroAsk = document.getElementById('hero-ask');
  var endForm = document.getElementById('signup-form');
  if (sticky && heroAsk && endForm && 'IntersectionObserver' in window) {
    var seen = { hero: true, end: false };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        seen[entry.target === heroAsk ? 'hero' : 'end'] = entry.isIntersecting;
      });
      sticky.hidden = seen.hero || seen.end;
    });
    io.observe(heroAsk);
    io.observe(endForm);
  }

  // --- Hero conversation: play the sequence when it comes on screen ---
  // Nothing is hidden until the browser has reported where the conversation is,
  // so it stays readable if that report never comes.
  var seq = document.querySelector('.home-phone-wrap');
  var motionOk = window.matchMedia && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (seq && motionOk && 'IntersectionObserver' in window) {
    var seqObserver = new IntersectionObserver(function (entries) {
      seq.classList.add('seq-armed');
      if (!entries[0].isIntersecting) return;
      seqObserver.disconnect();
      playSeq();
    }, { threshold: 0.35 });
    seqObserver.observe(seq);
  }

  // The sequence runs about 11 seconds: each message stays alone long enough to be read
  // (about 20 characters a second), and it can be played again.
  var seqTimer;
  var replay = document.querySelector('.home-replay');
  function playSeq() {
    clearTimeout(seqTimer);
    if (replay) replay.hidden = true;
    seq.classList.remove('seq-play', 'seq-done');
    void seq.offsetWidth;
    seq.classList.add('seq-armed', 'seq-play');
    seqTimer = setTimeout(function () {
      seq.classList.add('seq-done');
      if (replay) replay.hidden = false;
    }, 12800);
  }
  if (replay && seq && motionOk) replay.addEventListener('click', playSeq);

  // --- Phones: the hero button opens its one-field form in place ---
  var askLink = document.querySelector('.home-ask-link');
  if (askLink) {
    askLink.addEventListener('click', function (e) {
      var box = askLink.parentNode;
      var field = box.querySelector('input[name="email"]');
      if (!field) return;
      e.preventDefault();
      box.classList.add('is-open');
      field.focus();
    });
  }

  // --- Form Submission ---
  var preview = document.documentElement.hasAttribute('data-preview');
  var source = (new URLSearchParams(window.location.search).get('src') || '').slice(0, 40);

  document.querySelectorAll('.js-signup').forEach(function (form) {
    var wrap = form.parentNode;
    var submitBtn = form.querySelector('button[type="submit"]');
    var successMsg = wrap.querySelector('.form-success');
    var errorMsg = wrap.querySelector('.form-error');
    var defaultError = errorMsg.textContent;
    var originalText = submitBtn.textContent.trim();

    function value(name) {
      var el = form.querySelector('[name="' + name + '"]');
      return el ? el.value.trim() : '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var firstEmpty = null;
      form.querySelectorAll('input[required]').forEach(function (input) {
        var empty = !input.value.trim();
        input.classList.toggle('input-error', empty);
        input.setAttribute('aria-invalid', empty ? 'true' : 'false');
        if (empty && !firstEmpty) firstEmpty = input;
      });
      errorMsg.hidden = true;
      if (firstEmpty) {
        errorMsg.textContent = form.getAttribute('data-required-error') || defaultError;
        errorMsg.hidden = false;
        firstEmpty.focus();
        return;
      }

      var emailInput = form.querySelector('[name="email"]');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
        emailInput.classList.add('input-error');
        emailInput.setAttribute('aria-invalid', 'true');
        emailInput.focus();
        errorMsg.textContent = form.getAttribute('data-email-error');
        errorMsg.hidden = false;
        return;
      }

      function done() {
        form.reset();
        form.hidden = true;
        successMsg.hidden = false;
      }

      if (preview) {
        done();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = '...';

      fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: value('name'),
          email: value('email'),
          company: value('company'),
          source: source,
          page: window.location.pathname
        })
      })
        .then(done)
        .catch(function () {
          errorMsg.textContent = defaultError;
          errorMsg.hidden = false;
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        });
    });
  });
})();
