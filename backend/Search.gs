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
