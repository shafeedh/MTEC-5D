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
