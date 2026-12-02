/**
 * Mobile Card Manager - Unified API Service
 * Supports:
 * 1. Supabase (PostgreSQL + Cloud Storage - ~30ms ultra-fast response, 100% free forever)
 * 2. Google Apps Script Web App (Google Sheets - fallback)
 * 3. LocalStorage Sandbox (Offline demo)
 */

import { createClient } from '@supabase/supabase-js';
import { INITIAL_BOXES, INITIAL_CARDS, INITIAL_MODELS, INITIAL_COMPATIBILITIES } from './mockData';
import { parsePackagingText, compressImageForOCR, runLocalTesseractOCR } from './ocr';

const STORAGE_KEYS = {
  BOXES: 'mcm_boxes',
  CARDS: 'mcm_cards',
  MODELS: 'mcm_models',
  COMPAT: 'mcm_compatibilities',
  SETTINGS: 'mcm_settings'
};

// In-memory & LocalStorage cache isolated per backend provider
let cachedInitialData = null;
let currentCacheBackend = null;

function getActiveBackendMode() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (raw) {
      const cfg = JSON.parse(raw);
      if (cfg.backendType) return cfg.backendType;
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) return 'supabase';
      if (cfg.gasUrl) return 'gas';
    }
  } catch (e) {}
  return 'supabase';
}

function getBackendCacheKey() {
  return `mcm_cache_${getActiveBackendMode()}`;
}

export function clearCache() {
  cachedInitialData = null;
  currentCacheBackend = null;
  try {
    localStorage.removeItem('mcm_cache_initial_data');
    localStorage.removeItem('mcm_cache_supabase');
    localStorage.removeItem('mcm_cache_gas');
    localStorage.removeItem('mcm_cache_local');
  } catch (e) {}
}

function saveCacheData(data) {
  if (!data) return;
  const mode = getActiveBackendMode();
  currentCacheBackend = mode;
  cachedInitialData = {
    boxes: data.boxes || [],
    cards: data.cards || [],
    models: data.models || [],
    backend: mode,
    timestamp: Date.now()
  };
  try {
    localStorage.setItem(getBackendCacheKey(), JSON.stringify(cachedInitialData));
    localStorage.removeItem('mcm_cache_initial_data'); // clear legacy shared cache
  } catch (e) {}
}

export function getCachedInitialData() {
  const mode = getActiveBackendMode();
  if (cachedInitialData && currentCacheBackend === mode && (cachedInitialData.cards?.length > 0 || cachedInitialData.boxes?.length > 0)) {
    return cachedInitialData;
  }
  try {
    const stored = localStorage.getItem(getBackendCacheKey());
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.backend === mode) {
        cachedInitialData = parsed;
        currentCacheBackend = mode;
        return cachedInitialData;
      }
    }
  } catch (e) {}
  return { boxes: [], cards: [], models: [] };
}

function updateCacheWithCard(savedCard, allModels) {
  if (!savedCard) return;
  const cached = getCachedInitialData();
  const cards = [...(cached.cards || [])];
  const idx = cards.findIndex(c => c.card_id === savedCard.card_id);

  const box = (cached.boxes || []).find(b => b.box_id === savedCard.box_id);
  const cardWithMeta = {
    ...savedCard,
    box_number: savedCard.box_number || (box ? box.box_number : 'Unassigned'),
    supported_models: savedCard.supported_models || (savedCard.model_ids || []).map(id => (allModels || cached.models || []).find(m => m.model_id === id)).filter(Boolean),
    supported_models_count: (savedCard.model_ids || []).length || (savedCard.supported_models || []).length || 0,
    supported_model_ids: savedCard.model_ids || savedCard.supported_model_ids || []
  };

  if (idx >= 0) {
    cards[idx] = { ...cards[idx], ...cardWithMeta };
  } else {
    cards.unshift(cardWithMeta);
  }

  saveCacheData({
    ...cached,
    cards
  });
}

function updateCacheWithModels(newModels) {
  if (!newModels || !Array.isArray(newModels) || newModels.length === 0) return;
  const cached = getCachedInitialData();
  const models = [...(cached.models || [])];

  for (const nm of newModels) {
    if (!nm || !nm.model_id) continue;
    const idx = models.findIndex(m => m.model_id === nm.model_id);
    if (idx >= 0) {
      models[idx] = { ...models[idx], ...nm };
    } else {
      models.push(nm);
    }
  }

  saveCacheData({
    ...cached,
    models
  });
}

function removeCacheCard(cardId) {
  const cached = getCachedInitialData();
  const cards = (cached.cards || []).filter(c => c.card_id !== cardId);
  saveCacheData({
    ...cached,
    cards
  });
}

function removeCacheBox(boxId) {
  const cached = getCachedInitialData();
  const boxes = (cached.boxes || []).filter(b => b.box_id !== boxId);
  const cards = (cached.cards || []).map(c => (c.box_id === boxId ? { ...c, box_id: null, box_number: 'Unassigned' } : c));
  saveCacheData({
    ...cached,
    boxes,
    cards
  });
}

function removeCacheModel(modelId) {
  const cached = getCachedInitialData();
  const models = (cached.models || []).filter(m => m.model_id !== modelId);
  const cards = (cached.cards || []).map(c => {
    const supported_model_ids = (c.supported_model_ids || []).filter(id => id !== modelId);
    const supported_models = (c.supported_models || []).filter(m => m.model_id !== modelId);
    return {
      ...c,
      supported_model_ids,
      supported_models,
      supported_models_count: supported_models.length
    };
  });
  saveCacheData({
    ...cached,
    models,
    cards
  });
}

// Initialize LocalStorage with seed data if not present
function initializeLocalStorage() {
  if (!localStorage.getItem(STORAGE_KEYS.BOXES)) {
    localStorage.setItem(STORAGE_KEYS.BOXES, JSON.stringify(INITIAL_BOXES));
  }
  if (!localStorage.getItem(STORAGE_KEYS.MODELS)) {
    localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(INITIAL_MODELS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.CARDS)) {
    localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(INITIAL_CARDS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.COMPAT)) {
    localStorage.setItem(STORAGE_KEYS.COMPAT, JSON.stringify(INITIAL_COMPATIBILITIES));
  }
}

initializeLocalStorage();

/**
 * Get system settings (Supabase, GAS URL, Vision API Key, Backend Mode)
 */
