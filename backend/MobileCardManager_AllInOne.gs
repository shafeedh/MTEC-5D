// =====================================================================
// MOBILE CARD COMPATIBILITY MANAGEMENT - GOOGLE APPS SCRIPT COMPLETE BACKEND
// Paste this entire file into Extensions > Apps Script in Google Sheets
// =====================================================================

// -------------------------------------------------------------
// SECTION: Code.gs
// -------------------------------------------------------------
/**
 * Mobile Card Manager - Google Apps Script Backend
 * Main Router, Dispatcher, and CORS handler
 */

// Configuration constants
var CONFIG = {
  SPREADSHEET_ID: '', // Optional: Leave empty if script is bound to container spreadsheet
  DRIVE_FOLDER_NAME: 'Mobile_Card_Manager_Images',
  VISION_API_KEY: '' // Optional: Google Cloud Vision API Key (or set in Script Properties)
};

/**
 * Helper to get Script Properties or fallback to CONFIG
 */
function getSetting(key) {
  var props = PropertiesService.getScriptProperties();
  var val = props.getProperty(key);
  return val || CONFIG[key] || '';
}

/**
 * Handle HTTP GET Requests (e.g. Health checks, fetching initial state, or searches)
 */
function doGet(e) {
  return handleRequest(e, 'GET');
}

/**
 * Handle HTTP POST Requests (all mutations, queries, batch operations, OCR, image uploads)
 */
function doPost(e) {
  return handleRequest(e, 'POST');
}

/**
 * Main Request Handler with robust CORS & JSON response
 */
function handleRequest(e, method) {
  var result = {
    success: false,
    data: null,
    error: null,
    timestamp: new Date().toISOString()
  };

  try {
    var params = {};
    if (e && e.parameter) {
      params = e.parameter;
    }

    var payload = {};
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (jsonErr) {
        payload = {};
      }
    }

    var action = payload.action || params.action || 'ping';

    switch (action) {
      case 'ping':
        result.success = true;
        result.data = { status: 'online', app: 'Mobile Card Manager API', version: '1.0.0' };
        break;

      // Initial Bootstrap / All-in-one Data fetch for ultra-fast mobile load
      case 'getInitialData':
        result.success = true;
        result.data = getInitialData();
        break;

      // Box Management
      case 'getBoxes':
        result.success = true;
        result.data = getBoxes();
        break;
      case 'createBox':
        result.success = true;
        result.data = createBox(payload.data || payload);
        break;
      case 'updateBox':
        result.success = true;
        result.data = updateBox(payload.box_id || (payload.data && payload.data.box_id), payload.data || payload);
        break;
      case 'deleteBox':
        result.success = true;
        result.data = deleteBox(payload.box_id || (payload.data && payload.data.box_id));
        break;

      // Card Management
      case 'getCards':
        result.success = true;
        result.data = getCards();
        break;
      case 'createCard':
        result.success = true;
        result.data = createCard(payload.data || payload);
        break;
      case 'updateCard':
        result.success = true;
        result.data = updateCard(payload.card_id || (payload.data && payload.data.card_id), payload.data || payload);
        break;
      case 'deleteCard':
        result.success = true;
        result.data = deleteCard(payload.card_id || (payload.data && payload.data.card_id));
        break;

      // Mobile Models
      case 'getModels':
        result.success = true;
        result.data = getModels();
        break;
      case 'createModel':
        result.success = true;
        result.data = createModel(payload.data || payload);
        break;
      case 'batchCreateModels':
        result.success = true;
        result.data = batchCreateModels(payload.models || (payload.data && payload.data.models));
        break;
      case 'updateModel':
        result.success = true;
        result.data = updateModel(payload.model_id || (payload.data && payload.data.model_id), payload.data || payload);
        break;
      case 'deleteModel':
        result.success = true;
        result.data = deleteModel(payload.model_id || (payload.data && payload.data.model_id));
        break;

      // Compatibility Mappings
      case 'addCompatibility':
        result.success = true;
        result.data = addCompatibility(payload.card_id, payload.model_id);
        break;
      case 'removeCompatibility':
        result.success = true;
        result.data = removeCompatibility(payload.card_id, payload.model_id);
        break;
      case 'setCardCompatibilities':
        result.success = true;
        result.data = setCardCompatibilities(payload.card_id, payload.model_ids);
        break;
      case 'getCardModels':
        result.success = true;
        result.data = getCardModels(payload.card_id);
        break;
      case 'getModelCards':
        result.success = true;
        result.data = getModelCards(payload.model_id);
        break;

      // Search
      case 'search':
        result.success = true;
        result.data = searchCards(payload.query, payload.type, payload.options);
        break;

      // Drive Image Upload
      case 'uploadCardImage':
        result.success = true;
        result.data = uploadCardImage(payload.base64Data, payload.fileName);
        break;

      // OCR Processing
      case 'processOCR':
        result.success = true;
        result.data = processPackagingOCR(payload.base64Image, payload.visionApiKey);
        break;

      // Database Setup / Reset
      case 'setupDatabase':
        result.success = true;
        result.data = setupDatabase();
        break;

      default:
        throw new Error('Unknown action: ' + action);
    }
  } catch (err) {
    result.success = false;
    result.error = err.message || err.toString();
  }

  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Returns the active Spreadsheet object
 */
