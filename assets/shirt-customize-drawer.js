/**
 * Custom Shirt Studio — Collection/Grid Right-Side Drawer Controller
 * Reuses existing shirt-configurator-state.js, shirt-configurator.js,
 * shirt-configurator-preview.liquid, shirt-cart-properties.js, and product-form.js.
 */
(function (globalScope) {
  'use strict';

  let instanceSeq = 0;
  let activeDrawerSectionId = null;
  let lastTriggerEl = null;
  let assetsLoadedPromise = null;
  const productHtmlCache = new Map();

  function getDrawerElements() {
    const drawer = document.getElementById('ShirtCustomizeDrawer');
    if (!drawer) return null;
    return {
      drawer,
      backdrop: document.querySelector('[data-shirt-drawer-backdrop]'),
      closeBtn: drawer.querySelector('[data-shirt-drawer-close]'),
      titleEl: drawer.querySelector('[data-shirt-drawer-title]'),
      fabricEl: drawer.querySelector('[data-shirt-drawer-fabric]'),
      priceEl: drawer.querySelector('[data-shirt-drawer-price]'),
      statusEl: drawer.querySelector('[data-shirt-drawer-status]'),
      previewSlot: drawer.querySelector('[data-shirt-drawer-preview-slot]'),
      optionsSlot: drawer.querySelector('[data-shirt-drawer-options-slot]'),
      footerSlot: drawer.querySelector('[data-shirt-drawer-footer]'),
    };
  }

  function setDrawerStatus(statusEl, message, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = message || '';
    statusEl.hidden = !message;
    statusEl.classList.toggle('shirt-customize-drawer__status--error', Boolean(isError));
  }

  function loadStylesheetOnce(href) {
    if (!href) return;
    const existing = document.querySelector(`link[data-shirt-lazy-css="${href}"]`) ||
      document.querySelector(`link[href*="${href.split('?')[0].split('/').pop()}"]`);
    if (existing) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.shirtLazyCss = href;
    document.head.appendChild(link);
  }

  function loadScriptOnce(src, isLoadedCheck) {
    if (!src || (typeof isLoadedCheck === 'function' && isLoadedCheck())) {
      return Promise.resolve();
    }
    const filename = src.split('?')[0].split('/').pop();
    const existing = document.querySelector(`script[src*="${filename}"]`);
    if (existing && existing.dataset.loaded === 'true') {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.defer = true;
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = () => reject(new Error(`Failed to load ${filename}`));
      document.head.appendChild(script);
    });
  }

  function ensureConfiguratorAssets(drawer) {
    if (assetsLoadedPromise) return assetsLoadedPromise;

    loadStylesheetOnce(drawer.dataset.assetCss);

    assetsLoadedPromise = loadScriptOnce(
      drawer.dataset.assetCartProps,
      () => typeof globalScope.buildShirtCartProperties === 'function'
    )
      .then(() =>
        loadScriptOnce(
          drawer.dataset.assetState,
          () => typeof globalScope.createShirtConfiguratorStore === 'function'
        )
      )
      .then(() =>
        loadScriptOnce(
          drawer.dataset.assetConfigurator,
          () => typeof globalScope.initShirtConfigurators === 'function'
        )
      )
      .then(() =>
        loadScriptOnce(
          drawer.dataset.assetProductForm,
          () => typeof customElements !== 'undefined' && Boolean(customElements.get('product-form'))
        )
      )
      .catch((err) => {
        assetsLoadedPromise = null;
        throw err;
      });

    return assetsLoadedPromise;
  }

  async function fetchProductSectionHtml(productUrl) {
    const cleanUrl = productUrl.split('?')[0];
    if (productHtmlCache.has(cleanUrl)) {
      return productHtmlCache.get(cleanUrl);
    }

    // Fetch the product page itself so Shopify renders templates/product.json blocks
    // (including buy_buttons, <product-form>, shirt-configurator, and shirt-configurator-data).
    // Note: ?section_id=main-product renders without template blocks, omitting [data-shirt-configurator].
    const response = await fetch(cleanUrl);
    if (!response.ok) {
      throw new Error(`Unable to load product customization (${response.status}).`);
    }
    const html = await response.text();
    productHtmlCache.set(cleanUrl, html);
    return html;
  }

  function validateBootstrapData(bootstrapData) {
    const missing = [];
    if (!bootstrapData || typeof bootstrapData !== 'object') {
      return ['bootstrapData'];
    }
    if (!bootstrapData.selectedFabricHandle) missing.push('selectedFabricHandle');
    if (!Array.isArray(bootstrapData.fabrics) || bootstrapData.fabrics.length === 0) {
      missing.push('fabrics');
    }
    if (!Array.isArray(bootstrapData.presets) || bootstrapData.presets.length === 0) {
      missing.push('presets');
    }
    if (!bootstrapData.optionCatalog || typeof bootstrapData.optionCatalog !== 'object') {
      missing.push('optionCatalog');
    }
    if (!bootstrapData.heightsAssetUrl && !Array.isArray(bootstrapData.heights)) {
      missing.push('heightsAssetUrl');
    }
    return missing;
  }

  function rewriteSectionIds(node, origSectionId, newSectionId) {
    if (!node || !origSectionId) return;
    if (node.dataset && node.dataset.sectionId === origSectionId) {
      node.dataset.sectionId = newSectionId;
    }
    const attrsToUpdate = ['id', 'for', 'aria-controls', 'aria-labelledby', 'data-section-id'];
    const all = [node, ...(node.querySelectorAll ? Array.from(node.querySelectorAll('*')) : [])];
    for (const el of all) {
      for (const attr of attrsToUpdate) {
        const val = el.getAttribute?.(attr);
        if (val && val.includes(origSectionId)) {
          el.setAttribute(attr, val.split(origSectionId).join(newSectionId));
        }
      }
    }
  }

  function clearActiveInstance(els) {
    if (activeDrawerSectionId && typeof globalScope.destroyShirtConfigurator === 'function') {
      globalScope.destroyShirtConfigurator(activeDrawerSectionId);
    }
    if (activeDrawerSectionId) {
      const oldScript = document.getElementById(`ShirtConfiguratorData-${activeDrawerSectionId}`);
      if (oldScript) oldScript.remove();
    }
    activeDrawerSectionId = null;
    if (els.previewSlot) els.previewSlot.innerHTML = '';
    if (els.optionsSlot) els.optionsSlot.innerHTML = '';
    if (els.footerSlot) els.footerSlot.innerHTML = '';
  }

  function openDrawerShell(els, triggerBtn) {
    lastTriggerEl = triggerBtn || document.activeElement;
    if (els.titleEl && triggerBtn?.dataset?.productTitle) {
      els.titleEl.textContent = triggerBtn.dataset.productTitle;
    }
    if (els.fabricEl) {
      els.fabricEl.textContent = triggerBtn?.dataset?.fabricName || '';
    }
    if (els.priceEl) {
      els.priceEl.textContent = triggerBtn?.dataset?.productPrice || '';
    }

    if (els.backdrop) {
      els.backdrop.hidden = false;
      els.backdrop.classList.add('is-open');
    }
    els.drawer.hidden = false;
    els.drawer.setAttribute('aria-hidden', 'false');
    els.drawer.classList.add('is-open');
    document.documentElement.classList.add('shirt-drawer-open');
    document.body.classList.add('shirt-drawer-open');

    if (els.closeBtn && typeof els.closeBtn.focus === 'function') {
      els.closeBtn.focus();
    }
  }

  function closeDrawer(restoreFocus = true) {
    const els = getDrawerElements();
    if (!els || els.drawer.hidden) return;

    els.drawer.classList.remove('is-open');
    els.drawer.setAttribute('aria-hidden', 'true');
    els.drawer.hidden = true;
    if (els.backdrop) {
      els.backdrop.classList.remove('is-open');
      els.backdrop.hidden = true;
    }
    document.documentElement.classList.remove('shirt-drawer-open');
    document.body.classList.remove('shirt-drawer-open');

    if (restoreFocus && lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  }

  async function openCustomizeDrawerForTrigger(triggerBtn) {
    const els = getDrawerElements();
    if (!els || !triggerBtn) return;

    const productUrl = triggerBtn.dataset.productUrl;
    const productId = triggerBtn.dataset.productId || 'product';
    if (!productUrl) return;

    clearActiveInstance(els);
    openDrawerShell(els, triggerBtn);
    setDrawerStatus(els.statusEl, 'Loading shirt customizer…');

    try {
      const [html] = await Promise.all([
        fetchProductSectionHtml(productUrl),
        ensureConfiguratorAssets(els.drawer),
      ]);

      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const sourceConfigRoot = doc.querySelector('[data-shirt-configurator][data-section-id]');
      if (!sourceConfigRoot) {
        console.error('[ShirtCustomizeDrawer] Missing configurator root', {
          productId,
          productUrl,
        });
        throw new Error(
          `This product (${productId}) does not have configurator markup ([data-shirt-configurator]).`
        );
      }

      const origSectionId = sourceConfigRoot.dataset.sectionId;
      const sourceDataScript = doc.getElementById(`ShirtConfiguratorData-${origSectionId}`);
      if (!sourceDataScript) {
        console.error('[ShirtCustomizeDrawer] Missing bootstrap data script', {
          productId,
          productUrl,
          origSectionId,
        });
        throw new Error(
          `Missing shirt configurator bootstrap data for product ${productId}.`
        );
      }

      let parsedBootstrap = null;
      try {
        parsedBootstrap = JSON.parse(sourceDataScript.textContent);
      } catch (_parseErr) {
        parsedBootstrap = null;
      }
      const missingFields = validateBootstrapData(parsedBootstrap);
      if (missingFields.length > 0) {
        console.error('[ShirtCustomizeDrawer] Incomplete configurator bootstrap data', {
          productId,
          productUrl,
          handle: parsedBootstrap?.selectedFabricHandle || null,
          missingFields,
        });
        throw new Error(
          `Incomplete shirt configurator data for product ${productId}: missing ${missingFields.join(', ')}.`
        );
      }

      const sourceProductForm = doc.querySelector(`product-form[data-section-id="${origSectionId}"]`) ||
        doc.querySelector('product-form');

      const drawerSectionId = `shirt-drawer-${productId}-${++instanceSeq}`;
      activeDrawerSectionId = drawerSectionId;

      const clonedDataScript = document.createElement('script');
      clonedDataScript.type = 'application/json';
      clonedDataScript.id = `ShirtConfiguratorData-${drawerSectionId}`;
      clonedDataScript.textContent = sourceDataScript.textContent;
      els.drawer.appendChild(clonedDataScript);

      const clonedConfigRoot = document.importNode(sourceConfigRoot, true);
      clonedConfigRoot.removeAttribute('data-initialized');
      rewriteSectionIds(clonedConfigRoot, origSectionId, drawerSectionId);

      const panelEl = clonedConfigRoot.querySelector('[data-shirt-configurator-panel]');
      if (panelEl) {
        panelEl.hidden = false;
      }

      const previewEl = clonedConfigRoot.querySelector('[data-shirt-configurator-preview]');
      if (previewEl && els.previewSlot) {
        els.previewSlot.appendChild(previewEl);
      }

      if (els.optionsSlot) {
        els.optionsSlot.appendChild(clonedConfigRoot);
      }

      if (sourceProductForm && els.footerSlot) {
        const clonedForm = document.importNode(sourceProductForm, true);
        rewriteSectionIds(clonedForm, origSectionId, drawerSectionId);
        clonedForm.dataset.redirectToCartSummary = 'true';
        const submitBtnText = clonedForm.querySelector('[type="submit"] span');
        if (submitBtnText) {
          submitBtnText.textContent = 'SAVE';
        }
        // Remove accelerated payment buttons inside drawer footer if present
        const dynamicPay = clonedForm.querySelector('.shopify-payment-button');
        if (dynamicPay) dynamicPay.remove();
        els.footerSlot.appendChild(clonedForm);
      }

      if (typeof globalScope.initShirtConfigurators === 'function') {
        await globalScope.initShirtConfigurators(els.drawer);
      }

      setDrawerStatus(els.statusEl, '');
    } catch (err) {
      setDrawerStatus(
        els.statusEl,
        err && err.message ? err.message : 'Unable to load shirt customizer.',
        true
      );
    }
  }

  function initShirtCustomizeDrawer() {
    const els = getDrawerElements();
    if (!els || els.drawer.dataset.drawerInitialized === 'true') return;
    els.drawer.dataset.drawerInitialized = 'true';

    document.addEventListener(
      'click',
      (event) => {
        const trigger = event.target?.closest?.('[data-shirt-customize-trigger]');
        if (!trigger) return;
        event.preventDefault();
        event.stopPropagation();
        openCustomizeDrawerForTrigger(trigger);
      },
      true
    );

    els.closeBtn?.addEventListener('click', () => closeDrawer(true));
    els.backdrop?.addEventListener('click', () => closeDrawer(true));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !els.drawer.hidden) {
        event.preventDefault();
        closeDrawer(true);
      }
    });

    if (typeof globalScope.subscribe === 'function' && globalScope.PUB_SUB_EVENTS?.cartUpdate) {
      globalScope.subscribe(globalScope.PUB_SUB_EVENTS.cartUpdate, (eventData) => {
        if (eventData?.source === 'product-form' && !els.drawer.hidden) {
          closeDrawer(false);
        }
      });
    }

    // Auto-open customizer drawer when navigated via EDIT DESIGN (?open_customizer=1)
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('open_customizer') === '1') {
        const trigger = document.querySelector('[data-shirt-customize-trigger]');
        if (trigger) {
          openCustomizeDrawerForTrigger(trigger);
        }
        params.delete('open_customizer');
        const cleanQuery = params.toString();
        const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch (_err) {
      // ignore URL errors
    }
  }

  globalScope.ShirtCustomizeDrawer = {
    openForTrigger: openCustomizeDrawerForTrigger,
    close: closeDrawer,
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initShirtCustomizeDrawer);
    } else {
      initShirtCustomizeDrawer();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