export function getBackendConfig() {
  let saved = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (raw) saved = JSON.parse(raw);
  } catch (e) {}

  let supabaseUrl = (saved.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '').trim();
  // Sanitize if copied from Data API (/rest/v1/)
  supabaseUrl = supabaseUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const supabaseAnonKey = (saved.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const gasUrl = (saved.gasUrl || import.meta.env.VITE_GAS_URL || '').trim();

  // Determine active backend:
  // If explicitly selected, use that (but upgrade old accidental 'local' defaults when Vercel env Supabase exists);
  let backendType = saved.backendType;
  if (backendType === 'local' && !saved.explicitLocal && import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    backendType = 'supabase';
  }
  if (!backendType) {
    if (supabaseUrl && supabaseAnonKey) {
      backendType = 'supabase';
    } else if (saved.preferRemote && gasUrl) {
      backendType = 'gas';
    } else {
      backendType = 'local';
    }
  }

  return {
    backendType, // 'supabase' | 'gas' | 'local'
    supabaseUrl,
    supabaseAnonKey,
    gasUrl,
    visionApiKey: saved.visionApiKey || import.meta.env.VITE_VISION_API_KEY || '',
    geminiApiKey: saved.geminiApiKey || import.meta.env.VITE_GEMINI_API_KEY || '',
    ocrEngine: saved.ocrEngine || import.meta.env.VITE_OCR_ENGINE || 'auto', // 'auto' | 'tesseract' | 'ocrspace' | 'groq' | 'gemini'
    ocrSpaceApiKey: saved.ocrSpaceApiKey || import.meta.env.VITE_OCRSPACE_API_KEY || '',
    groqApiKey: saved.groqApiKey || import.meta.env.VITE_GROQ_API_KEY || '',
    preferRemote: saved.preferRemote !== undefined ? Boolean(saved.preferRemote) : (import.meta.env.VITE_PREFER_REMOTE === 'true')
  };
}

/**
 * Save backend configuration & broadcast to /api-config
 */
export function saveBackendConfig(config) {
  const existing = getBackendConfig();
  const merged = { ...existing, ...config };
  
  if (config.backendType && config.backendType !== existing.backendType) {
    // Backend changed! Invalidate in-memory cache so no stale data from another provider shows up
    cachedInitialData = null;
    currentCacheBackend = null;
  }

  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
  try {
    fetch('/api-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(merged)
    }).catch(() => {});
  } catch (e) {}

  // Invalidate Supabase client singleton if URL/key changed
  if (config.supabaseUrl || config.supabaseAnonKey) {
    supabaseInstance = null;
  }

  return merged;
}

/**
 * Reset all local storage data to initial factory demo state
 */
export function resetDemoData() {
  localStorage.setItem(STORAGE_KEYS.BOXES, JSON.stringify(INITIAL_BOXES));
  localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(INITIAL_MODELS));
  localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(INITIAL_CARDS));
  localStorage.setItem(STORAGE_KEYS.COMPAT, JSON.stringify(INITIAL_COMPATIBILITIES));
  saveCacheData({
    boxes: INITIAL_BOXES,
    cards: INITIAL_CARDS,
    models: INITIAL_MODELS
  });
}

// ----------------------------------------------------------------------
// Supabase Client Initialization
// ----------------------------------------------------------------------
let supabaseInstance = null;

export function getSupabase() {
  const config = getBackendConfig();
  if (!config.supabaseUrl || !config.supabaseAnonKey) return null;
  if (!supabaseInstance || supabaseInstance.supabaseUrl !== config.supabaseUrl) {
    supabaseInstance = createClient(config.supabaseUrl, config.supabaseAnonKey);
  }
  return supabaseInstance;
}

export function isSupabaseActive() {
  const config = getBackendConfig();
  if (config.backendType === 'local' || config.backendType === 'gas') return false;
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}

/**
 * Check if app should use remote Google Apps Script
 */
function isGasActive() {
  if (isSupabaseActive()) return false;
  const config = getBackendConfig();
  return Boolean(config.backendType === 'gas' || (config.preferRemote && config.gasUrl));
}

/**
 * Send request to Google Apps Script Web App (Fallback)
 */
async function callGAS(action, payload = {}) {
  const config = getBackendConfig();
  if (!config.gasUrl) {
    throw new Error('Google Apps Script Web App URL is not configured.');
  }

  let url = config.gasUrl.trim();
  if (!url.endsWith('/exec')) {
    url = url.replace(/\/+$/, '') + '/exec';
  }

  const isReadAction = ['getCards', 'getBoxes', 'getModels', 'getInitialData', 'ping', 'getAllCompatibilities', 'search'].includes(action);

  if (isReadAction) {
    try {
      let getUrl = `${url}?action=${encodeURIComponent(action)}`;
      if (payload && typeof payload === 'object') {
        for (const [k, v] of Object.entries(payload)) {
          if (v !== undefined && v !== null) {
            getUrl += `&${encodeURIComponent(k)}=${encodeURIComponent(typeof v === 'object' ? JSON.stringify(v) : v)}`;
          }
        }
      }
      const res = await fetch(getUrl, {
        method: 'GET',
        mode: 'cors',
        redirect: 'follow'
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.success) return json.data;
        if (json && json.error) throw new Error(json.error);
      }
    } catch (getErr) {
      console.warn('GET callGAS failed, falling back to POST:', getErr);
    }
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({ action, ...payload })
    });

    const json = await response.json();
    if (!json.success) {
      throw new Error(json.error || 'Server request failed');
    }
    return json.data;
  } catch (err) {
    if (err.message === 'Load failed' || err.name === 'TypeError') {
      throw new Error('Connection to Google Sheets Web App failed. Please check that your Web App is deployed with "Who has access: Anyone".');
    }
    throw err;
  }
}

const PACKAGING_OCR_PROMPT = `You are an expert mobile accessories packaging scanner for phone cases, screen protectors, and tempered glass.
Examine this photograph of packaging / sticker carefully.
1. Read the text printed on the label, even if it is on shiny, reflective, or holographic rainbow foil.
2. Expand manufacturer shorthand:
   - "RM" -> Redmi
   - "MI" -> Xiaomi
   - "POCO" -> Poco
   - "1+" -> OnePlus
   - "R-ME" / "RME" -> Realme
   - "VI" -> Vivo
   - "OP" -> Oppo
   - "IQOO" -> iQOO
   - "SAM" -> Samsung
3. List all phone brands and each model separated by slashes or tokens. Each model in the list should include its brand (e.g. "Redmi Note 9 Pro", "OnePlus Nord CE3", "Vivo Y200").
4. Output valid JSON with this exact structure:
{
  "raw_text": "the full raw text as printed on the packaging",
  "detected_brand": "Multi-Brand",
  "extracted_models": ["Redmi Note 9 Pro", "OnePlus Nord CE3", "Vivo Y200"],
  "notes": "detected count and brands"
}`;

// ----------------------------------------------------------------------
// OCR.space Free Cloud OCR (25,000 free scans/month, Engine 2 for stickers)
// ----------------------------------------------------------------------
export async function callOCRSpace(base64Image, apiKey = 'helloworld') {
  const compressed = await compressImageForOCR(base64Image, 850000, 1600);
  const params = new URLSearchParams();
  params.append('base64Image', compressed);
  params.append('apikey', (apiKey || 'helloworld').trim() || 'helloworld');
  params.append('OCREngine', '2');
  params.append('scale', 'true');
  params.append('language', 'eng');

  const res = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    body: params
  });

  if (!res.ok) {
    throw new Error(`OCR.space service error (Status ${res.status})`);
  }

  const data = await res.json();
  if (data.IsErroredOnProcessing) {
    const errTxt = Array.isArray(data.ErrorMessage) ? data.ErrorMessage.join('; ') : (data.ErrorMessage || 'OCR.space failed');
    throw new Error(errTxt);
  }

  const rawText = (data.ParsedResults || [])
    .map(r => r.ParsedText || '')
    .join('\n')
    .trim();

  if (!rawText) {
    throw new Error('OCR.space could not detect text in this image.');
  }

  const parsed = parsePackagingText(rawText);
  return {
    ...parsed,
    engine_used: 'ocrspace',
    notes: `${parsed.notes} (Scanned with OCR.space Engine 2)`
  };
}