function getSpreadsheet() {
  var sheetId = getSetting('SPREADSHEET_ID');
  if (sheetId) {
    return SpreadsheetApp.openById(sheetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Fetch all data in one round-trip for blazing fast mobile UI
 */
function getInitialData() {
  return {
    boxes: getBoxes(),
    cards: getCards(),
    models: getModels(),
    compatibilities: getAllCompatibilities()
  };
}


// -------------------------------------------------------------
// SECTION: Boxes.gs
// -------------------------------------------------------------
/**
 * Boxes Service for Google Sheets
 * Worksheet: "Boxes"
 * Fields: box_id, box_number, description, created_at, updated_at
 */

var BOXES_SHEET = 'Boxes';

function getBoxesSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(BOXES_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(BOXES_SHEET);
    sheet.appendRow(['box_id', 'box_number', 'description', 'created_at', 'updated_at']);
    sheet.getRange(1, 1, 1, 5).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Get all boxes, along with card counts and cards inside each box
 */
function getBoxes() {
  var sheet = getBoxesSheet();
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  var headers = data[0];
  var idIdx = headers.indexOf('box_id');
  var numIdx = headers.indexOf('box_number');
  var descIdx = headers.indexOf('description');
  var createdIdx = headers.indexOf('created_at');
  var updatedIdx = headers.indexOf('updated_at');

  var allCards = getCards(); // Retrieve cards to attach to their boxes
  var cardsByBox = {};
  allCards.forEach(function(c) {
    if (!cardsByBox[c.box_id]) {
      cardsByBox[c.box_id] = [];
    }
    cardsByBox[c.box_id].push(c);
  });

  var boxes = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var boxId = String(row[idIdx] || '').trim();
    if (!boxId) continue;

    var boxCards = cardsByBox[boxId] || [];

    boxes.push({
      box_id: boxId,
      box_number: String(row[numIdx] || '').trim(),
      description: String(row[descIdx] || ''),
      created_at: row[createdIdx] ? new Date(row[createdIdx]).toISOString() : '',
      updated_at: row[updatedIdx] ? new Date(row[updatedIdx]).toISOString() : '',
      cards_count: boxCards.length,
      cards: boxCards
    });
  }

  // Sort by box_number naturally (e.g. BOX001, BOX002)
  boxes.sort(function(a, b) {
    return a.box_number.localeCompare(b.box_number, undefined, { numeric: true, sensitivity: 'base' });
  });

  return boxes;
}

/**
 * Create a new box
 */
function createBox(boxData) {
  if (!boxData || !boxData.box_number) {
    throw new Error('Box number is required.');
  }

  var boxNumber = String(boxData.box_number).trim().toUpperCase();
  var sheet = getBoxesSheet();
  var data = sheet.getDataRange().getValues();

  // Check for duplicate box_number
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim().toUpperCase() === boxNumber) {
      throw new Error('Box with number "' + boxNumber + '" already exists.');
    }
  }

  var now = new Date().toISOString();
  var boxId = 'BOX_' + Utilities.getUuid().substring(0, 8).toUpperCase();
  var desc = boxData.description || '';

  sheet.appendRow([boxId, boxNumber, desc, now, now]);

  return {
    box_id: boxId,
    box_number: boxNumber,
    description: desc,
    created_at: now,
    updated_at: now,
    cards_count: 0,
    cards: []
  };
}

/**
 * Update an existing box
 */
function updateBox(boxId, boxData) {
  if (!boxId) throw new Error('box_id is required for update.');
  var sheet = getBoxesSheet();
  var data = sheet.getDataRange().getValues();

  var rowIndex = -1;
  var newBoxNumber = boxData.box_number ? String(boxData.box_number).trim().toUpperCase() : null;

  for (var i = 1; i < data.length; i++) {
    var curId = String(data[i][0]).trim();
    var curNum = String(data[i][1]).trim().toUpperCase();

    if (curId === boxId) {
      rowIndex = i + 1; // 1-indexed in Google Sheets
    } else if (newBoxNumber && curNum === newBoxNumber) {
      throw new Error('Another box with number "' + newBoxNumber + '" already exists.');
    }
  }

  if (rowIndex === -1) {
    throw new Error('Box with ID ' + boxId + ' not found.');
  }

  var now = new Date().toISOString();
  var row = data[rowIndex - 1];

  var updatedNumber = newBoxNumber || row[1];
  var updatedDesc = (boxData.description !== undefined) ? boxData.description : row[2];

  sheet.getRange(rowIndex, 2, 1, 4).setValues([[
    updatedNumber,
    updatedDesc,
    row[3], // created_at remains unchanged
    now
  ]]);

  return {
    box_id: boxId,
    box_number: updatedNumber,
    description: updatedDesc,
    created_at: row[3],
    updated_at: now
  };
}

/**
 * Delete a box - guarded: will reject if box still contains cards
 */
function deleteBox(boxId) {
  if (!boxId) throw new Error('box_id is required.');

  // Validate no cards exist in this box
  var allCards = getCards();
  var cardsInBox = allCards.filter(function(c) { return c.box_id === boxId; });

  if (cardsInBox.length > 0) {
    var cardNames = cardsInBox.map(function(c) { return c.card_name; }).slice(0, 3).join(', ');
    if (cardsInBox.length > 3) cardNames += ' and ' + (cardsInBox.length - 3) + ' more';
    throw new Error('Cannot delete box because it still contains ' + cardsInBox.length + ' card(s): [' + cardNames + ']. Please reassign or delete these cards first.');
  }

  var sheet = getBoxesSheet();
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === boxId) {
      sheet.deleteRow(i + 1);
      return { success: true, deleted_box_id: boxId };
    }
  }

  throw new Error('Box not found: ' + boxId);
}


