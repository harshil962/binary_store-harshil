/**
 * Custom Shirt Studio — UI Shell, Preset Selector & Design Options (Steps 15.1–16.2)
 */
(function (globalScope) {
  'use strict';

  const DESIGN_OPTION_GROUPS = Object.freeze([
    { key: 'collar', label: 'Collar' },
    { key: 'collar_stiffness', label: 'Collar stiffness' },
    { key: 'top_button', label: 'Top button' },
    { key: 'cuff', label: 'Cuff' },
    { key: 'cuff_stiffness', label: 'Cuff stiffness' },
    { key: 'sleeves', label: 'Sleeves' },
    { key: 'placket', label: 'Placket' },
    { key: 'placket_stay', label: 'Placket stay' },
    { key: 'pocket', label: 'Pocket' },
    { key: 'buttons', label: 'Buttons' },
    { key: 'thread', label: 'Button thread' },
    { key: 'back', label: 'Back' },
    { key: 'bottom', label: 'Bottom cut' },
    { key: 'length', label: 'Shirt length' },
    { key: 'collar_piping', label: 'Collar piping' },
    { key: 'collar_contrast', label: 'Collar contrast' },
    { key: 'cuff_contrast', label: 'Cuff contrast' },
    { key: 'placket_contrast', label: 'Placket contrast' },
    { key: 'elbow', label: 'Elbow patch' },
    { key: 'gusset', label: 'Gusset' },
  ]);

  const DRAWER_CATEGORIES = Object.freeze([
    {
      id: 'collar',
      label: 'Collar / Style',
      summaryKey: 'collar',
      subTabs: [
        { key: 'collar', label: 'Style' },
        { key: 'collar_stiffness', label: 'Stiffness' },
        { key: 'top_button', label: 'Top Button' },
      ],
    },
    {
      id: 'sleeves',
      label: 'Sleeves',
      summaryKey: 'sleeves',
      subTabs: [{ key: 'sleeves', label: 'Sleeves' }],
    },
    {
      id: 'cuff',
      label: 'Cuff',
      summaryKey: 'cuff',
      subTabs: [
        { key: 'cuff', label: 'Cuff' },
        { key: 'cuff_stiffness', label: 'Stiffness' },
      ],
    },
    {
      id: 'placket',
      label: 'Placket',
      summaryKey: 'placket',
      subTabs: [
        { key: 'placket', label: 'Placket' },
        { key: 'placket_stay', label: 'Placket Stay' },
      ],
    },
    {
      id: 'pocket',
      label: 'Pockets',
      summaryKey: 'pocket',
      subTabs: [{ key: 'pocket', label: 'Pockets' }],
    },
    {
      id: 'buttons',
      label: 'Buttons',
      summaryKey: 'buttons',
      subTabs: [
        { key: 'buttons', label: 'Buttons' },
        { key: 'thread', label: 'Button Thread' },
      ],
    },
    {
      id: 'back',
      label: 'Back Style',
      summaryKey: 'back',
      subTabs: [{ key: 'back', label: 'Back Style' }],
    },
    {
      id: 'bottom_fit',
      label: 'Bottom & Fit',
      summaryKey: 'bottom',
      subTabs: [
        { key: 'bottom', label: 'Bottom Cut' },
        { key: 'length', label: 'Shirt Length' },
        { key: 'elbow', label: 'Elbow Patch' },
        { key: 'gusset', label: 'Gusset' },
      ],
    },
    {
      id: 'contrast',
      label: 'Contrast',
      summaryKey: 'collar_contrast',
      subTabs: [
        { key: 'collar_contrast', label: 'Collar Contrast' },
        { key: 'cuff_contrast', label: 'Cuff Contrast' },
        { key: 'placket_contrast', label: 'Placket Contrast' },
        { key: 'collar_piping', label: 'Collar Piping' },
      ],
    },
  ]);

  const MEASUREMENT_FIELDS = Object.freeze([
    { key: 'collar', label: 'Collar', required: true },
    { key: 'chest', label: 'Chest', required: true },
    { key: 'waist', label: 'Waist', required: true },
    { key: 'shoulder', label: 'Shoulder', required: true },
    { key: 'sleeve_length', label: 'Sleeve length', required: true },
    { key: 'shirt_length', label: 'Shirt length', required: true },
    { key: 'hip', label: 'Hip', required: false },
    { key: 'bicep', label: 'Bicep', required: false },
    { key: 'wrist', label: 'Wrist', required: false },
  ]);

  const storesBySection = new Map();
  const commitDraftBySection = new Map();

  function setStatus(statusEl, message, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = message || '';
    statusEl.hidden = !message;
    statusEl.classList.toggle('shirt-configurator__status--error', Boolean(isError));
  }

  function buildPresetSummaryBullets(preset, optionCatalog, activeOptions) {
    if (!activeOptions && typeof preset.summary === 'string' && preset.summary.trim()) {
      return preset.summary
        .split(/\r?\n|•/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4);
    }

    const sourceOptions = activeOptions || preset.defaultOptions || {};
    const isShort = sourceOptions.sleeves === 'SLV-SHRT';
    const keys = isShort
      ? ['collar', 'pocket', 'sleeves', 'placket']
      : ['collar', 'pocket', 'cuff', 'placket'];

    const bullets = [];
    for (const key of keys) {
      const code = sourceOptions[key];
      if (!code) continue;
      const name = optionCatalog?.[code]?.name || code;
      bullets.push(name);
    }
    return bullets;
  }

  function createPresetThumb(preset) {
    const thumb = document.createElement('div');
    thumb.className = 'shirt-preset-card__thumb';

    if (preset.imageUrl) {
      const img = document.createElement('img');
      img.src = preset.imageUrl;
      img.alt = '';
      img.loading = 'lazy';
      thumb.appendChild(img);
      return thumb;
    }

    const isShort = preset.defaultOptions?.sleeves === 'SLV-SHRT';
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 76');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('shirt-preset-card__thumb-svg');

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute(
      'd',
      isShort
        ? 'M22 10 L12 16 L6 30 L16 34 L18 26 L18 66 L46 66 L46 26 L48 34 L58 30 L52 16 L42 10 Q32 15 22 10 Z'
        : 'M20 12 L44 12 L48 16 L48 64 L16 64 L16 16 Z'
    );
    path.setAttribute('fill', '#d9e4ee');
    path.setAttribute('stroke', '#8da3b8');
    path.setAttribute('stroke-width', '1.6');
    svg.appendChild(path);

    const collar = document.createElementNS(svgNS, 'path');
    collar.setAttribute('d', 'M24 12 L32 20 L40 12');
    collar.setAttribute('fill', 'none');
    collar.setAttribute('stroke', '#6c8299');
    collar.setAttribute('stroke-width', '1.5');
    svg.appendChild(collar);

    const placket = document.createElementNS(svgNS, 'line');
    placket.setAttribute('x1', '32');
    placket.setAttribute('y1', '20');
    placket.setAttribute('x2', '32');
    placket.setAttribute('y2', '64');
    placket.setAttribute('stroke', '#8da3b8');
    placket.setAttribute('stroke-width', '1.2');
    svg.appendChild(placket);

    thumb.appendChild(svg);
    return thumb;
  }

  function renderPresets(presetsContainer, summaryEl, presets, state, optionCatalog, isDrawerMode) {
    if (!presetsContainer) return;

    presetsContainer.innerHTML = '';

    if (isDrawerMode) {
      presets.forEach(function (preset, index) {
        const isSelected = state.preset && state.preset.handle === preset.handle;
        const showMostOpted =
          preset.mostOpted === true ||
          (index === 0 && !presets.some((p) => p.mostOpted === true));

        const card = document.createElement('div');
        card.className = 'shirt-preset-card';
        if (isSelected) card.classList.add('is-selected');
        if (showMostOpted) card.classList.add('has-badge');

        if (showMostOpted) {
          const badge = document.createElement('span');
          badge.className = 'shirt-preset-card__badge';
          badge.textContent = 'Most Opted';
          card.appendChild(badge);
        }

        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'shirt-configurator__preset-btn shirt-preset-card__select';
        selectBtn.dataset.presetHandle = preset.handle;
        selectBtn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

        selectBtn.appendChild(createPresetThumb(preset));

        const body = document.createElement('div');
        body.className = 'shirt-preset-card__body';

        const titleRow = document.createElement('div');
        titleRow.className = 'shirt-preset-card__title-row';

        const titleGroup = document.createElement('div');
        titleGroup.className = 'shirt-preset-card__title-group';

        const title = document.createElement('span');
        title.className = 'shirt-preset-card__title';
        title.textContent = preset.name;
        titleGroup.appendChild(title);

        const isModified = Boolean(isSelected && state.preset.isEdited);
        if (isModified) {
          card.classList.add('is-modified');
          const modifiedBadge = document.createElement('span');
          modifiedBadge.className = 'shirt-preset-card__modified-badge';
          modifiedBadge.textContent = 'Modified';
          titleGroup.appendChild(modifiedBadge);
        }

        titleRow.appendChild(titleGroup);

        const check = document.createElement('span');
        check.className = 'shirt-preset-card__check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = isSelected ? '✓' : '';
        titleRow.appendChild(check);

        body.appendChild(titleRow);

        const bullets = buildPresetSummaryBullets(
          preset,
          optionCatalog,
          isModified ? state.designOptions : null
        );
        if (bullets.length > 0) {
          const list = document.createElement('ul');
          list.className = 'shirt-preset-card__bullets';
          for (const text of bullets) {
            const li = document.createElement('li');
            li.textContent = text;
            list.appendChild(li);
          }
          body.appendChild(list);
        }

        selectBtn.appendChild(body);
        card.appendChild(selectBtn);

        presetsContainer.appendChild(card);
      });
    } else {
      for (const preset of presets) {
        const isSelected = state.preset && state.preset.handle === preset.handle;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shirt-configurator__preset-btn';
        btn.dataset.presetHandle = preset.handle;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = preset.name;
        presetsContainer.appendChild(btn);
      }
    }

    if (summaryEl && state.preset) {
      const editedSuffix = state.preset.isEdited ? ' (Modified)' : '';
      summaryEl.textContent = `Selected preset: ${state.preset.name}${editedSuffix}`;
    }
  }

  function renderOptionGroupTiles(group, allowedCodes, selectedCode, optionCatalog, options = {}) {
    const groupEl = document.createElement('div');
    groupEl.className = 'shirt-configurator__group';
    groupEl.dataset.optionGroup = group.key;

    if (!options.hideHeader) {
      const headerEl = document.createElement('div');
      headerEl.className = 'shirt-configurator__group-header';

      const titleEl = document.createElement('span');
      titleEl.className = 'shirt-configurator__group-title';
      titleEl.textContent = group.label;
      headerEl.appendChild(titleEl);

      const selectedMeta = selectedCode ? optionCatalog[selectedCode] : null;
      const selectedName = selectedMeta?.name || selectedCode || 'Not selected';
      const currentEl = document.createElement('span');
      currentEl.className = 'shirt-configurator__group-current';
      currentEl.textContent = selectedName;
      headerEl.appendChild(currentEl);

      groupEl.appendChild(headerEl);
    }

    if (group.key === 'cuff' && !selectedCode) {
      const hintEl = document.createElement('p');
      hintEl.className = 'shirt-configurator__group-hint';
      hintEl.textContent = 'Select a cuff for long sleeves.';
      groupEl.appendChild(hintEl);
    }

    const tilesEl = document.createElement('div');
    tilesEl.className = 'shirt-configurator__group-tiles';
    tilesEl.setAttribute('role', 'group');
    tilesEl.setAttribute('aria-label', group.label);

    for (const code of allowedCodes) {
      const meta = optionCatalog[code] || {};
      const isSelected = selectedCode === code;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shirt-configurator__option-btn';
      btn.dataset.optionKey = group.key;
      btn.dataset.optionCode = code;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

      if (meta.iconUrl) {
        const img = document.createElement('img');
        img.className = 'shirt-configurator__option-icon';
        img.src = meta.iconUrl;
        img.alt = '';
        img.width = 24;
        img.height = 24;
        img.loading = 'lazy';
        btn.appendChild(img);
      }

      const labelSpan = document.createElement('span');
      labelSpan.className = 'shirt-configurator__option-label';
      labelSpan.textContent = meta.name || code;
      btn.appendChild(labelSpan);

      if (meta.mostOpted === true) {
        const badge = document.createElement('span');
        badge.className = 'shirt-configurator__option-badge';
        badge.textContent = 'Most Opted';
        btn.appendChild(badge);
      }

      if (isSelected) {
        const check = document.createElement('span');
        check.className = 'shirt-configurator__option-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';
        btn.appendChild(check);
      }

      tilesEl.appendChild(btn);
    }

    groupEl.appendChild(tilesEl);

    const selectedMeta = selectedCode ? optionCatalog[selectedCode] : null;
    if (selectedMeta && (selectedMeta.name || selectedMeta.description)) {
      const descWrap = document.createElement('div');
      descWrap.className = 'shirt-configurator__option-desc-wrap';
      if (selectedMeta.name) {
        const descTitle = document.createElement('p');
        descTitle.className = 'shirt-configurator__option-desc-title';
        descTitle.textContent = selectedMeta.name;
        descWrap.appendChild(descTitle);
      }
      if (selectedMeta.description) {
        const descEl = document.createElement('p');
        descEl.className = 'shirt-configurator__option-desc';
        descEl.textContent = selectedMeta.description;
        descWrap.appendChild(descEl);
      }
      groupEl.appendChild(descWrap);
    }

    return groupEl;
  }

  function getVisibleSubTabsForCategory(category, allowedByKey, isShortSleeves) {
    return category.subTabs.filter(function (subTab) {
      if (isShortSleeves && (subTab.key === 'cuff' || subTab.key === 'cuff_stiffness')) {
        return false;
      }
      const codes = allowedByKey[subTab.key];
      return Array.isArray(codes) && codes.length > 0;
    });
  }

  function getCategorySummaryValue(category, state, optionCatalog) {
    const selectedOptions = state.designOptions || {};
    const isShortSleeves = selectedOptions.sleeves === 'SLV-SHRT';
    if (category.id === 'sleeves' && isShortSleeves) {
      const slvCode = selectedOptions.sleeves;
      return (slvCode && optionCatalog[slvCode]?.name) || 'Half Sleeves';
    }
    const primaryCode = selectedOptions[category.summaryKey];
    if (primaryCode) {
      return optionCatalog[primaryCode]?.name || primaryCode;
    }
    for (const subTab of category.subTabs) {
      const code = selectedOptions[subTab.key];
      if (code) return optionCatalog[code]?.name || code;
    }
    return 'Default';
  }

  function renderMainCategoryList(optionsContainer, optionCatalog, state) {
    if (!optionsContainer || !state.preset) return;
    optionsContainer.innerHTML = '';

    const allowedByKey = state.preset.allowedByKey || {};
    const selectedOptions = state.designOptions || {};
    const isShortSleeves = selectedOptions.sleeves === 'SLV-SHRT';

    const listEl = document.createElement('div');
    listEl.className = 'shirt-category-list';

    for (const category of DRAWER_CATEGORIES) {
      if (isShortSleeves && category.id === 'cuff') continue;
      const visibleSubTabs = getVisibleSubTabsForCategory(
        category,
        allowedByKey,
        isShortSleeves
      );
      if (visibleSubTabs.length === 0) continue;

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'shirt-category-row';
      rowBtn.dataset.drawerCategory = category.id;

      const labelEl = document.createElement('span');
      labelEl.className = 'shirt-category-row__label';
      labelEl.textContent = category.label;
      rowBtn.appendChild(labelEl);

      const valueEl = document.createElement('span');
      valueEl.className = 'shirt-category-row__value';
      valueEl.textContent = getCategorySummaryValue(category, state, optionCatalog);
      rowBtn.appendChild(valueEl);

      const chevronEl = document.createElement('span');
      chevronEl.className = 'shirt-category-row__chevron';
      chevronEl.setAttribute('aria-hidden', 'true');
      chevronEl.textContent = '›';
      rowBtn.appendChild(chevronEl);

      listEl.appendChild(rowBtn);
    }

    // Monogram category row
    const monoRow = document.createElement('button');
    monoRow.type = 'button';
    monoRow.className = 'shirt-category-row';
    monoRow.dataset.drawerCategory = 'monogram';

    const monoLabel = document.createElement('span');
    monoLabel.className = 'shirt-category-row__label';
    monoLabel.textContent = 'Monogram';
    monoRow.appendChild(monoLabel);

    const monoVal = document.createElement('span');
    monoVal.className = 'shirt-category-row__value';
    monoVal.textContent =
      state.monogram?.enabled && state.monogram?.text
        ? state.monogram.text
        : 'None';
    monoRow.appendChild(monoVal);

    const monoChev = document.createElement('span');
    monoChev.className = 'shirt-category-row__chevron';
    monoChev.setAttribute('aria-hidden', 'true');
    monoChev.textContent = '›';
    monoRow.appendChild(monoChev);
    listEl.appendChild(monoRow);

    // Sizing / Measurements category row
    const sizingRow = document.createElement('button');
    sizingRow.type = 'button';
    sizingRow.className = 'shirt-category-row';
    sizingRow.dataset.drawerCategory = 'sizing';

    const sizingLabel = document.createElement('span');
    sizingLabel.className = 'shirt-category-row__label';
    sizingLabel.textContent = 'Sizing / Measurements';
    sizingRow.appendChild(sizingLabel);

    const sizingVal = document.createElement('span');
    sizingVal.className = 'shirt-category-row__value';
    const sizing = state.sizing || {};
    if (sizing.sizingType === 'CUSTOM') {
      sizingVal.textContent = 'Custom Measurements';
    } else if (sizing.sizeCode) {
      sizingVal.textContent = `Standard (${sizing.sizeCode})`;
    } else {
      sizingVal.textContent = 'Select Size';
    }
    sizingRow.appendChild(sizingVal);

    const sizingChev = document.createElement('span');
    sizingChev.className = 'shirt-category-row__chevron';
    sizingChev.setAttribute('aria-hidden', 'true');
    sizingChev.textContent = '›';
    sizingRow.appendChild(sizingChev);
    listEl.appendChild(sizingRow);

    optionsContainer.appendChild(listEl);
  }

  function renderCategoryDrawerContent(bodyEl, titleEl, optionCatalog, state, drawerUi) {
    if (!bodyEl || !state.preset || !drawerUi.activeCategoryId) return;

    const category = DRAWER_CATEGORIES.find(
      (cat) => cat.id === drawerUi.activeCategoryId
    );
    if (!category) return;

    if (titleEl) {
      titleEl.textContent = category.label;
    }

    bodyEl.innerHTML = '';

    const allowedByKey = state.preset.allowedByKey || {};
    const draftOptions = drawerUi.draftOptions || state.designOptions || {};
    const isShortSleeves = draftOptions.sleeves === 'SLV-SHRT';

    const visibleSubTabs = getVisibleSubTabsForCategory(
      category,
      allowedByKey,
      isShortSleeves
    );
    if (visibleSubTabs.length === 0) return;

    if (!visibleSubTabs.some((t) => t.key === drawerUi.subTabKey)) {
      drawerUi.subTabKey = visibleSubTabs[0].key;
    }

    if (visibleSubTabs.length > 1) {
      const subTabsBar = document.createElement('div');
      subTabsBar.className = 'shirt-edit-panel__tabs shirt-edit-panel__tabs--sub';
      for (const subTab of visibleSubTabs) {
        const tabBtn = document.createElement('button');
        tabBtn.type = 'button';
        tabBtn.className = 'shirt-edit-panel__tab';
        tabBtn.dataset.drawerSubtab = subTab.key;
        tabBtn.setAttribute(
          'aria-selected',
          drawerUi.subTabKey === subTab.key ? 'true' : 'false'
        );
        tabBtn.textContent = subTab.label;
        subTabsBar.appendChild(tabBtn);
      }
      bodyEl.appendChild(subTabsBar);
    }

    const activeSubTab =
      visibleSubTabs.find((t) => t.key === drawerUi.subTabKey) || visibleSubTabs[0];
    const allowedCodes = allowedByKey[activeSubTab.key] || [];
    const selectedCode = draftOptions[activeSubTab.key] || null;
    const groupDef = DESIGN_OPTION_GROUPS.find((g) => g.key === activeSubTab.key) || {
      key: activeSubTab.key,
      label: activeSubTab.label,
    };

    bodyEl.appendChild(
      renderOptionGroupTiles(groupDef, allowedCodes, selectedCode, optionCatalog, {
        hideHeader: true,
      })
    );
  }

  function renderDesignOptions(optionsContainer, optionCatalog, state) {
    if (!optionsContainer || !state.preset) return;

    optionsContainer.innerHTML = '';

    const allowedByKey = state.preset.allowedByKey || {};
    const selectedOptions = state.designOptions || {};
    const isShortSleeves = selectedOptions.sleeves === 'SLV-SHRT';

    for (const group of DESIGN_OPTION_GROUPS) {
      if (
        isShortSleeves &&
        (group.key === 'cuff' || group.key === 'cuff_stiffness')
      ) {
        continue;
      }

      const allowedCodes = Array.isArray(allowedByKey[group.key])
        ? allowedByKey[group.key]
        : [];
      if (allowedCodes.length === 0) continue;

      const selectedCode = selectedOptions[group.key] || null;
      optionsContainer.appendChild(
        renderOptionGroupTiles(group, allowedCodes, selectedCode, optionCatalog)
      );
    }
  }

  function renderMonogram(monogramContainer, monogramOptions, state) {
    if (!monogramContainer) return;

    const textInput = monogramContainer.querySelector('[data-monogram-text]');
    const fontsContainer = monogramContainer.querySelector('[data-monogram-fonts]');
    const positionsContainer = monogramContainer.querySelector('[data-monogram-positions]');
    const monoState = state.monogram || { enabled: false, text: '', font: '', position: '' };
    const fonts = Array.isArray(monogramOptions?.fonts) ? monogramOptions.fonts : [];
    const positions = Array.isArray(monogramOptions?.positions) ? monogramOptions.positions : [];

    if (textInput && document.activeElement !== textInput) {
      textInput.value = monoState.text || '';
    }

    if (fontsContainer) {
      fontsContainer.innerHTML = '';
      for (const font of fonts) {
        const isSelected = monoState.font === font.name;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shirt-configurator__option-btn';
        btn.dataset.monogramFontCode = font.code;
        btn.dataset.monogramFontName = font.name;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = font.name;
        fontsContainer.appendChild(btn);
      }
    }

    if (positionsContainer) {
      positionsContainer.innerHTML = '';
      for (const pos of positions) {
        const isSelected = monoState.position === pos.name;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shirt-configurator__option-btn';
        btn.dataset.monogramPosCode = pos.code;
        btn.dataset.monogramPosName = pos.name;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = pos.name;
        positionsContainer.appendChild(btn);
      }
    }
  }

  function renderSizing(sizingContainer, bootstrapData, state) {
    if (!sizingContainer || !state.sizing) return;

    const sizing = state.sizing;
    const isCustom = sizing.sizingType === 'CUSTOM';

    const typeBtns = sizingContainer.querySelectorAll('[data-sizing-type]');
    typeBtns.forEach(function (btn) {
      btn.setAttribute(
        'aria-pressed',
        btn.dataset.sizingType === sizing.sizingType ? 'true' : 'false'
      );
    });

    const standardPanel = sizingContainer.querySelector('[data-sizing-standard-panel]');
    const customPanel = sizingContainer.querySelector('[data-sizing-custom-panel]');
    if (standardPanel) standardPanel.hidden = isCustom;
    if (customPanel) customPanel.hidden = !isCustom;

    const sizesContainer = sizingContainer.querySelector('[data-sizing-standard-sizes]');
    if (sizesContainer) {
      sizesContainer.innerHTML = '';
      const standardSizes = Array.isArray(bootstrapData.standardSizes)
        ? bootstrapData.standardSizes
        : [];
      for (const size of standardSizes) {
        const isSelected = sizing.sizeCode === size.code;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shirt-configurator__option-btn';
        btn.dataset.sizeCode = size.code;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = size.label;
        sizesContainer.appendChild(btn);
      }
    }

    const profilesWrap = sizingContainer.querySelector('[data-sizing-profiles-wrap]');
    const profilesContainer = sizingContainer.querySelector('[data-sizing-profiles]');
    const customer = bootstrapData.customer || {};
    const profiles =
      customer.isAuthenticated === true && Array.isArray(customer.profiles)
        ? customer.profiles
        : [];
    if (profilesWrap && profilesContainer) {
      profilesWrap.hidden = profiles.length === 0;
      profilesContainer.innerHTML = '';
      const activeProfileId = state.measurementProfile?.id || null;
      for (const profile of profiles) {
        const isSelected = activeProfileId === profile.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shirt-configurator__option-btn';
        btn.dataset.profileId = profile.id;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = profile.name;
        profilesContainer.appendChild(btn);
      }
    }

    const unitBtns = sizingContainer.querySelectorAll('[data-measurement-unit]');
    unitBtns.forEach(function (btn) {
      btn.setAttribute(
        'aria-pressed',
        btn.dataset.measurementUnit === sizing.unit ? 'true' : 'false'
      );
    });

    const measurementsContainer = sizingContainer.querySelector('[data-sizing-measurements]');
    if (measurementsContainer) {
      measurementsContainer.innerHTML = '';
      const activeMeasurements = sizing.measurements || {};
      const sectionId = sizingContainer.closest?.('[data-section-id]')?.dataset?.sectionId || 'sec';
      for (const field of MEASUREMENT_FIELDS) {
        const wrapper = document.createElement('div');
        wrapper.className = 'shirt-configurator__measurement-field';

        const inputId = `ShirtMeasurement-${sectionId}-${field.key}`;
        const label = document.createElement('label');
        label.className = 'shirt-configurator__measurement-label';
        label.setAttribute('for', inputId);
        label.textContent = `${field.label} (${sizing.unit})${field.required ? ' *' : ''}`;
        wrapper.appendChild(label);

        const input = document.createElement('input');
        input.type = 'number';
        input.step = '0.1';
        input.min = '0.1';
        input.id = inputId;
        input.className = 'shirt-configurator__measurement-input';
        input.dataset.measurementKey = field.key;
        if (field.required) input.required = true;
        const val = activeMeasurements[field.key];
        input.value = val !== undefined && val !== null ? String(val) : '';
        wrapper.appendChild(input);

        measurementsContainer.appendChild(wrapper);
      }
    }

    const heightsContainer = sizingContainer.querySelector('[data-sizing-heights]');
    if (heightsContainer) {
      heightsContainer.innerHTML = '';
      const heights = Array.isArray(bootstrapData.heights) ? bootstrapData.heights : [];
      for (const h of heights) {
        const isSelected = sizing.heightLabel === h.label;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shirt-configurator__option-btn';
        btn.dataset.heightLabel = h.label;
        btn.dataset.heightCm = String(h.cm);
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        btn.textContent = h.label;
        heightsContainer.appendChild(btn);
      }
    }
  }

  function createPreviewController(previewRoot, optionCatalog) {
    if (!previewRoot) {
      return { render() {}, setView() {} };
    }

    const manifestScript = previewRoot.querySelector('[data-shirt-preview-manifest]');
    const stageEl = previewRoot.querySelector('[data-shirt-preview-stage]');
    const noteEl = previewRoot.querySelector('[data-shirt-preview-note]');
    const viewBtns = Array.from(previewRoot.querySelectorAll('[data-preview-view]'));
    const layers = new Map();
    previewRoot.querySelectorAll('[data-preview-layer]').forEach((img) => {
      layers.set(img.dataset.previewLayer, img);
    });

    let manifest = null;
    if (manifestScript) {
      try {
        manifest = JSON.parse(manifestScript.textContent);
      } catch (e) {
        manifest = null;
      }
    }

    let activeView = 'front';
    let lastState = null;

    function setLayer(layerId, url, isVisible) {
      const img = layers.get(layerId);
      if (!img) return;
      if (!url || !isVisible) {
        img.hidden = true;
        return;
      }
      if (img.dataset.currentSrc !== url) {
        img.dataset.currentSrc = url;
        img.src = url;
      }
      img.hidden = false;
    }

    function render(state) {
      if (!state || !manifest) return;
      lastState = state;
      const opts = state.designOptions || {};
      const notes = [];

      const isFront = activeView === 'front';
      const isBack = activeView === 'back';

      viewBtns.forEach((btn) => {
        btn.setAttribute('aria-pressed', btn.dataset.previewView === activeView ? 'true' : 'false');
      });

      const base = manifest.base || {};
      const collarCode = opts.collar;
      const topButtonCode = opts.top_button;
      const sleeveCode = opts.sleeves;
      const cuffCode = opts.cuff;
      const placketCode = opts.placket;
      const pocketCode = opts.pocket;
      const backCode = opts.back;

      // Front base & top button
      setLayer('base', base.front, isFront);
      const topBtnUrl = topButtonCode ? manifest.top_button?.[topButtonCode] : null;
      setLayer('collar-base', topBtnUrl, isFront && Boolean(topBtnUrl));

      // Collar: Bandhgala (COL-BAND) uses base collar (no z:9 overlay)
      if (collarCode === 'COL-BAND') {
        setLayer('collar', null, false);
      } else if (collarCode && Object.prototype.hasOwnProperty.call(manifest.collar || {}, collarCode)) {
        setLayer('collar', manifest.collar[collarCode], isFront);
      } else {
        setLayer('collar', null, false);
        if (isFront && collarCode) {
          notes.push(`Collar preview unavailable for ${optionCatalog?.[collarCode]?.name || collarCode}`);
        }
      }

      // Sleeves
      const sleeveUrl = sleeveCode ? manifest.sleeves?.[sleeveCode] : null;
      setLayer('sleeve', sleeveUrl, isFront && Boolean(sleeveUrl));

      // Cuffs: hidden when half sleeves (SLV-SHRT) or no cuff selected
      const isShortSleeves = sleeveCode === 'SLV-SHRT';
      if (isShortSleeves || !cuffCode) {
        setLayer('cuff', null, false);
      } else if (Object.prototype.hasOwnProperty.call(manifest.cuff || {}, cuffCode)) {
        setLayer('cuff', manifest.cuff[cuffCode], isFront);
      } else {
        setLayer('cuff', null, false);
        if (isFront) {
          notes.push(`Cuff preview unavailable for ${optionCatalog?.[cuffCode]?.name || cuffCode}`);
        }
      }

      // Placket
      if (placketCode && Object.prototype.hasOwnProperty.call(manifest.placket || {}, placketCode)) {
        setLayer('placket', manifest.placket[placketCode], isFront);
      } else {
        setLayer('placket', null, false);
        if (isFront && placketCode) {
          notes.push(`Placket preview unavailable for ${optionCatalog?.[placketCode]?.name || placketCode}`);
        }
      }

      // Pocket: PKT-NONE omits overlay
      if (!pocketCode || pocketCode === 'PKT-NONE') {
        setLayer('pocket', null, false);
      } else if (Object.prototype.hasOwnProperty.call(manifest.pocket || {}, pocketCode)) {
        setLayer('pocket', manifest.pocket[pocketCode], isFront);
      } else {
        setLayer('pocket', null, false);
        if (isFront) {
          notes.push(`Pocket preview unavailable for ${optionCatalog?.[pocketCode]?.name || pocketCode}`);
        }
      }

      // Back view
      setLayer('back-base', base.backBase, isBack);
      if (isBack && isShortSleeves) {
        setLayer('back-sleeve', null, false);
        notes.push('Back half-sleeve preview unavailable');
      } else {
        setLayer('back-sleeve', base.backLongSleeve, isBack);
      }

      if (backCode && Object.prototype.hasOwnProperty.call(manifest.back || {}, backCode)) {
        setLayer('back-style', manifest.back[backCode], isBack);
      } else {
        setLayer('back-style', null, false);
        if (isBack && backCode) {
          notes.push(`Back style preview unavailable for ${optionCatalog?.[backCode]?.name || backCode}`);
        }
      }

      if (stageEl) {
        const presetLabel = state.preset?.name || 'Custom shirt';
        stageEl.setAttribute('aria-label', `${presetLabel} ${activeView} view preview`);
      }

      if (noteEl) {
        noteEl.textContent = notes.join(' · ');
        noteEl.hidden = notes.length === 0;
      }
    }

    function setView(nextView) {
      if (nextView !== 'front' && nextView !== 'back') return;
      if (activeView === nextView) return;
      activeView = nextView;
      if (lastState) {
        render(lastState);
      }
    }

    previewRoot.addEventListener('click', function (event) {
      const btn = event.target?.closest?.('[data-preview-view]');
      if (!btn) return;
      setView(btn.dataset.previewView);
    });

    return { render, setView };
  }

  async function mountConfigurator(root) {
    if (!root || root.dataset.initialized === 'true') return;
    root.dataset.initialized = 'true';

    const sectionId = root.dataset.sectionId;
    const triggerBtn = root.querySelector('[data-shirt-configurator-trigger]');
    const panelEl = root.querySelector('[data-shirt-configurator-panel]');
    const closeBtn = root.querySelector('[data-shirt-configurator-close]');
    const statusEl = root.querySelector('[data-shirt-configurator-status]');
    const presetsContainer = root.querySelector('[data-shirt-configurator-presets]');
    const optionsContainer = root.querySelector('[data-shirt-configurator-options]');
    const monogramContainer = root.querySelector('[data-shirt-configurator-monogram]');
    const sizingContainer = root.querySelector('[data-shirt-configurator-sizing]');
    const previewRoot =
      root.querySelector('[data-shirt-configurator-preview]') ||
      root.closest?.('[data-shirt-drawer-content]')?.querySelector('[data-shirt-configurator-preview]');
    const summaryEl = root.querySelector('[data-shirt-configurator-summary]');

    if (!sectionId || !triggerBtn || !panelEl) return;

    function openPanel() {
      panelEl.hidden = false;
      triggerBtn.setAttribute('aria-expanded', 'true');
      const activeBtn =
        presetsContainer?.querySelector('[aria-pressed="true"]') ||
        presetsContainer?.querySelector('button') ||
        closeBtn;
      if (activeBtn && typeof activeBtn.focus === 'function') {
        activeBtn.focus();
      }
    }

    function closePanel(restoreFocus = false) {
      panelEl.hidden = true;
      triggerBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus && typeof triggerBtn.focus === 'function') {
        triggerBtn.focus();
      }
    }

    triggerBtn.addEventListener('click', function () {
      if (panelEl.hidden) {
        openPanel();
      } else {
        closePanel(false);
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        closePanel(true);
      });
    }

    panelEl.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel(true);
      }
    });

    const dataScript = document.getElementById(`ShirtConfiguratorData-${sectionId}`);
    if (!dataScript) {
      setStatus(statusEl, 'Configurator data is unavailable.', true);
      return;
    }

    if (typeof globalScope.createShirtConfiguratorStore !== 'function') {
      setStatus(statusEl, 'Configurator state module failed to load.', true);
      return;
    }

    try {
      setStatus(statusEl, 'Loading configurator options...');
      const bootstrapData = JSON.parse(dataScript.textContent);

      if (!Array.isArray(bootstrapData.heights)) {
        if (!bootstrapData.heightsAssetUrl) {
          throw new Error('Missing heightsAssetUrl in configurator bootstrap.');
        }
        const response = await fetch(bootstrapData.heightsAssetUrl);
        if (!response.ok) {
          throw new Error(`Failed to load heights (${response.status}).`);
        }
        bootstrapData.heights = await response.json();
      }

      const store = globalScope.createShirtConfiguratorStore(bootstrapData);
      storesBySection.set(sectionId, store);

      const optionCatalog = bootstrapData.optionCatalog || {};
      const monogramOptions = bootstrapData.monogramOptions || { fonts: [], positions: [] };
      const previewController = createPreviewController(previewRoot, optionCatalog);
      const isDrawerMode = true;
      const presetsSection = presetsContainer?.closest?.('.shirt-configurator__section') || null;
      const optionsSection = optionsContainer?.closest?.('.shirt-configurator__section') || null;
      const monogramSection = monogramContainer?.closest?.('.shirt-configurator__section') || null;
      const sizingSection = sizingContainer?.closest?.('.shirt-configurator__section') || null;

      const drawerUi = {
        activeCategoryId: null,
        showEditDesign: false,
        subTabKey: null,
        draftOptions: null,
        committedMonogram: null,
        committedSizing: null,
      };

      let categoryDrawer = null;
      let categoryDrawerTitle = null;
      let categoryDrawerBody = null;

      function restoreMovedSections() {
        if (monogramSection && monogramSection.parentNode !== panelEl) {
          panelEl.appendChild(monogramSection);
        }
        if (sizingSection && sizingSection.parentNode !== panelEl) {
          panelEl.appendChild(sizingSection);
        }
      }

      function commitDraftOptions() {
        if (!drawerUi.draftOptions) return;
        const currentOptions = store.getState().designOptions || {};
        const draft = drawerUi.draftOptions;
        if (draft.sleeves && draft.sleeves !== currentOptions.sleeves) {
          try {
            store.setDesignOption('sleeves', draft.sleeves);
          } catch (err) {
            setStatus(statusEl, err.message || 'Unable to save sleeves.', true);
          }
        }
        for (const [k, v] of Object.entries(draft)) {
          if (k === 'sleeves' || !v) continue;
          if (store.getState().designOptions?.[k] !== v) {
            try {
              store.setDesignOption(k, v);
            } catch (_err) {
              // ignore incompatible key when switching sleeves
            }
          }
        }
      }

      commitDraftBySection.set(sectionId, commitDraftOptions);

      function closeCategoryDrawer() {
        const prevCategoryId = drawerUi.activeCategoryId;
        drawerUi.activeCategoryId = null;
        drawerUi.subTabKey = null;
        drawerUi.draftOptions = null;
        drawerUi.committedMonogram = null;
        drawerUi.committedSizing = null;
        restoreMovedSections();
        if (categoryDrawer) {
          categoryDrawer.classList.remove('is-open');
          categoryDrawer.hidden = true;
          categoryDrawer.setAttribute('aria-hidden', 'true');
        }
        if (prevCategoryId === 'back') {
          previewController.setView('front');
        }
        previewController.render(store.getState());
        syncDrawerLayout();
      }

      function openCategoryDrawer(categoryId) {
        if (!isDrawerMode || !categoryDrawer) return;
        const state = store.getState();
        drawerUi.activeCategoryId = categoryId;
        if (categoryId === 'back') {
          previewController.setView('back');
        } else if (categoryId !== 'sizing') {
          previewController.setView('front');
        }
        drawerUi.subTabKey = null;
        if (!drawerUi.draftOptions) {
          drawerUi.draftOptions = Object.assign({}, state.designOptions || {});
        }
        drawerUi.committedMonogram = Object.assign({}, state.monogram || {});
        drawerUi.committedSizing = state.sizing
          ? JSON.parse(JSON.stringify(state.sizing))
          : null;

        restoreMovedSections();

        if (categoryId === 'monogram') {
          if (categoryDrawerTitle) categoryDrawerTitle.textContent = 'Monogram';
          if (categoryDrawerBody) {
            categoryDrawerBody.innerHTML = '';
            if (monogramSection) {
              monogramSection.hidden = false;
              categoryDrawerBody.appendChild(monogramSection);
            }
          }
        } else if (categoryId === 'sizing') {
          if (categoryDrawerTitle) categoryDrawerTitle.textContent = 'Sizing / Measurements';
          if (categoryDrawerBody) {
            categoryDrawerBody.innerHTML = '';
            if (sizingSection) {
              sizingSection.hidden = false;
              categoryDrawerBody.appendChild(sizingSection);
            }
          }
        } else {
          renderCategoryDrawerContent(
            categoryDrawerBody,
            categoryDrawerTitle,
            optionCatalog,
            state,
            drawerUi
          );
        }

        categoryDrawer.hidden = false;
        categoryDrawer.setAttribute('aria-hidden', 'false');
        categoryDrawer.classList.add('is-open');
        syncDrawerLayout();
      }

      function syncDrawerLayout() {
        if (!isDrawerMode) return;
        const isSubOpen = Boolean(drawerUi.activeCategoryId);
        if (presetsSection) {
          presetsSection.hidden = isSubOpen || drawerUi.showEditDesign;
        }
        if (optionsSection) {
          const shouldShowOptions = !isSubOpen && drawerUi.showEditDesign;
          optionsSection.hidden = !shouldShowOptions;
          optionsSection.classList.toggle('is-slide-in', shouldShowOptions);
        }
        if (monogramSection && drawerUi.activeCategoryId !== 'monogram') {
          monogramSection.hidden = true;
        }
        if (sizingSection && drawerUi.activeCategoryId !== 'sizing') {
          sizingSection.hidden = true;
        }
      }

      if (isDrawerMode) {
        root.classList.add('shirt-configurator--drawer');

        if (optionsSection) {
          const existingLabel = optionsSection.querySelector('.shirt-configurator__section-label');
          if (existingLabel) existingLabel.hidden = true;

          const editHeader = document.createElement('div');
          editHeader.className = 'shirt-edit-design-header';

          const backToPresetsBtn = document.createElement('button');
          backToPresetsBtn.type = 'button';
          backToPresetsBtn.className = 'shirt-category-drawer__back shirt-edit-design-back';
          backToPresetsBtn.setAttribute('data-drawer-back-presets', '');
          backToPresetsBtn.textContent = '← Presets';
          backToPresetsBtn.addEventListener('click', function () {
            drawerUi.showEditDesign = false;
            syncDrawerLayout();
          });
          editHeader.appendChild(backToPresetsBtn);

          const editTitle = document.createElement('span');
          editTitle.className = 'shirt-configurator__section-label';
          editTitle.textContent = 'EDIT DESIGN';
          editTitle.style.margin = '0';
          editHeader.appendChild(editTitle);

          optionsSection.insertBefore(editHeader, optionsSection.firstChild);
        }

        syncDrawerLayout();

        categoryDrawer = document.createElement('div');
        categoryDrawer.className = 'shirt-category-drawer';
        categoryDrawer.setAttribute('data-shirt-category-drawer', '');
        categoryDrawer.setAttribute('aria-hidden', 'true');
        categoryDrawer.hidden = true;

        const catHeader = document.createElement('div');
        catHeader.className = 'shirt-category-drawer__header';

        const catBackBtn = document.createElement('button');
        catBackBtn.type = 'button';
        catBackBtn.className = 'shirt-category-drawer__back';
        catBackBtn.dataset.drawerAction = 'category-back';
        catBackBtn.textContent = '← Back';
        catHeader.appendChild(catBackBtn);

        categoryDrawerTitle = document.createElement('h3');
        categoryDrawerTitle.className = 'shirt-category-drawer__title';
        categoryDrawerTitle.dataset.categoryDrawerTitle = '';
        catHeader.appendChild(categoryDrawerTitle);
        categoryDrawer.appendChild(catHeader);

        categoryDrawerBody = document.createElement('div');
        categoryDrawerBody.className = 'shirt-category-drawer__body';
        categoryDrawerBody.dataset.categoryDrawerBody = '';
        categoryDrawer.appendChild(categoryDrawerBody);

        const catFooter = document.createElement('div');
        catFooter.className = 'shirt-category-drawer__footer';

        const catCancelBtn = document.createElement('button');
        catCancelBtn.type = 'button';
        catCancelBtn.className = 'shirt-category-drawer__cancel';
        catCancelBtn.dataset.drawerAction = 'category-back';
        catCancelBtn.textContent = 'CANCEL';
        catFooter.appendChild(catCancelBtn);

        const catSaveBtn = document.createElement('button');
        catSaveBtn.type = 'button';
        catSaveBtn.className = 'shirt-category-drawer__save';
        catSaveBtn.dataset.drawerAction = 'category-save';
        catSaveBtn.textContent = 'SAVE';
        catFooter.appendChild(catSaveBtn);
        categoryDrawer.appendChild(catFooter);

        panelEl.appendChild(categoryDrawer);

        categoryDrawer.addEventListener('click', function (event) {
          const actionBtn = event.target?.closest?.('[data-drawer-action]');
          if (actionBtn) {
            const action = actionBtn.dataset.drawerAction;
            if (action === 'category-back') {
              if (drawerUi.activeCategoryId === 'monogram' && drawerUi.committedMonogram) {
                try {
                  store.setMonogram(drawerUi.committedMonogram);
                } catch (_err) {
                  // ignore
                }
              } else if (drawerUi.activeCategoryId === 'sizing' && drawerUi.committedSizing) {
                const prev = drawerUi.committedSizing;
                try {
                  if (prev.sizingType) store.setSizingType(prev.sizingType);
                  if (prev.sizingType === 'STANDARD' && prev.sizeCode) {
                    store.setStandardSize(prev.sizeCode);
                  } else if (prev.sizingType === 'CUSTOM') {
                    if (prev.unit) store.setMeasurementUnit(prev.unit);
                    if (prev.measurements) {
                      for (const [mk, mv] of Object.entries(prev.measurements)) {
                        store.setMeasurement(mk, mv);
                      }
                    }
                  }
                  if (prev.heightLabel && prev.heightCm) {
                    store.setHeight(prev.heightLabel, prev.heightCm);
                  }
                } catch (_err) {
                  // ignore
                }
              }
              closeCategoryDrawer();
              return;
            }

            if (action === 'category-save') {
              const catId = drawerUi.activeCategoryId;
              if (catId && catId !== 'monogram' && catId !== 'sizing') {
                commitDraftOptions();
              }
              closeCategoryDrawer();
              return;
            }
          }

          const subTabBtn = event.target?.closest?.('[data-drawer-subtab]');
          if (subTabBtn) {
            drawerUi.subTabKey = subTabBtn.dataset.drawerSubtab;
            renderCategoryDrawerContent(
              categoryDrawerBody,
              categoryDrawerTitle,
              optionCatalog,
              store.getState(),
              drawerUi
            );
            return;
          }

          const optBtn = event.target?.closest?.('[data-option-key][data-option-code]');
          if (optBtn && drawerUi.draftOptions) {
            const key = optBtn.dataset.optionKey;
            const code = optBtn.dataset.optionCode;
            drawerUi.draftOptions[key] = code;
            if (key === 'sleeves' && code === 'SLV-SHRT') {
              delete drawerUi.draftOptions.cuff;
              delete drawerUi.draftOptions.cuff_stiffness;
            }
            const committedState = store.getState();
            previewController.render(
              Object.assign({}, committedState, { designOptions: drawerUi.draftOptions })
            );
            renderCategoryDrawerContent(
              categoryDrawerBody,
              categoryDrawerTitle,
              optionCatalog,
              committedState,
              drawerUi
            );
          }
        });
      }

      // Single delegated click listener for presets (avoids duplicate handlers)
      if (presetsContainer) {
        presetsContainer.addEventListener('click', function (event) {
          const btn = event.target?.closest?.('[data-preset-handle]');
          if (!btn) return;
          try {
            setStatus(statusEl, '');
            store.selectPreset(btn.dataset.presetHandle);
            if (isDrawerMode) {
              drawerUi.showEditDesign = true;
              syncDrawerLayout();
            }
          } catch (err) {
            setStatus(statusEl, err.message || 'Unable to select preset.', true);
          }
        });
      }

      // Single delegated click listener for design options / main category rows
      if (optionsContainer) {
        optionsContainer.addEventListener('click', function (event) {
          if (isDrawerMode) {
            const catBtn = event.target?.closest?.('[data-drawer-category]');
            if (catBtn) {
              openCategoryDrawer(catBtn.dataset.drawerCategory);
            }
            return;
          }

          const btn = event.target?.closest?.('[data-option-key][data-option-code]');
          if (!btn) return;
          try {
            setStatus(statusEl, '');
            store.setDesignOption(btn.dataset.optionKey, btn.dataset.optionCode);
          } catch (err) {
            setStatus(statusEl, err.message || 'Unable to select option.', true);
          }
        });
      }

      // Single input + delegated click listeners for monogram
      if (monogramContainer) {
        const monogramTextInput = monogramContainer.querySelector('[data-monogram-text]');
        if (monogramTextInput) {
          monogramTextInput.addEventListener('input', function () {
            const current = store.getState().monogram || {};
            const trimmed = monogramTextInput.value.trim();
            try {
              setStatus(statusEl, '');
              store.setMonogram({
                enabled: trimmed.length > 0,
                text: trimmed,
                font: current.font || monogramOptions.fonts?.[0]?.name || '',
                position: current.position || monogramOptions.positions?.[0]?.name || '',
              });
            } catch (err) {
              setStatus(statusEl, err.message || 'Invalid monogram text.', true);
            }
          });
        }

        monogramContainer.addEventListener('click', function (event) {
          const fontBtn = event.target?.closest?.('[data-monogram-font-name]');
          const posBtn = event.target?.closest?.('[data-monogram-pos-name]');
          if (!fontBtn && !posBtn) return;

          const current = store.getState().monogram || {};
          const currentText = (current.text || '').trim();
          try {
            setStatus(statusEl, '');
            store.setMonogram({
              enabled: currentText.length > 0,
              text: currentText,
              font: fontBtn ? fontBtn.dataset.monogramFontName : current.font || '',
              position: posBtn ? posBtn.dataset.monogramPosName : current.position || '',
            });
          } catch (err) {
            setStatus(statusEl, err.message || 'Unable to update monogram.', true);
          }
        });
      }

      // Single delegated click + change listeners for sizing
      if (sizingContainer) {
        sizingContainer.addEventListener('click', function (event) {
          const typeBtn = event.target?.closest?.('[data-sizing-type]');
          const sizeBtn = event.target?.closest?.('[data-size-code]');
          const profileBtn = event.target?.closest?.('[data-profile-id]');
          const unitBtn = event.target?.closest?.('[data-measurement-unit]');
          const heightBtn = event.target?.closest?.('[data-height-label][data-height-cm]');

          try {
            if (typeBtn) {
              setStatus(statusEl, '');
              store.setSizingType(typeBtn.dataset.sizingType);
            } else if (sizeBtn) {
              setStatus(statusEl, '');
              store.setStandardSize(sizeBtn.dataset.sizeCode);
            } else if (profileBtn) {
              setStatus(statusEl, '');
              store.selectMeasurementProfile(profileBtn.dataset.profileId);
            } else if (unitBtn) {
              setStatus(statusEl, '');
              store.setMeasurementUnit(unitBtn.dataset.measurementUnit);
            } else if (heightBtn) {
              setStatus(statusEl, '');
              store.setHeight(
                heightBtn.dataset.heightLabel,
                Number(heightBtn.dataset.heightCm)
              );
            }
          } catch (err) {
            setStatus(statusEl, err.message || 'Unable to update sizing.', true);
          }
        });

        sizingContainer.addEventListener('change', function (event) {
          const input = event.target?.closest?.('[data-measurement-key]');
          if (!input) return;
          const key = input.dataset.measurementKey;
          const raw = input.value.trim();
          try {
            setStatus(statusEl, '');
            store.setMeasurement(key, raw === '' ? null : raw);
          } catch (err) {
            setStatus(statusEl, err.message || 'Invalid measurement.', true);
          }
        });
      }

      const renderFromState = function (state) {
        previewController.render(state);
        renderPresets(
          presetsContainer,
          summaryEl,
          bootstrapData.presets || [],
          state,
          optionCatalog,
          isDrawerMode
        );
        if (isDrawerMode) {
          renderMainCategoryList(optionsContainer, optionCatalog, state);
        } else {
          renderDesignOptions(optionsContainer, optionCatalog, state);
        }
        renderMonogram(monogramContainer, monogramOptions, state);
        renderSizing(sizingContainer, bootstrapData, state);
        syncDrawerLayout();
      };

      store.subscribe(renderFromState);
      renderFromState(store.getState());
      setStatus(statusEl, '');
    } catch (err) {
      setStatus(
        statusEl,
        err && err.message ? err.message : 'Unable to initialize configurator.',
        true
      );
    }
  }

  function initShirtConfigurators(scope = document) {
    const roots = scope.querySelectorAll('[data-shirt-configurator]');
    roots.forEach(function (root) {
      mountConfigurator(root);
    });
  }

  globalScope.getShirtConfiguratorStore = function (sectionId) {
    return storesBySection.get(sectionId) || null;
  };

  globalScope.initShirtConfigurators = initShirtConfigurators;

  globalScope.commitShirtConfiguratorDraft = function (sectionId) {
    const fn = commitDraftBySection.get(sectionId);
    if (typeof fn === 'function') fn();
  };

  globalScope.destroyShirtConfigurator = function (sectionId) {
    storesBySection.delete(sectionId);
    commitDraftBySection.delete(sectionId);
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        initShirtConfigurators(document);
      });
    } else {
      initShirtConfigurators(document);
    }

    document.addEventListener('shopify:section:load', function (event) {
      if (event && event.target) {
        initShirtConfigurators(event.target);
      }
    });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