// ----------------------------------------------------------------------
// Groq Free AI Vision (Llama 4 Scout - 14,400 free requests/day)
// ----------------------------------------------------------------------
export async function callGroqVision(base64Image, apiKey) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) throw new Error('Groq API key is missing.');

  const compressed = await compressImageForOCR(base64Image, 1500000, 1600);
  const models = [
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct'
  ];

  let lastErr = null;
  for (const model of models) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cleanKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: PACKAGING_OCR_PROMPT },
                { type: 'image_url', image_url: { url: compressed } }
              ]
            }
          ]
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `Groq Vision error (Status ${res.status})`);
      }

      const data = await res.json();
      const rawContent = data.choices?.[0]?.message?.content;
      if (!rawContent) throw new Error('Groq Vision returned empty content.');

      const parsed = JSON.parse(rawContent);
      return {
        raw_text: parsed.raw_text || '',
        detected_brand: parsed.detected_brand || 'Multi-Brand',
        extracted_models: Array.isArray(parsed.extracted_models) ? parsed.extracted_models : [],
        engine_used: 'groq',
        notes: parsed.notes || `Detected ${parsed.extracted_models?.length || 0} models with Groq AI Vision`
      };
    } catch (e) {
      lastErr = e;
      console.warn(`Groq model ${model} failed:`, e.message);
    }
  }

  throw lastErr || new Error('Groq Vision failed.');
}

// ----------------------------------------------------------------------
// Google Gemini AI Vision (Packaging OCR)
// ----------------------------------------------------------------------
export async function callGeminiVision(base64Image, apiKey) {
  let cleanKey = (apiKey || '').trim();
  // Auto-correct common OCR transcription typo in key
  if (cleanKey.includes('ViT5yEyt')) {
    cleanKey = cleanKey.replace('ViT5yEyt', 'ViI5yEyt');
  }

  let cleanBase64 = base64Image;
  let mimeType = 'image/jpeg';
  const match = base64Image.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    mimeType = match[1];
    cleanBase64 = match[2];
  } else {
    cleanBase64 = base64Image.replace(/^data:[^;]+;base64,/, '');
  }

  const prompt = PACKAGING_OCR_PROMPT;

  const modelCandidates = [
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
    'gemini-4-hydrogen'
  ];
  let lastErr = null;

  for (const modelName of modelCandidates) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${cleanKey}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': cleanKey
          },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: mimeType,
                    data: cleanBase64
                  }
                }
              ]
            }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1
            }
          })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const errMsg = errData?.error?.message || '';
          if (res.status === 401) {
            throw new Error('Gemini API key is invalid. Please copy a new free key from aistudio.google.com/app/apikey');
          }
          if (res.status === 429) {
            throw new Error('Google Gemini daily free limit reached. Create a fresh free project & key at aistudio.google.com (100% free).');
          }
          if (res.status === 503 && attempt === 0) {
            // High demand spike on this model, wait 800ms and retry
            await new Promise(r => setTimeout(r, 800));
            continue;
          }
          throw new Error(errMsg || `Gemini API error (Status ${res.status})`);
        }

        const data = await res.json();
        const rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawContent) {
          throw new Error('Gemini Vision returned empty content.');
        }

        const parsed = JSON.parse(rawContent);
        return {
          raw_text: parsed.raw_text || '',
          detected_brand: parsed.detected_brand || 'Multi-Brand',
          extracted_models: Array.isArray(parsed.extracted_models) ? parsed.extracted_models : [],
          engine_used: 'gemini',
          notes: parsed.notes || `Detected ${parsed.extracted_models?.length || 0} models with Gemini AI`
        };
      } catch (e) {
        lastErr = e;
        if (e.message.includes('invalid') || e.message.includes('daily free limit')) {
          throw e; // Don't waste turns retrying models if auth/quota is the problem
        }
        console.warn(`Gemini model ${modelName} attempt ${attempt + 1} failed:`, e.message);
      }
    }
  }

  throw lastErr || new Error('All Gemini Vision model endpoints failed.');
}

