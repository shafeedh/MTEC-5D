import React, { useState, useEffect } from 'react';
import { Camera, Upload, Sparkles, X, Plus, Package, Smartphone, AlertCircle, Save, FileText } from 'lucide-react';
import { api } from '../services/api';
import { inchesToCm, cmToInches, roundTo2, formatDisplaySize } from '../utils/converters';
import CameraCaptureModal from './CameraCaptureModal';
import OCRReviewModal from './OCRReviewModal';

export default function CardModal({
  isOpen,
  onClose,
  cardToEdit,
  boxes = [],
  allModels = [],
  onCardSaved,
  showToast
}) {
  const [cardName, setCardName] = useState('');
  const [boxId, setBoxId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [selectedModelIds, setSelectedModelIds] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [displaySizeInches, setDisplaySizeInches] = useState('');
  const [displaySizeCm, setDisplaySizeCm] = useState('');

  // Camera & OCR Modals
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showOCRModal, setShowOCRModal] = useState(false);
  const [ocrResult, setOcrResult] = useState(null);
  const [isOcrLoading, setIsOcrLoading] = useState(false);

  // Manual Model Picker State
  const [modelSearch, setModelSearch] = useState('');

  useEffect(() => {
    if (cardToEdit) {
      setCardName(cardToEdit.card_name || '');
      setBoxId(cardToEdit.box_id || (boxes[0]?.box_id || ''));
      setImageUrl(cardToEdit.card_image_url || '');
      setDescription(cardToEdit.description || '');
      const modelIds = cardToEdit.supported_model_ids || [];
      setSelectedModelIds(modelIds);

      // Check display size on card or from supported models
      if (cardToEdit.display_size_inches) {
        setDisplaySizeInches(String(cardToEdit.display_size_inches));
        setDisplaySizeCm(String(cardToEdit.display_size_cm || inchesToCm(cardToEdit.display_size_inches)));
      } else {
        // Look up models
        const matchedModelWithSize = (cardToEdit.supported_models || []).find(m => m.display_size_inches) ||
          allModels.find(m => modelIds.includes(m.model_id) && m.display_size_inches);
        if (matchedModelWithSize) {
          setDisplaySizeInches(String(matchedModelWithSize.display_size_inches));
          setDisplaySizeCm(String(matchedModelWithSize.display_size_cm || inchesToCm(matchedModelWithSize.display_size_inches)));
        } else {
          setDisplaySizeInches('');
          setDisplaySizeCm('');
        }
      }
    } else {
      setCardName('');
      setBoxId(boxes[0]?.box_id || '');
      setImageUrl('');
      setDescription('');
      setSelectedModelIds([]);
      setDisplaySizeInches('');
      setDisplaySizeCm('');
    }
  }, [cardToEdit, boxes, isOpen]);

  if (!isOpen) return null;

  const handleInchesChange = (val) => {
    setDisplaySizeInches(val);
    setDisplaySizeCm(inchesToCm(val));
  };

  const handleCmChange = (val) => {
    setDisplaySizeCm(val);
    setDisplaySizeInches(cmToInches(val));
  };

  const handleSetQuickSize = (inchVal) => {
    setDisplaySizeInches(inchVal);
    setDisplaySizeCm(inchesToCm(inchVal));
  };

  const handleImageCaptured = async (dataUrl) => {
    setImageUrl(dataUrl);
    // Automatically offer or trigger OCR if packaging has text
    triggerOCR(dataUrl);
  };

  const triggerOCR = async (imgData = imageUrl) => {
    if (!imgData) {
      showToast('Please capture or upload an image first to run OCR.', 'error');
      return;
    }

    setIsOcrLoading(true);
    try {
      showToast('Scanning packaging models...', 'info');
      const result = await api.processPackagingOCR(imgData);
      if (result.fallback_notice) {
        showToast(result.fallback_notice, 'info');
      } else if (result.extracted_models?.length > 0) {
        showToast(`Extracted ${result.extracted_models.length} models!`, 'success');
      }
      setOcrResult(result);
      setShowOCRModal(true);
    } catch (err) {
      console.error('OCR Error:', err);
      showToast('OCR notice: ' + err.message, 'error');
      // Open modal so user can quickly paste packaging text or add models manually without losing progress
      setOcrResult({ raw_text: '', detected_brand: 'Realme', extracted_models: [] });
      setShowOCRModal(true);
    } finally {
      setIsOcrLoading(false);
    }
  };

  const handleOCRConfirmedModels = (modelIds, brand, sizeInfo) => {
    // Append newly extracted/created model IDs to selected list
    setSelectedModelIds(prev => Array.from(new Set([...prev, ...modelIds])));
    if (sizeInfo && sizeInfo.display_size_inches) {
      setDisplaySizeInches(String(sizeInfo.display_size_inches));
      setDisplaySizeCm(String(sizeInfo.display_size_cm || inchesToCm(sizeInfo.display_size_inches)));
    }
    showToast(`Linked ${modelIds.length} models for ${brand} to this card!`, 'success');
  };

  const handleRemoveModel = (idToRemove) => {
    setSelectedModelIds(prev => prev.filter(id => id !== idToRemove));
  };

  const handleAddModelById = (mId) => {
    if (!selectedModelIds.includes(mId)) {
      setSelectedModelIds(prev => [...prev, mId]);
      setModelSearch('');
      // If card doesn't have display size yet, inherit from added model if present
      if (!displaySizeInches) {
        const addedModel = allModels.find(m => m.model_id === mId);
        if (addedModel && addedModel.display_size_inches) {
          setDisplaySizeInches(String(addedModel.display_size_inches));
          setDisplaySizeCm(String(addedModel.display_size_cm || inchesToCm(addedModel.display_size_inches)));
        }
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!cardName.trim()) {
      showToast('Card name is mandatory.', 'error');
      return;
    }
    if (!boxId) {
      showToast('Please assign this card to a box.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const inVal = roundTo2(displaySizeInches);
      const cmVal = roundTo2(displaySizeCm);

      const payload = {
        card_name: cardName.trim(),
        box_id: boxId,
        card_image_url: imageUrl,
        description: description.trim(),
        display_size_inches: inVal,
        display_size_cm: cmVal,
        model_ids: selectedModelIds
      };

      if (cardToEdit) {
        await api.updateCard(cardToEdit.card_id, payload);
        showToast('Card updated successfully!', 'success');
      } else {
        await api.createCard(payload);
        showToast('Card registered successfully!', 'success');
      }

      // Automatically propagate this display size to linked models in gentle background chunks
      if (inVal !== null) {
        const modelsToUpdate = selectedModelIds
          .map(id => allModels.find(m => m.model_id === id))
          .filter(Boolean)
          .filter(m => !m.display_size_inches || m.display_size_inches !== inVal);

        if (modelsToUpdate.length > 0) {
          (async () => {
            const chunkSize = 4;
            for (let i = 0; i < modelsToUpdate.length; i += chunkSize) {
              const chunk = modelsToUpdate.slice(i, i + chunkSize);
              await Promise.allSettled(chunk.map(m => api.updateModel(m.model_id, {
                ...m,
                display_size_inches: inVal,
                display_size_cm: cmVal
              })));
            }
          })().catch(e => console.warn('Background model size propagation:', e));
        }
      }

      onCardSaved();
      onClose();
    } catch (err) {
      console.error('Failed to save card:', err);
      showToast(err.message || 'Failed to save card', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter models for manual search picker
  const filteredModelsToPick = allModels.filter(m => {
    if (selectedModelIds.includes(m.model_id)) return false;
    if (!modelSearch) return false;
    const q = modelSearch.toLowerCase();
    return m.brand.toLowerCase().includes(q) || m.model_name.toLowerCase().includes(q);
  }).slice(0, 8);

  const selectedModelObjects = selectedModelIds.map(id => allModels.find(m => m.model_id === id)).filter(Boolean);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
        <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90dvh] overflow-hidden">
          {/* Header */}
          <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {cardToEdit ? 'Edit Tempered Glass Card' : 'Register New Card'}
              </h2>
              <p className="text-xs text-slate-500">Packaging, box assignment and supported mobile models</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0">
            {/* Box Selection */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Physical Box Assignment <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={boxId}
                  onChange={(e) => setBoxId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 appearance-none"
                  required
                >
                  <option value="" disabled>-- Select Physical Box --</option>
                  {boxes.map(b => (
                    <option key={b.box_id} value={b.box_id}>
                      {b.box_number} {b.description ? `- ${b.description}` : ''}
                    </option>
                  ))}
                </select>
                <Package className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              </div>
            </div>

            {/* Card Name */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Card Packaging Title / Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                placeholder="e.g. 11D Super Glass - Realme 5/C Series"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
                required
              />
            </div>

            {/* Display / Screen Size Section */}
            <div className="bg-sky-50/70 border border-sky-100 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-sky-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                  Screen / Display Size (Dual Units)
                </label>
                <span className="text-[11px] text-sky-600 font-semibold">
                  Auto-syncs Inches &amp; cm
                </span>
              </div>

              {/* Dual Inputs */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Inches (")
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={displaySizeInches}
                      onChange={(e) => handleInchesChange(e.target.value)}
                      placeholder="e.g. 6.67"
                      className="w-full px-3 py-2 bg-white rounded-xl border border-sky-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <span className="absolute right-3 top-2 text-xs font-extrabold text-slate-400 pointer-events-none">"</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Centimetres (cm)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={displaySizeCm}
                      onChange={(e) => handleCmChange(e.target.value)}
                      placeholder="e.g. 16.94"
                      className="w-full px-3 py-2 bg-white rounded-xl border border-sky-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <span className="absolute right-3 top-2 text-xs font-extrabold text-slate-400 pointer-events-none">cm</span>
                  </div>
                </div>
              </div>

              {/* Quick Size Shortcuts */}
              <div className="pt-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  Quick Popular Screen Sizes:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['5.4', '6.1', '6.5', '6.67', '6.7', '6.8'].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleSetQuickSize(sz)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        displaySizeInches === sz
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-100/60'
                      }`}
                    >
                      {sz}"
                    </button>
                  ))}
                  {displaySizeInches && (
                    <button
                      type="button"
                      onClick={() => { setDisplaySizeInches(''); setDisplaySizeCm(''); }}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5 leading-tight">
                  💡 Setting a display size will automatically assign it to all linked phone models in the database.
                </p>
              </div>
            </div>

            {/* Camera / Photograph Section */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Card Packaging Photograph
              </label>

              <div className="flex flex-col sm:flex-row gap-3 items-center">
                {imageUrl ? (
                  <div className="relative w-28 h-28 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 flex-shrink-0 group">
                    <img src={imageUrl} alt="Card preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-full opacity-90 hover:opacity-100 shadow transition"
                      title="Remove image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="w-28 h-28 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 flex-shrink-0">
                    <Camera className="w-6 h-6 mb-1 text-slate-300" />
                    <span className="text-[10px] font-medium">No Image</span>
                  </div>
                )}

                <div className="flex-1 w-full space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCameraModal(true)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold rounded-xl border border-brand-200 transition active:scale-95"
                    >
                      <Camera className="w-4 h-4" />
                      Take Photo
                    </button>
                    <label className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 cursor-pointer transition active:scale-95">
                      <Upload className="w-4 h-4" />
                      Upload File
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (evt) => {
                              const dUrl = evt.target?.result;
                              if (dUrl) handleImageCaptured(dUrl);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {/* OCR Action Button */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      disabled={!imageUrl || isOcrLoading}
                      onClick={() => triggerOCR()}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-sm transition active:scale-95"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isOcrLoading ? 'Scanning Text...' : 'Scan & Extract Models with OCR'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOcrResult({
                          raw_text: '',
                          detected_brand: '',
                          extracted_models: [],
                          notes: 'Paste packaging text to parse models'
                        });
                        setShowOCRModal(true);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-xl transition"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      <span>Paste Text / Quick Import</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Supported Models Management */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-brand-600" />
                  Supported Mobile Models ({selectedModelIds.length})
                </label>
                <span className="text-xs text-slate-400">Multiple models per card</span>
              </div>

              {/* Tag cloud of selected models */}
              {selectedModelObjects.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 p-3 bg-slate-50 rounded-2xl border border-slate-200 max-h-36 overflow-y-auto mb-2">
                  {selectedModelObjects.map(m => (
                    <span
                      key={m.model_id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white text-slate-800 rounded-lg text-xs font-semibold border border-slate-200 shadow-sm"
                    >
                      <span>{m.brand} {m.model_name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveModel(m.model_id)}
                        className="p-0.5 rounded text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400 mb-2">
                  No models linked yet. Use OCR scan above or search below to attach models.
                </div>
              )}

              {/* Quick Model Search to link */}
              <div className="relative">
                <input
                  type="text"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder="Type to search and link existing model (e.g. C11, iPhone 14)..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {filteredModelsToPick.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 z-20 max-h-48 overflow-y-auto">
                    {filteredModelsToPick.map(m => (
                      <button
                        key={m.model_id}
                        type="button"
                        onClick={() => handleAddModelById(m.model_id)}
                        className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-brand-50 hover:text-brand-700 flex items-center justify-between"
                      >
                        <span>{m.brand} {m.model_name}</span>
                        <Plus className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Optional Description */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Description (Optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Full glue, black frame, 9H hardness, fits flat screens..."
                rows={2}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            </div>

            {/* Pinned Submit Bar */}
            <div className="px-5 py-3.5 sm:px-6 sm:py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-bold shadow-md shadow-brand-200 transition active:scale-95 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSubmitting ? 'Saving...' : cardToEdit ? 'Update Card' : 'Save Card'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Embedded Camera Modal */}
      <CameraCaptureModal
        isOpen={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onImageCaptured={handleImageCaptured}
      />

      {/* Embedded OCR Review Modal */}
      <OCRReviewModal
        isOpen={showOCRModal}
        onClose={() => setShowOCRModal(false)}
        initialOCRResult={ocrResult}
        existingModels={allModels}
        onConfirmModels={handleOCRConfirmedModels}
      />
    </>
  );
}