// -------------------------------------------------------------
// SECTION: Cards.gs
// -------------------------------------------------------------
/**
 * Cards Service for Google Sheets
 * Worksheet: "Cards"
 * Fields: card_id, card_name, box_id, card_image_url, description, created_at, updated_at
 */

var CARDS_SHEET = 'Cards';

function getCardsSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(CARDS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(CARDS_SHEET);
    sheet.appendRow(['card_id', 'card_name', 'box_id', 'card_image_url', 'description', 'created_at', 'updated_at']);
    sheet.getRange(1, 1, 1, 7).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Get all cards with box info and linked mobile models
 */
function getCards() {
  var sheet = getCardsSheet();
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  var headers = data[0];
  var idIdx = headers.indexOf('card_id');
  var nameIdx = headers.indexOf('card_name');
  var boxIdIdx = headers.indexOf('box_id');
  var imgIdx = headers.indexOf('card_image_url');
  var descIdx = headers.indexOf('description');
  var createdIdx = headers.indexOf('created_at');
  var updatedIdx = headers.indexOf('updated_at');

  // Load boxes lookup
  var boxesSheet = getSpreadsheet().getSheetByName('Boxes');
  var boxMap = {};
  if (boxesSheet) {
    var bData = boxesSheet.getDataRange().getValues();
    for (var b = 1; b < bData.length; b++) {
      boxMap[String(bData[b][0]).trim()] = String(bData[b][1]).trim();
    }
  }

  // Load compatibilities lookup
  var compatMap = {};
  var compSheet = getSpreadsheet().getSheetByName('Card Compatibility');
  if (compSheet) {
    var cData = compSheet.getDataRange().getValues();
    for (var c = 1; c < cData.length; c++) {
      var cCardId = String(cData[c][1]).trim();
      var cModelId = String(cData[c][2]).trim();
      if (!compatMap[cCardId]) compatMap[cCardId] = [];
      compatMap[cCardId].push(cModelId);
    }
  }

  // Load models lookup
  var modelMap = {};
  var modelsSheet = getSpreadsheet().getSheetByName('Mobile Models');
  if (modelsSheet) {
    var mData = modelsSheet.getDataRange().getValues();
    for (var m = 1; m < mData.length; m++) {
      var mId = String(mData[m][0]).trim();
      modelMap[mId] = {
        model_id: mId,
        brand: String(mData[m][1]).trim(),
        model_name: String(mData[m][2]).trim(),
        display_size_inches: mData[m][3] ? Number(mData[m][3]) : null,
        display_size_cm: mData[m][4] ? Number(mData[m][4]) : null
      };
    }
  }

  var cards = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var cardId = String(row[idIdx] || '').trim();
    if (!cardId) continue;

    var bId = String(row[boxIdIdx] || '').trim();
    var modelIds = compatMap[cardId] || [];
    var models = modelIds.map(function(mId) { return modelMap[mId]; }).filter(Boolean);

    cards.push({
      card_id: cardId,
      card_name: String(row[nameIdx] || '').trim(),
      box_id: bId,
      box_number: boxMap[bId] || 'Unassigned',
      card_image_url: String(row[imgIdx] || ''),
      description: String(row[descIdx] || ''),
      created_at: row[createdIdx] ? new Date(row[createdIdx]).toISOString() : '',
      updated_at: row[updatedIdx] ? new Date(row[updatedIdx]).toISOString() : '',
      supported_models_count: models.length,
      supported_models: models,
      supported_model_ids: modelIds
    });
  }

  // Sort by updated_at descending
  cards.sort(function(a, b) {
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });

  return cards;
}

/**
 * Create a new card and optionally attach models
 */
function createCard(cardData) {
  if (!cardData || !cardData.card_name) {
    throw new Error('Card name is required.');
  }
  if (!cardData.box_id) {
    throw new Error('Each card must be assigned to a box (box_id is required).');
  }

  var sheet = getCardsSheet();
  var cardId = 'CRD_' + Utilities.getUuid().substring(0, 8).toUpperCase();
  var now = new Date().toISOString();

  var cardName = String(cardData.card_name).trim();
  var boxId = String(cardData.box_id).trim();
  var imageUrl = cardData.card_image_url || '';
  var desc = cardData.description || '';

  sheet.appendRow([cardId, cardName, boxId, imageUrl, desc, now, now]);

  // If model_ids were provided, link them
  if (cardData.model_ids && Array.isArray(cardData.model_ids) && cardData.model_ids.length > 0) {
    setCardCompatibilities(cardId, cardData.model_ids);
  }

  return {
    card_id: cardId,
    card_name: cardName,
    box_id: boxId,
    card_image_url: imageUrl,
    description: desc,
    created_at: now,
    updated_at: now
  };
}

/**
 * Update card details
 */
function updateCard(cardId, cardData) {
  if (!cardId) throw new Error('card_id is required.');

  var sheet = getCardsSheet();
  var data = sheet.getDataRange().getValues();

  var rowIndex = -1;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === cardId) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex === -1) {
    throw new Error('Card with ID ' + cardId + ' not found.');
  }

  var row = data[rowIndex - 1];
  var now = new Date().toISOString();

  var updatedName = cardData.card_name !== undefined ? String(cardData.card_name).trim() : row[1];
  var updatedBoxId = cardData.box_id !== undefined ? String(cardData.box_id).trim() : row[2];
  var updatedImg = cardData.card_image_url !== undefined ? cardData.card_image_url : row[3];
  var updatedDesc = cardData.description !== undefined ? cardData.description : row[4];

  sheet.getRange(rowIndex, 2, 1, 6).setValues([[
    updatedName,
    updatedBoxId,
    updatedImg,
    updatedDesc,
    row[5], // created_at
    now
  ]]);

  if (cardData.model_ids && Array.isArray(cardData.model_ids)) {
    setCardCompatibilities(cardId, cardData.model_ids);
  }

  return {
    card_id: cardId,
    card_name: updatedName,
    box_id: updatedBoxId,
    card_image_url: updatedImg,
    description: updatedDesc,
    created_at: row[5],
    updated_at: now
  };
}

