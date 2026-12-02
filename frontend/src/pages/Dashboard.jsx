import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Package, Layers, Smartphone, GitFork, Search, Plus, ArrowRight, Clock, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import BoxBadge from '../components/BoxBadge';

export default function Dashboard({ onOpenAddCard, onOpenAddBox, onOpenAddModel }) {
  const cached = api.getCachedData();
  const [boxes, setBoxes] = useState(cached.boxes || []);
  const [cards, setCards] = useState(cached.cards || []);
  const [models, setModels] = useState(cached.models || []);
  const [isLoading, setIsLoading] = useState(!(cached.cards?.length > 0 || cached.boxes?.length > 0));

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async (force = false) => {
    if (!cards.length) setIsLoading(true);
    try {
      const initData = await api.getInitialData({ forceRefresh: force });
      setBoxes(initData.boxes || []);
      setCards(initData.cards || []);
      setModels(initData.models || []);
    } catch (err) {
      console.error('Error loading dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate total compatibility mappings
  const totalCompatibilities = cards.reduce((acc, c) => acc + (c.supported_models_count || 0), 0);

  const stats = [
    {
      label: 'Physical Boxes',
      count: boxes.length,
      icon: Package,
      gradient: 'from-emerald-500 to-teal-600',
      shadow: 'shadow-emerald-500/20',
      link: '/boxes'
    },
    {
      label: 'Tempered Cards',
      count: cards.length,
      icon: Layers,
      gradient: 'from-brand-500 to-sky-600',
      shadow: 'shadow-brand-500/20',
      link: '/cards'
    },
    {
      label: 'Mobile Models',
      count: models.length,
      icon: Smartphone,
      gradient: 'from-violet-500 to-purple-600',
      shadow: 'shadow-purple-500/20',
      link: '/models'
    },
    {
      label: 'Compatibility Mappings',
      count: totalCompatibilities,
      icon: GitFork,
      gradient: 'from-amber-500 to-orange-600',
      shadow: 'shadow-amber-500/20',
      link: '/search'
    }
  ];

  return (
    <div className="space-y-6 pb-20 md:pb-8 max-w-5xl mx-auto">
      {/* Welcome Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-sky-300 text-xs font-bold uppercase tracking-wider backdrop-blur-md mb-2">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            Accessories Shop Overview
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Mobile Card Compatibility Manager
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
            Quickly match customer smartphones to compatible tempered glass packages and find their exact physical storage box.
          </p>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link
              to="/search"
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-brand-500 hover:bg-brand-400 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-brand-500/30 transition active:scale-95"
            >
              <Search className="w-4 h-4" />
              <span>Search Cards (Fast Finder)</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <Link
              key={idx}
              to={s.link}
              className={`bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm hover:shadow-md transition active:scale-[0.98] group`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {s.label}
                </span>
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${s.gradient} text-white flex items-center justify-center shadow-md ${s.shadow}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {isLoading ? '...' : s.count}
                </span>
                <span className="text-xs font-bold text-slate-400 group-hover:text-brand-600 transition flex items-center">
                  View <ArrowRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Action Buttons */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3.5">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Link
            to="/search"
            className="flex items-center justify-center gap-2 p-3 bg-brand-50 hover:bg-brand-100 text-brand-700 rounded-xl font-bold text-xs transition active:scale-95 border border-brand-200"
          >
            <Search className="w-4 h-4 text-brand-600" />
            <span>Search Cards</span>
          </Link>
          <button
            type="button"
            onClick={onOpenAddBox}
            className="flex items-center justify-center gap-2 p-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl font-bold text-xs transition active:scale-95 border border-emerald-200"
          >
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>Add New Box</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddCard}
            className="flex items-center justify-center gap-2 p-3 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded-xl font-bold text-xs transition active:scale-95 border border-sky-200"
          >
            <Plus className="w-4 h-4 text-sky-600" />
            <span>Add New Card</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddModel}
            className="flex items-center justify-center gap-2 p-3 bg-violet-50 hover:bg-violet-100 text-violet-800 rounded-xl font-bold text-xs transition active:scale-95 border border-violet-200"
          >
            <Plus className="w-4 h-4 text-violet-600" />
            <span>Add Mobile Model</span>
          </button>
        </div>
      </div>

      {/* 2 Column Section: Recent Cards & Recent Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Recent Cards */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-600" />
              Recently Registered Cards
            </h3>
            <Link to="/cards" className="text-xs font-bold text-brand-600 hover:text-brand-700">
              Manage All
            </Link>
          </div>

          <div className="space-y-2.5 flex-1">
            {cards.slice(0, 4).map((c) => (
              <div
                key={c.card_id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/80 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-white border border-slate-200 flex-shrink-0">
                    {c.card_image_url ? (
                      <img src={c.card_image_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <Layers className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-xs text-slate-900 truncate">{c.card_name}</h4>
                    <span className="text-[11px] text-slate-500">
                      {c.supported_models_count} supported models
                    </span>
                  </div>
                </div>

                <BoxBadge boxNumber={c.box_number} size="sm" />
              </div>
            ))}
          </div>
        </div>

        {/* Storage Boxes Overview */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-600" />
              Storage Boxes Overview
            </h3>
            <Link to="/boxes" className="text-xs font-bold text-brand-600 hover:text-brand-700">
              Manage All
            </Link>
          </div>

          <div className="space-y-2.5 flex-1">
            {boxes.slice(0, 4).map((b) => (
              <div
                key={b.box_id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/80 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-xs text-slate-900">{b.box_number}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {b.cards_count || 0} Cards
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{b.description || 'No description'}</p>
                </div>

                <Link
                  to={`/boxes`}
                  className="text-xs font-bold text-brand-600 hover:text-brand-700 ml-2"
                >
                  View
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
