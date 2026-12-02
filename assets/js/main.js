/* ============================================================
   FYNDRA · Main interactions
   Custom cursor · page transitions · scroll reveals · counters
   carousel · tilt cards · forms · cookie modal · lightbox
   ============================================================ */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isFine = window.matchMedia('(pointer: fine)').matches;

  /* ============================================================
     1 · CUSTOM CURSOR (dot + trailing ring + hover labels)
     ============================================================ */
  (function initCursor() {
    if (!isFine) return;
    var dot = document.querySelector('.cursor-dot');
    var ring = document.querySelector('.cursor-ring');
    if (!dot || !ring) return;

    var x = -100, y = -100, rx = -100, ry = -100;
    var shown = false;

    document.addEventListener('mousemove', function (e) {
      x = e.clientX; y = e.clientY;
      if (!shown) {
        shown = true;
        rx = x; ry = y;
        document.body.classList.add('cursor-on');
      }
    }, { passive: true });

    document.addEventListener('mousedown', function () {
      document.body.classList.add('cursor-down');
    });
    document.addEventListener('mouseup', function () {
      document.body.classList.remove('cursor-down');
    });
    document.addEventListener('mouseleave', function () {
      document.body.classList.remove('cursor-on');
      shown = false;
    });
    document.addEventListener('mouseenter', function () {
      if (shown) document.body.classList.add('cursor-on');
    });

    function loop() {
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      dot.style.transform = 'translate(' + (x - 4) + 'px,' + (y - 4) + 'px)';
      ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px) translate(-50%,-50%)';
      requestAnimationFrame(loop);
    }
    loop();

    // hover states
    function bindHover(el) {
      el.addEventListener('mouseenter', function () {
        document.body.classList.add('cursor-hover');
        var label = el.getAttribute('data-cursor');
        var lbl = ring.querySelector('.cursor-label');
        if (lbl) lbl.textContent = label || '';
      });
      el.addEventListener('mouseleave', function () {
        document.body.classList.remove('cursor-hover');
        var lbl = ring.querySelector('.cursor-label');
        if (lbl) lbl.textContent = '';
      });
    }
    document.querySelectorAll('a, button, [data-cursor], .office-photo, input, textarea, select').forEach(bindHover);

    // magnetic pull for .magnetic elements
    document.querySelectorAll('.magnetic').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var b = el.getBoundingClientRect();
        var mx = e.clientX - b.left - b.width / 2;
        var my = e.clientY - b.top - b.height / 2;
        el.style.transform = 'translate(' + mx * 0.18 + 'px,' + my * 0.22 + 'px)';
      });
      el.addEventListener('mouseleave', function () {
        el.style.transform = 'translate(0,0)';
      });
    });
  })();

  /* ============================================================
     2 · PAGE TRANSITIONS (curtain wipe on navigation)
     ============================================================ */
  (function initTransitions() {
    var wrap = document.querySelector('.page-transition');
    if (!wrap) return;

    // enter animation on load
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) { // bfcache restore
        wrap.classList.remove('out');
        wrap.classList.add('in');
        setTimeout(function () { wrap.classList.remove('in'); }, 1100);
      }
    });
    document.addEventListener('DOMContentLoaded', function () {
      wrap.classList.add('in');
      setTimeout(function () { wrap.classList.remove('in'); }, 1100);
    });
    // if DOMContentLoaded already fired
    if (document.readyState !== 'loading') {
      wrap.classList.add('in');
      setTimeout(function () { wrap.classList.remove('in'); }, 1100);
    }

    function navigate(href) {
      wrap.classList.remove('in');
      wrap.classList.add('out');
      setTimeout(function () {
        window.location.href = href;
      }, reduced ? 30 : 680);
    }

    document.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      var href = a.getAttribute('href');
      if (!href) return;
      if (a.target === '_blank' || a.hasAttribute('download')) return;
      if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('http')) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(href);
    });
  })();

  /* ============================================================
     3 · SCROLL REVEALS (IntersectionObserver + stagger)
     ============================================================ */
  (function initReveal() {
    var items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduced) {
      items.forEach(function (el) { el.classList.add('visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var el = en.target;
          var delay = el.getAttribute('data-reveal-delay') || 0;
          el.style.setProperty('--reveal-delay', delay + 'ms');
          el.classList.add('visible');
          io.unobserve(el);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* ============================================================
     4 · COUNTERS (animate numbers once visible)
     ============================================================ */
  (function initCounters() {
    var nums = document.querySelectorAll('[data-count]');
    if (!nums.length) return;

    function animate(el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var suffix = el.getAttribute('data-suffix') || '';
      var dur = 1900;
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / dur);
        var eased = 1 - Math.pow(1 - p, 4); // easeOutQuart
        var val = target * eased;
        el.textContent = val.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals
        });
        if (p < 1) requestAnimationFrame(step);
        else {
          el.textContent = target.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
          }) + suffix;
        }
      }
      requestAnimationFrame(step);
    }

    if (!('IntersectionObserver' in window)) {
      nums.forEach(animate);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          animate(en.target);
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.4 });
    nums.forEach(function (el) { io.observe(el); });
  })();

  /* ============================================================
     5 · HEADER (scroll state + progress bar + active link)
     ============================================================ */
  (function initHeader() {
    var header = document.querySelector('.site-header');
    var progress = document.querySelector('.scroll-progress');

    function onScroll() {
      var y = window.scrollY;
      if (header) header.classList.toggle('scrolled', y > 30);
      if (progress) {
        var doc = document.documentElement;
        var max = doc.scrollHeight - window.innerHeight;
        progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  })();

  /* ============================================================
     6 · MOBILE NAV
     ============================================================ */
  (function initMobileNav() {
    var burger = document.querySelector('.burger');
    var nav = document.querySelector('.mobile-nav');
    var backdrop = document.querySelector('.mobile-backdrop');
    if (!burger || !nav) return;

    function close() {
      burger.classList.remove('open');
      nav.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
      document.body.style.overflow = '';
    }
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.classList.toggle('open', open);
      if (backdrop) backdrop.classList.toggle('open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    });
    if (backdrop) backdrop.addEventListener('click', close);
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', close);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 760) close();
    });
  })();

  /* ============================================================
     7 · LANGUAGE DROPDOWN
     ============================================================ */
  (function initLang() {
    var wrap = document.querySelector('.lang-select');
    if (!wrap) return;
    var btn = wrap.querySelector('.lang-btn');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      wrap.classList.toggle('open');
    });
    document.addEventListener('click', function () {
      wrap.classList.remove('open');
    });
    wrap.querySelectorAll('.lang-menu button').forEach(function (b) {
      b.addEventListener('click', function () {
        wrap.querySelectorAll('.lang-menu button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        btn.querySelector('.lang-cur').textContent = b.getAttribute('data-lang');
        wrap.classList.remove('open');
      });
    });
  })();

  /* ============================================================
     8 · TESTIMONIAL CAROUSEL
     ============================================================ */
  (function initCarousel() {
    var track = document.querySelector('.carousel-track');
    if (!track) return;
    var prev = document.querySelector('.carousel-btn.prev');
    var next = document.querySelector('.carousel-btn.next');
    var cards = track.querySelectorAll('.testimonial-card');
    var index = 0;

    function perView() {
      if (window.innerWidth <= 760) return 1;
      if (window.innerWidth <= 1080) return 2;
      return 3;
    }
    function maxIndex() {
      return Math.max(0, cards.length - perView());
    }
    function update() {
      if (index > maxIndex()) index = maxIndex();
      var card = cards[0];
      if (!card) return;
      var gap = 22;
      var step = card.getBoundingClientRect().width + gap;
      track.style.transform = 'translateX(' + (-index * step) + 'px)';
      if (prev) prev.disabled = index <= 0;
      if (next) next.disabled = index >= maxIndex();
    }
    if (prev) prev.addEventListener('click', function () { index = Math.max(0, index - 1); update(); });
    if (next) next.addEventListener('click', function () { index = Math.min(maxIndex(), index + 1); update(); });

    // drag / swipe
    var startX = 0, dragging = false;
    track.addEventListener('pointerdown', function (e) {
      dragging = true;
      startX = e.clientX;
      track.style.transition = 'none';
    });
    window.addEventListener('pointerup', function (e) {
      if (!dragging) return;
      dragging = false;
      track.style.transition = '';
      var dx = e.clientX - startX;
      if (dx > 60) index = Math.max(0, index - 1);
      else if (dx < -60) index = Math.min(maxIndex(), index + 1);
      update();
    });

    // autoplay (gentle)
    if (!reduced) {
      setInterval(function () {
        if (document.hidden) return;
        index = index >= maxIndex() ? 0 : index + 1;
        update();
      }, 6500);
    }

    window.addEventListener('resize', update);
    update();
  })();

  /* ============================================================
     9 · TILT CARDS (subtle 3D hover)
     ============================================================ */
  (function initTilt() {
    if (!isFine || reduced) return;
    document.querySelectorAll('.tilt').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var b = el.getBoundingClientRect();
        var px = (e.clientX - b.left) / b.width - 0.5;
        var py = (e.clientY - b.top) / b.height - 0.5;
        el.style.transform =
          'perspective(900px) rotateX(' + (-py * 7) + 'deg) rotateY(' + (px * 9) + 'deg) translateY(-6px)';
      });
      el.addEventListener('mouseleave', function () {
        el.style.transform = 'perspective(900px) rotateX(0) rotateY(0) translateY(0)';
      });
    });
  })();

  /* ============================================================
     10 · SERVICE ACCORDION (services page extras)
     ============================================================ */
  (function initAccordion() {
    document.querySelectorAll('.accordion .acc-head').forEach(function (head) {
      head.addEventListener('click', function () {
        var item = head.parentElement;
        var wasOpen = item.classList.contains('open');
        var group = item.closest('.accordion');
        if (group) {
          group.querySelectorAll('.acc-item.open').forEach(function (o) {
            o.classList.remove('open');
            var body = o.querySelector('.acc-body');
            if (body) body.style.maxHeight = '0px';
          });
        }
        if (!wasOpen) {
          item.classList.add('open');
          var body = item.querySelector('.acc-body');
          if (body) body.style.maxHeight = body.scrollHeight + 'px';
        }
      });
    });
  })();

  /* ============================================================
     11 · CONTACT FORM (client-side validation + success state)
     ============================================================ */
  (function initForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var success = document.getElementById('form-success');

    function validateGroup(g) {
      var field = g.querySelector('input, textarea, select');
      if (!field) return true;
      var val = (field.value || '').trim();
      var ok = field.hasAttribute('required') ? val.length > 0 : true;
      if (ok && field.type === 'email' && val) {
        ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
      }
      g.classList.toggle('error', !ok);
      return ok;
    }

    form.querySelectorAll('input, textarea, select').forEach(function (field) {
      field.addEventListener('blur', function () {
        validateGroup(field.closest('.form-group'));
      });
      field.addEventListener('input', function () {
        var g = field.closest('.form-group');
        if (g.classList.contains('error')) validateGroup(g);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var valid = true;
      form.querySelectorAll('.form-group').forEach(function (g) {
        if (!validateGroup(g)) valid = false;
      });
      if (!valid) return;

      var btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Sending…';
      }
      setTimeout(function () {
        form.style.display = 'none';
        if (success) {
          success.classList.add('show');
          success.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 700);
    });
  })();

  /* ============================================================
     12 · COOKIE MODAL
     ============================================================ */
  (function initCookies() {
    var modal = document.querySelector('.cookie-modal');
    if (!modal) return;
    var KEY = 'fyndra_cookie_choice';
    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) { /* private mode */ }

    if (!stored) {
      setTimeout(function () { modal.classList.add('show'); }, 1600);
    }
    function close(choice) {
      try { localStorage.setItem(KEY, choice); } catch (e) { /* ignore */ }
      modal.classList.remove('show');
    }
    modal.querySelectorAll('[data-cookie]').forEach(function (b) {
      b.addEventListener('click', function () {
        close(b.getAttribute('data-cookie'));
      });
    });
    // reopen from footer link
    document.querySelectorAll('[data-open-cookie]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        modal.classList.add('show');
      });
    });
  })();

  /* ============================================================
     13 · OFFICE PHOTO LIGHTBOX
     ============================================================ */
  (function initLightbox() {
    var box = document.querySelector('.lightbox');
    if (!box) return;
    var img = box.querySelector('img');
    document.querySelectorAll('.office-photo').forEach(function (ph) {
      ph.addEventListener('click', function () {
        var src = ph.querySelector('img');
        if (img && src) {
          img.src = src.src;
          img.alt = src.alt || '';
          box.classList.add('open');
          document.body.style.overflow = 'hidden';
        }
      });
    });
    function close() {
      box.classList.remove('open');
      document.body.style.overflow = '';
    }
    box.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
  })();

  /* ============================================================
     14 · SMOOTH ANCHOR SCROLL
     ============================================================ */
  (function initAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (!id || id === '#') return;
        var el = document.querySelector(id);
        if (!el) return;
        e.preventDefault();
        var top = el.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
      });
    });
  })();

  /* ============================================================
     15 · FOOTER YEAR
     ============================================================ */
  (function initYear() {
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  })();

})();
