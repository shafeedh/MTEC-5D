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
