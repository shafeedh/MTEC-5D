import React, { useState, useEffect } from 'react';
import {
  Search,
  SlidersHorizontal,
  Sparkles,
  Smartphone,
  Package,
  ChevronRight,
  X,
  Image as ImageIcon,
  Ruler,
  Tag,
  RefreshCw
} from 'lucide-react';
import { api } from '../services/api';
import BoxBadge from '../components/BoxBadge';
import { formatDisplaySize } from '../utils/converters';

export default function SearchCards({ showToast }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBy, setSearchBy] = useState('all'); // 'all' | 'size' | 'model' | 'brand' | 'box'
  const [selectedBrandFilter, setSelectedBrandFilter] = useState('ALL');
  const [matchMode, setMatchMode] = useState('approximate'); // 'approximate' | 'exact'
  const [tolerance, setTolerance] = useState(0.05);
  const [showFilters, setShowFilters] = useState(false);

  // Data states
  const cached = api.getCachedData();
  const [catalog, setCatalog] = useState({
    cards: cached.cards || [],
    models: cached.models || [],
    boxes: cached.boxes || []
  });
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(!(cached.cards?.length > 0 || cached.models?.length > 0));
  const [selectedResult, setSelectedResult] = useState(null); // For detail modal

  // Quick brand shortcuts
  const popularBrands = ['ALL', 'Realme', 'Samsung', 'Apple', 'Redmi', 'Vivo', 'Oppo', 'Poco', 'OnePlus'];

  // Quick screen size shortcuts
  const popularSizes = [
    { label: '5.4"', val: '5.4', desc: 'Mini' },
    { label: '6.1"', val: '6.1', desc: 'Standard' },
    { label: '6.5"', val: '6.5', desc: 'Plus' },
    { label: '6.67"', val: '6.67', desc: 'Popular' },
    { label: '6.7"', val: '6.7', desc: 'Pro Max' },
    { label: '6.8"', val: '6.8', desc: 'Ultra' }
  ];

  // Search by modes configuration
  const searchModes = [
    { id: 'all', label: 'All Fields', icon: Sparkles, desc: 'Smart search across all fields' },
    { id: 'size', label: 'Screen Size', icon: Ruler, desc: 'Search by Inches or cm' },
    { id: 'model', label: 'Model Name', icon: Smartphone, desc: 'Search specific phone model' },
    { id: 'brand', label: 'Brand', icon: Tag, desc: 'Filter by phone brand' },
    { id: 'box', label: 'Storage Box', icon: Package, desc: 'Find cards in specific physical box' }
  ];

  // 1. Load initial catalog data on mount
  useEffect(() => {
    loadCatalogData();
  }, []);

  const loadCatalogData = async (force = false) => {
    if (!catalog.cards.length) setIsLoading(true);
    try {
      const data = await api.getInitialData({ forceRefresh: force });
      setCatalog({
        cards: data.cards || [],
        models: data.models || [],
        boxes: data.boxes || []
      });
    } catch (err) {
      console.error('Failed to load catalog data:', err);
      if (!catalog.cards.length && showToast) showToast('Failed to load catalog: ' + err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Perform fast in-memory search based on searchBy, query, brand, and tolerance
  useEffect(() => {
    if (isLoading && catalog.cards.length === 0) return;

    const cards = catalog.cards || [];
    const models = catalog.models || [];
    const cardMap = Object.fromEntries(cards.map(c => [c.card_id, c]));

    const q = searchQuery.trim();
    const lowerQ = q.toLowerCase();

    // If query is empty and ALL brand is selected, display all mappings
    if (!q && (searchBy !== 'brand' || selectedBrandFilter === 'ALL')) {
      const list = [];
      for (const m of models) {
        for (const cId of (m.compatible_card_ids || [])) {
          const card = cardMap[cId];
          if (card) {
            list.push({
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
              all_supported_models: card.supported_models || [],
              match_reason: 'Catalog'
            });
          }
        }
      }
      setResults(list);
      return;
    }

    // Parse display size if searchBy is 'size' or if query contains size numbers
    let sizeNumeric = null;
    let isCm = false;

    const cmMatch = q.match(/([\d.]+)\s*(cm|centimeter|centimetre)/i);
    const inchMatch = q.match(/([\d.]+)\s*(inch|in|"|'|inches)?/i);

    if (cmMatch) {
      sizeNumeric = parseFloat(cmMatch[1]);
      isCm = true;
    } else if (inchMatch && !isNaN(parseFloat(inchMatch[1]))) {
      sizeNumeric = parseFloat(inchMatch[1]);
    } else if (!isNaN(parseFloat(q))) {
      sizeNumeric = parseFloat(q);
      if (sizeNumeric > 9.5) isCm = true;
    }

    const matchedList = [];

    // Filter by mode
    if (searchBy === 'size') {
      const targetInches = sizeNumeric !== null ? (isCm ? sizeNumeric / 2.54 : sizeNumeric) : null;

      for (const model of models) {
        let isMatch = false;
        let reason = '';

        if (targetInches !== null && model.display_size_inches !== null && model.display_size_inches !== undefined) {
          const diff = Math.abs(model.display_size_inches - targetInches);
          if (matchMode === 'exact') {
            if (diff < 0.02) {
              isMatch = true;
              reason = 'Exact Size';
            }
          } else {
            if (diff <= tolerance) {
              isMatch = true;
              reason = `Size (±${tolerance}")`;
            }
          }
        }

        if (isMatch) {
          for (const cId of (model.compatible_card_ids || [])) {
            const card = cardMap[cId];
            if (card) {
              matchedList.push({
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
                match_reason: reason
              });
            }
          }
        }
      }

      // Also match cards that have this size in their name or description
      if (targetInches !== null) {
        for (const card of cards) {
          const text = `${card.card_name} ${card.description}`.toLowerCase();
          const targetStr = targetInches.toString();
          if (text.includes(targetStr) && !matchedList.some(r => r.card_id === card.card_id)) {
            const firstModel = (card.supported_models || [])[0];
            matchedList.push({
              model_id: firstModel?.model_id || '',
              brand: firstModel?.brand || 'Compatible',
              model_name: firstModel?.model_name || card.card_name,
              display_size_inches: firstModel?.display_size_inches || targetInches,
              display_size_cm: firstModel?.display_size_cm || null,
              card_id: card.card_id,
              card_name: card.card_name,
              box_id: card.box_id,
              box_number: card.box_number,
              card_image_url: card.card_image_url,
              card_description: card.description,
              all_supported_models: card.supported_models || [],
              match_reason: 'Card Size Match'
            });
          }
        }
      }
    } else if (searchBy === 'model') {
      for (const model of models) {
        if (model.model_name.toLowerCase().includes(lowerQ) || `${model.brand} ${model.model_name}`.toLowerCase().includes(lowerQ)) {
          for (const cId of (model.compatible_card_ids || [])) {
            const card = cardMap[cId];
            if (card) {
              matchedList.push({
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
                match_reason: 'Model Match'
              });
            }
          }
        }
      }
    } else if (searchBy === 'brand') {
      const brandToMatch = q ? lowerQ : (selectedBrandFilter !== 'ALL' ? selectedBrandFilter.toLowerCase() : '');
      for (const model of models) {
        if (!brandToMatch || model.brand.toLowerCase().includes(brandToMatch)) {
          for (const cId of (model.compatible_card_ids || [])) {
            const card = cardMap[cId];
            if (card) {
              matchedList.push({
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
                match_reason: 'Brand Match'
              });
            }
          }
        }
      }
    } else if (searchBy === 'box') {
      for (const card of cards) {
        const boxMatch = (card.box_number || '').toLowerCase().includes(lowerQ) || (card.description || '').toLowerCase().includes(lowerQ);
        if (boxMatch) {
          const supported = card.supported_models || [];
          if (supported.length > 0) {
            for (const m of supported) {
              matchedList.push({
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
            matchedList.push({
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
    } else {
      // 'all' - Smart multi-token search
      const tokens = lowerQ.split(/\s+/).filter(Boolean);
      const targetInches = sizeNumeric !== null ? (isCm ? sizeNumeric / 2.54 : sizeNumeric) : null;

      for (const model of models) {
        let isMatch = false;
        let matchReason = '';

        // Check size match
        if (targetInches !== null && model.display_size_inches !== null && model.display_size_inches !== undefined) {
          const diff = Math.abs(model.display_size_inches - targetInches);
          if (diff <= (matchMode === 'exact' ? 0.02 : tolerance)) {
            isMatch = true;
            matchReason = `Size Match (${model.display_size_inches}")`;
          }
        }

        // Check token text match
        if (!isMatch) {
          const fullCombo = `${model.brand} ${model.model_name}`.toLowerCase();
          if (tokens.every(t => fullCombo.includes(t))) {
            isMatch = true;
            matchReason = 'Name Match';
          }
        }

        if (isMatch) {
          for (const cId of (model.compatible_card_ids || [])) {
            const card = cardMap[cId];
            if (card) {
              matchedList.push({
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

      // Also check cards directly (packaging name or box)
      for (const card of cards) {
        const fullCardText = `${card.card_name} ${card.box_number} ${card.description}`.toLowerCase();
        if (tokens.every(t => fullCardText.includes(t)) && !matchedList.some(r => r.card_id === card.card_id)) {
          const firstModel = (card.supported_models || [])[0];
          matchedList.push({
            model_id: firstModel?.model_id || '',
            brand: firstModel?.brand || 'Packaging',
            model_name: firstModel?.model_name || card.card_name,
            display_size_inches: firstModel?.display_size_inches || null,
            display_size_cm: firstModel?.display_size_cm || null,
            card_id: card.card_id,
            card_name: card.card_name,
            box_id: card.box_id,
            box_number: card.box_number,
            card_image_url: card.card_image_url,
            card_description: card.description,
            all_supported_models: card.supported_models || [],
            match_reason: 'Card Name Match'
          });
        }
      }
    }

    // Brand filter if selected
    let finalResults = matchedList;
    if (selectedBrandFilter !== 'ALL') {
      finalResults = finalResults.filter(r => r.brand.toLowerCase() === selectedBrandFilter.toLowerCase());
    }

    setResults(finalResults);
  }, [searchQuery, searchBy, selectedBrandFilter, matchMode, tolerance, catalog, isLoading]);

  // Dynamic input placeholder
  const getSearchPlaceholder = () => {
    switch (searchBy) {
      case 'size':
        return 'Enter screen size in inches or cm (e.g. 6.67, 6.1", 16.9 cm)...';
      case 'model':
        return 'Enter phone model name (e.g. Note 12, iPhone 14 Pro, C35, Y200)...';
      case 'brand':
        return 'Enter brand name (e.g. Realme, Samsung, Apple, Redmi, Vivo)...';
      case 'box':
        return 'Enter box number or shelf (e.g. BOX001, Top shelf, Realme box)...';
      case 'all':
      default:
        return 'Search brand, model, screen size, box (e.g. C11, iPhone 14, 6.67", BOX001)...';
    }
  };

  return (
    <div className="space-y-4 pb-20 md:pb-8 max-w-5xl mx-auto">
      {/* Mobile Top Hero Header */}
      <div className="bg-gradient-to-br from-brand-600 via-brand-700 to-sky-800 rounded-3xl p-5 sm:p-7 text-white shadow-xl shadow-brand-900/10">
        <div className="max-w-2xl mb-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-sky-200 text-xs font-bold uppercase tracking-wider backdrop-blur-sm mb-2">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              Instant Box &amp; Glass Finder
            </span>
            <button
              onClick={loadCatalogData}
              title="Refresh catalog from database"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-200 hover:text-white transition"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Find Compatible Tempered Glass
          </h1>
          <p className="text-xs sm:text-sm text-sky-100 mt-1 leading-relaxed">
            Search by screen size, phone model, brand, or storage box to immediately locate physical cards.
          </p>
        </div>

        {/* "Search By" Selector Buttons */}
        <div className="mb-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-200 mr-1 flex-shrink-0">
              Search by:
            </span>
            {searchModes.map(mode => {
              const Icon = mode.icon;
              const isActive = searchBy === mode.id;
              return (
                <button
                  key={mode.id}
                  onClick={() => setSearchBy(mode.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                    isActive
                      ? 'bg-white text-brand-900 shadow-md ring-2 ring-white/60 font-extrabold'
                      : 'bg-white/15 text-white/90 hover:bg-white/25'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Large Prominent Search Bar */}
        <div className="relative">
          <div className="relative flex items-center">
            <Search className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 absolute left-3.5 sm:left-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={getSearchPlaceholder()}
              autoFocus
              className="w-full pl-11 sm:pl-14 pr-20 sm:pr-24 py-3.5 sm:py-4 rounded-2xl bg-white text-slate-900 placeholder-slate-400 font-semibold text-sm sm:text-base shadow-2xl focus:outline-none focus:ring-4 focus:ring-sky-300 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-12 sm:right-14 p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`absolute right-2.5 sm:right-3 p-2 rounded-xl border transition ${
                showFilters || matchMode === 'exact'
                  ? 'bg-brand-50 border-brand-300 text-brand-600'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
              title="Search Filters & Tolerance"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Screen Size Buttons (When in 'size' or 'all' mode) */}
        {(searchBy === 'size' || searchBy === 'all') && (
          <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-bold text-sky-200 flex-shrink-0 flex items-center gap-1">
              <Ruler className="w-3.5 h-3.5" /> Popular Sizes:
            </span>
            {popularSizes.map(sz => (
              <button
                key={sz.val}
                onClick={() => {
                  setSearchBy('size');
                  setSearchQuery(sz.val);
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                  searchQuery === sz.val
                    ? 'bg-amber-400 text-slate-900 shadow-md font-extrabold ring-2 ring-white/50'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                <span>{sz.label}</span>
                <span className="text-[10px] opacity-75 ml-1 font-normal">({sz.desc})</span>
              </button>
            ))}
          </div>
        )}

        {/* Brand Filter Chips (When in 'brand' or 'all' mode) */}
        {(searchBy === 'brand' || searchBy === 'all') && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 pb-0.5 scrollbar-none">
            <span className="text-[11px] font-bold text-sky-200 flex-shrink-0 flex items-center gap-1">
              <Tag className="w-3.5 h-3.5" /> Brands:
            </span>
            {popularBrands.map(brand => (
              <button
                key={brand}
                onClick={() => setSelectedBrandFilter(brand)}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                  selectedBrandFilter === brand
                    ? 'bg-white text-brand-800 shadow-md font-extrabold'
                    : 'bg-white/10 text-white/90 hover:bg-white/20'
                }`}
              >
                {brand}
              </button>
            ))}
          </div>
        )}

        {/* Expandable Advanced Tolerance Controls */}
        {showFilters && (
          <div className="mt-4 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-xs space-y-3 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold block text-white">Display Size Search Mode</span>
                <span className="text-sky-200 text-[11px]">
                  When searching display size (inches / cm)
                </span>
              </div>
              <div className="inline-flex rounded-xl bg-white/20 p-1">
                <button
                  type="button"
                  onClick={() => setMatchMode('approximate')}
                  className={`px-3 py-1 rounded-lg font-bold transition ${
                    matchMode === 'approximate' ? 'bg-white text-brand-900 shadow' : 'text-white'
                  }`}
                >
                  Approximate Match
                </button>
                <button
                  type="button"
                  onClick={() => setMatchMode('exact')}
                  className={`px-3 py-1 rounded-lg font-bold transition ${
                    matchMode === 'exact' ? 'bg-white text-brand-900 shadow' : 'text-white'
                  }`}
                >
                  Exact Match
                </button>
              </div>
            </div>

            {matchMode === 'approximate' && (
              <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/10">
                <span className="text-sky-100">
                  Tolerance Range: <strong className="text-white">±{tolerance}"</strong> (approx ±{(tolerance * 2.54).toFixed(2)} cm)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0.01"
                    max="0.20"
                    step="0.01"
                    value={tolerance}
                    onChange={(e) => setTolerance(parseFloat(e.target.value))}
                    className="w-32 accent-amber-400 cursor-pointer"
                  />
                  <span className="font-mono text-white font-bold">{tolerance}"</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Compatible Cards Found
          </span>
          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-extrabold">
            {results.length}
          </span>
        </div>

        {searchQuery && (
          <span className="text-xs text-slate-500">
            Filtered by <strong className="text-slate-800">"{searchQuery}"</strong> ({searchModes.find(m => m.id === searchBy)?.label})
          </span>
        )}
      </div>

      {/* Loading Indicator */}
      {isLoading && (
        <div className="py-12 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs font-medium">Scanning card compatibility...</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && results.length === 0 && (
        <div className="py-16 px-4 text-center bg-white rounded-3xl border border-slate-200/80 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Search className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            No Compatible Cards Found
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4 leading-relaxed">
            {searchBy === 'size'
              ? `No tempered glass registered for ${searchQuery}" screen size yet. Try adjusting tolerance or searching by model.`
              : 'No card currently in the database matches your query. Try searching by brand, partial model name, or screen size.'}
          </p>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setSelectedBrandFilter('ALL'); setSearchBy('all'); }}
            className="px-4 py-2 bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold text-xs rounded-xl transition"
          >
            Clear Search
          </button>
        </div>
      )}

      {/* Results Grid - Touch friendly & card based */}
      {!isLoading && results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {results.map((item, idx) => (
            <div
              key={`${item.card_id}-${item.model_id}-${idx}`}
              onClick={() => setSelectedResult(item)}
              className="group bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm hover:shadow-md hover:border-brand-400 transition-all cursor-pointer flex gap-4 items-center active:scale-[0.99]"
            >
              {/* Packaging Thumbnail */}
              <div className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                {item.card_image_url ? (
                  <img
                    src={item.card_image_url}
                    alt={item.card_name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                    <ImageIcon className="w-6 h-6 text-slate-300 mb-1" />
                    <span className="text-[9px] font-semibold text-slate-400">No Image</span>
                  </div>
                )}
              </div>

              {/* Card & Model Details */}
              <div className="flex-1 min-w-0 space-y-1.5">
                {/* Prominent Box Indicator Badge */}
                <div className="flex items-center justify-between gap-2">
                  <BoxBadge boxNumber={item.box_number} size="md" />
                  <div className="flex items-center gap-1.5">
                    {item.match_reason && item.match_reason !== 'Catalog' && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        {item.match_reason}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md border border-brand-100">
                      {item.brand}
                    </span>
                  </div>
                </div>

                {/* Mobile Model Target */}
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 group-hover:text-brand-600 transition truncate">
                    {item.brand} {item.model_name}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    {item.display_size_inches ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-sky-50 px-2 py-0.5 rounded-lg border border-sky-200">
                        📏 {formatDisplaySize(item.display_size_inches, item.display_size_cm)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">Display: Not specified</span>
                    )}
                  </div>
                </div>

                {/* Packaging Name */}
                <div className="pt-0.5">
                  <p className="text-xs text-slate-600 font-semibold truncate flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0"></span>
                    <span>{item.card_name}</span>
                  </p>
                </div>

                {/* Extra supported models preview pill */}
                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                  <span>+{item.all_supported_models.length} supported models</span>
                  <span className="flex items-center text-brand-600 font-bold group-hover:translate-x-1 transition">
                    Details <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal for Selected Result */}
      {selectedResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90dvh]">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-2.5">
                <BoxBadge boxNumber={selectedResult.box_number} size="lg" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                    {selectedResult.card_name}
                  </h2>
                  <span className="text-xs text-slate-500 font-medium">Physical Location: {selectedResult.box_number}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedResult(null)}
                className="p-1.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0">
              {/* Packaging Photograph (Zoomable / High-res) */}
              {selectedResult.card_image_url ? (
                <div className="w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 max-h-72 flex items-center justify-center">
                  <img
                    src={selectedResult.card_image_url}
                    alt={selectedResult.card_name}
                    className="w-full h-auto max-h-72 object-contain"
                  />
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-slate-400">
                  <ImageIcon className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="text-xs font-semibold">No Packaging Photograph Registered</p>
                </div>
              )}

              {/* Searched Model Focus */}
              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200/80">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 block mb-1">
                  Selected Mobile Phone
                </span>
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-slate-900 text-base">
                    {selectedResult.brand} {selectedResult.model_name}
                  </div>
                  <span className="text-xs font-bold text-sky-800 bg-white px-2.5 py-1 rounded-lg border border-sky-200 shadow-sm">
                    {formatDisplaySize(selectedResult.display_size_inches, selectedResult.display_size_cm)}
                  </span>
                </div>
              </div>

              {/* All Supported Models Tag Cloud */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  All Mobile Models Supported By This Card ({selectedResult.all_supported_models.length})
                </label>
                <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 max-h-48 overflow-y-auto">
                  {selectedResult.all_supported_models.map((m) => (
                    <span
                      key={m.model_id}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border shadow-sm ${
                        m.model_id === selectedResult.model_id
                          ? 'bg-brand-600 text-white border-brand-600 shadow-brand-200'
                          : 'bg-white text-slate-800 border-slate-200'
                      }`}
                    >
                      <span>{m.brand} {m.model_name}</span>
                      {m.display_size_inches && (
                        <span className="text-[10px] opacity-80">({m.display_size_inches}")</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Description */}
              {selectedResult.card_description && (
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Card Packaging Description
                  </label>
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/70 leading-relaxed">
                    {selectedResult.card_description}
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                className="w-full sm:w-auto px-6 py-2.5 bg-slate-900 text-white text-sm font-bold rounded-xl shadow hover:bg-slate-800 transition"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