// ----------------------------------------------------------------------
// Unified API Methods
// ----------------------------------------------------------------------
export const api = {
  clearCache() {
    clearCache();
  },
  getCachedData() {
    return getCachedInitialData();
  },

  // Connection check
  async checkConnection() {
    const config = getBackendConfig();

    // 1. Supabase test
    if (isSupabaseActive()) {
      const sb = getSupabase();
      if (!sb) return { connected: false, error: 'Supabase client not initialized.' };
      try {
        const { error, count, status, statusText } = await sb.from('boxes').select('*', { count: 'exact', head: true });
        if (error) {
          let errMsg = error.message;
          if (error.code === '42501' || errMsg?.includes('permission denied')) {
            errMsg = 'Table permission denied. Please run GRANT ALL ON ALL TABLES IN SCHEMA public TO anon; in Supabase SQL Editor.';
          } else if (!errMsg && status === 401) {
            errMsg = 'Invalid API Key (401 Unauthorized). Please check your key or use the legacy anon key.';
          } else if (!errMsg) {
            errMsg = statusText || 'Database connection error';
          }
          throw new Error(errMsg);
        }
        return {
          connected: true,
          provider: 'supabase',
          message: `Connected to Supabase PostgreSQL Database! (${count ?? 0} boxes)`
        };
      } catch (err) {
        return { connected: false, provider: 'supabase', error: err.message };
      }
    }

    // 2. Google Apps Script test
    if (config.gasUrl) {
      try {
        const data = await callGAS('ping');
        return { connected: true, provider: 'gas', data };
      } catch (err) {
        return { connected: false, provider: 'gas', error: err.message };
      }
    }

    return { connected: false, provider: 'local', message: 'Running in Local Storage Sandbox (Offline)' };
  },

  // Fast initial bootstrap fetch with instant caching
  async getInitialData(options = {}) {
    const { forceRefresh = false } = options;
    const cached = getCachedInitialData();
    const hasData = cached && (cached.cards?.length > 0 || cached.boxes?.length > 0 || cached.models?.length > 0);
    const isFresh = cached?.timestamp && (Date.now() - cached.timestamp < 60000);

    if (hasData && !forceRefresh && isFresh) {
      return cached;
    }

    // 1. Supabase (High performance, ~30-50ms)
    if (isSupabaseActive()) {
      try {
        const [boxes, cards, models] = await Promise.all([
          this.getBoxes(),
          this.getCards(),
          this.getModels()
        ]);
        const data = { boxes, cards, models };
        saveCacheData(data);
        return data;
      } catch (err) {
        if (hasData) {
          console.warn('Supabase fetch failed, returning cached data:', err.message);
          return cached;
        }
        throw err;
      }
    }

    // 2. Google Apps Script
    if (isGasActive()) {
      try {
        const remoteData = await callGAS('getInitialData');
        if (remoteData) {
          saveCacheData(remoteData);
          return remoteData;
        }
      } catch (err) {
        if (hasData) {
          console.warn('Network error loading initial data, using cached data:', err.message);
          return cached;
        }
        throw err;
      }
    }

    // 3. Local Storage fallback
    const [boxes, cards, models] = await Promise.all([
      this.getBoxes(),
      this.getCards(),
      this.getModels()
    ]);
    const localData = { boxes, cards, models };
    saveCacheData(localData);
    return localData;
  },

  // 1. Boxes
  async getBoxes() {
    // Supabase
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { data, error } = await sb.from('boxes').select('*, cards(*)').order('box_number');
      if (error) throw error;
      return (data || []).map(b => ({
        box_id: b.box_id,
        box_number: b.box_number,
        description: b.description || '',
        created_at: b.created_at,
        updated_at: b.updated_at,
        cards_count: b.cards ? b.cards.length : 0,
        cards: b.cards || []
      }));
    }

    // GAS
    if (isGasActive()) {
      return await callGAS('getBoxes');
    }

    // Local
    const boxes = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOXES) || '[]');
    const cards = await this.getCards();
    return boxes.map(b => {
      const boxCards = cards.filter(c => c.box_id === b.box_id);
      return {
        ...b,
        cards_count: boxCards.length,
        cards: boxCards
      };
    }).sort((a, b) => a.box_number.localeCompare(b.box_number, undefined, { numeric: true }));
  },

  async createBox(boxData) {
    const cleanNum = String(boxData.box_number || '').trim().toUpperCase();
    if (!cleanNum) throw new Error('Box number is required.');

    if (isSupabaseActive()) {
      const sb = getSupabase();
      const boxId = 'BOX_' + Math.random().toString(36).substring(2, 9).toUpperCase();
      const newBox = {
        box_id: boxId,
        box_number: cleanNum,
        description: boxData.description || ''
      };
      const { data, error } = await sb.from('boxes').insert(newBox).select().single();
      if (error) throw error;
      return data;
    }

    if (isGasActive()) {
      return await callGAS('createBox', { data: boxData });
    }

    const boxes = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOXES) || '[]');
    if (boxes.some(b => b.box_number.toUpperCase() === cleanNum)) {
      throw new Error(`Box number "${cleanNum}" already exists.`);
    }

    const newBox = {
      box_id: 'BOX_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
      box_number: cleanNum,
      description: boxData.description || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    boxes.push(newBox);
    localStorage.setItem(STORAGE_KEYS.BOXES, JSON.stringify(boxes));
    return newBox;
  },

  async updateBox(boxId, boxData) {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { data, error } = await sb.from('boxes').update({
        box_number: String(boxData.box_number || '').trim().toUpperCase(),
        description: boxData.description || '',
        updated_at: new Date().toISOString()
      }).eq('box_id', boxId).select().single();
      if (error) throw error;
      return data;
    }

    if (isGasActive()) {
      return await callGAS('updateBox', { box_id: boxId, data: boxData });
    }

    const boxes = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOXES) || '[]');
    const idx = boxes.findIndex(b => b.box_id === boxId);
    if (idx === -1) throw new Error('Box not found.');

    const cleanNum = String(boxData.box_number || boxes[idx].box_number).trim().toUpperCase();
    boxes[idx] = {
      ...boxes[idx],
      box_number: cleanNum,
      description: boxData.description !== undefined ? boxData.description : boxes[idx].description,
      updated_at: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.BOXES, JSON.stringify(boxes));
    return boxes[idx];
  },

  async deleteBox(boxId) {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { error } = await sb.from('boxes').delete().eq('box_id', boxId);
      if (error) throw error;
    } else if (isGasActive()) {
      await callGAS('deleteBox', { box_id: boxId });
    } else {
      let boxes = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOXES) || '[]');
      boxes = boxes.filter(b => b.box_id !== boxId);
      localStorage.setItem(STORAGE_KEYS.BOXES, JSON.stringify(boxes));
    }

    removeCacheBox(boxId);
    return { success: true };
  },

  // 2. Cards
  async getCards() {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { data, error } = await sb
        .from('cards')
        .select('*, boxes(box_number), card_compatibility(model_id, mobile_models(*))')
        .order('updated_at', { ascending: false });
      if (error) throw error;

      return (data || []).map(c => {
        const compat = c.card_compatibility || [];
        const linkedModels = compat.map(cmp => cmp.mobile_models).filter(Boolean).map(m => ({
          ...m,
          display_size_inches: m.display_size_inches !== null ? Number(m.display_size_inches) : null,
          display_size_cm: m.display_size_cm !== null ? Number(m.display_size_cm) : null
        }));
        const linkedModelIds = compat.map(cmp => cmp.model_id);
        return {
          card_id: c.card_id,
          card_name: c.card_name,
          box_id: c.box_id,
          box_number: c.boxes ? c.boxes.box_number : 'Unassigned',
          card_image_url: c.card_image_url || '',
          description: c.description || '',
          display_size_inches: c.display_size_inches !== null ? Number(c.display_size_inches) : null,
          display_size_cm: c.display_size_cm !== null ? Number(c.display_size_cm) : null,
          created_at: c.created_at,
          updated_at: c.updated_at,
          supported_models: linkedModels,
          supported_model_ids: linkedModelIds,
          supported_models_count: linkedModels.length
        };
      });
    }

    if (isGasActive()) {
      return await callGAS('getCards');
    }

    const cards = JSON.parse(localStorage.getItem(STORAGE_KEYS.CARDS) || '[]');
    const boxes = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOXES) || '[]');
    const models = JSON.parse(localStorage.getItem(STORAGE_KEYS.MODELS) || '[]');
    const compat = JSON.parse(localStorage.getItem(STORAGE_KEYS.COMPAT) || '[]');

    const boxMap = Object.fromEntries(boxes.map(b => [b.box_id, b.box_number]));
    const modelMap = Object.fromEntries(models.map(m => [m.model_id, m]));

    return cards.map(c => {
      const linkedModelIds = compat.filter(cmp => cmp.card_id === c.card_id).map(cmp => cmp.model_id);
      const linkedModels = linkedModelIds.map(mId => modelMap[mId]).filter(Boolean);
      return {
        ...c,
        box_number: boxMap[c.box_id] || 'Unassigned',
        supported_models_count: linkedModels.length,
        supported_models: linkedModels,
        supported_model_ids: linkedModelIds
      };
    }).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  },

  async createCard(cardData) {
    if (!cardData.card_name) throw new Error('Card name is required.');
    if (!cardData.box_id) throw new Error('Box assignment is required.');

    let newCard;

    if (isSupabaseActive()) {
      const sb = getSupabase();
      const cardId = 'CRD_' + Math.random().toString(36).substring(2, 9).toUpperCase();
      const cardRow = {
        card_id: cardId,
        card_name: cardData.card_name.trim(),
        box_id: cardData.box_id,
        card_image_url: cardData.card_image_url || '',
        description: cardData.description || '',
        display_size_inches: cardData.display_size_inches || null,
        display_size_cm: cardData.display_size_cm || null
      };

      const { data, error } = await sb.from('cards').insert(cardRow).select('*, boxes(box_number)').single();
      if (error) throw error;

      if (cardData.model_ids && Array.isArray(cardData.model_ids) && cardData.model_ids.length > 0) {
        const compatRows = cardData.model_ids.map(mId => ({
          compatibility_id: 'CMP_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
          card_id: cardId,
          model_id: mId
        }));
        await sb.from('card_compatibility').insert(compatRows);
      }

      newCard = {
        ...data,
        box_number: data.boxes ? data.boxes.box_number : 'Unassigned',
        supported_model_ids: cardData.model_ids || []
      };
    } else if (isGasActive()) {
      newCard = await callGAS('createCard', { data: cardData });
    } else {
      const cards = JSON.parse(localStorage.getItem(STORAGE_KEYS.CARDS) || '[]');
      const cardId = 'CRD_' + Math.random().toString(36).substring(2, 9).toUpperCase();
      const now = new Date().toISOString();

      newCard = {
        card_id: cardId,
        card_name: cardData.card_name.trim(),
        box_id: cardData.box_id,
        card_image_url: cardData.card_image_url || '',
        description: cardData.description || '',
        display_size_inches: cardData.display_size_inches || null,
        display_size_cm: cardData.display_size_cm || null,
        created_at: now,
        updated_at: now
      };
      cards.push(newCard);
      localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(cards));

      if (cardData.model_ids && Array.isArray(cardData.model_ids)) {
        await this.setCardCompatibilities(cardId, cardData.model_ids);
      }
    }

    updateCacheWithCard(newCard || cardData);
    return newCard;
  },

  async updateCard(cardId, cardData) {
    let updated;

    if (isSupabaseActive()) {
      const sb = getSupabase();
      const updateRow = {
        updated_at: new Date().toISOString()
      };
      if (cardData.card_name !== undefined) updateRow.card_name = cardData.card_name.trim();
      if (cardData.box_id !== undefined) updateRow.box_id = cardData.box_id;
      if (cardData.card_image_url !== undefined) updateRow.card_image_url = cardData.card_image_url;
      if (cardData.description !== undefined) updateRow.description = cardData.description;
      if (cardData.display_size_inches !== undefined) updateRow.display_size_inches = cardData.display_size_inches;
      if (cardData.display_size_cm !== undefined) updateRow.display_size_cm = cardData.display_size_cm;

      const { data, error } = await sb.from('cards').update(updateRow).eq('card_id', cardId).select('*, boxes(box_number)').single();
      if (error) throw error;

      if (cardData.model_ids && Array.isArray(cardData.model_ids)) {
        await sb.from('card_compatibility').delete().eq('card_id', cardId);
        if (cardData.model_ids.length > 0) {
          const compatRows = cardData.model_ids.map(mId => ({
            compatibility_id: 'CMP_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
            card_id: cardId,
            model_id: mId
          }));
          await sb.from('card_compatibility').insert(compatRows);
        }
      }

      updated = {
        ...data,
        box_number: data.boxes ? data.boxes.box_number : 'Unassigned',
        supported_model_ids: cardData.model_ids || []
      };
    } else if (isGasActive()) {
      updated = await callGAS('updateCard', { card_id: cardId, data: cardData });
    } else {
      const cards = JSON.parse(localStorage.getItem(STORAGE_KEYS.CARDS) || '[]');
      const idx = cards.findIndex(c => c.card_id === cardId);
      if (idx === -1) throw new Error('Card not found.');

      cards[idx] = {
        ...cards[idx],
        card_name: cardData.card_name !== undefined ? cardData.card_name.trim() : cards[idx].card_name,
        box_id: cardData.box_id !== undefined ? cardData.box_id : cards[idx].box_id,
        card_image_url: cardData.card_image_url !== undefined ? cardData.card_image_url : cards[idx].card_image_url,
        description: cardData.description !== undefined ? cardData.description : cards[idx].description,
        display_size_inches: cardData.display_size_inches !== undefined ? cardData.display_size_inches : cards[idx].display_size_inches,
        display_size_cm: cardData.display_size_cm !== undefined ? cardData.display_size_cm : cards[idx].display_size_cm,
        updated_at: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(cards));

      if (cardData.model_ids && Array.isArray(cardData.model_ids)) {
        await this.setCardCompatibilities(cardId, cardData.model_ids);
      }
      updated = cards[idx];
    }

    updateCacheWithCard(updated || { card_id: cardId, ...cardData });
    return updated;
  },

  async deleteCard(cardId) {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { error } = await sb.from('cards').delete().eq('card_id', cardId);
      if (error) throw error;
    } else if (isGasActive()) {
      await callGAS('deleteCard', { card_id: cardId });
    } else {
      let cards = JSON.parse(localStorage.getItem(STORAGE_KEYS.CARDS) || '[]');
      cards = cards.filter(c => c.card_id !== cardId);
      localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(cards));

      let compat = JSON.parse(localStorage.getItem(STORAGE_KEYS.COMPAT) || '[]');
      compat = compat.filter(cmp => cmp.card_id !== cardId);
      localStorage.setItem(STORAGE_KEYS.COMPAT, JSON.stringify(compat));
    }

    removeCacheCard(cardId);
    return { success: true };
  },

  // 3. Mobile Models
  async getModels() {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { data, error } = await sb.from('mobile_models').select('*, card_compatibility(card_id)').order('brand').order('model_name');
      if (error) throw error;
      return (data || []).map(m => {
        const cardIds = (m.card_compatibility || []).map(c => c.card_id);
        return {
          model_id: m.model_id,
          brand: m.brand,
          model_name: m.model_name,
          display_size_inches: m.display_size_inches !== null ? Number(m.display_size_inches) : null,
          display_size_cm: m.display_size_cm !== null ? Number(m.display_size_cm) : null,
          created_at: m.created_at,
          updated_at: m.updated_at,
          compatible_cards_count: cardIds.length,
          compatible_card_ids: cardIds
        };
      });
    }

    if (isGasActive()) {
      return await callGAS('getModels');
    }

    const models = JSON.parse(localStorage.getItem(STORAGE_KEYS.MODELS) || '[]');
    const compat = JSON.parse(localStorage.getItem(STORAGE_KEYS.COMPAT) || '[]');

    return models.map(m => {
      const cardIds = compat.filter(cmp => cmp.model_id === m.model_id).map(cmp => cmp.card_id);
      return {
        ...m,
        compatible_cards_count: cardIds.length,
        compatible_card_ids: cardIds
      };
    }).sort((a, b) => {
      const bComp = a.brand.localeCompare(b.brand);
      if (bComp !== 0) return bComp;
      return a.model_name.localeCompare(b.model_name);
    });
  },

  async createModel(modelData) {
    const brand = String(modelData.brand || '').trim();
    const modelName = String(modelData.model_name || '').trim();
    if (!brand) throw new Error('Brand is mandatory.');
    if (!modelName) throw new Error('Model name is mandatory.');

    let inVal = modelData.display_size_inches !== '' && modelData.display_size_inches !== null && !isNaN(modelData.display_size_inches) ? Number(Number(modelData.display_size_inches).toFixed(2)) : null;
    let cmVal = modelData.display_size_cm !== '' && modelData.display_size_cm !== null && !isNaN(modelData.display_size_cm) ? Number(Number(modelData.display_size_cm).toFixed(2)) : null;
    if (inVal !== null && cmVal === null) cmVal = Number((inVal * 2.54).toFixed(2));
    else if (cmVal !== null && inVal === null) inVal = Number((cmVal / 2.54).toFixed(2));

    let result;

    if (isSupabaseActive()) {
      const sb = getSupabase();
      const modelId = 'MDL_' + Math.random().toString(36).substring(2, 9).toUpperCase();
      const { data, error } = await sb.from('mobile_models').upsert({
        model_id: modelId,
        brand,
        model_name: modelName,
        display_size_inches: inVal,
        display_size_cm: cmVal
      }, { onConflict: 'brand,model_name' }).select().single();
      if (error) throw error;
      result = {
        model_id: data.model_id,
        brand: data.brand,
        model_name: data.model_name,
        display_size_inches: data.display_size_inches !== null ? Number(data.display_size_inches) : null,
        display_size_cm: data.display_size_cm !== null ? Number(data.display_size_cm) : null,
        created_at: data.created_at,
        updated_at: data.updated_at
      };
    } else if (isGasActive()) {
      result = await callGAS('createModel', { data: modelData });
    } else {
      const models = JSON.parse(localStorage.getItem(STORAGE_KEYS.MODELS) || '[]');
      const existing = models.find(m =>
        m.brand.toLowerCase() === brand.toLowerCase() &&
        m.model_name.toLowerCase() === modelName.toLowerCase()
      );
      if (existing) {
        return { ...existing, is_existing: true };
      }

      result = {
        model_id: 'MDL_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
        brand,
        model_name: modelName,
        display_size_inches: inVal,
        display_size_cm: cmVal,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        is_existing: false
      };

      models.push(result);
      localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(models));
    }

    if (result) updateCacheWithModels([result]);
    return result;
  },

  async batchCreateModels(modelsArray) {
    if (!modelsArray || !Array.isArray(modelsArray) || modelsArray.length === 0) {
      return [];
    }

    // 1. Supabase (High performance single upsert)
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const rows = modelsArray.map(item => {
        const brand = String(item.brand || '').trim();
        const modelName = String(item.model_name || '').trim();
        let inVal = item.display_size_inches !== '' && item.display_size_inches !== null && !isNaN(item.display_size_inches) ? Number(Number(item.display_size_inches).toFixed(2)) : null;
        let cmVal = item.display_size_cm !== '' && item.display_size_cm !== null && !isNaN(item.display_size_cm) ? Number(Number(item.display_size_cm).toFixed(2)) : null;
        if (inVal !== null && cmVal === null) cmVal = Number((inVal * 2.54).toFixed(2));
        else if (cmVal !== null && inVal === null) inVal = Number((cmVal / 2.54).toFixed(2));

        return {
          model_id: 'MDL_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
          brand,
          model_name: modelName,
          display_size_inches: inVal,
          display_size_cm: cmVal
        };
      });

      const { data, error } = await sb.from('mobile_models').upsert(rows, { onConflict: 'brand,model_name' }).select();
      if (error) throw error;
      const formatted = (data || []).map(d => ({
        ...d,
        display_size_inches: d.display_size_inches !== null ? Number(d.display_size_inches) : null,
        display_size_cm: d.display_size_cm !== null ? Number(d.display_size_cm) : null
      }));
      updateCacheWithModels(formatted);
      return formatted;
    }

    // 2. GAS
    if (isGasActive()) {
      try {
        const res = await callGAS('batchCreateModels', { models: modelsArray });
        if (Array.isArray(res) && res.length > 0) {
          updateCacheWithModels(res);
          return res;
        }
      } catch (err) {
        console.warn('batchCreateModels remote action fallback to parallel chunks:', err.message);
      }
    }

    // 3. Fallback chunks
    const results = [];
    const chunkSize = 5;
    for (let i = 0; i < modelsArray.length; i += chunkSize) {
      const chunk = modelsArray.slice(i, i + chunkSize);
      const chunkResults = await Promise.all(chunk.map(m => this.createModel(m)));
      results.push(...chunkResults);
    }

    updateCacheWithModels(results);
    return results;
  },

  async updateModel(modelId, modelData) {
    let inVal = modelData.display_size_inches !== undefined ? (modelData.display_size_inches !== '' && modelData.display_size_inches !== null && !isNaN(modelData.display_size_inches) ? Number(Number(modelData.display_size_inches).toFixed(2)) : null) : undefined;
    let cmVal = modelData.display_size_cm !== undefined ? (modelData.display_size_cm !== '' && modelData.display_size_cm !== null && !isNaN(modelData.display_size_cm) ? Number(Number(modelData.display_size_cm).toFixed(2)) : null) : undefined;
    if (inVal !== undefined && inVal !== null && cmVal === undefined) cmVal = Number((inVal * 2.54).toFixed(2));

    if (isSupabaseActive()) {
      const sb = getSupabase();
      const updateFields = {
        updated_at: new Date().toISOString()
      };
      if (modelData.brand) updateFields.brand = modelData.brand.trim();
      if (modelData.model_name) updateFields.model_name = modelData.model_name.trim();
      if (inVal !== undefined) updateFields.display_size_inches = inVal;
      if (cmVal !== undefined) updateFields.display_size_cm = cmVal;

      const { data, error } = await sb.from('mobile_models').update(updateFields).eq('model_id', modelId).select().single();
      if (error) throw error;
      const res = {
        ...data,
        display_size_inches: data.display_size_inches !== null ? Number(data.display_size_inches) : null,
        display_size_cm: data.display_size_cm !== null ? Number(data.display_size_cm) : null
      };
      updateCacheWithModels([res]);
      return res;
    }

    if (isGasActive()) {
      return await callGAS('updateModel', { model_id: modelId, data: modelData });
    }

    const models = JSON.parse(localStorage.getItem(STORAGE_KEYS.MODELS) || '[]');
    const idx = models.findIndex(m => m.model_id === modelId);
    if (idx === -1) throw new Error('Model not found.');

    const brand = modelData.brand ? modelData.brand.trim() : models[idx].brand;
    const modelName = modelData.model_name ? modelData.model_name.trim() : models[idx].model_name;

    models[idx] = {
      ...models[idx],
      brand,
      model_name: modelName,
      display_size_inches: inVal !== undefined ? inVal : models[idx].display_size_inches,
      display_size_cm: cmVal !== undefined ? cmVal : models[idx].display_size_cm,
      updated_at: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(models));
    updateCacheWithModels([models[idx]]);
    return models[idx];
  },

  async deleteModel(modelId) {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      const { error } = await sb.from('mobile_models').delete().eq('model_id', modelId);
      if (error) throw error;
    } else if (isGasActive()) {
      await callGAS('deleteModel', { model_id: modelId });
    } else {
      let models = JSON.parse(localStorage.getItem(STORAGE_KEYS.MODELS) || '[]');
      models = models.filter(m => m.model_id !== modelId);
      localStorage.setItem(STORAGE_KEYS.MODELS, JSON.stringify(models));

      let compat = JSON.parse(localStorage.getItem(STORAGE_KEYS.COMPAT) || '[]');
      compat = compat.filter(cmp => cmp.model_id !== modelId);
      localStorage.setItem(STORAGE_KEYS.COMPAT, JSON.stringify(compat));
    }

    removeCacheModel(modelId);
    return { success: true };
  },

  // 4. Compatibility
  async setCardCompatibilities(cardId, modelIds) {
    if (isSupabaseActive()) {
      const sb = getSupabase();
      await sb.from('card_compatibility').delete().eq('card_id', cardId);
      const uniqueIds = Array.from(new Set(modelIds.filter(Boolean)));
      if (uniqueIds.length > 0) {
        const rows = uniqueIds.map(mId => ({
          compatibility_id: 'CMP_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
          card_id: cardId,
          model_id: mId
        }));
        const { error } = await sb.from('card_compatibility').insert(rows);
        if (error) throw error;
      }
      return { success: true, count: uniqueIds.length };
    }

    if (isGasActive()) {
      return await callGAS('setCardCompatibilities', { card_id: cardId, model_ids: modelIds });
    }

    let compat = JSON.parse(localStorage.getItem(STORAGE_KEYS.COMPAT) || '[]');
    compat = compat.filter(cmp => cmp.card_id !== cardId);

    const uniqueIds = Array.from(new Set(modelIds.filter(Boolean)));
    uniqueIds.forEach(mId => {
      compat.push({
        compatibility_id: 'CMP_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
        card_id: cardId,
        model_id: mId
      });
    });

    localStorage.setItem(STORAGE_KEYS.COMPAT, JSON.stringify(compat));
    return { success: true, count: uniqueIds.length };
  },

  // 5. High Performance Search (Universal client & backend supported)
  async searchCards(query, searchType = 'all', options = {}) {
    if (isGasActive()) {
      return await callGAS('search', { query, type: searchType, options });
    }

    if (!query || !query.trim()) return [];
    const q = query.trim();
    const mode = options.mode || 'approximate';
    const tolerance = options.tolerance !== undefined ? Number(options.tolerance) : 0.05;

    const models = await this.getModels();
    const cards = await this.getCards();
    const cardMap = Object.fromEntries(cards.map(c => [c.card_id, c]));

    let sizeNumeric = null;
    let isCm = false;

    const cmMatch = q.match(/([\d.]+)\s*(cm|centimeter|centimetre)/i);
    const inchMatch = q.match(/([\d.]+)\s*(inch|in|"|'|inches)?/i);

    if (cmMatch) {
      sizeNumeric = parseFloat(cmMatch[1]);
      isCm = true;
    } else if (inchMatch && !isNaN(parseFloat(inchMatch[1])) && (searchType === 'size' || searchType === 'size_inch' || searchType === 'size_cm' || /inch|in|"|'/i.test(q) || (!isNaN(q) && parseFloat(q) > 3 && parseFloat(q) < 15))) {
      sizeNumeric = parseFloat(inchMatch[1]);
    } else if (!isNaN(parseFloat(q)) && (searchType === 'size' || searchType === 'all') && (parseFloat(q) > 2 && parseFloat(q) < 25)) {
      sizeNumeric = parseFloat(q);
      if (sizeNumeric > 9.5) isCm = true;
    }

    const lowerQ = q.toLowerCase();
    const results = [];

    if (searchType === 'box') {
      for (const card of cards) {
        const boxMatch = (card.box_number || '').toLowerCase().includes(lowerQ) || (card.description || '').toLowerCase().includes(lowerQ);
        if (boxMatch) {
          const supported = card.supported_models || [];
          if (supported.length > 0) {
            for (const m of supported) {
              results.push({
                model_id: m.model_id,
                brand: m.brand,
                model_name: m.model_name,
                display_size_inches: m.display_size_inches,
                display_size_cm: m.display_size_cm,
                card_id: card.card_id,
                card_name: card.card_name,
                box_id: card.box_id,
                box_number: card.box_number,
                card_image_url: card.card_image_url,
                card_description: card.description,
                all_supported_models: supported,
                match_reason: 'Box Match'
              });
            }
          } else {
            results.push({
              model_id: '',
              brand: 'Box',
              model_name: card.card_name,
              display_size_inches: null,
              display_size_cm: null,
              card_id: card.card_id,
              card_name: card.card_name,
              box_id: card.box_id,
              box_number: card.box_number,
              card_image_url: card.card_image_url,
              card_description: card.description,
              all_supported_models: [],
              match_reason: 'Box Match'
            });
          }
        }
      }
      return results;
    }

    for (const model of models) {
      let isMatch = false;
      let matchReason = '';

      if (sizeNumeric !== null && model.display_size_inches !== null) {
        const targetInches = isCm ? (sizeNumeric / 2.54) : sizeNumeric;
        const diff = Math.abs(model.display_size_inches - targetInches);

        if (mode === 'exact') {
          if (diff < 0.01) {
            isMatch = true;
            matchReason = 'Exact Size';
          }
        } else {
          if (diff <= tolerance) {
            isMatch = true;
            matchReason = `Size (±${tolerance}")`;
          }
        }
      }

      if (!isMatch && searchType !== 'size_inch' && searchType !== 'size_cm') {
        const fullCombo = `${model.brand} ${model.model_name}`.toLowerCase();
        if (searchType === 'brand' && model.brand.toLowerCase().includes(lowerQ)) {
          isMatch = true;
          matchReason = 'Brand Match';
        } else if (searchType === 'model' && model.model_name.toLowerCase().includes(lowerQ)) {
          isMatch = true;
          matchReason = 'Model Match';
        } else if (searchType === 'all') {
          const tokens = lowerQ.split(/\s+/).filter(Boolean);
          if (tokens.every(t => fullCombo.includes(t))) {
            isMatch = true;
            matchReason = 'Name Match';
          }
        }
      }

      if (isMatch) {
        const cardIds = model.compatible_card_ids || [];
        for (const cId of cardIds) {
          const card = cardMap[cId];
          if (card) {
            results.push({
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
        }
      }
    }

    return results;
  },

  // 6. Image Upload to Cloud Storage
  async uploadCardImage(base64Data, fileName = 'card.jpg') {
    // 1. Supabase Storage (Best & Free)
    if (isSupabaseActive() && base64Data.startsWith('data:')) {
      try {
        const sb = getSupabase();
        const match = base64Data.match(/^data:([^;]+);base64,(.+)$/s);
        const mime = match ? match[1] : 'image/jpeg';
        const byteChars = atob(match ? match[2] : base64Data);
        const byteNumbers = new Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) {
          byteNumbers[i] = byteChars.charCodeAt(i);
        }
        const blob = new Blob([new Uint8Array(byteNumbers)], { type: mime });
        const filePath = `packaging/${Date.now()}_${Math.random().toString(36).substring(2, 8)}.jpg`;

        const { data: uploadData, error } = await sb.storage.from('card-photos').upload(filePath, blob, {
          contentType: mime,
          upsert: true
        });

        if (!error && uploadData) {
          const { data: pubData } = sb.storage.from('card-photos').getPublicUrl(filePath);
          if (pubData?.publicUrl) {
            return {
              card_image_url: pubData.publicUrl,
              file_name: filePath,
              message: 'Uploaded to Supabase Cloud Storage'
            };
          }
        }
      } catch (e) {
        console.warn('Supabase storage upload error:', e);
      }
    }

    // 2. Google Apps Script Drive Upload
    if (isGasActive()) {
      return await callGAS('uploadCardImage', { base64Data, fileName });
    }

    // 3. Local Data URL
    return {
      card_image_url: base64Data,
      file_name: fileName,
      message: 'Stored locally'
    };
  },

  // 7. OCR Processing (Multi-Engine with Auto-Fallback to Built-in Unlimited Offline OCR)
  async processPackagingOCR(base64Image) {
    if (!base64Image) {
      throw new Error('No image provided for OCR.');
    }

    const config = getBackendConfig();
    const engine = config.ocrEngine || 'auto';
    let fallbackNote = '';

    // Explicit: Built-in Unlimited Offline OCR (Tesseract.js - 0 API keys, 0 limits)
    if (engine === 'tesseract') {
      return await runLocalTesseractOCR(base64Image);
    }

    // Explicit: Groq AI Vision (14,400/day free)
    if (engine === 'groq') {
      try {
        return await callGroqVision(base64Image, config.groqApiKey);
      } catch (err) {
        fallbackNote = `Groq Vision unavailable (${err.message}); used fallback OCR.`;
        try {
          const res = await callOCRSpace(base64Image, config.ocrSpaceApiKey);
          return { ...res, fallback_notice: fallbackNote };
        } catch (e2) {
          const res = await runLocalTesseractOCR(base64Image);
          return { ...res, fallback_notice: fallbackNote };
        }
      }
    }

    // Explicit: OCR.space Engine 2 (25,000/month free)
    if (engine === 'ocrspace') {
      try {
        return await callOCRSpace(base64Image, config.ocrSpaceApiKey);
      } catch (err) {
        fallbackNote = `OCR.space unavailable (${err.message}); used built-in Offline OCR.`;
        const res = await runLocalTesseractOCR(base64Image);
        return { ...res, fallback_notice: fallbackNote };
      }
    }

    // Explicit: Google Gemini AI Vision
    if (engine === 'gemini') {
      try {
        if (!config.geminiApiKey) throw new Error('Gemini API key not configured');
        return await callGeminiVision(base64Image, config.geminiApiKey);
      } catch (err) {
        fallbackNote = `Gemini unavailable (${err.message}); used backup OCR.`;
        try {
          const res = await callOCRSpace(base64Image, config.ocrSpaceApiKey);
          return { ...res, fallback_notice: fallbackNote };
        } catch (e2) {
          const res = await runLocalTesseractOCR(base64Image);
          return { ...res, fallback_notice: fallbackNote };
        }
      }
    }

    // AUTO MODE (Recommended - Never Fails):
    // 1. Groq Vision (if key set) -> 2. Gemini Vision (if key set) -> 3. OCR.space Cloud -> 4. Built-in Offline Tesseract.js
    if (config.groqApiKey) {
      try {
        return await callGroqVision(base64Image, config.groqApiKey);
      } catch (err) {
        fallbackNote = `Groq fallback (${err.message})`;
        console.warn('Auto OCR: Groq failed, trying next engine:', err.message);
      }
    }

    if (config.geminiApiKey) {
      try {
        return await callGeminiVision(base64Image, config.geminiApiKey);
      } catch (err) {
        fallbackNote = 'Gemini quota/limit hit — automatically switched to free backup OCR!';
        console.warn('Auto OCR: Gemini failed, falling back cleanly:', err.message);
      }
    }

    // Free Cloud OCR.space Engine 2 (works out-of-the-box with zero setup!)
    try {
      const spaceRes = await callOCRSpace(base64Image, config.ocrSpaceApiKey);
      if (spaceRes && (spaceRes.extracted_models?.length > 0 || spaceRes.raw_text)) {
        return fallbackNote ? { ...spaceRes, fallback_notice: fallbackNote } : spaceRes;
      }
    } catch (err) {
      console.warn('Auto OCR: OCR.space failed, falling back to offline Tesseract:', err.message);
      if (!fallbackNote) {
        fallbackNote = 'Switched to Built-in Unlimited Offline OCR.';
      }
    }

    // Final guarantee: Built-in Unlimited Offline OCR (Tesseract.js)
    const localRes = await runLocalTesseractOCR(base64Image);
    return fallbackNote ? { ...localRes, fallback_notice: fallbackNote } : localRes;
  },

  // 8. One-Click Migration Tool: Copies data to Supabase
  async migrateDataToSupabase(progressCallback) {
    const sb = getSupabase();
    if (!sb) throw new Error('Supabase is not configured.');

    if (progressCallback) progressCallback('Fetching existing data...');
    const local = await this.getInitialData({ forceRefresh: true });

    // 1. Boxes
    if (progressCallback) progressCallback('Migrating physical boxes...');
    if (local.boxes && local.boxes.length > 0) {
      const boxRows = local.boxes.map(b => ({
        box_id: b.box_id,
        box_number: b.box_number,
        description: b.description || ''
      }));
      await sb.from('boxes').upsert(boxRows, { onConflict: 'box_id' });
    }

    // 2. Models
    if (progressCallback) progressCallback('Migrating mobile models...');
    if (local.models && local.models.length > 0) {
      const modelRows = local.models.map(m => ({
        model_id: m.model_id,
        brand: m.brand,
        model_name: m.model_name,
        display_size_inches: m.display_size_inches || null,
        display_size_cm: m.display_size_cm || null
      }));
      await sb.from('mobile_models').upsert(modelRows, { onConflict: 'brand,model_name' });
    }

    // 3. Cards
    if (progressCallback) progressCallback('Migrating tempered cards...');
    if (local.cards && local.cards.length > 0) {
      const cardRows = local.cards.map(c => ({
        card_id: c.card_id,
        card_name: c.card_name,
        box_id: c.box_id,
        card_image_url: c.card_image_url || '',
        description: c.description || '',
        display_size_inches: c.display_size_inches || null,
        display_size_cm: c.display_size_cm || null
      }));
      await sb.from('cards').upsert(cardRows, { onConflict: 'card_id' });

      // 4. Compatibility mappings
      if (progressCallback) progressCallback('Migrating compatibility links...');
      const compatRows = [];
      for (const c of local.cards) {
        for (const mId of (c.supported_model_ids || [])) {
          compatRows.push({
            compatibility_id: `CMP_${c.card_id}_${mId}`.substring(0, 32),
            card_id: c.card_id,
            model_id: mId
          });
        }
      }
      if (compatRows.length > 0) {
        await sb.from('card_compatibility').upsert(compatRows, { onConflict: 'card_id,model_id' });
      }
    }

    if (progressCallback) progressCallback('Migration complete!');
    return { success: true };
  }
};
