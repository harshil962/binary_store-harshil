/* ==========================================================================
   Premium Product Card Variant Interaction (Synced)
   ========================================================================== */

(function () {
  'use strict';

  class PremiumProductCard extends HTMLElement {
    connectedCallback() {
      const variantsScript = this.querySelector('script[type="application/json"][data-variants-json]');
      if (!variantsScript) return;

      try {
        this.variants = JSON.parse(variantsScript.textContent);
      } catch (e) {
        this.variants = [];
      }

      if (!this.variants || !this.variants.length) return;

      this.showSaleDiscount = this.dataset.showSaleDiscount === 'true';
      this.soldOutText = this.dataset.soldOutText || 'Sold out';
      this.saleText = this.dataset.saleText || 'Sale';

      this.primaryImg = this.querySelector('[data-card-primary-img]');
      this.priceCurrentEl = this.querySelector('[data-card-price-current]');
      this.priceCompareEl = this.querySelector('[data-card-price-compare]');
      this.badgeEl = this.querySelector('[data-card-badge]');
      this.links = this.querySelectorAll('[data-card-link]');
      this.optionGroups = Array.from(this.querySelectorAll('[data-option-position]'));

      this.selectedOptions = this.optionGroups.map((group) => {
        const selected = group.querySelector('.is-selected');
        return selected ? selected.dataset.optionValue : null;
      });

      this.querySelectorAll('[data-option-value]').forEach((btn) => {
        btn.addEventListener('click', (event) => this.onVariantClick(event));
      });
    }

    onVariantClick(event) {
      const btn = event.currentTarget;
      const group = btn.closest('[data-option-position]');
      if (!group) return;

      const posIndex = parseInt(group.dataset.optionPosition, 10) - 1;
      const value = btn.dataset.optionValue;

      group.querySelectorAll('[data-option-value]').forEach((pill) => {
        const isCurrent = pill === btn;
        pill.classList.toggle('is-selected', isCurrent);
        pill.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
      });

      this.selectedOptions[posIndex] = value;

      const matchedVariant = this.findMatchingVariant();
      if (matchedVariant) {
        this.updateCard(matchedVariant);
      }
    }

    findMatchingVariant() {
      return (
        this.variants.find((variant) =>
          this.selectedOptions.every((val, idx) => !val || variant.options[idx] === val)
        ) ||
        this.variants.find((variant) => variant.options[0] === this.selectedOptions[0]) ||
        this.variants[0]
      );
    }

    updateCard(variant) {
      // Update URLs with ?variant=ID
      if (variant.url) {
        this.links.forEach((link) => {
          link.setAttribute('href', variant.url);
        });
      }

      // Update primary image if variant has a featured image
      if (variant.featured_image && this.primaryImg) {
        this.primaryImg.src = variant.featured_image;
        this.primaryImg.removeAttribute('srcset');
      }

      // Update price & compare-at price
      const isOnSale = variant.compare_at_price_raw > variant.price_raw && variant.available;

      if (this.priceCurrentEl) {
        this.priceCurrentEl.textContent = variant.price_formatted;
        this.priceCurrentEl.classList.toggle('is-on-sale', isOnSale);
      }

      if (this.priceCompareEl) {
        if (variant.compare_at_price_raw > variant.price_raw) {
          this.priceCompareEl.textContent = variant.compare_at_price_formatted;
          this.priceCompareEl.hidden = false;
        } else {
          this.priceCompareEl.hidden = true;
        }
      }

      // Update Sold Out / Sale badge
      this.classList.toggle('is-sold-out', !variant.available);

      if (this.badgeEl) {
        if (!variant.available) {
          this.badgeEl.className = 'premium-product-card__badge premium-product-card__badge--sold-out';
          this.badgeEl.textContent = this.soldOutText;
          this.badgeEl.hidden = false;
        } else if (isOnSale) {
          this.badgeEl.className = 'premium-product-card__badge premium-product-card__badge--sale';
          if (this.showSaleDiscount && variant.discount_percent > 0) {
            this.badgeEl.textContent = `${this.saleText} -${variant.discount_percent}%`;
          } else {
            this.badgeEl.textContent = this.saleText;
          }
          this.badgeEl.hidden = false;
        } else {
          this.badgeEl.hidden = true;
        }
      }
    }
  }

  if (!customElements.get('premium-product-card')) {
    customElements.define('premium-product-card', PremiumProductCard);
  }
})();
