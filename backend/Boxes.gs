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
