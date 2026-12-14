/**
 * Pure JavaScript state store for Custom Shirt Studio.
 *
 * Zero DOM dependencies. Uses an IIFE to avoid global lexical scope collisions
 * while exposing the public API on the global object (for Dawn scripts) and
 * via CommonJS exports for testing.
 */
(function (globalScope) {
  'use strict';

  const SHIRT_CONFIGURATOR_SIZING_TYPES = Object.freeze({
    STANDARD: 'STANDARD',
    CUSTOM: 'CUSTOM',
  });

  const FALLBACK_DESIGN_OPTION_KEYS = Object.freeze([
    'collar',
    'collar_stiffness',
    'top_button',
    'cuff',
    'cuff_stiffness',
    'sleeves',
    'placket',
    'placket_stay',
    'pocket',
    'buttons',
    'thread',
    'back',
    'bottom',
    'length',
    'collar_piping',
    'collar_contrast',
    'cuff_contrast',
    'placket_contrast',
    'elbow',
    'gusset',
  ]);

  function resolveDesignOptionKeys() {
    if (
      globalScope &&
      Array.isArray(globalScope.SHIRT_DESIGN_OPTION_KEYS)
    ) {
      return globalScope.SHIRT_DESIGN_OPTION_KEYS;
    }
    if (typeof require === 'function') {
      try {
        const serializer = require('./shirt-cart-properties.js');
        if (serializer && Array.isArray(serializer.SHIRT_DESIGN_OPTION_KEYS)) {
          return serializer.SHIRT_DESIGN_OPTION_KEYS;
        }
      } catch (_) {
        // Fallback if serializer is not co-located in test environment
      }
    }
    return FALLBACK_DESIGN_OPTION_KEYS;
  }

  const DESIGN_OPTION_KEYS = resolveDesignOptionKeys();
  const DESIGN_OPTION_KEY_SET = new Set(DESIGN_OPTION_KEYS);

  const CUSTOM_REQUIRED_MEASUREMENT_KEYS = Object.freeze([
    'collar',
    'chest',
    'waist',
    'shoulder',
    'sleeve_length',
    'shirt_length',
  ]);

  const OPTIONAL_MEASUREMENT_KEYS = Object.freeze(['hip', 'bicep', 'wrist']);

  const ALL_EDITABLE_MEASUREMENT_KEYS = Object.freeze([
    ...CUSTOM_REQUIRED_MEASUREMENT_KEYS,
    ...OPTIONAL_MEASUREMENT_KEYS,
  ]);
  const EDITABLE_MEASUREMENT_KEY_SET = new Set(ALL_EDITABLE_MEASUREMENT_KEYS);

  const ALLOWED_UNITS = Object.freeze(['in', 'cm']);
  const ALLOWED_MONOGRAM_KEYS = new Set([
    'enabled',
    'text',
    'position',
    'font',
    'color',
  ]);

  class ShirtConfiguratorStateError extends Error {
    /**
     * @param {string} message
     * @param {string} [field]
     * @param {string} [code]
     */
    constructor(message, field = null, code = 'INVALID_STATE_ACTION') {
      super(message);
      this.name = 'ShirtConfiguratorStateError';
      this.field = field;
      this.code = code;
    }
  }

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function isValidNonEmptyString(value) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return trimmed.length > 0 && trimmed !== 'undefined' && trimmed !== 'null';
  }

  function requireNonEmptyString(value, fieldName, code) {
    if (!isValidNonEmptyString(value)) {
      throw new ShirtConfiguratorStateError(
        `Missing or invalid string for "${fieldName}".`,
        fieldName,
        code
      );
    }
    return value.trim();
  }

  function parsePositiveNumber(value, fieldName, code) {
    if (
      value === null ||
      value === undefined ||
      value === '' ||
      typeof value === 'boolean'
    ) {
      throw new ShirtConfiguratorStateError(
        `Invalid positive number for "${fieldName}".`,
        fieldName,
        code
      );
    }
    const num = typeof value === 'number' ? value : Number(String(value).trim());
    if (!Number.isFinite(num) || num <= 0) {
      throw new ShirtConfiguratorStateError(
        `Invalid positive number for "${fieldName}".`,
        fieldName,
        code
      );
    }
    return num;
  }

  function deepClone(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map((item) => deepClone(item));
    const copy = {};
    for (const key of Object.keys(value)) {
      copy[key] = deepClone(value[key]);
    }
    return copy;
  }

  function deepFreeze(value) {
    if (value === null || typeof value !== 'object') return value;
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      if (!Object.isFrozen(value[key])) {
        deepFreeze(value[key]);
      }
    }
    return value;
  }

  function validateCalendarDate(value) {
    const dateStr = requireNonEmptyString(value, 'shipByDate', 'INVALID_DATE');
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!match) {
      throw new ShirtConfiguratorStateError(
        'Invalid "shipByDate". Expected YYYY-MM-DD format.',
        'shipByDate',
        'INVALID_DATE'
      );
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() + 1 !== month ||
      parsed.getUTCDate() !== day
    ) {
      throw new ShirtConfiguratorStateError(
        `Invalid calendar date "${dateStr}" for "shipByDate".`,
        'shipByDate',
        'INVALID_DATE'
      );
    }
    return dateStr;
  }

  function indexByKey(collection, keyField, label) {
    const map = {};
    if (Array.isArray(collection)) {
      for (const item of collection) {
        if (!isPlainObject(item)) {
          throw new ShirtConfiguratorStateError(
            `Invalid entry in "${label}".`,
            label
          );
        }
        const key = requireNonEmptyString(item[keyField], `${label}.${keyField}`);
        map[key] = deepClone(item);
      }
      return map;
    }
    if (isPlainObject(collection)) {
      for (const [key, item] of Object.entries(collection)) {
        if (!isPlainObject(item)) {
          throw new ShirtConfiguratorStateError(
            `Invalid entry "${key}" in "${label}".`,
            label
          );
        }
        const cloned = deepClone(item);
        if (!cloned[keyField]) cloned[keyField] = key;
        map[key] = cloned;
      }
      return map;
    }
    throw new ShirtConfiguratorStateError(
      `Missing or invalid "${label}" collection.`,
      label
    );
  }

  function computeIsEdited(designOptions, presetDefaults) {
    const allKeys = new Set([
      ...Object.keys(presetDefaults),
      ...Object.keys(designOptions),
    ]);
    for (const key of allKeys) {
      if (designOptions[key] !== presetDefaults[key]) {
        return true;
      }
    }
    return false;
  }

  function validatePresetRecord(rawPreset, handle) {
    const name = requireNonEmptyString(
      rawPreset.name,
      `presets.${handle}.name`
    );
    if (!isPlainObject(rawPreset.defaultOptions)) {
      throw new ShirtConfiguratorStateError(
        `Preset "${handle}" is missing "defaultOptions".`,
        `presets.${handle}.defaultOptions`
      );
    }
    if (!isPlainObject(rawPreset.allowedOptions)) {
      throw new ShirtConfiguratorStateError(
        `Preset "${handle}" is missing "allowedOptions".`,
        `presets.${handle}.allowedOptions`
      );
    }

    const defaults = {};
    for (const [key, code] of Object.entries(rawPreset.defaultOptions)) {
      if (!DESIGN_OPTION_KEY_SET.has(key)) {
        throw new ShirtConfiguratorStateError(
          `Unknown design option key "${key}" in preset "${handle}".`,
          `presets.${handle}.defaultOptions.${key}`
        );
      }
      if (code === undefined || code === null || code === '') continue;
      defaults[key] = requireNonEmptyString(
        code,
        `presets.${handle}.defaultOptions.${key}`
      );
    }

    const allowedByKey = {};
    for (const [key, list] of Object.entries(rawPreset.allowedOptions)) {
      if (!DESIGN_OPTION_KEY_SET.has(key)) {
        throw new ShirtConfiguratorStateError(
          `Unknown allowed option key "${key}" in preset "${handle}".`,
          `presets.${handle}.allowedOptions.${key}`
        );
      }
      if (!Array.isArray(list)) {
        throw new ShirtConfiguratorStateError(
          `Allowed options for "${key}" in preset "${handle}" must be an array.`,
          `presets.${handle}.allowedOptions.${key}`
        );
      }
      allowedByKey[key] = list.map((code, idx) =>
        requireNonEmptyString(
          code,
          `presets.${handle}.allowedOptions.${key}[${idx}]`
        )
      );
    }

    for (const [key, code] of Object.entries(defaults)) {
      const allowed = allowedByKey[key];
      if (!Array.isArray(allowed) || !allowed.includes(code)) {
        throw new ShirtConfiguratorStateError(
          `Default option "${code}" for "${key}" in preset "${handle}" must be included in allowedOptions.`,
          `presets.${handle}.defaultOptions.${key}`,
          'INVALID_PRESET_DEFAULT'
        );
      }
    }

    return { handle, name, defaults, allowedByKey };
  }

  /**
   * Creates an isolated, pure state store for Custom Shirt Studio.
   *
   * @param {object} bootstrapData
   */
  function createShirtConfiguratorStore(bootstrapData) {
    if (!isPlainObject(bootstrapData)) {
      throw new ShirtConfiguratorStateError(
        'Missing or invalid "bootstrapData" object.',
        'bootstrapData'
      );
    }

    const fabricsMap = indexByKey(bootstrapData.fabrics, 'handle', 'fabrics');
    const fabricHandles = Object.keys(fabricsMap);
    if (fabricHandles.length === 0) {
      throw new ShirtConfiguratorStateError(
        '"bootstrapData.fabrics" must contain at least one fabric.',
        'fabrics'
      );
    }

    const presetsRawMap = indexByKey(bootstrapData.presets, 'handle', 'presets');
    const presetsMap = {};
    for (const [handle, rawPreset] of Object.entries(presetsRawMap)) {
      presetsMap[handle] = validatePresetRecord(rawPreset, handle);
    }

    const standardSizesMap = bootstrapData.standardSizes
      ? indexByKey(bootstrapData.standardSizes, 'code', 'standardSizes')
      : {};

    const heightsList = Array.isArray(bootstrapData.heights)
      ? bootstrapData.heights.map((entry, idx) => {
          if (!isPlainObject(entry)) {
            throw new ShirtConfiguratorStateError(
              `Invalid height entry at index ${idx}.`,
              `heights[${idx}]`
            );
          }
          return {
            label: requireNonEmptyString(entry.label, `heights[${idx}].label`),
            cm: parsePositiveNumber(entry.cm, `heights[${idx}].cm`),
          };
        })
      : [];

    const rawCustomer = isPlainObject(bootstrapData.customer)
      ? bootstrapData.customer
      : { isAuthenticated: false, profiles: [] };
    const isAuthenticatedCustomer = rawCustomer.isAuthenticated === true;
    const profilesMap =
      isAuthenticatedCustomer && rawCustomer.profiles
        ? indexByKey(rawCustomer.profiles, 'id', 'customer.profiles')
        : {};

    const catalog = deepFreeze({
      fabrics: fabricsMap,
      presets: presetsMap,
      standardSizes: standardSizesMap,
      heights: heightsList,
      isAuthenticatedCustomer,
      profiles: profilesMap,
    });

    const subscribers = [];

    function notifySubscribers() {
      const snapshot = getState();
      for (const listener of [...subscribers]) {
        listener(snapshot);
      }
    }

    function buildFabricState(fabricHandle) {
      const fabric = catalog.fabrics[fabricHandle];
      if (!fabric) {
        throw new ShirtConfiguratorStateError(
          `Unknown fabric handle "${fabricHandle}".`,
          'fabricHandle',
          'UNKNOWN_FABRIC'
        );
      }
      const code = requireNonEmptyString(
        fabric.code,
        `fabrics.${fabricHandle}.code`
      );
      const defaultPresetHandle = requireNonEmptyString(
        fabric.defaultPresetHandle,
        `fabrics.${fabricHandle}.defaultPresetHandle`
      );
      const allowedPresetHandles = Array.isArray(fabric.allowedPresetHandles)
        ? fabric.allowedPresetHandles.map((h, i) =>
            requireNonEmptyString(
              h,
              `fabrics.${fabricHandle}.allowedPresetHandles[${i}]`
            )
          )
        : [];

      return {
        handle: fabric.handle,
        fabricCode: code,
        defaultPresetHandle,
        allowedPresetHandles,
        leadTimeDays:
          fabric.leadTimeDays !== undefined && fabric.leadTimeDays !== null
            ? parsePositiveNumber(
                fabric.leadTimeDays,
                `fabrics.${fabricHandle}.leadTimeDays`
              )
            : null,
      };
    }

    function buildPresetState(presetHandle, fabricState) {
      const preset = catalog.presets[presetHandle];
      if (!preset) {
        throw new ShirtConfiguratorStateError(
          `Unknown preset handle "${presetHandle}".`,
          'presetHandle',
          'UNKNOWN_PRESET'
        );
      }
      if (
        fabricState.allowedPresetHandles.length > 0 &&
        !fabricState.allowedPresetHandles.includes(presetHandle)
      ) {
        throw new ShirtConfiguratorStateError(
          `Preset "${presetHandle}" is not allowed for fabric "${fabricState.handle}".`,
          'presetHandle',
          'PRESET_NOT_ALLOWED'
        );
      }
      return {
        handle: preset.handle,
        name: preset.name,
        defaults: deepClone(preset.defaults),
        allowedByKey: deepClone(preset.allowedByKey),
        isEdited: false,
      };
    }

    const initialFabricHandle = bootstrapData.selectedFabricHandle
      ? requireNonEmptyString(
          bootstrapData.selectedFabricHandle,
          'selectedFabricHandle'
        )
      : fabricHandles[0];

    const initialFabric = buildFabricState(initialFabricHandle);
    const initialPreset = buildPresetState(
      initialFabric.defaultPresetHandle,
      initialFabric
    );

    const initialSizingType = bootstrapData.initialSizingType
      ? requireNonEmptyString(
          bootstrapData.initialSizingType,
          'initialSizingType'
        )
      : SHIRT_CONFIGURATOR_SIZING_TYPES.STANDARD;

    if (
      initialSizingType !== SHIRT_CONFIGURATOR_SIZING_TYPES.STANDARD &&
      initialSizingType !== SHIRT_CONFIGURATOR_SIZING_TYPES.CUSTOM
    ) {
      throw new ShirtConfiguratorStateError(
        `Unsupported initialSizingType "${initialSizingType}".`,
        'initialSizingType',
        'UNSUPPORTED_SIZING_TYPE'
      );
    }

    const sizeKeys = Object.keys(catalog.standardSizes);
    let initialSizeCode = null;
    let initialSizeLabel = null;
    if (initialSizingType === SHIRT_CONFIGURATOR_SIZING_TYPES.STANDARD) {
      const requestedSize = bootstrapData.initialSizeCode || sizeKeys[0] || null;
      if (requestedSize !== null) {
        const sizeRecord = catalog.standardSizes[requestedSize];
        if (!sizeRecord) {
          throw new ShirtConfiguratorStateError(
            `Unknown standard size code "${requestedSize}".`,
            'initialSizeCode'
          );
        }
        initialSizeCode = sizeRecord.code;
        initialSizeLabel = requireNonEmptyString(
          sizeRecord.label,
          `standardSizes.${sizeRecord.code}.label`
        );
      }
    }

    let initialHeightLabel = null;
    let initialHeightCm = null;
    if (bootstrapData.initialHeightLabel) {
      const entry = catalog.heights.find(
        (h) => h.label === bootstrapData.initialHeightLabel
      );
      if (!entry) {
        throw new ShirtConfiguratorStateError(
          `Unknown initialHeightLabel "${bootstrapData.initialHeightLabel}".`,
          'initialHeightLabel'
        );
      }
      initialHeightLabel = entry.label;
      initialHeightCm = entry.cm;
    } else if (catalog.heights.length > 0) {
      initialHeightLabel = catalog.heights[0].label;
      initialHeightCm = catalog.heights[0].cm;
    }

    const initialUnit = bootstrapData.initialUnit || 'in';
    if (!ALLOWED_UNITS.includes(initialUnit)) {
      throw new ShirtConfiguratorStateError(
        `Unsupported initialUnit "${initialUnit}".`,
        'initialUnit'
      );
    }

    const initialShipByDate = bootstrapData.initialShipByDate
      ? validateCalendarDate(bootstrapData.initialShipByDate)
      : null;

    let state = {
      fabric: initialFabric,
      preset: initialPreset,
      designOptions: deepClone(initialPreset.defaults),
      sizing: {
        sizingType: initialSizingType,
        sizeCode: initialSizeCode,
        sizeLabel: initialSizeLabel,
        heightLabel: initialHeightLabel,
        heightCm: initialHeightCm,
        unit: initialUnit,
        measurements: null,
      },
      measurementProfile: {
        id: null,
        name: null,
        isAuthenticatedCustomer: catalog.isAuthenticatedCustomer,
        isAuthorizedProfile: false,
      },
      monogram: {
        enabled: false,
        text: '',
        position: '',
        font: '',
        color: '',
      },
      shipByDate: initialShipByDate,
    };

    function getState() {
      return deepClone(state);
    }

    function subscribe(listener) {
      if (typeof listener !== 'function') {
        throw new ShirtConfiguratorStateError(
          'Subscriber listener must be a function.',
          'listener'
        );
      }
      subscribers.push(listener);
      return function unsubscribe() {
        const idx = subscribers.indexOf(listener);
        if (idx !== -1) subscribers.splice(idx, 1);
      };
    }

    function selectPreset(presetHandle) {
      const handle = requireNonEmptyString(presetHandle, 'presetHandle');
      const nextPreset = buildPresetState(handle, state.fabric);
      state = {
        ...state,
        preset: nextPreset,
        designOptions: deepClone(nextPreset.defaults),
      };
      notifySubscribers();
      return getState();
    }

    function setDesignOption(optionKey, productionCode) {
      const key = requireNonEmptyString(optionKey, 'optionKey');
      if (!DESIGN_OPTION_KEY_SET.has(key)) {
        throw new ShirtConfiguratorStateError(
          `Unknown design option key "${key}".`,
          `designOptions.${key}`,
          'UNKNOWN_DESIGN_OPTION'
        );
      }
      const code = requireNonEmptyString(
        productionCode,
        `designOptions.${key}`,
        'INVALID_PRODUCTION_CODE'
      );
      // Preserve exact string & capitalization from caller if it matches allowed options
      if (productionCode !== code) {
        throw new ShirtConfiguratorStateError(
          `Production code for "${key}" must not have surrounding whitespace.`,
          `designOptions.${key}`,
          'INVALID_PRODUCTION_CODE'
        );
      }
      if (
        (key === 'cuff' || key === 'cuff_stiffness') &&
        state.designOptions.sleeves === 'SLV-SHRT'
      ) {
        throw new ShirtConfiguratorStateError(
          `Option "${key}" is not applicable when short sleeves ("SLV-SHRT") are selected.`,
          `designOptions.${key}`,
          'INAPPLICABLE_DESIGN_OPTION'
        );
      }

      const allowed = state.preset.allowedByKey[key];
      if (!Array.isArray(allowed) || !allowed.includes(productionCode)) {
        throw new ShirtConfiguratorStateError(
          `Production code "${productionCode}" is not allowed for "${key}" in preset "${state.preset.handle}".`,
          `designOptions.${key}`,
          'DISALLOWED_DESIGN_OPTION'
        );
      }

      const nextDesignOptions = {
        ...state.designOptions,
        [key]: productionCode,
      };
      if (key === 'sleeves' && productionCode === 'SLV-SHRT') {
        delete nextDesignOptions.cuff;
        delete nextDesignOptions.cuff_stiffness;
      }
      const isEdited = computeIsEdited(nextDesignOptions, state.preset.defaults);

      state = {
        ...state,
        designOptions: nextDesignOptions,
        preset: {
          ...state.preset,
          isEdited,
        },
      };
      notifySubscribers();
      return getState();
    }

    function selectFabric(fabricHandle) {
      const handle = requireNonEmptyString(fabricHandle, 'fabricHandle');
      const nextFabric = buildFabricState(handle);

      let nextPreset = state.preset;
      let nextDesignOptions = state.designOptions;

      const currentAllowed =
        nextFabric.allowedPresetHandles.length === 0 ||
        nextFabric.allowedPresetHandles.includes(state.preset.handle);

      if (!currentAllowed) {
        nextPreset = buildPresetState(nextFabric.defaultPresetHandle, nextFabric);
        nextDesignOptions = deepClone(nextPreset.defaults);
      }

      state = {
        ...state,
        fabric: nextFabric,
        preset: nextPreset,
        designOptions: nextDesignOptions,
      };
      notifySubscribers();
      return getState();
    }

    function setSizingType(sizingType) {
      const type = requireNonEmptyString(
        sizingType,
        'sizingType',
        'UNSUPPORTED_SIZING_TYPE'
      );
      if (
        type !== SHIRT_CONFIGURATOR_SIZING_TYPES.STANDARD &&
        type !== SHIRT_CONFIGURATOR_SIZING_TYPES.CUSTOM
      ) {
        throw new ShirtConfiguratorStateError(
          `Unsupported sizingType "${type}".`,
          'sizingType',
          'UNSUPPORTED_SIZING_TYPE'
        );
      }

      let nextSizeCode = state.sizing.sizeCode;
      let nextSizeLabel = state.sizing.sizeLabel;
      if (type === SHIRT_CONFIGURATOR_SIZING_TYPES.CUSTOM) {
        nextSizeCode = null;
        nextSizeLabel = null;
      } else if (!nextSizeCode && sizeKeys.length > 0) {
        const firstSize = catalog.standardSizes[sizeKeys[0]];
        nextSizeCode = firstSize.code;
        nextSizeLabel = firstSize.label;
      }

      state = {
        ...state,
        sizing: {
          ...state.sizing,
          sizingType: type,
          sizeCode: nextSizeCode,
          sizeLabel: nextSizeLabel,
        },
      };
      notifySubscribers();
      return getState();
    }

    function setStandardSize(sizeCode) {
      const code = requireNonEmptyString(sizeCode, 'sizeCode');
      const record = catalog.standardSizes[code];
      if (!record) {
        throw new ShirtConfiguratorStateError(
          `Unknown standard size code "${code}".`,
          'sizeCode',
          'UNKNOWN_STANDARD_SIZE'
        );
      }
      const label = requireNonEmptyString(
        record.label,
        `standardSizes.${code}.label`
      );
      state = {
        ...state,
        sizing: {
          ...state.sizing,
          sizeCode: record.code,
          sizeLabel: label,
        },
      };
      notifySubscribers();
      return getState();
    }

    function setHeight(heightLabel, heightCm) {
      const label = requireNonEmptyString(heightLabel, 'heightLabel');
      const cm = parsePositiveNumber(heightCm, 'heightCm');

      if (catalog.heights.length > 0) {
        const match = catalog.heights.find(
          (entry) => entry.label === label && entry.cm === cm
        );
        if (!match) {
          throw new ShirtConfiguratorStateError(
            `Height "${label}" (${cm} cm) does not match the height chart.`,
            'heightLabel',
            'INVALID_HEIGHT_ENTRY'
          );
        }
      }

      state = {
        ...state,
        sizing: {
          ...state.sizing,
          heightLabel: label,
          heightCm: cm,
        },
      };
      notifySubscribers();
      return getState();
    }

    function setMeasurement(key, value) {
      const fieldKey = requireNonEmptyString(key, 'measurementKey');
      if (fieldKey === 'sleeveLength' || fieldKey === 'shirtLength') {
        const canonical =
          fieldKey === 'sleeveLength' ? 'sleeve_length' : 'shirt_length';
        throw new ShirtConfiguratorStateError(
          `Non-canonical measurement key "${fieldKey}". Use "${canonical}".`,
          `measurements.${fieldKey}`,
          'NON_CANONICAL_MEASUREMENT_KEY'
        );
      }
      if (!EDITABLE_MEASUREMENT_KEY_SET.has(fieldKey)) {
        throw new ShirtConfiguratorStateError(
          `Unsupported measurement key "${fieldKey}".`,
          `measurements.${fieldKey}`,
          'UNKNOWN_MEASUREMENT_KEY'
        );
      }

      const currentMeasurements = state.sizing.measurements
        ? { ...state.sizing.measurements }
        : { unit: state.sizing.unit };

      if (value === null || value === undefined || value === '') {
        if (!OPTIONAL_MEASUREMENT_KEYS.includes(fieldKey)) {
          throw new ShirtConfiguratorStateError(
            `Required measurement "${fieldKey}" cannot be cleared.`,
            `measurements.${fieldKey}`,
            'MISSING_REQUIRED_MEASUREMENT'
          );
        }
        delete currentMeasurements[fieldKey];
      } else {
        currentMeasurements[fieldKey] = parsePositiveNumber(
          value,
          `measurements.${fieldKey}`
        );
      }

      state = {
        ...state,
        sizing: {
          ...state.sizing,
          measurements: currentMeasurements,
        },
      };
      notifySubscribers();
      return getState();
    }

    function setMeasurementUnit(unit) {
      const normalized = requireNonEmptyString(unit, 'unit');
      if (!ALLOWED_UNITS.includes(normalized)) {
        throw new ShirtConfiguratorStateError(
          `Unsupported unit "${normalized}". Expected "in" or "cm".`,
          'unit',
          'UNSUPPORTED_UNIT'
        );
      }
      const nextMeasurements = state.sizing.measurements
        ? { ...state.sizing.measurements, unit: normalized }
        : null;

      state = {
        ...state,
        sizing: {
          ...state.sizing,
          unit: normalized,
          measurements: nextMeasurements,
        },
      };
      notifySubscribers();
      return getState();
    }

    function selectMeasurementProfile(profileId) {
      if (!catalog.isAuthenticatedCustomer) {
        throw new ShirtConfiguratorStateError(
          'Saved measurement profiles require an authenticated customer.',
          'measurementProfile',
          'UNAUTHORIZED_PROFILE'
        );
      }
      const id = requireNonEmptyString(profileId, 'profileId');
      const profile = catalog.profiles[id];
      if (!profile) {
        throw new ShirtConfiguratorStateError(
          `Measurement profile "${id}" is not authorized for this customer.`,
          'measurementProfile',
          'UNAUTHORIZED_PROFILE'
        );
      }

      const profileName = requireNonEmptyString(
        profile.name,
        `customer.profiles.${id}.name`
      );
      const profileUnit = requireNonEmptyString(
        profile.unit,
        `customer.profiles.${id}.unit`
      );
      if (!ALLOWED_UNITS.includes(profileUnit)) {
        throw new ShirtConfiguratorStateError(
          `Unsupported unit "${profileUnit}" in measurement profile "${id}".`,
          'measurementProfile.unit'
        );
      }

      const copiedMeasurements = { unit: profileUnit };
      for (const reqKey of CUSTOM_REQUIRED_MEASUREMENT_KEYS) {
        copiedMeasurements[reqKey] = parsePositiveNumber(
          profile[reqKey],
          `measurementProfile.${reqKey}`
        );
      }
      for (const optKey of OPTIONAL_MEASUREMENT_KEYS) {
        if (
          profile[optKey] !== undefined &&
          profile[optKey] !== null &&
          profile[optKey] !== ''
        ) {
          copiedMeasurements[optKey] = parsePositiveNumber(
            profile[optKey],
            `measurementProfile.${optKey}`
          );
        }
      }

      const nextHeightCm = parsePositiveNumber(
        profile.height_cm,
        'measurementProfile.height_cm'
      );
      const heightMatch = catalog.heights.find(
        (entry) => entry.cm === nextHeightCm
      );
      const nextHeightLabel = heightMatch ? heightMatch.label : null;

      state = {
        ...state,
        sizing: {
          ...state.sizing,
          unit: profileUnit,
          heightCm: nextHeightCm,
          heightLabel: nextHeightLabel,
          measurements: copiedMeasurements,
        },
        measurementProfile: {
          id: profile.id,
          name: profileName,
          isAuthenticatedCustomer: true,
          isAuthorizedProfile: true,
        },
      };
      notifySubscribers();
      return getState();
    }

    function setMonogram(monogram) {
      if (monogram === null || monogram === undefined || monogram === false) {
        state = {
          ...state,
          monogram: {
            enabled: false,
            text: '',
            position: '',
            font: '',
            color: '',
          },
        };
        notifySubscribers();
        return getState();
      }

      if (!isPlainObject(monogram)) {
        throw new ShirtConfiguratorStateError(
          'Invalid "monogram" object.',
          'monogram'
        );
      }

      for (const key of Object.keys(monogram)) {
        if (!ALLOWED_MONOGRAM_KEYS.has(key)) {
          throw new ShirtConfiguratorStateError(
            `Unsupported monogram key "${key}".`,
            `monogram.${key}`,
            'UNKNOWN_MONOGRAM_KEY'
          );
        }
      }

      const enabled = monogram.enabled === true;
      if (enabled) {
        requireNonEmptyString(monogram.text, 'monogram.text');
      }

      const nextMonogram = {
        enabled,
        text: isValidNonEmptyString(monogram.text) ? monogram.text.trim() : '',
        position: isValidNonEmptyString(monogram.position)
          ? monogram.position.trim()
          : '',
        font: isValidNonEmptyString(monogram.font) ? monogram.font.trim() : '',
        color: isValidNonEmptyString(monogram.color)
          ? monogram.color.trim()
          : '',
      };

      state = {
        ...state,
        monogram: nextMonogram,
      };
      notifySubscribers();
      return getState();
    }

    function setShipByDate(date) {
      const validDate = validateCalendarDate(date);
      state = {
        ...state,
        shipByDate: validDate,
      };
      notifySubscribers();
      return getState();
    }

    function toCartSerializerInput() {
      const snapshot = getState();

      if (snapshot.designOptions.sleeves === 'SLV-LONG') {
        const selectedCuff = snapshot.designOptions.cuff;
        if (!isValidNonEmptyString(selectedCuff)) {
          throw new ShirtConfiguratorStateError(
            'Long-sleeve configurations ("SLV-LONG") require a valid cuff selection.',
            'designOptions.cuff',
            'MISSING_REQUIRED_CUFF'
          );
        }
        const allowedCuffs = snapshot.preset.allowedByKey.cuff;
        if (!Array.isArray(allowedCuffs) || !allowedCuffs.includes(selectedCuff)) {
          throw new ShirtConfiguratorStateError(
            `Selected cuff "${selectedCuff}" is not allowed for preset "${snapshot.preset.handle}".`,
            'designOptions.cuff',
            'DISALLOWED_DESIGN_OPTION'
          );
        }
      }

      if (
        snapshot.sizing.sizingType === SHIRT_CONFIGURATOR_SIZING_TYPES.STANDARD
      ) {
        requireNonEmptyString(snapshot.sizing.sizeCode, 'sizing.sizeCode');
        requireNonEmptyString(snapshot.sizing.sizeLabel, 'sizing.sizeLabel');
      } else {
        if (!isPlainObject(snapshot.sizing.measurements)) {
          throw new ShirtConfiguratorStateError(
            'CUSTOM sizing requires measurements.',
            'sizing.measurements',
            'MISSING_REQUIRED_MEASUREMENT'
          );
        }
        for (const reqKey of CUSTOM_REQUIRED_MEASUREMENT_KEYS) {
          if (
            !Object.prototype.hasOwnProperty.call(
              snapshot.sizing.measurements,
              reqKey
            )
          ) {
            throw new ShirtConfiguratorStateError(
              `CUSTOM sizing requires measurement "${reqKey}".`,
              `sizing.measurements.${reqKey}`,
              'MISSING_REQUIRED_MEASUREMENT'
            );
          }
        }
      }

      const hasProfile =
        snapshot.measurementProfile.isAuthenticatedCustomer &&
        snapshot.measurementProfile.isAuthorizedProfile &&
        isValidNonEmptyString(snapshot.measurementProfile.id) &&
        isValidNonEmptyString(snapshot.measurementProfile.name);

      const presetDefaults = snapshot.preset.defaults || {};
      const modifiedKeys = Object.keys(snapshot.designOptions || {}).filter(
        (key) => snapshot.designOptions[key] !== presetDefaults[key]
      );

      const configState = {
        presetHandle: snapshot.preset.handle,
        presetName: snapshot.preset.name,
        designOptions: snapshot.designOptions,
        modifiedKeys,
        fabricCode: snapshot.fabric.fabricCode,
        sizingType: snapshot.sizing.sizingType,
        sizeCode: snapshot.sizing.sizeCode,
        sizeLabel: snapshot.sizing.sizeLabel,
        heightLabel: snapshot.sizing.heightLabel,
        heightCm: snapshot.sizing.heightCm,
        measurementProfile: hasProfile
          ? {
              id: snapshot.measurementProfile.id,
              name: snapshot.measurementProfile.name,
            }
          : null,
        measurements: snapshot.sizing.measurements,
        monogram: snapshot.monogram.enabled ? snapshot.monogram : null,
        shipByDate: snapshot.shipByDate,
        isEdited: snapshot.preset.isEdited,
      };

      const options = {
        isAuthenticatedCustomer:
          snapshot.measurementProfile.isAuthenticatedCustomer,
        isAuthorizedProfile: snapshot.measurementProfile.isAuthorizedProfile,
      };

      return { configState, options };
    }

    return {
      getState,
      subscribe,
      selectPreset,
      setDesignOption,
      selectFabric,
      setSizingType,
      setStandardSize,
      setHeight,
      setMeasurement,
      setMeasurementUnit,
      selectMeasurementProfile,
      setMonogram,
      setShipByDate,
      toCartSerializerInput,
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      createShirtConfiguratorStore,
      ShirtConfiguratorStateError,
      SHIRT_CONFIGURATOR_SIZING_TYPES,
    };
  } else if (globalScope) {
    globalScope.createShirtConfiguratorStore = createShirtConfiguratorStore;
    globalScope.ShirtConfiguratorStateError = ShirtConfiguratorStateError;
    globalScope.SHIRT_CONFIGURATOR_SIZING_TYPES =
      SHIRT_CONFIGURATOR_SIZING_TYPES;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
