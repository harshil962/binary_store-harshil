/* ==========================================================================
   Customisation Summary Slide-Over Drawer Controller
   ========================================================================== */

(function () {
  'use strict';

  const ICONS = {
    collar:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10l5-4 5 5 5-5 5 4-4 8-6-5-6 5-4-8z"/><path d="M11 6h10"/></svg>',
    stiffness:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M4 10c4-3 8 3 12 0s8 3 12 0M4 16c4-3 8 3 12 0s8 3 12 0M4 22c4-3 8 3 12 0s8 3 12 0"/></svg>',
    topButton:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 9l5-3 5 4 5-4 5 3-3 7-7-4-7 4-3-7z"/><circle cx="16" cy="14" r="2.2"/></svg>',
    cuff:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M5 12h16l5 4v8H5V12z"/><line x1="21" y1="12" x2="21" y2="24"/><circle cx="17" cy="18" r="1.4" fill="currentColor"/></svg>',
    placket:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M13 6h6v20h-6z"/><circle cx="16" cy="11" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/><circle cx="16" cy="21" r="1" fill="currentColor"/></svg>',
    pocket:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M8 8h16v12l-8 5-8-5V8z"/><line x1="8" y1="12" x2="24" y2="12"/></svg>',
    buttons:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="16" cy="16" r="8"/><circle cx="13.5" cy="13.5" r="1" fill="currentColor"/><circle cx="18.5" cy="13.5" r="1" fill="currentColor"/><circle cx="13.5" cy="18.5" r="1" fill="currentColor"/><circle cx="18.5" cy="18.5" r="1" fill="currentColor"/></svg>',
    back:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M8 7l8-2 8 2 3 6-4 2v11H9V15l-4-2 3-6z"/><line x1="16" y1="11" x2="16" y2="26"/></svg>',
    sizing:
      '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="4" y="11" width="24" height="10" rx="1.5"/><line x1="9" y1="11" x2="9" y2="15"/><line x1="14" y1="11" x2="14" y2="17"/><line x1="19" y1="11" x2="19" y2="15"/><line x1="24" y1="11" x2="24" y2="17"/></svg>',
  };

  function getDrawerElements() {
    const drawer = document.getElementById('ShirtSummaryDrawer');
    if (!drawer) return null;
    return {
      drawer,
      backdrop: document.querySelector('[data-shirt-summary-backdrop]'),
      closeBtn: drawer.querySelector('[data-shirt-summary-close]'),
      thumbEl: drawer.querySelector('[data-summary-thumb]'),
      titleEl: drawer.querySelector('[data-summary-product-title]'),
      priceEl: drawer.querySelector('[data-summary-product-price]'),
      rowsEl: drawer.querySelector('[data-summary-rows]'),
      editBtn: drawer.querySelector('[data-summary-edit-btn]'),
    };
  }

  function decodeHtmlEntities(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }

  function buildRowsFromProperties(props) {
    const rows = [];
    const hasModifiedTracking = Object.prototype.hasOwnProperty.call(props, '_modified_keys');
    const modifiedSet = hasModifiedTracking
      ? new Set(
          String(props['_modified_keys'] || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      : null;

    const shouldInclude = (keys) => {
      if (!modifiedSet) return true;
      return keys.some((k) => modifiedSet.has(k));
    };

    const addRow = (label, value, iconKey, optionKeys) => {
      if (!value) return;
      if (optionKeys && !shouldInclude(optionKeys)) return;
      rows.push({
        label,
        value: decodeHtmlEntities(String(value)),
        icon: iconKey ? ICONS[iconKey] : '',
      });
    };

    addRow('Style Preset', props['Design'], '');
    addRow('Collar', props['Collar'], 'collar', ['collar']);
    addRow('Collar Stiffness', props['Collar Stiffness'], 'stiffness', ['collar_stiffness']);
    addRow('Collar Top Button', props['Top Button'], 'topButton', ['top_button']);

    const cuffOrSleeve =
      props['Sleeves'] === 'Short Sleeves'
        ? props['Sleeves']
        : props['Cuff'] || props['Sleeves'];
    addRow('Cuff / Sleeve', cuffOrSleeve, 'cuff', ['cuff', 'sleeves']);

    addRow('Front / Placket', props['Placket'], 'placket', ['placket']);
    addRow('Pocket', props['Pocket'], 'pocket', ['pocket']);
    addRow('Buttons', props['Buttons'], 'buttons', ['buttons']);
    addRow('Back Style', props['Back Style'], 'back', ['back']);
    addRow('Bottom Cut', props['Bottom Cut'], 'back', ['bottom']);

    if (props['Monogram'] && props['Monogram'] !== 'None') {
      addRow('Monogram', props['Monogram'], 'placket');
    }

    const sizeParts = [props['Size'], props['Height'] ? `Height: ${props['Height']}` : ''].filter(
      Boolean
    );
    if (sizeParts.length) {
      addRow('Size & Height', sizeParts.join(' • '), 'sizing');
    }

    return rows;
  }

  function openSummaryDrawer(data) {
    const els = getDrawerElements();
    if (!els) return;

    if (els.thumbEl) {
      els.thumbEl.src = data.image || '';
      els.thumbEl.alt = data.title || '';
    }
    if (els.titleEl) els.titleEl.textContent = data.title || '';
    if (els.priceEl) els.priceEl.textContent = data.price || '';
    if (els.editBtn) {
      const baseUrl = (data.url || '').split('?')[0];
      els.editBtn.setAttribute('href', baseUrl ? `${baseUrl}?open_customizer=1` : '#');
    }

    if (els.rowsEl) {
      els.rowsEl.innerHTML = '';
      const rows = buildRowsFromProperties(data.properties || {});
      rows.forEach((row) => {
        const rowEl = document.createElement('div');
        rowEl.className = 'shirt-summary-drawer__row';

        const textWrap = document.createElement('div');
        textWrap.className = 'shirt-summary-drawer__row-text';

        const labelEl = document.createElement('span');
        labelEl.className = 'shirt-summary-drawer__row-label';
        labelEl.textContent = row.label;

        const valueEl = document.createElement('span');
        valueEl.className = 'shirt-summary-drawer__row-value';
        valueEl.textContent = row.value;

        textWrap.appendChild(labelEl);
        textWrap.appendChild(valueEl);
        rowEl.appendChild(textWrap);

        if (row.icon) {
          const iconEl = document.createElement('span');
          iconEl.className = 'shirt-summary-drawer__row-icon';
          iconEl.setAttribute('aria-hidden', 'true');
          iconEl.innerHTML = row.icon;
          rowEl.appendChild(iconEl);
        }

        els.rowsEl.appendChild(rowEl);
      });
    }

    if (els.backdrop) {
      els.backdrop.hidden = false;
      requestAnimationFrame(() => els.backdrop.classList.add('is-open'));
    }

    els.drawer.hidden = false;
    els.drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => els.drawer.classList.add('is-open'));
  }

  function closeSummaryDrawer() {
    const els = getDrawerElements();
    if (!els) return;

    els.drawer.classList.remove('is-open');
    els.drawer.setAttribute('aria-hidden', 'true');
    if (els.backdrop) els.backdrop.classList.remove('is-open');

    window.setTimeout(() => {
      els.drawer.hidden = true;
      if (els.backdrop) els.backdrop.hidden = true;
    }, 280);
  }

  function initSummaryDrawer() {
    const els = getDrawerElements();
    if (!els || els.drawer.dataset.initialized === 'true') return;
    els.drawer.dataset.initialized = 'true';

    // Move backdrop and drawer to document.body so z-index sits above sticky header
    if (els.backdrop && els.backdrop.parentNode !== document.body) {
      document.body.appendChild(els.backdrop);
    }
    if (els.drawer.parentNode !== document.body) {
      document.body.appendChild(els.drawer);
    }

    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-view-customisation]');
      if (!trigger) return;
      event.preventDefault();
      const rawJson = trigger.dataset.summaryJson;
      if (!rawJson) return;
      try {
        const data = JSON.parse(rawJson);
        openSummaryDrawer(data);
      } catch (e) {
        // ignore invalid JSON
      }
    });

    if (els.closeBtn) {
      els.closeBtn.addEventListener('click', closeSummaryDrawer);
    }
    if (els.backdrop) {
      els.backdrop.addEventListener('click', closeSummaryDrawer);
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !els.drawer.hidden) {
        closeSummaryDrawer();
      }
    });

    // Auto-open summary drawer if redirected from customizer SAVE (?show_summary=1)
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('show_summary') === '1') {
        const firstTrigger = document.querySelector('[data-view-customisation]');
        if (firstTrigger) {
          firstTrigger.click();
        }
        params.delete('show_summary');
        const cleanQuery = params.toString();
        const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch (e) {
      // ignore URL errors
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSummaryDrawer);
  } else {
    initSummaryDrawer();
  }
})();
