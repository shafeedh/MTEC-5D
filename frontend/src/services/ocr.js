/**
 * OCR text parsing & built-in unlimited offline OCR (Tesseract.js)
 * specifically tuned for mobile screen protector card packaging
 * e.g., "FOR RM NOTE9PRO/9S/9PROMAX/10PRO/1+NORD CE3/R-ME GTNEO5/VI Y78"
 */

export const KNOWN_BRANDS = [
  'Realme', 'Samsung', 'Apple', 'iPhone', 'Xiaomi', 'Redmi', 'Poco',
  'Vivo', 'Oppo', 'OnePlus', 'Motorola', 'Moto', 'Google', 'Pixel',
  'Huawei', 'Honor', 'Infinix', 'Tecno', 'Nokia', 'Sony', 'Nothing', 'iQOO'
];

export const BRAND_ALIASES = {
  'RM': 'Redmi',
  'RN': 'Redmi',
  'RE': 'Redmi',
  'REDMI': 'Redmi',
  'MI': 'Xiaomi',
  'XIAOMI': 'Xiaomi',
  'POCO': 'Poco',
  '1+': 'OnePlus',
  'ONEPLUS': 'OnePlus',
  'R-ME': 'Realme',
  'R-NE': 'Realme',
  'RME': 'Realme',
  'REALME': 'Realme',
  'VI': 'Vivo',
  'VIVO': 'Vivo',
  'OP': 'Oppo',
  'OPPO': 'Oppo',
  'IQOO': 'iQOO',
  'IQO0': 'iQOO',
  'SAM': 'Samsung',
  'SAMSUNG': 'Samsung',
  'IPHONE': 'Apple',
  'IP': 'Apple',
  'MOTO': 'Motorola',
  'MOTOROLA': 'Motorola',
  'INF': 'Infinix',
  'INFINIX': 'Infinix',
  'TECNO': 'Tecno',
  'NOTHING': 'Nothing'
};

export const MARKETING_TERMS = [
  'FOR', 'FIT FOR', 'TEMPERED GLASS', 'TEMPERED', 'GLASS', 'SCREEN PROTECTOR',
  'PROTECTOR', 'FULL COVER', 'FULL GLUE', '9D', '11D', '21D', '99D', '100D', 'CURVED',
  'EDGE TO EDGE', 'SUPER D', 'SUPER', 'CERAMIC', 'MATTE', 'PRIVACY', 'HD', 'ULTRA',
  'CLEAR', 'ORIGINAL', 'PREMIUM', 'NEW', 'SMARTPHONE', 'MOBILE', 'PHONE', 'CASE FRIENDLY',
  'EXPLOSION PROOF', 'SHATTER PROOF', 'OLEOPHOBIC', 'COATING', 'ANTI SCRATCH', 'HIGH QUALITY',
  'PCS', 'MADE IN', 'BEST QUALITY', 'FAST EXHAUST', 'SENSITIVE TOUCHING', 'BIG SHINNING CUR',
  'BLACK', 'WHITE', 'ESD', 'PORTABLE', 'PROJECTOR', 'JEETO'
];

const SORTED_BRAND_KEYS = Object.keys(BRAND_ALIASES).sort((a, b) => b.length - a.length);

/**
 * Clean up glued model shorthand like "NOTE9PRO" -> "Note 9 Pro", "9PROMAX" -> "9 Pro Max"
 */
function formatModelToken(rawToken) {
  let s = rawToken.trim();
  if (!s) return '';

  // Fix common OCR digit/letter mix-ups inside known keywords
  s = s.replace(/\bHOTE(\d)/gi, 'NOTE$1');
  s = s.replace(/\bHORD\b/gi, 'NORD');
  s = s.replace(/\bGTHEO/gi, 'GT NEO ');
  s = s.replace(/\bGTNEO/gi, 'GT NEO ');
  s = s.replace(/\bHEO\b/gi, 'NEO');
  s = s.replace(/NAX\b/gi, 'MAX');

  // Insert clean spaces around keywords when glued (e.g., NOTE9PRO -> NOTE 9 PRO)
  s = s.replace(/([a-zA-Z])(\d)/g, (match, letter, digit, offset, str) => {
    // Keep common single-letter series glued to digits like A14, C11, F4, K40, M14, V40, X3, Y78, Z9
    if (offset === 0 || /\s/.test(str[offset - 1])) {
      return match;
    }
    return `${letter} ${digit}`;
  });
  s = s.replace(/(\d)(PRO|MAX|PLUS|LITE|ULTRA|NEO|MINI|PRIME|ASIA|SE)\b/gi, '$1 $2');
  s = s.replace(/(PRO|MAX|PLUS|LITE|ULTRA|NEO|MINI)(PRO|MAX|PLUS|LITE|5G|4G)\b/gi, '$1 $2');
  s = s.replace(/\s+/g, ' ').trim();

  // Title-case nicely while preserving uppercase acronyms like 5G, 4G, CE, GT, SE, XT
  return s
    .split(' ')
    .map(word => {
      if (/^(5G|4G|GT|CE|SE|XL|FE|HD|LT|XT|PRO\+|CE\d+)$/i.test(word)) {
        return word.toUpperCase();
      }
      if (/^[A-Z]\d+[A-Z]?$/i.test(word)) {
        return word.toUpperCase();
      }
      if (/^(PRO|MAX|PLUS|LITE|ULTRA|MINI|NEO|PRIME|NOTE|NORD|RENO|EDGE|PLAY|CORE|ASIA|CAMON)$/i.test(word)) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      return word;
    })
    .join(' ');
}

