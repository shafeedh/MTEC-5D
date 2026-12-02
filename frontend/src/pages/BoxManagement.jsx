import React, { useState, useEffect } from 'react';
import { Package, Plus, Search, Edit2, Trash2, Layers, AlertCircle, X, Check, Eye } from 'lucide-react';
import { api } from '../services/api';
import BoxBadge from '../components/BoxBadge';
import DeleteConfirmModal from '../components/DeleteConfirmModal';

export default function BoxManagement({ showToast }) {
  const cached = api.getCachedData();
  const [boxes, setBoxes] = useState(cached.boxes || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(!(cached.boxes?.length > 0));

  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingBox, setEditingBox] = useState(null);
  const [boxNumberInput, setBoxNumberInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // View cards modal
  const [viewingBox, setViewingBox] = useState(null);

  // Delete modal
  const [deleteModalState, setDeleteModalState] = useState({ isOpen: false, box: null });

  useEffect(() => {
    loadBoxes();
  }, []);

  const loadBoxes = async (force = false) => {
    if (!boxes.length) setIsLoading(true);
    try {
      const data = await api.getBoxes();
      setBoxes(data);
    } catch (err) {
      console.error(err);
      if (!boxes.length) showToast('Failed to load boxes: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingBox(null);
    setBoxNumberInput('');
    setDescriptionInput('');
    setIsEditModalOpen(true);
  };

  const handleOpenEdit = (box) => {
    setEditingBox(box);
    setBoxNumberInput(box.box_number);
    setDescriptionInput(box.description || '');
    setIsEditModalOpen(true);
  };

  const handleSaveBox = async (e) => {
    e.preventDefault();
    const cleanNum = boxNumberInput.trim().toUpperCase();
    if (!cleanNum) {
      showToast('Box number is mandatory (e.g. BOX001)', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingBox) {
        await api.updateBox(editingBox.box_id, {
          box_number: cleanNum,
          description: descriptionInput.trim()
        });
        showToast(`Box ${cleanNum} updated!`, 'success');
      } else {
        await api.createBox({
          box_number: cleanNum,
          description: descriptionInput.trim()
        });
        showToast(`Box ${cleanNum} created!`, 'success');
      }
      setIsEditModalOpen(false);
      loadBoxes();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRequest = (box) => {
    setDeleteModalState({ isOpen: true, box });
  };

  const handleConfirmDelete = async () => {
    const box = deleteModalState.box;
    if (!box) return;

    try {
      await api.deleteBox(box.box_id);
      showToast(`Box ${box.box_number} deleted successfully.`, 'success');
      setDeleteModalState({ isOpen: false, box: null });
      loadBoxes();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to delete box', 'error');
    }
  };

  const filteredBoxes = boxes.filter(b => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return b.box_number.toLowerCase().includes(q) || (b.description && b.description.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Package className="w-6 h-6 text-emerald-600" />
            Physical Box Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage storage boxes and see cards stored inside each box.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Box</span>
        </button>
      </div>

      {/* Search Filter Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search boxes by box number or description (e.g. BOX001, shelf A)..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
        />
      </div>

      {/* Boxes Grid */}
      {isLoading ? (
        <div className="py-12 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs font-medium">Loading physical boxes...</p>
        </div>
      ) : filteredBoxes.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-6">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">No boxes found</p>
          <p className="text-xs text-slate-400 mt-1">Add a new box to organize cards.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBoxes.map((box) => (
            <div
              key={box.box_id}
              className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                {/* Header: Box Number & Card Count */}
                <div className="flex items-center justify-between mb-3">
                  <BoxBadge boxNumber={box.box_number} size="md" />
                  <span
                    className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
                      box.cards_count > 0
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {box.cards_count} {box.cards_count === 1 ? 'Card' : 'Cards'}
                  </span>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-600 mb-4 line-clamp-2 leading-relaxed">
                  {box.description || 'No physical location description specified.'}
                </p>

                {/* Cards Inside Quick Preview */}
                <div className="border-t border-slate-100 pt-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Stored Cards
                  </span>
                  {box.cards && box.cards.length > 0 ? (
                    <ul className="space-y-1.5 mb-3">
                      {box.cards.slice(0, 3).map((c) => (
                        <li key={c.card_id} className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
                          <span>{c.card_name}</span>
                        </li>
                      ))}
                      {box.cards.length > 3 && (
                        <li className="text-[11px] text-slate-400 font-medium pl-3">
                          +{box.cards.length - 3} more cards
                        </li>
                      )}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400 italic mb-3">
                      This box is currently empty.
                    </p>
                  )}
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingBox(box)}
                  className="flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View Details</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(box)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                    title="Edit Box"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(box)}
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition"
                    title="Delete Box"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Box Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90dvh] overflow-hidden">
            <div className="px-5 py-4 sm:px-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-emerald-600" />
                {editingBox ? 'Edit Box' : 'Create New Box'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBox} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Box Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={boxNumberInput}
                    onChange={(e) => setBoxNumberInput(e.target.value.toUpperCase())}
                    placeholder="e.g. BOX001, BOX002"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Physical Location / Description
                  </label>
                  <textarea
                    value={descriptionInput}
                    onChange={(e) => setDescriptionInput(e.target.value)}
                    placeholder="e.g. Rack 2, Top shelf - Realme & Oppo 6.5-inch glasses"
                    rows={3}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 sm:px-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-xl shadow-md shadow-emerald-200 transition disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? 'Saving...' : 'Save Box'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Box Cards Modal */}
      {viewingBox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 flex flex-col max-h-[88dvh] overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <BoxBadge boxNumber={viewingBox.box_number} size="md" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Cards inside {viewingBox.box_number}
                  </h3>
                  <p className="text-xs text-slate-500">{viewingBox.description || 'No description'}</p>
                </div>
              </div>
              <button
                onClick={() => setViewingBox(null)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1 min-h-0">
              {viewingBox.cards && viewingBox.cards.length > 0 ? (
                viewingBox.cards.map((c) => (
                  <div
                    key={c.card_id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      {c.card_image_url && (
                        <img src={c.card_image_url} alt="" className="w-12 h-12 rounded-lg object-cover border" />
                      )}
                      <div>
                        <h4 className="font-bold text-xs text-slate-900">{c.card_name}</h4>
                        <span className="text-[11px] text-slate-500">
                          Supports {c.supported_models_count || 0} mobile models
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  This box is currently empty.
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setViewingBox(null)}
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
        title={`Delete Box ${deleteModalState.box?.box_number}?`}
        message={
          deleteModalState.box?.cards_count > 0
            ? `This box currently contains ${deleteModalState.box.cards_count} card(s). Deleting it will unassign those cards (they will not be deleted, but set to Unassigned). Are you sure?`
            : 'Are you sure you want to delete this box? This action cannot be undone.'
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalState({ isOpen: false, box: null })}
        confirmText="Delete Box"
      />
    </div>
  );
}
