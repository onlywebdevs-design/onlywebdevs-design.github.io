/**
 * NexVault – GSAP Animation Module
 * Scoped, performance-minded, with requestAnimationFrame-aware cleanup.
 */
(function() {
  'use strict';

  if (typeof gsap === 'undefined') return;

  // ── Scroll trigger registration ─────────────────────────
  if (typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
  }

  // ── Global defaults ─────────────────────────────────────
  gsap.defaults({ ease: 'power3.out', duration: 0.6 });

  // ── Hero page animations ────────────────────────────────
  function initHero() {
    const badge = document.getElementById('heroBadge');
    const title = document.getElementById('heroTitle');
    const sub = document.getElementById('heroSub');
    const cta = document.getElementById('heroCta');
    const ticker = document.getElementById('tickerWrap');

    if (!title) return;

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (badge)  tl.from(badge,  { y: -30, opacity: 0, duration: 0.5 });
    if (title)  tl.from(title,  { y: 40, opacity: 0, duration: 0.8 }, '-=0.2');
    if (sub)    tl.from(sub,    { y: 30, opacity: 0, duration: 0.6 }, '-=0.4');
    if (cta)    tl.from(cta,    { y: 20, opacity: 0, duration: 0.5 }, '-=0.3');
    if (ticker) tl.from(ticker, { y: 20, opacity: 0, duration: 0.5 }, '-=0.2');
  }

  // ── Feature card scroll animations ─────────────────────
  function initFeatureCards() {
    const cards = document.querySelectorAll('.nv-feature-card');
    if (!cards.length || typeof ScrollTrigger === 'undefined') return;

    cards.forEach((card, i) => {
      gsap.from(card, {
        scrollTrigger: {
          trigger: card,
          start: 'top 85%',
          once: true,
        },
        y: 40,
        opacity: 0,
        duration: 0.6,
        delay: i * 0.08,
      });
    });
  }

  // ── Stat cards stagger ──────────────────────────────────
  function initStatCards() {
    const cards = document.querySelectorAll('.nv-stat-card');
    if (!cards.length) return;

    gsap.from(cards, {
      y: 30,
      opacity: 0,
      stagger: 0.08,
      duration: 0.5,
      ease: 'power2.out',
    });
  }

  // ── Sidebar entrance ────────────────────────────────────
  function initSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    gsap.from(sidebar, { x: -20, opacity: 0, duration: 0.5 });
  }

  // ── Page header ─────────────────────────────────────────
  function initPageHeader() {
    const header = document.querySelector('.nv-page-header');
    if (!header) return;
    gsap.from(header, { y: -20, opacity: 0, duration: 0.4 });
  }

  // ── Auth form entrance ──────────────────────────────────
  function initAuthForm() {
    const form = document.querySelector('.nv-auth-form-wrap');
    if (!form) return;
    gsap.from(form, { y: 30, opacity: 0, duration: 0.6 });

    const left = document.querySelector('.nv-auth-left-inner');
    if (left) gsap.from(left, { x: -30, opacity: 0, duration: 0.7, ease: 'power2.out' });
  }

  // ── Glass card entrance ─────────────────────────────────
  function initGlassCards() {
    const cards = document.querySelectorAll('.glass-card:not(.nv-stat-card):not(.nv-feature-card)');
    if (!cards.length || typeof ScrollTrigger === 'undefined') return;

    cards.forEach(card => {
      gsap.from(card, {
        scrollTrigger: { trigger: card, start: 'top 90%', once: true },
        y: 25,
        opacity: 0,
        duration: 0.5,
      });
    });
  }

  // ── P&L number counter ──────────────────────────────────
  function initPnlCounters() {
    document.querySelectorAll('.nv-stat-value').forEach(el => {
      const text = el.textContent.replace(/[^0-9.-]/g, '');
      const num = parseFloat(text);
      if (isNaN(num) || num === 0) return;

      const prefix = el.textContent.includes('$') ? '$' : '';
      const suffix = el.textContent.includes('%') ? '%' : '';
      const obj = { val: 0 };

      gsap.to(obj, {
        val: num,
        duration: 1,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = prefix + obj.val.toLocaleString('en-US', { maximumFractionDigits: 2 }) + suffix;
        },
      });
    });
  }

  // ── Flash message auto-dismiss ───────────────────────────
  function initFlashMessages() {
    const container = document.getElementById('flashMessages');
    if (!container) return;

    gsap.from(container.children, { y: -20, opacity: 0, stagger: 0.1, duration: 0.4 });

    setTimeout(() => {
      if (container) gsap.to(container, { opacity: 0, y: -10, duration: 0.4, onComplete: () => container.remove() });
    }, 5000);
  }

  // ── Trading P&L flash ────────────────────────────────────
  window.flashPnl = function(element, value) {
    const color = value >= 0 ? '#00E676' : '#f87171';
    gsap.fromTo(element,
      { backgroundColor: color + '33' },
      { backgroundColor: 'transparent', duration: 0.8 }
    );
  };

  // ── Order form submit animation ─────────────────────────
  function initOrderForm() {
    const btn = document.getElementById('placeOrderBtn');
    if (!btn) return;
    btn.addEventListener('click', function() {
      gsap.to(btn, { scale: 0.96, duration: 0.1, yoyo: true, repeat: 1 });
    });
  }

  // ── Run all on DOM ready ─────────────────────────────────
  function init() {
    initHero();
    initFeatureCards();
    initStatCards();
    initSidebar();
    initPageHeader();
    initAuthForm();
    initGlassCards();
    initFlashMessages();
    initOrderForm();
    // Delay counter animation slightly so DOM is painted
    requestAnimationFrame(() => initPnlCounters());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ── Cleanup on navigation ────────────────────────────────
  window.addEventListener('beforeunload', () => {
    if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.killAll();
    gsap.killTweensOf('*');
  });
})();