/**
 * Delete a card - cascades deletion to its compatibility records
 */
function deleteCard(cardId) {
  if (!cardId) throw new Error('card_id is required.');

  // 1. Delete compatibility records for this card
  deleteCompatibilitiesForCard(cardId);

  // 2. Delete card row
  var sheet = getCardsSheet();
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === cardId) {
      sheet.deleteRow(i + 1);
      return { success: true, deleted_card_id: cardId };
    }
  }

  throw new Error('Card not found: ' + cardId);
}


// -------------------------------------------------------------
// SECTION: Models.gs
// -------------------------------------------------------------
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


// -------------------------------------------------------------
// SECTION: Compatibility.gs
// -------------------------------------------------------------
/**
 * Card Compatibility Service for Google Sheets
 * Worksheet: "Card Compatibility"
 * Fields: compatibility_id, card_id, model_id
 */

var COMPAT_SHEET = 'Card Compatibility';

function getCompatSheet() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(COMPAT_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(COMPAT_SHEET);
    sheet.appendRow(['compatibility_id', 'card_id', 'model_id']);
    sheet.getRange(1, 1, 1, 3).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Get all raw compatibility mappings
 */
function getAllCompatibilities() {
  var sheet = getCompatSheet();
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  var mappings = [];
  for (var i = 1; i < data.length; i++) {
    var cId = String(data[i][0]).trim();
    var cardId = String(data[i][1]).trim();
    var modelId = String(data[i][2]).trim();
    if (cardId && modelId) {
      mappings.push({
        compatibility_id: cId,
        card_id: cardId,
        model_id: modelId
      });
    }
  }
  return mappings;
}

/**
 * Add a single compatibility mapping, preventing duplicates
 */
function addCompatibility(cardId, modelId) {
  if (!cardId || !modelId) {
    throw new Error('Both card_id and model_id are required.');
  }

  var sheet = getCompatSheet();
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim() === cardId && String(data[i][2]).trim() === modelId) {
      // Already mapped
      return {
        compatibility_id: String(data[i][0]).trim(),
        card_id: cardId,
        model_id: modelId,
        already_existed: true
      };
    }
  }

  var cId = 'CMP_' + Utilities.getUuid().substring(0, 8).toUpperCase();
  sheet.appendRow([cId, cardId, modelId]);

  return {
    compatibility_id: cId,
    card_id: cardId,
    model_id: modelId,
    already_existed: false
  };
}

/**
 * Remove a single compatibility mapping
 */
function removeCompatibility(cardId, modelId) {
  if (!cardId || !modelId) {
    throw new Error('Both card_id and model_id are required.');
  }

  var sheet = getCompatSheet();
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).trim() === cardId && String(data[i][2]).trim() === modelId) {
      sheet.deleteRow(i + 1);
      return { success: true, removed_card_id: cardId, removed_model_id: modelId };
    }
  }

  return { success: false, message: 'Mapping not found' };
}

/**
 * Set/Sync all supported models for a card in one atomic batch
 */
function setCardCompatibilities(cardId, modelIds) {
  if (!cardId) throw new Error('card_id is required.');
  if (!modelIds || !Array.isArray(modelIds)) modelIds = [];

  var sheet = getCompatSheet();
  var data = sheet.getDataRange().getValues();

  // Deduplicate input modelIds
  var uniqueTargetIds = {};
  modelIds.forEach(function(mId) {
    if (mId && String(mId).trim()) {
      uniqueTargetIds[String(mId).trim()] = true;
    }
  });

  // Track existing rows for this card
  var existingMapped = {};
  var rowsToDelete = [];

  for (var i = data.length - 1; i >= 1; i--) {
    var rCard = String(data[i][1]).trim();
    var rModel = String(data[i][2]).trim();

    if (rCard === cardId) {
      if (uniqueTargetIds[rModel]) {
        existingMapped[rModel] = true;
      } else {
        rowsToDelete.push(i + 1); // 1-indexed
      }
    }
  }

  // Delete removed mappings
  rowsToDelete.forEach(function(rowIndex) {
    sheet.deleteRow(rowIndex);
  });

  // Add new mappings
  var rowsToAppend = [];
  Object.keys(uniqueTargetIds).forEach(function(targetModelId) {
    if (!existingMapped[targetModelId]) {
      var cId = 'CMP_' + Utilities.getUuid().substring(0, 8).toUpperCase();
      rowsToAppend.push([cId, cardId, targetModelId]);
    }
  });

  if (rowsToAppend.length > 0) {
    var lastRow = sheet.getLastRow();
    sheet.getRange(lastRow + 1, 1, rowsToAppend.length, 3).setValues(rowsToAppend);
  }

  return {
    card_id: cardId,
    total_compatibilities: Object.keys(uniqueTargetIds).length
  };
}

/**
 * Delete all compatibilities for a given card (used when card is deleted)
 */
function deleteCompatibilitiesForCard(cardId) {
  var sheet = getCompatSheet();
  var data = sheet.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][1]).trim() === cardId) {
      sheet.deleteRow(i + 1);
    }
  }
}

/**
 * Delete all compatibilities for a given model (used when model is deleted)
 */
