/**
 * Air Dominance - Interaction layer
 * Handles: sticky header, mobile nav, filters, scroll reveal, back-to-top
 */
(function () {
  'use strict';

  // ---------- Sticky header ----------
  const header = document.getElementById('site-header');
  const backToTop = document.getElementById('back-to-top');

  function handleScroll() {
    const scrolled = window.scrollY > 20;
    if (header) header.classList.toggle('scrolled', scrolled);
    if (backToTop) backToTop.classList.toggle('visible', window.scrollY > 600);
  }

  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  // ---------- Mobile nav ----------
  const navToggle = document.getElementById('nav-toggle');
  const navLinks = document.getElementById('nav-links');

  function closeNav() {
    if (!navToggle || !navLinks) return;
    navToggle.classList.remove('active');
    navLinks.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open menu');
  }

  function openNav() {
    if (!navToggle || !navLinks) return;
    navToggle.classList.add('active');
    navLinks.classList.add('open');
    navToggle.setAttribute('aria-expanded', 'true');
    navToggle.setAttribute('aria-label', 'Close menu');
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      const isOpen = navLinks.classList.contains('open');
      if (isOpen) closeNav();
      else openNav();
    });

    // Close menu when a nav link is clicked
    navLinks.querySelectorAll('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function () {
        closeNav();
      });
    });

    // Close on Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });

    // Reset nav state when resizing to desktop
    let resizeTimer;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        if (window.innerWidth > 860) {
          closeNav();
        }
      }, 100);
    });
  }

  // ---------- Back to top ----------
  if (backToTop) {
    backToTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ---------- Filters (jets & missiles) ----------
  function setupFilters() {
    const filterButtons = document.querySelectorAll('.filter-btn[data-target]');

    filterButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = btn.getAttribute('data-target');
        const filter = btn.getAttribute('data-filter');
        if (!target) return;

        // Update active state within the same group
        const group = btn.closest('.filter-group');
        if (group) {
          group.querySelectorAll('.filter-btn').forEach(function (b) {
            b.classList.toggle('active', b === btn);
          });
        }

        if (target === 'jets') {
          filterJets(filter);
        } else if (target === 'missiles') {
          filterMissiles(filter);
        }
      });
    });
  }

  function filterJets(filter) {
    const cards = document.querySelectorAll('.jet-card[data-country]');
    cards.forEach(function (card) {
      const country = card.getAttribute('data-country');
      const match = filter === 'all' || country === filter;
      card.classList.toggle('is-hidden', !match);
    });
  }

  function filterMissiles(filter) {
    const cards = document.querySelectorAll('.missile-card');
    cards.forEach(function (card) {
      const country = card.getAttribute('data-country');
      const type = card.getAttribute('data-type');
      let match = false;

      if (filter === 'all') {
        match = true;
      } else if (filter === 'usa' || filter === 'russia') {
        match = country === filter;
      } else if (filter === 'air-to-air' || filter === 'air-to-surface') {
        match = type === filter;
      }

      card.classList.toggle('is-hidden', !match);
    });
  }

  setupFilters();

  // ---------- Jet card navigation ----------
  function setupJetCardLinks() {
    const cards = document.querySelectorAll('.jet-card[data-href]');
    cards.forEach(function (card) {
      const href = card.getAttribute('data-href');
      if (!href) return;

      card.addEventListener('click', function (e) {
        // Let normal link clicks work (including middle-click/ctrl-click)
        if (e.target.closest('a, button')) return;
        window.location.href = href;
      });

      card.addEventListener('keydown', function (e) {
        if (e.target.closest('a, button')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          window.location.href = href;
        }
      });

      // Make the card keyboard-focusable without stealing focus from inner link
      if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'link');
      const nameEl = card.querySelector('.jet-name');
      if (nameEl) card.setAttribute('aria-label', 'Open ' + nameEl.textContent.trim() + ' profile');
    });
  }

  setupJetCardLinks();

  // ---------- Smooth in-page anchor fallback (for older browsers) ----------
  // Modern browsers handle this via CSS scroll-behavior, but we keep native behavior.
  // Also ensures header offset isn't an issue by relying on scroll-margin-top in CSS if needed.

  // ---------- Subtle reveal on scroll ----------
  // Adds a gentle fade-in for cards when they enter the viewport.
  function setupReveal() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const revealTargets = document.querySelectorAll('.jet-card, .missile-card, .compare-mini, .about-aside-card, .gallery-card');

    revealTargets.forEach(function (el) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(18px)';
      el.style.transition = 'opacity 0.55s ease, transform 0.55s ease, box-shadow 0.28s ease, border-color 0.28s ease';
    });

    // Stagger within grids for a nicer effect
    function applyStagger(selector) {
      const groups = document.querySelectorAll(selector);
      groups.forEach(function (group) {
        const items = Array.from(group.children).filter(function (child) {
          return child.matches('.jet-card, .missile-card');
        });
        items.forEach(function (item, index) {
          // Small stagger, capped so later items don't wait too long
          const delay = Math.min(index % 4, 3) * 70;
          item.style.transitionDelay = delay + 'ms';
        });
      });
    }

    applyStagger('.jets-grid');
    applyStagger('.missile-grid');

    if (!('IntersectionObserver' in window)) {
      // Fallback: just show everything
      revealTargets.forEach(function (el) {
        el.style.opacity = '1';
        el.style.transform = 'none';
      });
      return;
    }

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -40px 0px'
    });

    revealTargets.forEach(function (el) {
      observer.observe(el);
    });
  }

  // Run reveal after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupReveal);
  } else {
    // Defer slightly so initial layout settles
    requestAnimationFrame(setupReveal);
  }

})();
