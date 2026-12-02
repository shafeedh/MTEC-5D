/**
 * Mobile Models Service for Google Sheets
 * Worksheet: "Mobile Models"
 * Fields: model_id, brand, model_name, display_size_inches, display_size_cm, created_at, updated_at
 */

var MODELS_SHEET = 'Mobile Models';

function getModelsSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(MODELS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(MODELS_SHEET);
    sheet.appendRow(['model_id', 'brand', 'model_name', 'display_size_inches', 'display_size_cm', 'created_at', 'updated_at']);
    sheet.getRange(1, 1, 1, 7).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Standard rounding helper for inches <-> cm conversion
 */
function roundTo2(num) {
  if (num === null || num === undefined || isNaN(num)) return null;
  return Math.round(Number(num) * 100) / 100;
}

/**
 * Compute both units if one is provided
 */
function normalizeDisplaySizes(inches, cm) {
  var sizeInches = null;
  var sizeCm = null;

  if (inches !== undefined && inches !== null && String(inches).trim() !== '' && !isNaN(Number(inches))) {
    sizeInches = roundTo2(Number(inches));
    sizeCm = roundTo2(sizeInches * 2.54);
  } else if (cm !== undefined && cm !== null && String(cm).trim() !== '' && !isNaN(Number(cm))) {
    sizeCm = roundTo2(Number(cm));
    sizeInches = roundTo2(sizeCm / 2.54);
  }

  return {
    inches: sizeInches,
    cm: sizeCm
  };
}

/**
 * Get all mobile models with their compatible cards and boxes
 */
function getModels() {
  var sheet = getModelsSheet();
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  var headers = data[0];
  var idIdx = headers.indexOf('model_id');
  var brandIdx = headers.indexOf('brand');
  var nameIdx = headers.indexOf('model_name');
  var inIdx = headers.indexOf('display_size_inches');
  var cmIdx = headers.indexOf('display_size_cm');
  var createdIdx = headers.indexOf('created_at');
  var updatedIdx = headers.indexOf('updated_at');

  // Compatibility map: model_id -> [card_ids]
  var compSheet = getSpreadsheet().getSheetByName('Card Compatibility');
  var modelCardsMap = {};
  if (compSheet) {
    var cData = compSheet.getDataRange().getValues();
    for (var c = 1; c < cData.length; c++) {
      var cCardId = String(cData[c][1]).trim();
      var cModelId = String(cData[c][2]).trim();
      if (!modelCardsMap[cModelId]) modelCardsMap[cModelId] = [];
      if (modelCardsMap[cModelId].indexOf(cCardId) === -1) {
        modelCardsMap[cModelId].push(cCardId);
      }
    }
  }

  var models = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var modelId = String(row[idIdx] || '').trim();
    if (!modelId) continue;

    var inVal = (row[inIdx] !== '' && !isNaN(row[inIdx])) ? roundTo2(row[inIdx]) : null;
    var cmVal = (row[cmIdx] !== '' && !isNaN(row[cmIdx])) ? roundTo2(row[cmIdx]) : null;
    var cardIds = modelCardsMap[modelId] || [];

    models.push({
      model_id: modelId,
      brand: String(row[brandIdx] || '').trim(),
      model_name: String(row[nameIdx] || '').trim(),
      display_size_inches: inVal,
      display_size_cm: cmVal,
      created_at: row[createdIdx] ? new Date(row[createdIdx]).toISOString() : '',
      updated_at: row[updatedIdx] ? new Date(row[updatedIdx]).toISOString() : '',
      compatible_cards_count: cardIds.length,
      compatible_card_ids: cardIds
    });
  }

  // Sort by brand then model_name alphabetically
  models.sort(function(a, b) {
    var bCmp = a.brand.localeCompare(b.brand);
    if (bCmp !== 0) return bCmp;
    return a.model_name.localeCompare(b.model_name);
  });

  return models;
}

/**
 * Create a new mobile model
 */
function createModel(modelData) {
  if (!modelData || !modelData.brand || !String(modelData.brand).trim()) {
    throw new Error('Brand is mandatory.');
  }
  if (!modelData.model_name || !String(modelData.model_name).trim()) {
    throw new Error('Model name is mandatory.');
  }

  var brand = String(modelData.brand).trim();
  var modelName = String(modelData.model_name).trim();

  var sheet = getModelsSheet();
  var data = sheet.getDataRange().getValues();

  // Prevent duplicate brand + model combination (case-insensitive)
  var lowerBrand = brand.toLowerCase();
  var lowerName = modelName.toLowerCase();

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim().toLowerCase() === lowerBrand &&
        String(data[i][2]).trim().toLowerCase() === lowerName) {
      // If requested or existing, return the existing model
      return {
        model_id: String(data[i][0]).trim(),
        brand: String(data[i][1]).trim(),
        model_name: String(data[i][2]).trim(),
        display_size_inches: data[i][3] !== '' ? roundTo2(data[i][3]) : null,
        display_size_cm: data[i][4] !== '' ? roundTo2(data[i][4]) : null,
        is_existing: true
      };
    }
  }

  var sizes = normalizeDisplaySizes(modelData.display_size_inches, modelData.display_size_cm);
  var modelId = 'MDL_' + Utilities.getUuid().substring(0, 8).toUpperCase();
  var now = new Date().toISOString();

  sheet.appendRow([
    modelId,
    brand,
    modelName,
    sizes.inches !== null ? sizes.inches : '',
    sizes.cm !== null ? sizes.cm : '',
    now,
    now
  ]);

  return {
    model_id: modelId,
    brand: brand,
    model_name: modelName,
    display_size_inches: sizes.inches,
    display_size_cm: sizes.cm,
    created_at: now,
    updated_at: now,
    is_existing: false
  };
}

