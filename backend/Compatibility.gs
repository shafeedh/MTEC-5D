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
