/**
 * Pure serializer for Shopify Custom Shirt Studio cart line-item properties.
 *
 * Uses an IIFE to avoid global lexical scope collisions while exposing the
 * public API on the global object (for Dawn scripts) and via CommonJS exports.
 */
(function (globalScope) {
  'use strict';

  const SHIRT_SIZING_TYPES = Object.freeze({
    STANDARD: 'STANDARD',
    CUSTOM: 'CUSTOM',
  });

  const SHIRT_DESIGN_OPTION_KEYS = Object.freeze([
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

  const SHIRT_DESIGN_OPTION_KEY_SET = new Set(SHIRT_DESIGN_OPTION_KEYS);

  const CANONICAL_MEASUREMENT_KEYS = Object.freeze([
    'collar',
    'chest',
    'waist',
    'hip',
    'shoulder',
    'sleeve_length',
    'shirt_length',
    'bicep',
    'wrist',
    'height_cm',
  ]);

  const CUSTOM_REQUIRED_MEASUREMENT_KEYS = Object.freeze([
    'collar',
    'chest',
    'waist',
    'shoulder',
    'sleeve_length',
    'shirt_length',
  ]);

  const CANONICAL_MEASUREMENT_KEY_SET = new Set(CANONICAL_MEASUREMENT_KEYS);

  const ALLOWED_MEASUREMENT_UNITS = Object.freeze(['cm', 'in']);

  class ShirtCartPropertiesError extends Error {
    /**
     * @param {string} message
     * @param {string} [field]
     * @param {string} [code]
     */
    constructor(message, field = null, code = 'INVALID_CONFIG_STATE') {
      super(message);
      this.name = 'ShirtCartPropertiesError';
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

  function requireNonEmptyString(value, fieldName) {
    if (!isValidNonEmptyString(value)) {
      throw new ShirtCartPropertiesError(
        `Missing or invalid required string for "${fieldName}".`,
        fieldName
      );
    }
    return value.trim();
  }

  function parsePositiveNumber(value, fieldName) {
    if (value === null || value === undefined || value === '') {
      throw new ShirtCartPropertiesError(
        `Missing required numeric value for "${fieldName}".`,
        fieldName
      );
    }
    if (typeof value === 'boolean') {
      throw new ShirtCartPropertiesError(
        `Invalid numeric value for "${fieldName}".`,
        fieldName
      );
    }
    const num = typeof value === 'number' ? value : Number(String(value).trim());
    if (!Number.isFinite(num) || num <= 0) {
      throw new ShirtCartPropertiesError(
        `Invalid positive number for "${fieldName}".`,
        fieldName
      );
    }
    return num;
  }

  function validateShipByDate(value) {
    if (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '')
    ) {
      return null;
    }

    const dateStr = requireNonEmptyString(value, 'shipByDate');
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (!match) {
      throw new ShirtCartPropertiesError(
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
      throw new ShirtCartPropertiesError(
        `Invalid calendar date "${dateStr}" for "shipByDate".`,
        'shipByDate',
        'INVALID_DATE'
      );
    }

    return dateStr;
  }

  function serializeDesignOptions(designOptions) {
    if (!isPlainObject(designOptions)) {
      throw new ShirtCartPropertiesError(
        'Missing or invalid "designOptions" object.',
        'designOptions'
      );
    }

    for (const key of Object.keys(designOptions)) {
      if (!SHIRT_DESIGN_OPTION_KEY_SET.has(key)) {
        throw new ShirtCartPropertiesError(
          `Unknown design option key "${key}".`,
          `designOptions.${key}`,
          'UNKNOWN_DESIGN_OPTION'
        );
      }
    }

    const serialized = {};
    let count = 0;

    for (const key of SHIRT_DESIGN_OPTION_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(designOptions, key)) continue;
      const rawValue = designOptions[key];
      if (rawValue === undefined || rawValue === null || rawValue === '') continue;

      if (!isValidNonEmptyString(rawValue)) {
        throw new ShirtCartPropertiesError(
          `Invalid production code for design option "${key}".`,
          `designOptions.${key}`
        );
      }

      // Trim surrounding whitespace while preserving exact production-code capitalization.
      serialized[key] = rawValue.trim();
      count += 1;
    }

    if (count === 0) {
      throw new ShirtCartPropertiesError(
        '"designOptions" must include at least one valid design option code.',
        'designOptions'
      );
    }

    return JSON.stringify(serialized);
  }

  function serializeMeasurements(measurements, isRequired, heightCm) {
    if (measurements === undefined || measurements === null) {
      if (isRequired) {
        throw new ShirtCartPropertiesError(
          'Measurements snapshot is required for CUSTOM sizing.',
          'measurements'
        );
      }
      return null;
    }

    if (!isPlainObject(measurements)) {
      throw new ShirtCartPropertiesError(
        'Invalid "measurements" object.',
        'measurements'
      );
    }

    const unit = requireNonEmptyString(measurements.unit, 'measurements.unit');
    if (!ALLOWED_MEASUREMENT_UNITS.includes(unit)) {
      throw new ShirtCartPropertiesError(
        `Unsupported measurement unit "${unit}". Expected one of: ${ALLOWED_MEASUREMENT_UNITS.join(', ')}.`,
        'measurements.unit'
      );
    }

    const snapshot = { unit };
    let measurementCount = 0;

    for (const [key, rawValue] of Object.entries(measurements)) {
      if (key === 'unit') continue;

      if (key === 'sleeveLength' || key === 'shirtLength') {
        const canonical = key === 'sleeveLength' ? 'sleeve_length' : 'shirt_length';
        throw new ShirtCartPropertiesError(
          `Non-canonical measurement key "${key}". Use "${canonical}" instead.`,
          `measurements.${key}`,
          'NON_CANONICAL_MEASUREMENT_KEY'
        );
      }

      if (!CANONICAL_MEASUREMENT_KEY_SET.has(key)) {
        throw new ShirtCartPropertiesError(
          `Unsupported measurement key "${key}". Expected canonical snake_case keys.`,
          `measurements.${key}`,
          'UNKNOWN_MEASUREMENT_KEY'
        );
      }

      if (rawValue === undefined || rawValue === null || rawValue === '') continue;

      snapshot[key] = parsePositiveNumber(rawValue, `measurements.${key}`);
      if (key !== 'height_cm') {
        measurementCount += 1;
      }
    }

    if (isRequired) {
      for (const reqKey of CUSTOM_REQUIRED_MEASUREMENT_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(snapshot, reqKey)) {
          throw new ShirtCartPropertiesError(
            `CUSTOM sizing requires measurement "${reqKey}".`,
            `measurements.${reqKey}`,
            'MISSING_REQUIRED_MEASUREMENT'
          );
        }
      }
    }

    if (!isRequired && measurementCount === 0) {
      return null;
    }

    snapshot.height_cm = heightCm;

    return JSON.stringify(snapshot);
  }

  function formatMonogramProperty(monogram) {
    if (monogram === undefined || monogram === null || monogram === false) {
      return null;
    }

    if (typeof monogram === 'string') {
      const trimmed = monogram.trim();
      if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
      return trimmed;
    }

    if (!isPlainObject(monogram)) {
      throw new ShirtCartPropertiesError(
        'Invalid "monogram" value.',
        'monogram'
      );
    }

    if (monogram.enabled === false) {
      return null;
    }

    if (monogram.enabled === true) {
      requireNonEmptyString(monogram.text, 'monogram.text');
    } else if (!isValidNonEmptyString(monogram.text)) {
      return null;
    }

    const text = monogram.text.trim();
    const details = [monogram.position, monogram.font, monogram.color]
      .filter((part) => isValidNonEmptyString(part))
      .map((part) => part.trim());

    return details.length > 0 ? `${text} (${details.join(', ')})` : text;
  }

  /**
   * Converts shirt configurator state into Shopify line-item properties.
   *
   * @param {object} configState
   * @param {object} [options]
   * @returns {Record<string, string>}
   */
  function buildShirtCartProperties(configState, options = {}) {
    if (!isPlainObject(configState)) {
      throw new ShirtCartPropertiesError(
        'Missing or invalid "configState" object.',
        'configState'
      );
    }

    if (options !== undefined && options !== null && !isPlainObject(options)) {
      throw new ShirtCartPropertiesError(
        'Invalid "options" object.',
        'options'
      );
    }

    const safeOptions = options || {};
    const isAuthenticatedCustomer = safeOptions.isAuthenticatedCustomer === true;
    const isAuthorizedProfile = safeOptions.isAuthorizedProfile === true;

    const sizingType = requireNonEmptyString(configState.sizingType, 'sizingType');
    if (
      sizingType !== SHIRT_SIZING_TYPES.STANDARD &&
      sizingType !== SHIRT_SIZING_TYPES.CUSTOM
    ) {
      throw new ShirtCartPropertiesError(
        `Unsupported sizingType "${sizingType}". Expected "${SHIRT_SIZING_TYPES.STANDARD}" or "${SHIRT_SIZING_TYPES.CUSTOM}".`,
        'sizingType',
        'UNSUPPORTED_SIZING_TYPE'
      );
    }

    const presetHandle = requireNonEmptyString(
      configState.presetHandle,
      'presetHandle'
    );
    const presetName = requireNonEmptyString(configState.presetName, 'presetName');
    const fabricCode = requireNonEmptyString(configState.fabricCode, 'fabricCode');
    const heightCm = parsePositiveNumber(configState.heightCm, 'heightCm');
    const heightLabel = requireNonEmptyString(
      configState.heightLabel,
      'heightLabel'
    );
    const shipBy = validateShipByDate(configState.shipByDate);
    const designJson = serializeDesignOptions(configState.designOptions);
    const measurementsJson = serializeMeasurements(
      configState.measurements,
      sizingType === SHIRT_SIZING_TYPES.CUSTOM,
      heightCm
    );

    const properties = {};

    // Customer-visible properties
    properties.Design =
      configState.isEdited === true ? `${presetName} (edited)` : presetName;

    if (sizingType === SHIRT_SIZING_TYPES.STANDARD) {
      const sizeLabel = requireNonEmptyString(configState.sizeLabel, 'sizeLabel');
      properties.Size = sizeLabel;
    }

    properties.Height = heightLabel;

    const monogramValue = formatMonogramProperty(configState.monogram);
    if (monogramValue !== null) {
      properties.Monogram = monogramValue;
    }

    const canIncludeProfile =
      isAuthenticatedCustomer &&
      isAuthorizedProfile &&
      configState.measurementProfile !== undefined &&
      configState.measurementProfile !== null;

    let authorizedProfileId = null;
    if (canIncludeProfile) {
      if (!isPlainObject(configState.measurementProfile)) {
        throw new ShirtCartPropertiesError(
          'Invalid "measurementProfile" object.',
          'measurementProfile'
        );
      }
      authorizedProfileId = requireNonEmptyString(
        configState.measurementProfile.id,
        'measurementProfile.id'
      );
      const profileName = requireNonEmptyString(
        configState.measurementProfile.name,
        'measurementProfile.name'
      );
      properties['Measurement profile'] = profileName;
    }

    // Internal properties (hidden from storefront cart UI via leading underscore)
    properties._preset_handle = presetHandle;
    properties._sizing_type = sizingType;

    if (sizingType === SHIRT_SIZING_TYPES.STANDARD) {
      properties._size_code = requireNonEmptyString(
        configState.sizeCode,
        'sizeCode'
      );
    }

    properties._height_cm = String(heightCm);

    if (authorizedProfileId !== null) {
      properties._measurement_profile = authorizedProfileId;
    }

    if (measurementsJson !== null) {
      properties._measurements = measurementsJson;
    }

    properties._fabric_code = fabricCode;
    properties._modified_keys = Array.isArray(configState.modifiedKeys)
      ? configState.modifiedKeys.join(',')
      : '';
    properties._design_json = designJson;

    if (shipBy !== null) {
      properties._ship_by = shipBy;
    }

    return properties;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildShirtCartProperties,
      ShirtCartPropertiesError,
      SHIRT_SIZING_TYPES,
      SHIRT_DESIGN_OPTION_KEYS,
    };
  } else if (globalScope) {
    globalScope.buildShirtCartProperties = buildShirtCartProperties;
    globalScope.ShirtCartPropertiesError = ShirtCartPropertiesError;
    globalScope.SHIRT_SIZING_TYPES = SHIRT_SIZING_TYPES;
    globalScope.SHIRT_DESIGN_OPTION_KEYS = SHIRT_DESIGN_OPTION_KEYS;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