function deleteCompatibilitiesForModel(modelId) {
  var sheet = getCompatSheet();
  var data = sheet.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][2]).trim() === modelId) {
      sheet.deleteRow(i + 1);
    }
  }
}

/**
 * Get all mobile models supported by a specific card
 */
function getCardModels(cardId) {
  var allCards = getCards();
  var card = allCards.find(function(c) { return c.card_id === cardId; });
  return card ? card.supported_models : [];
}

/**
 * Get all cards that support a specific mobile model
 */
function getModelCards(modelId) {
  var allCards = getCards();
  return allCards.filter(function(c) {
    return c.supported_model_ids && c.supported_model_ids.indexOf(modelId) !== -1;
  });
}


// -------------------------------------------------------------
// SECTION: Search.gs
// -------------------------------------------------------------
/**
 * Search Service for Google Sheets
 * Highly optimized search for mobile accessories shop employees
 */

/**
 * Universal search function supporting brand, model, inches, and cm
 * @param {string} query Search text or number
 * @param {string} searchType 'all' | 'brand' | 'model' | 'size_inch' | 'size_cm'
 * @param {object} options { mode: 'exact'|'approximate', tolerance: 0.05 }
 */
function searchCards(query, searchType, options) {
  if (!query || !String(query).trim()) {
    return [];
  }

  query = String(query).trim();
  searchType = searchType || 'all';
  options = options || {};
  var matchMode = options.mode || 'approximate';
  var tolerance = options.tolerance !== undefined ? Number(options.tolerance) : 0.05;

  var models = getModels();
  var cards = getCards();

  // Create card lookup by card_id
  var cardMap = {};
  cards.forEach(function(c) {
    cardMap[c.card_id] = c;
  });

  // Check if query is a numeric display size inquiry (e.g., "6.53", "6.5 inch", "16.58cm")
  var sizeNumeric = null;
  var isCmQuery = false;
  var isInchQuery = false;

  var cmMatch = query.match(/([\d.]+)\s*(cm|centimeter|centimetre)/i);
  var inchMatch = query.match(/([\d.]+)\s*(inch|in|"|'|inches)?/i);

  if (cmMatch) {
    sizeNumeric = parseFloat(cmMatch[1]);
    isCmQuery = true;
  } else if (inchMatch && !isNaN(parseFloat(inchMatch[1])) && (searchType === 'size_inch' || searchType === 'size_cm' || /inch|in|"|'/i.test(query) || (!isNaN(query) && parseFloat(query) > 3 && parseFloat(query) < 15))) {
    sizeNumeric = parseFloat(inchMatch[1]);
    isInchQuery = true;
  } else if (!isNaN(parseFloat(query)) && searchType === 'all' && (parseFloat(query) > 3 && parseFloat(query) < 25)) {
    // Treat as potential size if between 3 and 25
    sizeNumeric = parseFloat(query);
    if (sizeNumeric > 9) {
      isCmQuery = true; // likely cm (e.g. 16.5)
    } else {
      isInchQuery = true; // likely inches (e.g. 6.5)
    }
  }

  var lowerQuery = query.toLowerCase();
  var matchingResults = [];

  models.forEach(function(model) {
    var isMatch = false;
    var matchReason = '';

    // 1. Size matching
    if (sizeNumeric !== null && model.display_size_inches !== null) {
      var targetInches = isCmQuery ? (sizeNumeric / 2.54) : sizeNumeric;
      var diff = Math.abs(model.display_size_inches - targetInches);

      if (matchMode === 'exact') {
        if (diff < 0.01) {
          isMatch = true;
          matchReason = 'Size exact match';
        }
      } else {
        // Approximate match with tolerance
        if (diff <= tolerance) {
          isMatch = true;
          matchReason = 'Size approximate (±' + tolerance + '")';
        }
      }
    }

    // 2. Text matching (Brand / Model) if not purely size-restricted
    if (!isMatch && searchType !== 'size_inch' && searchType !== 'size_cm') {
      var brandLower = model.brand.toLowerCase();
      var modelNameLower = model.model_name.toLowerCase();
      var fullCombo = brandLower + ' ' + modelNameLower;

      if (searchType === 'brand' && brandLower.indexOf(lowerQuery) !== -1) {
        isMatch = true;
        matchReason = 'Brand match';
      } else if (searchType === 'model' && modelNameLower.indexOf(lowerQuery) !== -1) {
        isMatch = true;
        matchReason = 'Model match';
      } else if (searchType === 'all') {
        // Multi-token fuzzy match (e.g. "Realme 5", "iPhone 14 Pro", "Samsung A15")
        var tokens = lowerQuery.split(/\s+/).filter(Boolean);
        var allTokensMatch = tokens.every(function(token) {
          return fullCombo.indexOf(token) !== -1;
        });

        if (allTokensMatch) {
          isMatch = true;
          matchReason = 'Name match';
        }
      }
    }

    if (isMatch) {
      // Find cards mapped to this model
      var matchedCardIds = model.compatible_card_ids || [];
      matchedCardIds.forEach(function(cId) {
        var card = cardMap[cId];
        if (card) {
          matchingResults.push({
            model_id: model.model_id,
            brand: model.brand,
            model_name: model.model_name,
            display_size_inches: model.display_size_inches,
            display_size_cm: model.display_size_cm,
            card_id: card.card_id,
            card_name: card.card_name,
            box_id: card.box_id,
            box_number: card.box_number,
            card_image_url: card.card_image_url,
            card_description: card.description,
            all_supported_models: card.supported_models || [],
            match_reason: matchReason
          });
        }
      });
    }
  });

  return matchingResults;
}

function searchByBrand(brandQuery) {
  return searchCards(brandQuery, 'brand');
}

function searchByModel(modelQuery) {
  return searchCards(modelQuery, 'model');
}

function searchByDisplaySize(sizeQuery, mode, tolerance) {
  return searchCards(sizeQuery, 'size_inch', { mode: mode, tolerance: tolerance });
}


// -------------------------------------------------------------
// SECTION: Images.gs
// -------------------------------------------------------------
/**
 * Images Service for Google Drive
 * Stores packaging photographs in a dedicated Google Drive folder
 */

/**
 * Get or create the dedicated Drive folder for Mobile Card Manager images
 */
function getOrCreateImageFolder() {
  var folderName = getSetting('DRIVE_FOLDER_NAME') || 'Mobile_Card_Manager_Images';
  var folders = DriveApp.getFoldersByName(folderName);

  if (folders.hasNext()) {
    return folders.next();
  }

  var folder = DriveApp.createFolder(folderName);
  // Ensure files inside can be read by employees or web app
  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    Logger.log('Could not set public sharing on folder: ' + e);
  }
  return folder;
}

/**
 * Uploads a base64 encoded image to Google Drive
 * @param {string} base64Data Data URL (e.g. data:image/jpeg;base64,...) or raw base64 string
 * @param {string} fileName Optional filename
 * @returns {object} { fileId, fileUrl, webViewLink, thumbnailLink }
 */
function uploadCardImage(base64Data, fileName) {
  if (!base64Data) {
    throw new Error('Image data is required.');
  }

  var folder = getOrCreateImageFolder();
  var contentType = 'image/jpeg';
  var rawBase64 = base64Data;

  // Handle data URI scheme if present
  var match = base64Data.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    contentType = match[1];
    rawBase64 = match[2];
  }

  var decodedBytes = Utilities.base64Decode(rawBase64);
  var ext = contentType.indexOf('png') !== -1 ? '.png' : '.jpg';
  var name = fileName || ('card_' + Utilities.getUuid().substring(0, 8) + ext);

  var blob = Utilities.newBlob(decodedBytes, contentType, name);
  var file = folder.createFile(blob);

  // Set file sharing so it can be viewed in the web application
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    Logger.log('Sharing error on file: ' + err);
  }

  var fileId = file.getId();
  // Direct viewing URL for Google Drive files
  var directViewUrl = 'https://drive.google.com/uc?export=view&id=' + fileId;
  var webViewLink = file.getUrl();

  return {
    file_id: fileId,
    file_name: name,
    card_image_url: directViewUrl,
    web_view_link: webViewLink,
    size_bytes: file.getSize()
  };
}


