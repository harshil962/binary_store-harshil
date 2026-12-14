if (!customElements.get('product-form')) {
  customElements.define(
    'product-form',
    class ProductForm extends HTMLElement {
      constructor() {
        super();

        this.form = this.querySelector('form');
        this.variantIdInput.disabled = false;
        this.form.addEventListener('submit', this.onSubmitHandler.bind(this));
        this.cart = document.querySelector('cart-notification') || document.querySelector('cart-drawer');
        this.submitButton = this.querySelector('[type="submit"]');
        this.submitButtonText = this.submitButton.querySelector('span');

        if (document.querySelector('cart-drawer')) this.submitButton.setAttribute('aria-haspopup', 'dialog');

        this.hideErrors = this.dataset.hideErrors === 'true';
        this.isSubmitting = false;
      }

      shouldRedirectToCartSummary() {
        return (
          this.dataset.redirectToCartSummary === 'true' ||
          Boolean(this.closest?.('[data-shirt-customize-drawer]'))
        );
      }

      shouldRedirectToCheckout() {
        return this.dataset.redirectToCheckout === 'true';
      }

      onSubmitHandler(evt) {
        evt.preventDefault();
        if (
          this.isSubmitting ||
          this.submitButton.getAttribute('aria-disabled') === 'true'
        ) {
          return;
        }

        this.handleErrorMessage();

        let shirtCartProperties = null;
        try {
          shirtCartProperties = this.getCustomShirtCartProperties();
        } catch (err) {
          this.handleErrorMessage(
            err && err.message
              ? err.message
              : 'Please complete your custom shirt configuration before adding to cart.'
          );
          return;
        }

        this.isSubmitting = true;
        this.submitButton.setAttribute('aria-disabled', true);
        this.submitButton.classList.add('loading');
        this.querySelector('.loading__spinner')?.classList.remove('hidden');

        const config = fetchConfig('javascript');
        config.headers['X-Requested-With'] = 'XMLHttpRequest';
        delete config.headers['Content-Type'];

        const formData = new FormData(this.form);
        if (shirtCartProperties) {
          this.attachShirtCartProperties(formData, shirtCartProperties);
        }
        if (this.cart) {
          formData.append(
            'sections',
            this.cart.getSectionsToRender().map((section) => section.id)
          );
          formData.append('sections_url', window.location.pathname);
          this.cart.setActiveElement(document.activeElement);
        }
        config.body = formData;

        fetch(`${routes.cart_add_url}`, config)
          .then((response) => response.json())
          .then((response) => {
            if (response.status) {
              publish(PUB_SUB_EVENTS.cartError, {
                source: 'product-form',
                productVariantId: formData.get('id'),
                errors: response.errors || response.description,
                message: response.message,
              });
              this.handleErrorMessage(response.description || response.message);
              this.error = true;

              const soldOutMessage = this.submitButton.querySelector('.sold-out-message');
              if (!soldOutMessage) return;
              this.submitButton.setAttribute('aria-disabled', true);
              this.submitButtonText?.classList.add('hidden');
              soldOutMessage.classList.remove('hidden');
              return;
            }

            this.error = false;
            if (this.shouldRedirectToCartSummary()) {
              const cartUrl = (window.routes && window.routes.cart_url) || '/cart';
              window.location.assign(`${cartUrl}?show_summary=1`);
              return;
            }
            if (this.shouldRedirectToCheckout()) {
              window.location.assign('/checkout');
              return;
            }

            if (!this.cart) {
              window.location = window.routes.cart_url;
              return;
            }

            const startMarker = CartPerformance.createStartingMarker('add:wait-for-subscribers');
            if (!this.error)
              publish(PUB_SUB_EVENTS.cartUpdate, {
                source: 'product-form',
                productVariantId: formData.get('id'),
                cartData: response,
              }).then(() => {
                CartPerformance.measureFromMarker('add:wait-for-subscribers', startMarker);
              });
            this.error = false;
            const quickAddModal = this.closest('quick-add-modal');
            if (quickAddModal) {
              document.body.addEventListener(
                'modalClosed',
                () => {
                  setTimeout(() => {
                    CartPerformance.measure("add:paint-updated-sections", () => {
                      this.cart.renderContents(response);
                    });
                  });
                },
                { once: true }
              );
              quickAddModal.hide(true);
            } else {
              CartPerformance.measure("add:paint-updated-sections", () => {
                this.cart.renderContents(response);
              });
            }
          })
          .catch((e) => {
            console.error(e);
            this.error = true;
            this.handleErrorMessage(
              e && e.message
                ? e.message
                : 'Unable to add customized shirt to cart. Please try again.'
            );
          })
          .finally(() => {
            this.isSubmitting = false;
            this.submitButton.classList.remove('loading');
            if (this.cart && this.cart.classList.contains('is-empty')) this.cart.classList.remove('is-empty');
            if (!this.error || this.shouldRedirectToCheckout()) {
              this.submitButton.removeAttribute('aria-disabled');
            }
            this.querySelector('.loading__spinner')?.classList.add('hidden');

            CartPerformance.measureFromEvent("add:user-action", evt);
          });
      }

      handleErrorMessage(errorMessage = false) {
        if (this.hideErrors) return;

        this.errorMessageWrapper =
          this.errorMessageWrapper || this.querySelector('.product-form__error-message-wrapper');
        if (!this.errorMessageWrapper) return;
        this.errorMessage = this.errorMessage || this.errorMessageWrapper.querySelector('.product-form__error-message');

        this.errorMessageWrapper.toggleAttribute('hidden', !errorMessage);

        if (errorMessage) {
          this.errorMessage.textContent = errorMessage;
        }
      }

      toggleSubmitButton(disable = true, text) {
        if (disable) {
          this.submitButton.setAttribute('disabled', 'disabled');
          if (text) this.submitButtonText.textContent = text;
        } else {
          this.submitButton.removeAttribute('disabled');
          this.submitButtonText.textContent = window.variantStrings.addToCart;
        }
      }

      getCustomShirtCartProperties() {
        const sectionId = this.dataset.sectionId;
        if (!sectionId) return null;

        const hasDataScript = Boolean(document.getElementById(`ShirtConfiguratorData-${sectionId}`));
        let hasConfiguratorRoot = false;
        const roots = document.querySelectorAll('[data-shirt-configurator][data-section-id]');
        for (const root of roots) {
          if (root.dataset.sectionId === sectionId) {
            hasConfiguratorRoot = true;
            break;
          }
        }

        if (!hasDataScript && !hasConfiguratorRoot) {
          return null;
        }

        if (typeof window.getShirtConfiguratorStore !== 'function') {
          throw new Error('Custom shirt configuration is not ready yet. Please wait a moment and try again.');
        }

        const store = window.getShirtConfiguratorStore(sectionId);
        if (!store || typeof store.toCartSerializerInput !== 'function') {
          throw new Error('Custom shirt configuration is not ready yet. Please wait a moment and try again.');
        }

        if (typeof window.buildShirtCartProperties !== 'function') {
          throw new Error('Custom shirt cart serializer is unavailable.');
        }

        if (typeof window.commitShirtConfiguratorDraft === 'function') {
          window.commitShirtConfiguratorDraft(sectionId);
        }

        const { configState, options } = store.toCartSerializerInput();
        const properties = window.buildShirtCartProperties(configState, options);

        let optionCatalog = {};
        const dataEl = document.getElementById(`ShirtConfiguratorData-${sectionId}`);
        if (dataEl && dataEl.textContent) {
          try {
            optionCatalog = JSON.parse(dataEl.textContent)?.optionCatalog || {};
          } catch (_err) {
            optionCatalog = {};
          }
        }

        const OPTION_LABELS = [
          ['collar', 'Collar'],
          ['collar_stiffness', 'Collar Stiffness'],
          ['top_button', 'Top Button'],
          ['sleeves', 'Sleeves'],
          ['cuff', 'Cuff'],
          ['cuff_stiffness', 'Cuff Stiffness'],
          ['placket', 'Placket'],
          ['placket_stay', 'Placket Stay'],
          ['pocket', 'Pocket'],
          ['buttons', 'Buttons'],
          ['thread', 'Button Thread'],
          ['back', 'Back Style'],
          ['bottom', 'Bottom Cut'],
          ['length', 'Shirt Length'],
          ['collar_piping', 'Collar Piping'],
          ['collar_contrast', 'Collar Contrast'],
          ['cuff_contrast', 'Cuff Contrast'],
          ['placket_contrast', 'Placket Contrast'],
          ['elbow', 'Elbow Patch'],
          ['gusset', 'Gusset'],
        ];

        const selectedOptions = configState.designOptions || {};
        for (const [key, label] of OPTION_LABELS) {
          const code = selectedOptions[key];
          if (!code) continue;
          properties[label] = optionCatalog[code]?.name || code;
        }

        if (configState.sizingType === 'CUSTOM' && !properties.Size) {
          properties.Size = 'Custom Measurements';
        }

        return properties;
      }

      attachShirtCartProperties(formData, properties) {
        const staleKeys = [];
        for (const key of formData.keys()) {
          if (key.startsWith('properties[')) {
            staleKeys.push(key);
          }
        }
        for (const key of staleKeys) {
          formData.delete(key);
        }

        for (const [key, value] of Object.entries(properties)) {
          formData.set(`properties[${key}]`, value);
        }
      }

      get variantIdInput() {
        return this.form.querySelector('[name=id]');
      }
    }
  );
}
