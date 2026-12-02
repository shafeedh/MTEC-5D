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
