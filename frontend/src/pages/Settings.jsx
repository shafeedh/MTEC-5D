import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Database,
  Key,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Save,
  Sparkles,
  Zap,
  ArrowRight,
  UploadCloud,
  FileCode,
  Copy,
  Check,
  Cpu,
  Cloud,
  ScanLine
} from 'lucide-react';
import { getBackendConfig, saveBackendConfig, api, resetDemoData } from '../services/api';

export default function Settings({ showToast, onConfigUpdated }) {
  const [backendType, setBackendType] = useState('supabase'); // 'supabase' | 'gas' | 'local'
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [gasUrl, setGasUrl] = useState('');
  const [visionApiKey, setVisionApiKey] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [ocrEngine, setOcrEngine] = useState('auto'); // 'auto' | 'tesseract' | 'ocrspace' | 'groq' | 'gemini'
  const [ocrSpaceApiKey, setOcrSpaceApiKey] = useState('');
  const [groqApiKey, setGroqApiKey] = useState('');

  const [isChecking, setIsChecking] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState('');
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [copiedSyncLink, setCopiedSyncLink] = useState(false);

  useEffect(() => {
    const config = getBackendConfig();
    setBackendType(config.backendType || (config.supabaseUrl ? 'supabase' : (config.preferRemote ? 'gas' : 'local')));
    setSupabaseUrl(config.supabaseUrl || '');
    setSupabaseAnonKey(config.supabaseAnonKey || '');
    setGasUrl(config.gasUrl || '');
    setVisionApiKey(config.visionApiKey || '');
    setGeminiApiKey(config.geminiApiKey || '');
    setOcrEngine(config.ocrEngine || 'auto');
    setOcrSpaceApiKey(config.ocrSpaceApiKey || '');
    setGroqApiKey(config.groqApiKey || '');
  }, []);

  const handleTestConnection = async () => {
    setIsChecking(true);
    setConnectionStatus(null);
    try {
      const cleanSupabaseUrl = supabaseUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
      if (cleanSupabaseUrl !== supabaseUrl) setSupabaseUrl(cleanSupabaseUrl);

      if (backendType === 'supabase') {
        if (!supabaseAnonKey.trim()) {
          showToast('Please enter your Supabase Anon API Key.', 'error');
          setIsChecking(false);
          return;
        }
        if (supabaseAnonKey.startsWith('ey') && supabaseAnonKey.split('.').length < 3) {
          const errText = 'Incomplete API Key: The key was truncated. Click the "Copy" button in Supabase to copy the full key.';
          setConnectionStatus({ connected: false, error: errText });
          showToast(errText, 'error');
          setIsChecking(false);
          return;
        }
      }

      // Save current input first
      saveBackendConfig({
        backendType,
        explicitLocal: backendType === 'local',
        supabaseUrl: cleanSupabaseUrl,
        supabaseAnonKey: supabaseAnonKey.trim(),
        gasUrl: gasUrl.trim(),
        visionApiKey: visionApiKey.trim(),
        geminiApiKey: geminiApiKey.trim(),
        ocrEngine,
        ocrSpaceApiKey: ocrSpaceApiKey.trim(),
        groqApiKey: groqApiKey.trim(),
        preferRemote: backendType === 'gas'
      });

      const res = await api.checkConnection();
      setConnectionStatus(res);
      if (res.connected) {
        showToast(res.message || 'Successfully connected to database!', 'success');
      } else {
        showToast(res.error || 'Connection failed. Please check credentials.', 'error');
      }
    } catch (err) {
      setConnectionStatus({ connected: false, error: err.message });
      showToast('Connection failed: ' + err.message, 'error');
    } finally {
      setIsChecking(false);
    }
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const cleanSupabaseUrl = supabaseUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    if (cleanSupabaseUrl !== supabaseUrl) setSupabaseUrl(cleanSupabaseUrl);

    api.clearCache();

    saveBackendConfig({
      backendType,
      explicitLocal: backendType === 'local',
      supabaseUrl: cleanSupabaseUrl,
      supabaseAnonKey: supabaseAnonKey.trim(),
      gasUrl: gasUrl.trim(),
      visionApiKey: visionApiKey.trim(),
      geminiApiKey: geminiApiKey.trim(),
      ocrEngine,
      ocrSpaceApiKey: ocrSpaceApiKey.trim(),
      groqApiKey: groqApiKey.trim(),
      preferRemote: backendType === 'gas'
    });
    showToast('Configuration saved! Active database: ' + (backendType === 'supabase' ? 'Supabase Cloud' : backendType === 'gas' ? 'Google Sheets' : 'Local Sandbox'), 'success');
    if (onConfigUpdated) onConfigUpdated();
  };

  const handleMigrateToSupabase = async () => {
    if (!supabaseUrl.trim() || !supabaseAnonKey.trim()) {
      showToast('Please enter your Supabase URL and Key first.', 'error');
      return;
    }

    if (!window.confirm('Transfer all current boxes, mobile models, cards, and compatibility links into your Supabase database?')) {
      return;
    }

    setIsMigrating(true);
    setMigrationStatus('Starting migration...');
    try {
      saveBackendConfig({
        backendType: 'supabase',
        supabaseUrl: supabaseUrl.trim(),
        supabaseAnonKey: supabaseAnonKey.trim()
      });

      await api.migrateDataToSupabase((msg) => setMigrationStatus(msg));
      showToast('All data successfully migrated to Supabase!', 'success');
      setMigrationStatus('Done! All records are now live on Supabase.');
      if (onConfigUpdated) onConfigUpdated();
    } catch (err) {
      console.error(err);
      showToast('Migration error: ' + err.message, 'error');
      setMigrationStatus('Migration failed: ' + err.message);
    } finally {
      setIsMigrating(false);
    }
  };

  const handleCopySchemaPath = () => {
    navigator.clipboard.writeText('supabase_schema.sql');
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2000);
    showToast('Schema file name copied! It is located in your project root as supabase_schema.sql', 'info');
  };

  const handleCopyPhoneSyncLink = async () => {
    const cleanSupabaseUrl = supabaseUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    const payload = {
      backendType,
      explicitLocal: backendType === 'local',
      supabaseUrl: cleanSupabaseUrl,
      supabaseAnonKey: supabaseAnonKey.trim(),
      gasUrl: gasUrl.trim(),
      ocrEngine,
      ocrSpaceApiKey: ocrSpaceApiKey.trim(),
      groqApiKey: groqApiKey.trim(),
      geminiApiKey: geminiApiKey.trim(),
      preferRemote: backendType === 'gas'
    };
    const jsonStr = JSON.stringify(payload);
    const token = btoa(unescape(encodeURIComponent(jsonStr)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const syncUrl = `${window.location.origin}/?sync=${token}`;
    try {
      await navigator.clipboard.writeText(syncUrl);
      setCopiedSyncLink(true);
      showToast('Phone Sync Link copied! Open it on your phone to sync Supabase & OCR in 1 tap.', 'success');
      setTimeout(() => setCopiedSyncLink(false), 3000);
    } catch (e) {
      window.prompt('Copy this link and open it on your phone:', syncUrl);
    }
  };

  const handleResetDemo = () => {
    if (window.confirm('Reset all local storage data back to default factory demo records?')) {
      resetDemoData();
      showToast('Local demo database reset to factory state!', 'success');
      if (onConfigUpdated) onConfigUpdated();
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-brand-600" />
          Database &amp; API Settings
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Choose your database provider (Supabase PostgreSQL or Google Sheets), Gemini AI Vision, and storage keys.
        </p>
      </div>

      {/* Main Settings Form */}
      <form onSubmit={handleSaveSettings} className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/90 shadow-sm space-y-6">
        {/* Backend Mode Selector */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
            <Database className="w-4 h-4 text-brand-600" />
            <span>Select Database Backend</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Supabase (Recommended) */}
            <button
              type="button"
              onClick={() => setBackendType('supabase')}
              className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between ${
                backendType === 'supabase'
                  ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-emerald-600" />
                  Supabase (Cloud)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                  Fastest ~30ms
                </span>
              </div>
              <p className="text-[11px] text-emerald-800/80 leading-tight">
                Free PostgreSQL database + Cloud photo storage. No cold starts, rock-solid mobile connection.
              </p>
            </button>

            {/* Google Sheets Live (Legacy) */}
            <button
              type="button"
              onClick={() => setBackendType('gas')}
              className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between ${
                backendType === 'gas'
                  ? 'bg-brand-50/80 border-brand-500 ring-2 ring-brand-500/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-brand-600" />
                  Google Sheets
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                  Legacy
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-tight">
                Google Apps Script Web App attached to Google Sheets. Can be slow (~2s) with occasional timeouts.
              </p>
            </button>

            {/* Local Sandbox (Offline) */}
            <button
              type="button"
              onClick={() => setBackendType('local')}
              className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between ${
                backendType === 'local'
                  ? 'bg-slate-100 border-slate-400 ring-2 ring-slate-400/30'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-slate-600" />
                  Local Sandbox
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                  Offline
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-tight">
                Runs 100% inside your browser's local storage. Instant response, but data is only on this device.
              </p>
            </button>
          </div>
        </div>

        {/* Supabase Configuration Section */}
        {backendType === 'supabase' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-teal-50/40 border border-emerald-200/90 space-y-4 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/60 pb-3">
              <div>
                <h3 className="font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-emerald-600" />
                  Supabase Project Credentials
                </h3>
                <p className="text-xs text-emerald-800">
                  Free PostgreSQL database hosted on Supabase. Response time is ~30-50ms.
                </p>
              </div>
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-white px-3 py-1.5 rounded-xl border border-emerald-300 shadow-xs transition self-start sm:self-auto"
              >
                <span>Open Supabase Dashboard</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Supabase URL */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                <span>Supabase Project URL</span>
                {supabaseUrl && (
                  <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Set
                  </span>
                )}
              </label>
              <input
                type="url"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://xyzabcdefg.supabase.co"
                className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Found in Supabase: <strong>Project Settings &gt; API &gt; Project URL</strong>
              </span>
            </div>

            {/* Supabase Anon Key */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                <span>Supabase Anon / Public API Key</span>
                {supabaseAnonKey && (
                  <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Set
                  </span>
                )}
              </label>
              <input
                type="text"
                value={supabaseAnonKey}
                onChange={(e) => setSupabaseAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className={`w-full px-3.5 py-2.5 rounded-xl border ${
                  supabaseAnonKey && supabaseAnonKey.startsWith('ey') && supabaseAnonKey.split('.').length < 3
                    ? 'border-amber-400 bg-amber-50/50'
                    : 'border-emerald-300 bg-white'
                } text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500`}
              />
              {supabaseAnonKey && supabaseAnonKey.startsWith('ey') && supabaseAnonKey.split('.').length < 3 ? (
                <span className="text-[11px] text-amber-700 font-semibold mt-1.5 flex items-center gap-1">
                  ⚠️ <strong>Incomplete API Key:</strong> The key was cut off. Do not highlight with mouse — click the <strong>Copy</strong> button on Supabase to copy the full key.
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Found in Supabase: <strong>Project Settings &gt; API &gt; Project API keys &gt; anon public</strong> (click the <strong>Copy</strong> button)
                </span>
              )}
            </div>

            {/* Quick 1-Click Migration Button */}
            <div className="pt-2 border-t border-emerald-200/60 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  Have existing data in Google Sheets or Demo?
                </span>
                <span className="text-[11px] text-slate-500">
                  Transfer all boxes, models, and cards into your new Supabase database with 1 click.
                </span>
              </div>
              <button
                type="button"
                onClick={handleMigrateToSupabase}
                disabled={isMigrating || !supabaseUrl || !supabaseAnonKey}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition active:scale-95 flex items-center justify-center gap-1.5"
              >
                <UploadCloud className={`w-3.5 h-3.5 ${isMigrating ? 'animate-bounce' : ''}`} />
                <span>{isMigrating ? 'Transferring...' : 'Transfer Data to Supabase'}</span>
              </button>
            </div>
            {migrationStatus && (
              <p className="text-xs font-semibold text-emerald-800 bg-white/80 p-2.5 rounded-xl border border-emerald-200">
                {migrationStatus}
              </p>
            )}
          </div>
        )}

        {/* Google Apps Script Configuration (When 'gas' selected) */}
        {backendType === 'gas' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 animate-fadeIn">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                <span>Google Apps Script Web App URL</span>
                {gasUrl && (
                  <span className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Configured
                  </span>
                )}
              </label>
              <input
                type="url"
                value={gasUrl}
                onChange={(e) => setGasUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <p className="text-[11px] text-slate-400 mt-1.5">
                Deploy your Google Apps Script project as a Web App (Execute as: Me, Who has access: Anyone) and paste the URL here.
              </p>
            </div>
          </div>
        )}

        {/* OCR Scanning Engine Section (Unlimited & Free Options) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-indigo-50/80 to-purple-50/50 border border-indigo-200/80 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-200/60 pb-3">
            <div>
              <h3 className="font-extrabold text-sm text-indigo-950 flex items-center gap-1.5">
                <ScanLine className="w-4 h-4 text-indigo-600" />
                <span>Packaging OCR Scanning System</span>
              </h3>
              <p className="text-xs text-indigo-800/80">
                Includes built-in unlimited offline OCR + free cloud engines so you never run out of scans.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold self-start sm:self-auto">
              Unlimited Scanning Ready
            </span>
          </div>

          {/* Engine Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setOcrEngine('auto')}
              className={`p-3 rounded-xl border text-left transition ${
                ocrEngine === 'auto'
                  ? 'bg-white border-indigo-600 ring-2 ring-indigo-500/25 shadow-sm'
                  : 'bg-white/70 border-indigo-100 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-extrabold text-xs text-indigo-950 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  Smart Auto
                </span>
                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-bold">
                  Best
                </span>
              </div>
              <p className="text-[10px] text-slate-600 leading-snug">
                Never fails: tries AI Vision, falls back to OCR.space &amp; Built-in Offline OCR automatically.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setOcrEngine('tesseract')}
              className={`p-3 rounded-xl border text-left transition ${
                ocrEngine === 'tesseract'
                  ? 'bg-white border-emerald-600 ring-2 ring-emerald-500/25 shadow-sm'
                  : 'bg-white/70 border-indigo-100 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-extrabold text-xs text-emerald-950 flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-emerald-600" />
                  Built-in Offline
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                  Unlimited
                </span>
              </div>
              <p className="text-[10px] text-slate-600 leading-snug">
                Pre-built Tesseract OCR runs inside your browser. Zero API keys, 0 limits forever.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setOcrEngine('ocrspace')}
              className={`p-3 rounded-xl border text-left transition ${
                ocrEngine === 'ocrspace'
                  ? 'bg-white border-sky-600 ring-2 ring-sky-500/25 shadow-sm'
                  : 'bg-white/70 border-indigo-100 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-extrabold text-xs text-sky-950 flex items-center gap-1">
                  <Cloud className="w-3.5 h-3.5 text-sky-600" />
                  OCR.space
                </span>
                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">
                  25k / mo Free
                </span>
              </div>
              <p className="text-[10px] text-slate-600 leading-snug">
                Free Engine 2 cloud OCR tuned for shiny stickers. Works out of the box!
              </p>
            </button>

            <button
              type="button"
              onClick={() => setOcrEngine('groq')}
              className={`p-3 rounded-xl border text-left transition ${
                ocrEngine === 'groq'
                  ? 'bg-white border-amber-600 ring-2 ring-amber-500/25 shadow-sm'
                  : 'bg-white/70 border-indigo-100 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-extrabold text-xs text-amber-950 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-600" />
                  Groq AI Vision
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                  14.4k / day Free
                </span>
              </div>
              <p className="text-[10px] text-slate-600 leading-snug">
                Llama 4 Vision reads holographic stickers accurately. Free key, no credit card.
              </p>
            </button>
          </div>

          {/* Optional Cloud Vision API Keys */}
          <div className="space-y-3 pt-1">
            {/* Groq Free Vision Key */}
            <div className="bg-white/80 rounded-xl p-3 border border-indigo-100 space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Groq AI Vision Key (Optional - 14,400 Free Scans/Day)</span>
                </label>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200 transition self-start sm:self-auto"
                >
                  <span>Get Free Groq Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="text"
                value={groqApiKey}
                onChange={(e) => setGroqApiKey(e.target.value)}
                placeholder="gsk_... (Optional: ultra-fast free Llama 4 Vision AI)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* OCR.space Free Key */}
            <div className="bg-white/80 rounded-xl p-3 border border-indigo-100 space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-sky-500" />
                  <span>OCR.space API Key (Optional - Built-in Free Mode Works Already)</span>
                </label>
                <a
                  href="https://ocr.space/ocrapi/freekey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-sky-900 bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200 transition self-start sm:self-auto"
                >
                  <span>Get 25k/mo Free Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="text"
                value={ocrSpaceApiKey}
                onChange={(e) => setOcrSpaceApiKey(e.target.value)}
                placeholder="Leave blank to use built-in free key, or paste your personal OCR.space key"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Google Gemini AI Vision Key */}
            <div className="bg-white/80 rounded-xl p-3 border border-indigo-100 space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Google Gemini AI Vision API Key (Optional)</span>
                </label>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-200 transition self-start sm:self-auto"
                >
                  <span>Get Free Gemini Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="text"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="AIzaSy... or AQ... (Auto-falls back if daily quota runs out)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Connection Test & Save Bar */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isChecking}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
              <span>{isChecking ? 'Testing Connection...' : 'Test Connection'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPhoneSyncLink}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition"
            >
              {copiedSyncLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-emerald-600" />}
              <span>{copiedSyncLink ? 'Sync Link Copied!' : 'Copy Phone Sync Link'}</span>
            </button>
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shadow-md shadow-brand-500/20 transition active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>Save Configuration</span>
          </button>
        </div>

        {/* Connection Result Banner */}
        {connectionStatus && (
          <div
            className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-3 ${
              connectionStatus.connected
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {connectionStatus.connected ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            )}
            <div className="flex-1">
              <span className="font-bold block">
                {connectionStatus.connected ? 'Connection Succeeded!' : 'Connection Notice'}
              </span>
              <span className="text-[11px]">
                {connectionStatus.connected
                  ? connectionStatus.message || 'Connected successfully.'
                  : connectionStatus.error || connectionStatus.message}
              </span>
            </div>
          </div>
        )}
      </form>

      {/* Supabase 2-Minute Setup Instructions */}
      <div className="bg-emerald-50/70 rounded-3xl p-5 sm:p-6 border border-emerald-200/80 text-xs text-slate-700 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-emerald-950 flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600" />
            How to Set Up Supabase in 2 Minutes (100% Free Forever)
          </h3>
          <a
            href="https://supabase.com"
            target="_blank"
            rel="noreferrer"
            className="text-[11px] font-bold text-emerald-700 underline flex items-center gap-1"
          >
            supabase.com <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <ol className="list-decimal list-inside space-y-2 text-slate-600 leading-relaxed font-medium">
          <li>
            Go to <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-emerald-700 font-bold underline">supabase.com</a> and sign in with Google or GitHub (Free tier, no credit card required).
          </li>
          <li>
            Click <strong>New Project</strong>, enter a name (e.g. <code className="bg-white px-1.5 py-0.5 rounded border text-slate-800">mobile-cards</code>) and a database password.
          </li>
          <li>
            Once the project loads (about 30 seconds), click <strong>SQL Editor</strong> on the left sidebar.
          </li>
          <li>
            Click <strong>New Query</strong>, copy the contents of the file <code className="bg-white px-1.5 py-0.5 rounded border text-slate-800 font-bold">supabase_schema.sql</code> (located in this project root), paste it into the editor, and click <strong>Run</strong> (▶).
          </li>
          <li>
            Click <strong>Project Settings</strong> (gear icon at the bottom left) &gt; <strong>API</strong>.
          </li>
          <li>
            Copy the <strong>Project URL</strong> and <strong>anon public API key</strong>, paste them in the fields above, and click <strong>Save Configuration</strong>!
          </li>
        </ol>
      </div>

      {/* Reset Demo Data Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-extrabold text-sm text-slate-900">
            Reset Demo Database
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Restores initial sample boxes (BOX001-BOX004), tempered cards, and smartphone models.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDemo}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
        >
          Reset Demo Data
        </button>
      </div>
    </div>
  );
}