// -------------------------------------------------------------
// SECTION: OCR.gs
// -------------------------------------------------------------
/**
 * OCR Service for Packaging Text Recognition
 * Uses Google Cloud Vision API TEXT_DETECTION with intelligent mobile model parsing
 */

/**
 * Process card packaging photograph using Google Cloud Vision API
 * @param {string} base64Image Base64 encoded packaging image
 * @param {string} apiKey Optional explicit API key
 */
function processPackagingOCR(base64Image, apiKey) {
  var key = apiKey || getSetting('VISION_API_KEY');
  var rawText = '';

  if (key && base64Image) {
    try {
      // Clean base64 header if present
      var cleanBase64 = base64Image.replace(/^data:image\/[a-z]+;base64,/, '');

      var visionUrl = 'https://vision.googleapis.com/v1/images:annotate?key=' + key;
      var payload = {
        requests: [
          {
            image: {
              content: cleanBase64
            },
            features: [
              {
                type: 'TEXT_DETECTION',
                maxResults: 1
              }
            ]
          }
        ]
      };

      var options = {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      };

      var response = UrlFetchApp.fetch(visionUrl, options);
      var responseCode = response.getResponseCode();
      var responseData = JSON.parse(response.getContentText());

      if (responseCode === 200 && responseData.responses && responseData.responses[0].fullTextAnnotation) {
        rawText = responseData.responses[0].fullTextAnnotation.text;
      } else if (responseData.error) {
        Logger.log('Vision API error: ' + JSON.stringify(responseData.error));
      }
    } catch (apiErr) {
      Logger.log('Error calling Vision API: ' + apiErr);
    }
  }

  // Parse rawText with our specialized parser
  return parsePackagingText(rawText);
}

/**
 * Known brands list for detection and cleanup
 */
var KNOWN_BRANDS = [
  'Realme', 'Samsung', 'Apple', 'iPhone', 'Xiaomi', 'Redmi', 'Poco',
  'Vivo', 'Oppo', 'OnePlus', 'Motorola', 'Moto', 'Google', 'Pixel',
  'Huawei', 'Honor', 'Infinix', 'Tecno', 'Nokia', 'Sony', 'Nothing'
];

/**
 * Words to filter out from packaging text
 */
var MARKETING_TERMS = [
  'FOR', 'FIT FOR', 'TEMPERED GLASS', 'TEMPERED', 'GLASS', 'SCREEN PROTECTOR',
  'PROTECTOR', 'FULL COVER', 'FULL GLUE', '9D', '11D', '21D', '99D', '100D', 'CURVED',
  'EDGE TO EDGE', 'SUPER D', 'SUPER', 'CERAMIC', 'MATTE', 'PRIVACY', 'HD', 'ULTRA',
  'CLEAR', 'ORIGINAL', 'PREMIUM', 'NEW', 'SMARTPHONE', 'MOBILE', 'PHONE', 'CASE FRIENDLY',
  'EXPLOSION PROOF', 'SHATTER PROOF', 'OLEOPHOBIC', 'COATING', 'ANTI SCRATCH', 'HIGH QUALITY',
  'PCS', 'MADE IN', 'BEST QUALITY'
];

