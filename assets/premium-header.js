/* ==========================================================================
   Premium Announcement Bar & Navigation Bar Interactions
   ========================================================================== */

(function () {
  'use strict';

  class PremiumAnnouncementBar extends HTMLElement {
    constructor() {
      super();
      this.slides = [];
      this.currentIndex = 0;
      this.timer = null;
      this.isPaused = false;
    }

    connectedCallback() {
      this.sectionId = this.dataset.sectionId || 'announcement';
      this.autoplay = this.dataset.autoplay === 'true';
      this.intervalMs = Math.max(2000, parseInt(this.dataset.interval, 10) || 5000);
      this.designMode = this.dataset.designMode === 'true';
      this.storageKey = `premium-announcement-dismissed-${this.sectionId}`;

      this.slides = Array.from(this.querySelectorAll('[data-announcement-slide]'));
      this.prevBtn = this.querySelector('[data-announcement-prev]');
      this.nextBtn = this.querySelector('[data-announcement-next]');
      this.closeBtn = this.querySelector('[data-announcement-close]');

      if (!this.designMode && this.isDismissedInSession()) {
        this.classList.add('is-dismissed');
        this.setAttribute('aria-hidden', 'true');
        return;
      }

      this.bindEvents();

      if (this.slides.length > 1 && this.autoplay && !this.prefersReducedMotion()) {
        this.startAutoplay();
      }
    }

    disconnectedCallback() {
      this.stopAutoplay();
      if (this.onBlockSelect) {
        document.removeEventListener('shopify:block:select', this.onBlockSelect);
      }
      if (this.onBlockDeselect) {
        document.removeEventListener('shopify:block:deselect', this.onBlockDeselect);
      }
    }

    prefersReducedMotion() {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    isDismissedInSession() {
      try {
        return window.sessionStorage.getItem(this.storageKey) === '1';
      } catch (e) {
        return false;
      }
    }

    saveDismissedInSession() {
      try {
        window.sessionStorage.setItem(this.storageKey, '1');
      } catch (e) {
        // Ignore storage errors in sandboxed contexts
      }
    }

    bindEvents() {
      if (this.prevBtn) {
        this.prevBtn.addEventListener('click', () => {
          this.goTo(this.currentIndex - 1);
          this.restartAutoplay();
        });
      }

      if (this.nextBtn) {
        this.nextBtn.addEventListener('click', () => {
          this.goTo(this.currentIndex + 1);
          this.restartAutoplay();
        });
      }

      if (this.closeBtn) {
        this.closeBtn.addEventListener('click', () => this.dismiss());
      }

      this.addEventListener('keydown', (event) => {
        if (this.slides.length <= 1) return;
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          this.goTo(this.currentIndex - 1);
          this.restartAutoplay();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          this.goTo(this.currentIndex + 1);
          this.restartAutoplay();
        }
      });

      this.addEventListener('mouseenter', () => {
        this.isPaused = true;
        this.stopAutoplay();
      });

      this.addEventListener('mouseleave', () => {
        this.isPaused = false;
        if (this.slides.length > 1 && this.autoplay && !this.prefersReducedMotion()) {
          this.startAutoplay();
        }
      });

      this.addEventListener('focusin', () => {
        this.isPaused = true;
        this.stopAutoplay();
      });

      this.addEventListener('focusout', (event) => {
        if (!this.contains(event.relatedTarget)) {
          this.isPaused = false;
          if (this.slides.length > 1 && this.autoplay && !this.prefersReducedMotion()) {
            this.startAutoplay();
          }
        }
      });

      this.onBlockSelect = (event) => {
        const slideIndex = this.slides.findIndex((slide) => slide === event.target || slide.contains(event.target));
        if (slideIndex !== -1) {
          this.stopAutoplay();
          this.goTo(slideIndex);
        }
      };

      this.onBlockDeselect = () => {
        if (this.slides.length > 1 && this.autoplay && !this.prefersReducedMotion() && !this.isPaused) {
          this.startAutoplay();
        }
      };

      document.addEventListener('shopify:block:select', this.onBlockSelect);
      document.addEventListener('shopify:block:deselect', this.onBlockDeselect);
    }

    goTo(targetIndex) {
      if (!this.slides.length) return;
      const total = this.slides.length;
      const nextIndex = ((targetIndex % total) + total) % total;
      if (nextIndex === this.currentIndex) return;

      const currentSlide = this.slides[this.currentIndex];
      const nextSlide = this.slides[nextIndex];

      currentSlide.classList.remove('is-active');
      currentSlide.classList.add('is-leaving');
      currentSlide.setAttribute('aria-hidden', 'true');

      window.setTimeout(() => {
        currentSlide.classList.remove('is-leaving');
      }, 360);

      nextSlide.classList.remove('is-leaving');
      nextSlide.classList.add('is-active');
      nextSlide.setAttribute('aria-hidden', 'false');

      this.currentIndex = nextIndex;
    }

    startAutoplay() {
      this.stopAutoplay();
      if (this.slides.length <= 1) return;
      this.timer = window.setInterval(() => {
        if (!this.isPaused && !document.hidden) {
          this.goTo(this.currentIndex + 1);
        }
      }, this.intervalMs);
    }

    stopAutoplay() {
      if (this.timer) {
        window.clearInterval(this.timer);
        this.timer = null;
      }
    }

    restartAutoplay() {
      if (this.autoplay && !this.isPaused && !this.prefersReducedMotion()) {
        this.startAutoplay();
      }
    }

    dismiss() {
      this.stopAutoplay();
      this.style.maxHeight = `${this.offsetHeight}px`;
      requestAnimationFrame(() => {
        this.classList.add('is-dismissed');
        this.setAttribute('aria-hidden', 'true');
      });
      if (!this.designMode) {
        this.saveDismissedInSession();
      }
    }
  }

  if (!customElements.get('premium-announcement-bar')) {
    customElements.define('premium-announcement-bar', PremiumAnnouncementBar);
  }

  function initHeaderEnhancements() {
    const sectionHeader = document.querySelector('.section-header');

    // Sticky scroll shadow state
    if (sectionHeader && !sectionHeader.dataset.scrollEnhanced) {
      sectionHeader.dataset.scrollEnhanced = 'true';
      const updateScrolledState = () => {
        sectionHeader.classList.toggle('header-scrolled', window.scrollY > 10);
      };
      updateScrolledState();
      window.addEventListener('scroll', updateScrolledState, { passive: true });
    }

    // Desktop hover-intent for dropdown / mega-menu disclosures
    const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (min-width: 990px)');
    const headerMenus = document.querySelectorAll('.header__inline-menu header-menu');

    headerMenus.forEach((menuEl) => {
      if (menuEl.dataset.hoverEnhanced) return;
      menuEl.dataset.hoverEnhanced = 'true';

      const details = menuEl.querySelector('details');
      if (!details) return;

      let closeTimeout = null;

      menuEl.addEventListener('mouseenter', () => {
        if (!canHover || !canHover.matches) return;
        if (closeTimeout) {
          window.clearTimeout(closeTimeout);
          closeTimeout = null;
        }
        // Close sibling open menus
        headerMenus.forEach((otherMenu) => {
          if (otherMenu !== menuEl) {
            const otherDetails = otherMenu.querySelector('details[open]');
            if (otherDetails) {
              otherDetails.removeAttribute('open');
              const otherSummary = otherDetails.querySelector('summary');
              if (otherSummary) otherSummary.setAttribute('aria-expanded', 'false');
            }
          }
        });
        if (!details.hasAttribute('open')) {
          details.setAttribute('open', '');
          const summary = details.querySelector('summary');
          if (summary) summary.setAttribute('aria-expanded', 'true');
        }
      });

      menuEl.addEventListener('mouseleave', () => {
        if (!canHover || !canHover.matches) return;
        closeTimeout = window.setTimeout(() => {
          if (details.hasAttribute('open')) {
            details.removeAttribute('open');
            const summary = details.querySelector('summary');
            if (summary) summary.setAttribute('aria-expanded', 'false');
          }
        }, 180);
      });
    });

    // Explicit close button inside mobile drawer (capture-phase delegation)
    if (!document.documentElement.dataset.drawerCloseBound) {
      document.documentElement.dataset.drawerCloseBound = 'true';
      document.addEventListener(
        'click',
        (event) => {
          const btn = event.target.closest('[data-drawer-close]');
          if (!btn) return;
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          const drawer = btn.closest('header-drawer');
          if (!drawer) return;
          const details = drawer.querySelector('#Details-menu-drawer-container');
          const summary = details ? details.querySelector(':scope > summary') : null;
          if (typeof drawer.closeMenuDrawer === 'function' && summary) {
            drawer.closeMenuDrawer(event, summary);
            summary.setAttribute('aria-expanded', 'false');
            if (details) details.removeAttribute('open');
          } else if (summary) {
            summary.click();
          }
        },
        true
      );
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeaderEnhancements);
  } else {
    initHeaderEnhancements();
  }

  document.addEventListener('shopify:section:load', initHeaderEnhancements);
})();
