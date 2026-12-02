import React, { useState, useEffect } from 'react';
import { Eye, Plus, X, Check, Smartphone, Sparkles, AlertCircle, Edit2 } from 'lucide-react';
import { KNOWN_BRANDS, parsePackagingText } from '../services/ocr';
import { api } from '../services/api';
import { inchesToCm, cmToInches, roundTo2 } from '../utils/converters';

export default function OCRReviewModal({
  isOpen,
  onClose,
  initialOCRResult,
  onConfirmModels,
  existingModels = []
}) {
  const [detectedBrand, setDetectedBrand] = useState('');
  const [modelTags, setModelTags] = useState([]);
  const [newModelInput, setNewModelInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [displaySizeInches, setDisplaySizeInches] = useState('');
  const [displaySizeCm, setDisplaySizeCm] = useState('');

  useEffect(() => {
    if (initialOCRResult) {
      setDetectedBrand(initialOCRResult.detected_brand || 'Realme');
      setModelTags(initialOCRResult.extracted_models || []);
      const text = initialOCRResult.raw_text || '';
      setRawText(text);

      // Attempt to auto-detect screen size from text (e.g., 6.67, 6.5, 6.1, 6.7)
      const sizeMatch = text.match(/\b(5\.\d+|6\.\d{1,2}|7\.\d+)\s*(?:inch|"|'')?/i);
      if (sizeMatch && parseFloat(sizeMatch[1]) >= 4.5 && parseFloat(sizeMatch[1]) <= 7.5) {
        const detectedInch = parseFloat(sizeMatch[1]).toString();
        setDisplaySizeInches(detectedInch);
        setDisplaySizeCm(inchesToCm(detectedInch));
      }

      if (!initialOCRResult.extracted_models || initialOCRResult.extracted_models.length === 0) {
        setShowRawText(true);
      }
    }
  }, [initialOCRResult]);

  if (!isOpen) return null;

  const handleInchesChange = (val) => {
    setDisplaySizeInches(val);
    setDisplaySizeCm(inchesToCm(val));
  };

  const handleCmChange = (val) => {
    setDisplaySizeCm(val);
    setDisplaySizeInches(cmToInches(val));
  };

  const handleSetQuickSize = (val) => {
    setDisplaySizeInches(val);
    setDisplaySizeCm(inchesToCm(val));
  };

  const handleRemoveTag = (indexToRemove) => {
    setModelTags(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddTag = () => {
    const val = newModelInput.trim();
    if (val && !modelTags.includes(val)) {
      setModelTags(prev => [...prev, val]);
      setNewModelInput('');
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleReparseFromRaw = () => {
    if (!rawText.trim()) return;
    const parsed = parsePackagingText(rawText);
    if (parsed.detected_brand && parsed.detected_brand !== 'Multi-Brand') {
      setDetectedBrand(parsed.detected_brand);
    }
    if (parsed.extracted_models && parsed.extracted_models.length > 0) {
      setModelTags(parsed.extracted_models);
    }
    const sizeMatch = rawText.match(/\b(5\.\d+|6\.\d{1,2}|7\.\d+)\s*(?:inch|"|'')?/i);
    if (sizeMatch && parseFloat(sizeMatch[1]) >= 4.5 && parseFloat(sizeMatch[1]) <= 7.5) {
      const detectedInch = parseFloat(sizeMatch[1]).toString();
      setDisplaySizeInches(detectedInch);
      setDisplaySizeCm(inchesToCm(detectedInch));
    }
  };

  const handleFinalConfirm = async () => {
    setIsProcessing(true);
    try {
      const brandToUse = detectedBrand.trim() || 'Generic';
      const resolvedModelIds = [];
      const inVal = roundTo2(displaySizeInches);
      const cmVal = roundTo2(displaySizeCm);

      const modelsToCreate = [];
      const modelsToUpdateSize = [];

      // Categorize models in memory first (0ms)
      for (const modelName of modelTags) {
        let cleanName = modelName.trim();
        if (!cleanName) continue;

        let brand = (detectedBrand && detectedBrand !== 'Multi-Brand') ? brandToUse : 'Generic';

        // Detect if the model already starts with a known brand (e.g. "Redmi Note 9 Pro", "Vivo Y200")
        for (const kb of KNOWN_BRANDS) {
          const regex = new RegExp(`^${kb}\\s+`, 'i');
          if (regex.test(cleanName)) {
            brand = kb;
            cleanName = cleanName.replace(regex, '').trim();
            break;
          }
        }

        // Check in existing database models
        const matched = existingModels.find(m =>
          m.brand.toLowerCase() === brand.toLowerCase() &&
          m.model_name.toLowerCase() === cleanName.toLowerCase()
        );

        if (matched) {
          resolvedModelIds.push(matched.model_id);
          if (inVal !== null && !matched.display_size_inches) {
            modelsToUpdateSize.push(matched);
          }
        } else {
          // Avoid intra-batch duplicates
          const alreadyQueued = modelsToCreate.find(m =>
            m.brand.toLowerCase() === brand.toLowerCase() &&
            m.model_name.toLowerCase() === cleanName.toLowerCase()
          );
          if (!alreadyQueued) {
            modelsToCreate.push({
              brand,
              model_name: cleanName,
              display_size_inches: inVal,
              display_size_cm: cmVal
            });
          }
        }
      }

      // Fast single batch creation
      if (modelsToCreate.length > 0) {
        const createdModels = await api.batchCreateModels(modelsToCreate);
        for (const cm of createdModels) {
          if (cm && cm.model_id && !resolvedModelIds.includes(cm.model_id)) {
            resolvedModelIds.push(cm.model_id);
          }
        }
      }

      // Background non-blocking update of display sizes for existing models
      if (modelsToUpdateSize.length > 0 && inVal !== null) {
        Promise.allSettled(
          modelsToUpdateSize.map(m => api.updateModel(m.model_id, {
            ...m,
            display_size_inches: inVal,
            display_size_cm: cmVal
          }))
        ).catch(() => {});
      }

      onConfirmModels(resolvedModelIds, brandToUse, {
        display_size_inches: inVal,
        display_size_cm: cmVal
      });
      onClose();
    } catch (err) {
      console.error('Failed to link models from OCR:', err);
      alert('Error saving extracted models: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90dvh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 bg-gradient-to-r from-sky-600 to-brand-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
              <Sparkles className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base sm:text-lg">Review Extracted Models</h3>
                {initialOCRResult?.engine_used && (
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider">
                    {initialOCRResult.engine_used === 'tesseract'
                      ? 'Offline Unlimited OCR'
                      : initialOCRResult.engine_used === 'ocrspace'
                      ? 'OCR.space Cloud'
                      : initialOCRResult.engine_used === 'groq'
                      ? 'Groq AI Vision'
                      : 'Gemini AI Vision'}
                  </span>
                )}
              </div>
              <p className="text-xs text-sky-100">
                {initialOCRResult?.notes || 'Verify and correct packaging OCR results'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 min-h-0">
          {/* Brand Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Mobile Brand
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {KNOWN_BRANDS.slice(0, 7).map(b => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setDetectedBrand(b)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-semibold border transition ${
                    detectedBrand.toLowerCase() === b.toLowerCase()
                      ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={detectedBrand}
              onChange={(e) => setDetectedBrand(e.target.value)}
              placeholder="Or enter brand name (e.g. Realme, Samsung)"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
            />
          </div>

          {/* Display / Screen Size (Optional but recommended for models) */}
          <div className="bg-sky-50/70 border border-sky-100 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-sky-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                Screen / Display Size (Applies to all extracted models)
              </label>
              <span className="text-[11px] text-sky-600 font-semibold">Dual Units</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Inches (")</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    value={displaySizeInches}
                    onChange={(e) => handleInchesChange(e.target.value)}
                    placeholder="e.g. 6.67"
                    className="w-full px-3 py-2 bg-white rounded-xl border border-sky-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <span className="absolute right-3 top-2 text-xs font-bold text-slate-400 pointer-events-none">"</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Centimetres (cm)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    value={displaySizeCm}
                    onChange={(e) => handleCmChange(e.target.value)}
                    placeholder="e.g. 16.94"
                    className="w-full px-3 py-2 bg-white rounded-xl border border-sky-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <span className="absolute right-3 top-2 text-xs font-bold text-slate-400 pointer-events-none">cm</span>
                </div>
              </div>
            </div>

            {/* Quick Popular Screen Sizes */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-bold text-slate-500">Popular:</span>
              {['5.4', '6.1', '6.5', '6.67', '6.7', '6.8'].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleSetQuickSize(sz)}
                  className={`px-2 py-0.5 rounded-lg text-xs font-bold border transition ${
                    displaySizeInches === sz
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  {sz}"
                </button>
              ))}
              {displaySizeInches && (
                <button
                  type="button"
                  onClick={() => { setDisplaySizeInches(''); setDisplaySizeCm(''); }}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Model Tags Extracted */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-sky-600" />
                Detected Models ({modelTags.length})
              </label>
              <span className="text-xs text-slate-400">Click &times; to remove</span>
            </div>

            {modelTags.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>No models detected automatically. You can add them below or check raw text.</span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200/80 min-h-[90px] max-h-[180px] overflow-y-auto">
                {modelTags.map((model, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-slate-800 rounded-xl text-xs font-bold border border-slate-200 shadow-sm hover:border-rose-300 transition"
                  >
                    <span>{(!detectedBrand || detectedBrand === 'Multi-Brand' || model.toLowerCase().startsWith(detectedBrand.toLowerCase())) ? model : `${detectedBrand} ${model}`}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(idx)}
                      className="p-0.5 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Add Missing Model Input */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Add Missing Model Name
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newModelInput}
                onChange={(e) => setNewModelInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="e.g. C35, 10 Pro, A15..."
                className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold rounded-xl shadow-sm transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </div>

          {/* Raw OCR Text Toggle & Editor */}
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowRawText(!showRawText)}
              className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
              {showRawText ? 'Hide Original Packaging Text' : 'View / Edit Raw OCR Text'}
            </button>

            {showRawText && (
              <div className="mt-2.5 space-y-2">
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                  placeholder="Paste or edit packaging text here (e.g. FOR REALME 5/5S/5i/6i/C11...)"
                />
                <button
                  type="button"
                  onClick={handleReparseFromRaw}
                  className="text-xs px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold transition shadow-sm flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                  <span>Parse & Extract Models from Text</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isProcessing || modelTags.length === 0}
            onClick={handleFinalConfirm}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold rounded-xl shadow-md shadow-emerald-200 transition active:scale-95"
          >
            <Check className="w-4 h-4" />
            <span>Confirm {modelTags.length} Model{modelTags.length !== 1 ? 's' : ''}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