/**
 * Intelligent parser specifically tuned for mobile accessory card packaging
 * e.g. "FOR REALME 5/5S/5i/6i/9i/5G/10/10S/C11/C12/C15/C20A/C21/C21Y/C25Y/C25/C30"
 */
function parsePackagingText(text) {
  if (!text || typeof text !== 'string') {
    return {
      raw_text: '',
      detected_brand: '',
      extracted_models: [],
      notes: 'No text detected'
    };
  }

  var raw = text;
  var lines = text.split(/\r?\n/).map(function(l) { return l.trim(); }).filter(Boolean);

  // 1. Detect Brand
  var detectedBrand = '';
  var fullUpper = text.toUpperCase();

  for (var b = 0; b < KNOWN_BRANDS.length; b++) {
    var bName = KNOWN_BRANDS[b];
    var regex = new RegExp('\\b' + bName + '\\b', 'i');
    if (regex.test(text)) {
      detectedBrand = (bName.toLowerCase() === 'iphone') ? 'Apple' : bName;
      break;
    }
  }

  // 2. Identify model sections (lines containing slashes or digits after brand / "FOR")
  var candidates = [];

  lines.forEach(function(line) {
    var upperLine = line.toUpperCase();

    // Check if line is purely marketing
    var isPureMarketing = false;
    for (var m = 0; m < MARKETING_TERMS.length; m++) {
      if (upperLine === MARKETING_TERMS[m]) {
        isPureMarketing = true;
        break;
      }
    }
    if (isPureMarketing) return;

    // Clean line: remove "FOR", "FIT FOR", brand name prefix, and marketing terms
    var cleaned = line;
    cleaned = cleaned.replace(/\b(FOR|FIT\s+FOR)\b/gi, ' ');
    if (detectedBrand) {
      cleaned = cleaned.replace(new RegExp('\\b' + detectedBrand + '\\b', 'gi'), ' ');
    }
    cleaned = cleaned.replace(/\b(TEMPERED\s+GLASS|SCREEN\s+PROTECTOR|FULL\s+COVER|FULL\s+GLUE|CURVED|EDGE|9D|11D|21D|99D|HD|SUPER|CERAMIC|MATTE|PRIVACY)\b/gi, ' ');

    // Split candidate line by delimiters: slash (/), comma (,), pipe (|), plus (+), or multi-spaces
    var tokens = cleaned.split(/[/,|+]|\s{2,}/);

    tokens.forEach(function(token) {
      var item = token.trim();
      // Remove leading/trailing non-alphanumerics except hyphens
      item = item.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');

      // Valid model typically has alphanumeric length between 1 and 25 chars and contains letters or digits
      if (item.length >= 1 && item.length <= 25) {
        // Exclude lone marketing abbreviations or symbols
        var itemUpper = item.toUpperCase();
        var isExcluded = MARKETING_TERMS.indexOf(itemUpper) !== -1 ||
                         /^(PCS|MM|CM|INCH|D|PRO|PLUS|MAX|MINI|LITE|5G|4G)$/i.test(itemUpper) && candidates.length === 0;

        if (!isExcluded) {
          // Check if item is an isolated modifier (like "5G" or "PRO") that belongs to previous candidate
          if (/^(5G|4G|PRO|MAX|PLUS|LITE|PRIME)$/i.test(itemUpper) && candidates.length > 0) {
            candidates[candidates.length - 1] += ' ' + item;
          } else {
            candidates.push(item);
          }
        }
      }
    });
  });

  // Deduplicate case-insensitively while preserving formatted case
  var uniqueModels = [];
  var seen = {};

  candidates.forEach(function(model) {
    var norm = model.toLowerCase();
    if (!seen[norm] && norm.length > 0) {
      seen[norm] = true;
      uniqueModels.push(model);
    }
  });

  return {
    raw_text: raw,
    detected_brand: detectedBrand,
    extracted_models: uniqueModels,
    notes: uniqueModels.length > 0 ? ('Extracted ' + uniqueModels.length + ' model candidates') : 'Please review and adjust models'
  };
}


// -------------------------------------------------------------
// SECTION: Setup.gs
// -------------------------------------------------------------
/**
 * Setup and Seeding Script for Google Sheets
 * Run this function once from the Apps Script editor or via the API action 'setupDatabase'
 */