/**
 * Batch create multiple mobile models in a single spreadsheet write
 * Blazing fast for packaging OCR with 30-40 models
 */
function batchCreateModels(modelsArray) {
  if (!modelsArray || !Array.isArray(modelsArray) || modelsArray.length === 0) {
    return [];
  }

  var sheet = getModelsSheet();
  var data = sheet.getDataRange().getValues();

  // Index existing models
  var existingMap = {};
  for (var i = 1; i < data.length; i++) {
    var key = String(data[i][1]).trim().toLowerCase() + ':::' + String(data[i][2]).trim().toLowerCase();
    existingMap[key] = {
      model_id: String(data[i][0]).trim(),
      brand: String(data[i][1]).trim(),
      model_name: String(data[i][2]).trim(),
      display_size_inches: data[i][3] !== '' ? roundTo2(data[i][3]) : null,
      display_size_cm: data[i][4] !== '' ? roundTo2(data[i][4]) : null,
      is_existing: true
    };
  }

  var now = new Date().toISOString();
  var rowsToAppend = [];
  var resultModels = [];

  for (var m = 0; m < modelsArray.length; m++) {
    var item = modelsArray[m];
    var brand = String(item.brand || '').trim();
    var name = String(item.model_name || '').trim();
    if (!brand || !name) continue;

    var lookupKey = brand.toLowerCase() + ':::' + name.toLowerCase();
    if (existingMap[lookupKey]) {
      resultModels.push(existingMap[lookupKey]);
      continue;
    }

    var modelId = 'MDL_' + Utilities.getUuid().substring(0, 8).toUpperCase();
    var sizes = normalizeDisplaySizes(item.display_size_inches, item.display_size_cm);
    var newObj = {
      model_id: modelId,
      brand: brand,
      model_name: name,
      display_size_inches: sizes.inches,
      display_size_cm: sizes.cm,
      created_at: now,
      updated_at: now,
      is_existing: false
    };

    existingMap[lookupKey] = newObj;
    resultModels.push(newObj);
    rowsToAppend.push([
      modelId,
      brand,
      name,
      sizes.inches !== null ? sizes.inches : '',
      sizes.cm !== null ? sizes.cm : '',
      now,
      now
    ]);
  }

  if (rowsToAppend.length > 0) {
    var lastRow = sheet.getLastRow();
    sheet.getRange(lastRow + 1, 1, rowsToAppend.length, 7).setValues(rowsToAppend);
  }

  return resultModels;
}

/**
 * Update mobile model
 */
function updateModel(modelId, modelData) {
  if (!modelId) throw new Error('model_id is required.');

  var sheet = getModelsSheet();
  var data = sheet.getDataRange().getValues();

  var rowIndex = -1;
  var newBrand = modelData.brand ? String(modelData.brand).trim() : null;
  var newModelName = modelData.model_name ? String(modelData.model_name).trim() : null;

  for (var i = 1; i < data.length; i++) {
    var curId = String(data[i][0]).trim();
    if (curId === modelId) {
      rowIndex = i + 1;
    } else {
      // Check for duplicate combination on other rows
      var checkBrand = newBrand || String(data[i][1]).trim();
      var checkName = newModelName || String(data[i][2]).trim();
      if (checkBrand.toLowerCase() === String(data[i][1]).trim().toLowerCase() &&
          checkName.toLowerCase() === String(data[i][2]).trim().toLowerCase()) {
        throw new Error('Another mobile model with "' + checkBrand + ' ' + checkName + '" already exists.');
      }
    }
  }

  if (rowIndex === -1) {
    throw new Error('Model with ID ' + modelId + ' not found.');
  }

  var row = data[rowIndex - 1];
  var updatedBrand = newBrand || row[1];
  var updatedName = newModelName || row[2];

  // Recalculate sizes if provided, otherwise preserve existing
  var inVal = modelData.display_size_inches !== undefined ? modelData.display_size_inches : row[3];
  var cmVal = modelData.display_size_cm !== undefined ? modelData.display_size_cm : row[4];
  var sizes = normalizeDisplaySizes(inVal, cmVal);

  var now = new Date().toISOString();

  sheet.getRange(rowIndex, 2, 1, 6).setValues([[
    updatedBrand,
    updatedName,
    sizes.inches !== null ? sizes.inches : '',
    sizes.cm !== null ? sizes.cm : '',
    row[5], // created_at
    now
  ]]);

  return {
    model_id: modelId,
    brand: updatedBrand,
    model_name: updatedName,
    display_size_inches: sizes.inches,
    display_size_cm: sizes.cm,
    created_at: row[5],
    updated_at: now
  };
}

/**
 * Delete a mobile model and its compatibility links
 */
function deleteModel(modelId) {
  if (!modelId) throw new Error('model_id is required.');

  // Clean up compatibility mappings
  deleteCompatibilitiesForModel(modelId);

  var sheet = getModelsSheet();
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === modelId) {
      sheet.deleteRow(i + 1);
      return { success: true, deleted_model_id: modelId };
    }
  }

  throw new Error('Mobile model not found: ' + modelId);
}
