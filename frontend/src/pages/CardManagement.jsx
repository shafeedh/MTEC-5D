import React, { useState, useEffect } from 'react';
import { Layers, Plus, Search, Edit2, Trash2, Camera, Eye, Smartphone, Package, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { api } from '../services/api';
import BoxBadge from '../components/BoxBadge';
import CardModal from '../components/CardModal';
import DeleteConfirmModal from '../components/DeleteConfirmModal';

export default function CardManagement({ showToast, openCreateModalOnMount, resetOpenCreate }) {
  const cached = api.getCachedData();
  const [cards, setCards] = useState(cached.cards || []);
  const [boxes, setBoxes] = useState(cached.boxes || []);
  const [models, setModels] = useState(cached.models || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [boxFilter, setBoxFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(!(cached.cards?.length > 0 || cached.boxes?.length > 0));

  // Modal states
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [cardToEdit, setCardToEdit] = useState(null);
  const [deleteModalState, setDeleteModalState] = useState({ isOpen: false, card: null });

  // Detail view state
  const [viewingCard, setViewingCard] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (openCreateModalOnMount) {
      handleOpenCreate();
      if (resetOpenCreate) resetOpenCreate();
    }
  }, [openCreateModalOnMount]);

  const loadData = async (force = false) => {
    if (!cards.length) setIsLoading(true);
    try {
      const initData = await api.getInitialData({ forceRefresh: force });
      setCards(initData.cards || []);
      setBoxes(initData.boxes || []);
      setModels(initData.models || []);
    } catch (err) {
      console.error(err);
      if (!cards.length) showToast('Error loading cards: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setCardToEdit(null);
    setIsCardModalOpen(true);
  };

  const handleOpenEdit = (card) => {
    setCardToEdit(card);
    setIsCardModalOpen(true);
  };

  const handleDeleteRequest = (card) => {
    setDeleteModalState({ isOpen: true, card });
  };

  const handleConfirmDelete = async () => {
    const card = deleteModalState.card;
    if (!card) return;

    try {
      await api.deleteCard(card.card_id);
      showToast(`Card "${card.card_name}" deleted.`, 'success');
      setDeleteModalState({ isOpen: false, card: null });
      loadData();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to delete card', 'error');
    }
  };

  const filteredCards = cards.filter(c => {
    if (boxFilter !== 'ALL' && c.box_id !== boxFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchesName = c.card_name.toLowerCase().includes(q);
    const matchesBox = c.box_number.toLowerCase().includes(q);
    const matchesModels = (c.supported_models || []).some(m =>
      `${m.brand} ${m.model_name}`.toLowerCase().includes(q)
    );
    return matchesName || matchesBox || matchesModels;
  });

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Layers className="w-6 h-6 text-brand-600" />
            Tempered Glass Card Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Register packaging, photograph with camera, extract models via OCR, and link boxes.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-brand-500/20 transition active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Register New Card</span>
        </button>
      </div>

      {/* Search and Box Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search cards by name, box, or supported phone model..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
          />
        </div>

        <div className="sm:w-56">
          <select
            value={boxFilter}
            onChange={(e) => setBoxFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
          >
            <option value="ALL">All Boxes ({boxes.length})</option>
            {boxes.map(b => (
              <option key={b.box_id} value={b.box_id}>
                {b.box_number} ({b.cards_count || 0})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cards List / Grid */}
      {isLoading ? (
        <div className="py-12 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs font-medium">Loading cards catalog...</p>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-2xl border border-slate-200 p-6">
          <Layers className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">No cards found</p>
          <p className="text-xs text-slate-400 mt-1">Register your first tempered glass packaging card.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCards.map((card) => (
            <div
              key={card.card_id}
              className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                {/* Header: Box Badge & Photo */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="w-16 h-20 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                    {card.card_image_url ? (
                      <img src={card.card_image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                      <BoxBadge boxNumber={card.box_number} size="sm" />
                      {(card.display_size_inches || card.supported_models?.find(m => m.display_size_inches)?.display_size_inches) && (
                        <span className="text-[10px] font-bold text-sky-800 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">
                          📏 {card.display_size_inches || card.supported_models?.find(m => m.display_size_inches)?.display_size_inches}"
                        </span>
                      )}
                    </div>
                    <h3 className="font-extrabold text-sm text-slate-900 leading-tight line-clamp-2">
                      {card.card_name}
                    </h3>
                  </div>
                </div>

                {/* Description */}
                {card.description && (
                  <p className="text-xs text-slate-500 line-clamp-2 mb-3 leading-relaxed">
                    {card.description}
                  </p>
                )}

                {/* Supported Models Badges Preview */}
                <div className="border-t border-slate-100 pt-2.5 mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Smartphone className="w-3 h-3 text-brand-500" />
                      Supported Models ({card.supported_models_count || 0})
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1 max-h-18 overflow-hidden">
                    {(card.supported_models || []).slice(0, 4).map(m => (
                      <span
                        key={m.model_id}
                        className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                      >
                        {m.brand} {m.model_name}
                      </span>
                    ))}
                    {(card.supported_models_count || 0) > 4 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700">
                        +{(card.supported_models_count || 0) - 4} more
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewingCard(card)}
                  className="flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(card)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
                    title="Edit Card"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRequest(card)}
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition"
                    title="Delete Card"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Card Registration & Edit Modal */}
      <CardModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        cardToEdit={cardToEdit}
        boxes={boxes}
        allModels={models}
        onCardSaved={loadData}
        showToast={showToast}
      />

      {/* Card Inspect Modal */}
      {viewingCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90dvh] overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-2.5">
                <BoxBadge boxNumber={viewingCard.box_number} size="md" />
                <h3 className="font-extrabold text-sm text-slate-900 truncate">
                  {viewingCard.card_name}
                </h3>
              </div>
              <button
                onClick={() => setViewingCard(null)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-400"
              >
                &times;
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 min-h-0">
              {viewingCard.card_image_url && (
                <div className="w-full rounded-2xl overflow-hidden bg-slate-100 border max-h-60 flex items-center justify-center">
                  <img src={viewingCard.card_image_url} alt="" className="max-h-60 object-contain" />
                </div>
              )}

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  All Compatible Models ({viewingCard.supported_models_count || 0})
                </span>
                <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-50 border max-h-48 overflow-y-auto">
                  {(viewingCard.supported_models || []).map(m => (
                    <span
                      key={m.model_id}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-sm"
                    >
                      {m.brand} {m.model_name}
                    </span>
                  ))}
                </div>
              </div>

              {viewingCard.description && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Description
                  </span>
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border">
                    {viewingCard.description}
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setViewingCard(null)}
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
        title={`Delete Card?`}
        message={`Are you sure you want to delete "${deleteModalState.card?.card_name}"? This will also remove its compatibility mappings.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalState({ isOpen: false, card: null })}
        confirmText="Delete Card"
      />
    </div>
  );
}