/**
 * Intelligent parser specifically tuned for mobile accessory card packaging.
 * Handles multi-brand labels with slashes (e.g. "FOR RM NOTE9PRO/9S/1+NORD CE3/R-ME GTNEO5/VI Y78")
 */
export function parsePackagingText(text) {
  if (!text || typeof text !== 'string') {
    return {
      raw_text: '',
      detected_brand: '',
      extracted_models: [],
      notes: 'No packaging text provided'
    };
  }

  const raw = text.trim();
  const allLines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  // If the image includes packaging sticker lines with slashes ('/') or 'FOR ...',
  // focus primarily on those lines so surrounding background clutter is ignored.
  const denseLines = allLines.filter(line => {
    const slashCount = (line.match(/\//g) || []).length;
    const hasForPrefix = /^\s*(FOR|FIT\s+FOR)\b/i.test(line);
    const hasBrandAlias = SORTED_BRAND_KEYS.some(alias => {
      const esc = alias.replace(/[+]/g, '\\+');
      return new RegExp(`(^|\\b|\\s|/)${esc}(\\b|\\s|/|[A-Z0-9])`, 'i').test(line);
    });
    return slashCount >= 1 || hasForPrefix || (hasBrandAlias && line.length >= 6);
  });

  const lines = denseLines.length > 0 ? denseLines : allLines;

  let activeBrand = '';
  const detectedBrandsSet = new Set();
  const candidates = [];

  for (const line of lines) {
    const upperLine = line.toUpperCase();

    if (MARKETING_TERMS.includes(upperLine)) continue;

    let cleaned = line;
    cleaned = cleaned.replace(/^\s*(FOR|FIT\s+FOR)\b[:\s]*/gi, '');
    cleaned = cleaned.replace(/\b(FOR|FIT\s+FOR)\b/gi, ' ');
    cleaned = cleaned.replace(/\b(TEMPERED\s+GLASS|SCREEN\s+PROTECTOR|FULL\s+COVER|FULL\s+GLUE|CURVED|EDGE|9D|11D|21D|99D|100D|HD|SUPER|CERAMIC|MATTE|PRIVACY)\b/gi, ' ');

    // Split by '/', ',', '|', or 2+ spaces
    const tokens = cleaned.split(/[/,|]|\s{2,}/);

    for (const token of tokens) {
      let item = token.trim();
      item = item.replace(/^[^a-zA-Z0-9+]+|[^a-zA-Z0-9+]+$/g, '');
      if (!item || item.length > 35) continue;

      const itemUpper = item.toUpperCase();
      if (MARKETING_TERMS.includes(itemUpper)) continue;

      // Filter obvious single-symbol or pure-noise tokens from Tesseract
      if (item.length === 1 && !/^[0-9]$/.test(item)) continue;

      // Check if token is just a modifier (e.g., "5G", "PRO", "4G", "MAX") -> attach to previous model
      if (/^(5G|4G|PRO|MAX|PLUS|LITE|PRIME|ULTRA|ASIA)$/i.test(itemUpper) && candidates.length > 0) {
        candidates[candidates.length - 1] += ` ${formatModelToken(item)}`;
        continue;
      }

      // Check if token starts with a brand alias (even glued like "1+NORD", "IQOOZ9", "RM NOTE9PRO", "MI POCO F3")
      let tokenBrand = '';
      let remainingModel = item;

      // Handle compound prefix like "MI POCO F3" -> "Poco F3"
      if (/^MI\s+POCO\b/i.test(remainingModel)) {
        remainingModel = remainingModel.replace(/^MI\s+/i, '').trim();
      }

      for (const alias of SORTED_BRAND_KEYS) {
        const esc = alias.replace(/[+]/g, '\\+');
        // Match alias followed by whitespace OR digit OR letter (if alias is 2+ chars or ends with +)
        const regex = alias.includes('+') || alias.length >= 2
          ? new RegExp(`^${esc}(?:\\s+|$|(?=[A-Z0-9]))`, 'i')
          : new RegExp(`^${esc}\\s+`, 'i');

        if (regex.test(remainingModel)) {
          tokenBrand = BRAND_ALIASES[alias];
          remainingModel = remainingModel.replace(new RegExp(`^${esc}\\s*`, 'i'), '').trim();
          break;
        }
      }

      if (tokenBrand) {
        activeBrand = tokenBrand;
        detectedBrandsSet.add(tokenBrand);
      }

      if (!remainingModel) continue;

      // Skip meaningless pure symbols or 1-char stray OCR noise
      if (/^[^a-zA-Z0-9]+$/.test(remainingModel)) continue;
      if (MARKETING_TERMS.includes(remainingModel.toUpperCase())) continue;

      const formattedModel = formatModelToken(remainingModel);
      if (!formattedModel) continue;

      const finalEntry = activeBrand ? `${activeBrand} ${formattedModel}` : formattedModel;
      candidates.push(finalEntry);
    }
  }

  // Deduplicate cleanly
  const uniqueModels = [];
  const seen = new Set();

  for (const model of candidates) {
    const norm = model.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!seen.has(norm) && norm.length >= 2) {
      seen.add(norm);
      uniqueModels.push(model.trim());
    }
  }

  const brandList = Array.from(detectedBrandsSet);
  const detectedBrand = brandList.length === 1 ? brandList[0] : (brandList.length > 1 ? 'Multi-Brand' : '');

  return {
    raw_text: raw,
    detected_brand: detectedBrand || 'Multi-Brand',
    extracted_models: uniqueModels,
    notes: uniqueModels.length > 0
      ? `Detected ${uniqueModels.length} model(s)${brandList.length > 0 ? ' across ' + brandList.join(', ') : ''}`
      : 'Manual review needed'
  };
}

/**
 * Helper to load a base64 image into an HTMLImageElement
 */
function loadImage(base64Image) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error('Failed to load image for OCR'));
    img.src = base64Image;
  });
}