function setupDatabase() {
  var ss = getSpreadsheet();

  // 1. Boxes Sheet
  var boxesSheet = ss.getSheetByName('Boxes');
  if (!boxesSheet) {
    boxesSheet = ss.insertSheet('Boxes');
  }
  if (boxesSheet.getLastRow() === 0) {
    boxesSheet.appendRow(['box_id', 'box_number', 'description', 'created_at', 'updated_at']);
    boxesSheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#e0f2fe');
  }

  // 2. Cards Sheet
  var cardsSheet = ss.getSheetByName('Cards');
  if (!cardsSheet) {
    cardsSheet = ss.insertSheet('Cards');
  }
  if (cardsSheet.getLastRow() === 0) {
    cardsSheet.appendRow(['card_id', 'card_name', 'box_id', 'card_image_url', 'description', 'created_at', 'updated_at']);
    cardsSheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#e0f2fe');
  }

  // 3. Mobile Models Sheet
  var modelsSheet = ss.getSheetByName('Mobile Models');
  if (!modelsSheet) {
    modelsSheet = ss.insertSheet('Mobile Models');
  }
  if (modelsSheet.getLastRow() === 0) {
    modelsSheet.appendRow(['model_id', 'brand', 'model_name', 'display_size_inches', 'display_size_cm', 'created_at', 'updated_at']);
    modelsSheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#e0f2fe');
  }

  // 4. Card Compatibility Sheet
  var compatSheet = ss.getSheetByName('Card Compatibility');
  if (!compatSheet) {
    compatSheet = ss.insertSheet('Card Compatibility');
  }
  if (compatSheet.getLastRow() === 0) {
    compatSheet.appendRow(['compatibility_id', 'card_id', 'model_id']);
    compatSheet.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#e0f2fe');
  }

  // Delete default "Sheet1" if empty and other sheets exist
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    try { ss.deleteSheet(defaultSheet); } catch(e) {}
  }

  // Populate sample seed data if Boxes is empty (only header row)
  if (boxesSheet.getLastRow() === 1) {
    seedInitialData();
  }

  return {
    status: 'success',
    message: 'Mobile Card Management Database initialized successfully!'
  };
}

/**
 * Seeds initial realistic accessory cards, boxes, and mobile models
 */
function seedInitialData() {
  var now = new Date().toISOString();

  // Create initial Boxes
  var b1 = createBox({ box_number: 'BOX001', description: 'Top shelf - Realme & Oppo 6.5" series' });
  var b2 = createBox({ box_number: 'BOX002', description: 'Middle shelf - Samsung Galaxy A & M series' });
  var b3 = createBox({ box_number: 'BOX003', description: 'Right rack - iPhone 13/14/15 family' });
  var b4 = createBox({ box_number: 'BOX004', description: 'Bottom drawer - Xiaomi / Redmi Note series' });

  // Create initial Mobile Models (with inches and auto-calculated cm)
  var mRealme5 = createModel({ brand: 'Realme', model_name: '5', display_size_inches: 6.5 });
  var mRealme5s = createModel({ brand: 'Realme', model_name: '5s', display_size_inches: 6.5 });
  var mRealme5i = createModel({ brand: 'Realme', model_name: '5i', display_size_inches: 6.52 });
  var mRealme6i = createModel({ brand: 'Realme', model_name: '6i', display_size_inches: 6.5 });
  var mRealmeC11 = createModel({ brand: 'Realme', model_name: 'C11', display_size_inches: 6.5 });
  var mRealmeC12 = createModel({ brand: 'Realme', model_name: 'C12', display_size_inches: 6.5 });
  var mRealmeC15 = createModel({ brand: 'Realme', model_name: 'C15', display_size_inches: 6.5 });

  var mSamA15 = createModel({ brand: 'Samsung', model_name: 'Galaxy A15', display_size_inches: 6.5 });
  var mSamA24 = createModel({ brand: 'Samsung', model_name: 'Galaxy A24', display_size_inches: 6.5 });
  var mSamA25 = createModel({ brand: 'Samsung', model_name: 'Galaxy A25 5G', display_size_inches: 6.5 });

  var mIp13 = createModel({ brand: 'Apple', model_name: 'iPhone 13', display_size_inches: 6.1 });
  var mIp13Pro = createModel({ brand: 'Apple', model_name: 'iPhone 13 Pro', display_size_inches: 6.1 });
  var mIp14 = createModel({ brand: 'Apple', model_name: 'iPhone 14', display_size_inches: 6.1 });

  var mRedmiNote12 = createModel({ brand: 'Redmi', model_name: 'Note 12', display_size_inches: 6.67 });
  var mRedmiNote12Pro = createModel({ brand: 'Redmi', model_name: 'Note 12 Pro', display_size_inches: 6.67 });

  // Create Cards and link compatibilities
  createCard({
    card_name: '11D Super Glass - Realme 5 / C Series',
    box_id: b1.box_id,
    card_image_url: 'https://images.unsplash.com/photo-1591337676887-a217a6970a8a?auto=format&fit=crop&w=600&q=80',
    description: 'Black border edge-to-edge tempered glass packaging for Realme 5/C series',
    model_ids: [mRealme5.model_id, mRealme5s.model_id, mRealme5i.model_id, mRealme6i.model_id, mRealmeC11.model_id, mRealmeC12.model_id, mRealmeC15.model_id]
  });

  createCard({
    card_name: 'Privacy Anti-Spy Glass - Galaxy A15/A24/A25',
    box_id: b2.box_id,
    card_image_url: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=600&q=80',
    description: 'High hardness privacy tempered glass for Samsung 6.5" displays',
    model_ids: [mSamA15.model_id, mSamA24.model_id, mSamA25.model_id]
  });

  createCard({
    card_name: '21D Diamond Edge - iPhone 13 / 13 Pro / 14',
    box_id: b3.box_id,
    card_image_url: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=600&q=80',
    description: 'Universal fit for 6.1-inch iPhone 13 and 14 series packaging',
    model_ids: [mIp13.model_id, mIp13Pro.model_id, mIp14.model_id]
  });

  createCard({
    card_name: '9H Matte Gaming Protector - Redmi Note 12 Series',
    box_id: b4.box_id,
    card_image_url: 'https://images.unsplash.com/photo-1585060544812-6b45742d762f?auto=format&fit=crop&w=600&q=80',
    description: 'Matte anti-glare tempered card for Redmi Note 12 models',
    model_ids: [mRedmiNote12.model_id, mRedmiNote12Pro.model_id]
  });
}



