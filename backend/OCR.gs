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
  'Huawei', 'Honor', 'Infinix', 'Tecno', 'Nokia', 'Sony', 'Nothing', 'iQOO'
];

var BRAND_ALIASES = {
  'RM': 'Redmi',
  'REDMI': 'Redmi',
  'MI': 'Xiaomi',
  'XIAOMI': 'Xiaomi',
  'POCO': 'Poco',
  '1+': 'OnePlus',
  'ONEPLUS': 'OnePlus',
  'R-ME': 'Realme',
  'RME': 'Realme',
  'REALME': 'Realme',
  'VI': 'Vivo',
  'VIVO': 'Vivo',
  'OP': 'Oppo',
  'OPPO': 'Oppo',
  'IQOO': 'iQOO',
  'SAM': 'Samsung',
  'SAMSUNG': 'Samsung',
  'IPHONE': 'Apple',
  'IP': 'Apple',
  'MOTO': 'Motorola'
};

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
  for (var alias in BRAND_ALIASES) {
    if (BRAND_ALIASES.hasOwnProperty(alias)) {
      var escaped = alias.replace(/[+]/g, '\\+');
      var regex = new RegExp('(^|\\b|\\s|[/])' + escaped + '(\\b|\\s|[/]|$)', 'i');
      if (regex.test(text)) {
        detectedBrand = BRAND_ALIASES[alias];
        break;
      }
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

    // Clean line: remove "FOR", "FIT FOR", and marketing terms
    var cleaned = line;
    cleaned = cleaned.replace(/\b(FOR|FIT\s+FOR)\b/gi, ' ');
    cleaned = cleaned.replace(/\b(TEMPERED\s+GLASS|SCREEN\s+PROTECTOR|FULL\s+COVER|FULL\s+GLUE|CURVED|EDGE|9D|11D|21D|99D|HD|SUPER|CERAMIC|MATTE|PRIVACY)\b/gi, ' ');

    // Split candidate line by delimiters: slash (/), comma (,), pipe (|), or multi-spaces (do NOT split on '+')
    var tokens = cleaned.split(/[/,|]|\s{2,}/);

    tokens.forEach(function(token) {
      var item = token.trim();
      // Remove leading/trailing non-alphanumerics except hyphens and '+'
      item = item.replace(/^[^a-zA-Z0-9+]+|[^a-zA-Z0-9+]+$/g, '');

      // Valid model typically has alphanumeric length between 1 and 30 chars
      if (item.length >= 1 && item.length <= 30) {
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