/**
 * Compress and resize large camera images so cloud OCR endpoints stay fast & within limits (< 850KB)
 */
export async function compressImageForOCR(base64Image, maxBytes = 850000, maxDimension = 1600) {
  try {
    const img = await loadImage(base64Image);
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.88;
    let result = canvas.toDataURL('image/jpeg', quality);

    // Iteratively lower JPEG quality if still over maxBytes
    while (result.length * 0.75 > maxBytes && quality > 0.35) {
      quality -= 0.12;
      result = canvas.toDataURL('image/jpeg', quality);
    }

    return result;
  } catch (e) {
    return base64Image;
  }
}

/**
 * Smart Canvas Preprocessing for Tesseract.js Offline OCR:
 * - Upscales small packaging labels for sharper characters
 * - Converts to grayscale
 * - Auto-detects dark packaging (e.g. black card with gold/yellow letters) and inverts colors
 * - Stretches contrast so reflective/holographic labels pop cleanly
 */
export async function preprocessImageForTesseract(base64Image) {
  try {
    const img = await loadImage(base64Image);
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    // Aim for ~1600px on longest side (upscale small stickers, cap huge 4K photos)
    const targetMax = 1600;
    const scale = targetMax / Math.max(width, height);
    if (scale < 1 || scale > 1.2) {
      width = Math.round(width * Math.min(scale, 2.5));
      height = Math.round(height * Math.min(scale, 2.5));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    let minLum = 255;
    let maxLum = 0;
    let totalLum = 0;
    const pixelCount = data.length / 4;
    const lums = new Uint8Array(pixelCount);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      lums[p] = lum;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
      totalLum += lum;
    }

    const avgLum = totalLum / pixelCount;
    const isDarkBackground = avgLum < 105;
    const range = Math.max(maxLum - minLum, 1);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      // Normalize contrast
      let norm = ((lums[p] - minLum) / range) * 255;
      // Apply gentle S-curve contrast boost
      norm = norm < 128 ? (norm * norm) / 128 : 255 - ((255 - norm) * (255 - norm)) / 128;
      // Invert if dark packaging (light text on black background)
      const val = isDarkBackground ? Math.round(255 - norm) : Math.round(norm);
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch (e) {
    return base64Image;
  }
}

/**
 * Built-in Unlimited Offline OCR using Tesseract.js (Runs 100% in browser, 0 API keys, 0 limits)
 */
export async function runLocalTesseractOCR(base64Image) {
  const { createWorker } = await import('tesseract.js');
  const processedImage = await preprocessImageForTesseract(base64Image);

  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(processedImage);
    const rawText = (data?.text || '').trim();
    const parsed = parsePackagingText(rawText);
    return {
      ...parsed,
      engine_used: 'tesseract',
      notes: `${parsed.notes} (Scanned with Built-in Unlimited Offline OCR)`
    };
  } finally {
    await worker.terminate();
  }
}
