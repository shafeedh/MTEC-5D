import React, { useState, useEffect } from 'react';
import { Smartphone, Plus, Search, Edit2, Trash2, Layers, Package, X, Check, Eye } from 'lucide-react';
import { api } from '../services/api';
import BoxBadge from '../components/BoxBadge';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import { inchesToCm, cmToInches, formatDisplaySize } from '../utils/converters';

export default function ModelManagement({ showToast }) {
  const cached = api.getCachedData();
  const [models, setModels] = useState(cached.models || []);
  const [cards, setCards] = useState(cached.cards || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(!(cached.models?.length > 0));

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState(null);
  const [brandInput, setBrandInput] = useState('');
  const [modelNameInput, setModelNameInput] = useState('');
  const [inchesInput, setInchesInput] = useState('');
  const [cmInput, setCmInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // View compatible cards modal
  const [viewingModel, setViewingModel] = useState(null);

  // Delete modal
  const [deleteModalState, setDeleteModalState] = useState({ isOpen: false, model: null });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async (force = false) => {
    if (!models.length) setIsLoading(true);
    try {
      const initData = await api.getInitialData({ forceRefresh: force });
      setModels(initData.models || []);
      setCards(initData.cards || []);
    } catch (err) {
      console.error(err);
      if (!models.length) showToast('Error loading models: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingModel(null);
    setBrandInput('');
    setModelNameInput('');
    setInchesInput('');
    setCmInput('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (model) => {
    setEditingModel(model);
    setBrandInput(model.brand);
    setModelNameInput(model.model_name);
    setInchesInput(model.display_size_inches !== null ? String(model.display_size_inches) : '');
    setCmInput(model.display_size_cm !== null ? String(model.display_size_cm) : '');
    setIsModalOpen(true);
  };

  // Two-way dynamic auto-calculation between inches and cm
  const handleInchesChange = (val) => {
    setInchesInput(val);
    if (val.trim() === '') {
      setCmInput('');
    } else if (!isNaN(Number(val))) {
      setCmInput(inchesToCm(val));
    }
  };

  const handleCmChange = (val) => {
    setCmInput(val);
    if (val.trim() === '') {
      setInchesInput('');
    } else if (!isNaN(Number(val))) {
      setInchesInput(cmToInches(val));
    }
  };

  const handleSaveModel = async (e) => {
    e.preventDefault();
    if (!brandInput.trim()) {
      showToast('Brand is mandatory.', 'error');
      return;
    }
    if (!modelNameInput.trim()) {
      showToast('Model name is mandatory.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        brand: brandInput.trim(),
        model_name: modelNameInput.trim(),
        display_size_inches: inchesInput !== '' ? Number(inchesInput) : null,
        display_size_cm: cmInput !== '' ? Number(cmInput) : null
      };

      if (editingModel) {
        await api.updateModel(editingModel.model_id, payload);
        showToast(`Model ${payload.brand} ${payload.model_name} updated!`, 'success');
      } else {
        const res = await api.createModel(payload);
        if (res.is_existing) {
          showToast(`Model ${payload.brand} ${payload.model_name} already exists.`, 'info');
        } else {
          showToast(`Model ${payload.brand} ${payload.model_name} created!`, 'success');
        }
      }

      setIsModalOpen(false);
      loadData();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRequest = (model) => {
    setDeleteModalState({ isOpen: true, model });
  };

  const handleConfirmDelete = async () => {
    const model = deleteModalState.model;
    if (!model) return;

    try {
      await api.deleteModel(model.model_id);
      showToast(`Model ${model.brand} ${model.model_name} deleted.`, 'success');
      setDeleteModalState({ isOpen: false, model: null });
      loadData();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to delete model', 'error');
    }
  };

  // Distinct brands for filter
  const uniqueBrands = ['ALL', ...Array.from(new Set(models.map(m => m.brand))).sort()];

  const filteredModels = models.filter(m => {
    if (brandFilter !== 'ALL' && m.brand.toLowerCase() !== brandFilter.toLowerCase()) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const combo = `${m.brand} ${m.model_name}`.toLowerCase();
    const sizeStr = `${m.display_size_inches || ''} ${m.display_size_cm || ''}`;
    return combo.includes(q) || sizeStr.includes(q);
  });

  // Helper to find cards that support a model
  const getCardsForModel = (model) => {
    const targetCardIds = model.compatible_card_ids || [];
    return cards.filter(c => targetCardIds.includes(c.card_id));
  };

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-violet-600" />
            Mobile Model Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Register smartphone models, dual-unit display sizes (inches ⇄ cm), and view mapped tempered glass cards.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-violet-600/20 transition active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add Mobile Model</span>
        </button>
      </div>

      {/* Search and Brand Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search mobile model or screen size (e.g. C11, 6.53)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500 shadow-sm"
          />
        </div>

        <div className="sm:w-52">
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500 shadow-sm"
          >
            {uniqueBrands.map(b => (
              <option key={b} value={b}>
                {b === 'ALL' ? `All Brands (${models.length})` : b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Models Table / List */}
      {isLoading ? (
        <div className="py-12 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs font-medium">Loading smartphone models...</p>
        </div>
      ) : filteredModels.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-6">
          <Smartphone className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">No mobile models found</p>
          <p className="text-xs text-slate-400 mt-1">Add a mobile model to start linking compatibility.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Brand</th>
                  <th className="py-3 px-4">Model Name</th>
                  <th className="py-3 px-4">Display Size</th>
                  <th className="py-3 px-4">Compatible Cards</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {filteredModels.map((model) => {
                  const modelCards = getCardsForModel(model);
                  return (
                    <tr key={model.model_id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-100 font-extrabold text-[11px]">
                          {model.brand}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-900 text-sm">
                        {model.model_name}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        {model.display_size_inches ? (
                          <span className="font-semibold">
                            {model.display_size_inches}" <span className="text-slate-400 text-[11px]">({model.display_size_cm} cm)</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Not specified</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {modelCards.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setViewingModel({ model, cards: modelCards })}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-bold border border-emerald-200 transition"
                          >
                            <Package className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{modelCards.length} Card{modelCards.length !== 1 ? 's' : ''}</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs">No cards mapped</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(model)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                            title="Edit Model"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRequest(model)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition"
                            title="Delete Model"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Model Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90dvh] overflow-hidden">
            <div className="px-5 py-4 sm:px-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-violet-600" />
                {editingModel ? 'Edit Mobile Model' : 'Add Mobile Model'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModel} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0">
                {/* Brand (Mandatory) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Brand Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={brandInput}
                    onChange={(e) => setBrandInput(e.target.value)}
                    placeholder="e.g. Realme, Samsung, Apple, Redmi, Vivo"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-violet-500"
                    required
                  />
                </div>

                {/* Model Name (Mandatory) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Model Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={modelNameInput}
                    onChange={(e) => setModelNameInput(e.target.value)}
                    placeholder="e.g. C11, Galaxy A15, iPhone 14"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-violet-500"
                    required
                  />
                </div>

                {/* Display Size Two-Way Calculator (OPTIONAL) */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Display Size (Optional)
                    </span>
                    <span className="text-[11px] text-violet-600 font-semibold">
                      Auto-calculates both units (1" = 2.54 cm)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Inches (")
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={inchesInput}
                        onChange={(e) => handleInchesChange(e.target.value)}
                        placeholder="e.g. 6.53"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Centimetres (cm)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={cmInput}
                        onChange={(e) => handleCmChange(e.target.value)}
                        placeholder="e.g. 16.59"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    You can leave both blank if the screen size is not known.
                  </p>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="px-5 py-3.5 sm:px-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold rounded-xl shadow-md shadow-violet-200 transition disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? 'Saving...' : 'Save Model'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Compatible Cards Modal */}
      {viewingModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 flex flex-col max-h-[88dvh] overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                  Compatible Tempered Glass
                </span>
                <h3 className="text-base font-extrabold text-slate-900">
                  {viewingModel.model.brand} {viewingModel.model.model_name}
                </h3>
              </div>
              <button
                onClick={() => setViewingModel(null)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1 min-h-0">
              {viewingModel.cards && viewingModel.cards.length > 0 ? (
                viewingModel.cards.map((c) => (
                  <div
                    key={c.card_id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {c.card_image_url && (
                        <img src={c.card_image_url} alt="" className="w-12 h-14 rounded-lg object-cover border" />
                      )}
                      <div>
                        <h4 className="font-bold text-xs text-slate-900">{c.card_name}</h4>
                        <span className="text-[11px] text-slate-500">{c.description || 'No description'}</span>
                      </div>
                    </div>

                    <BoxBadge boxNumber={c.box_number} size="md" />
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No cards mapped for this model yet.
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setViewingModel(null)}
                className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={deleteModalState.isOpen}
        title={`Delete ${deleteModalState.model?.brand} ${deleteModalState.model?.model_name}?`}
        message="Are you sure you want to delete this mobile model? Any card compatibility links pointing to it will also be removed."
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalState({ isOpen: false, model: null })}
        confirmText="Delete Model"
      />
    </div>
  );
}
