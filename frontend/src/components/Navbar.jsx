import React from 'react';
import { Link } from 'react-router-dom';
import { Layers, Settings, Sparkles } from 'lucide-react';
import { getBackendConfig } from '../services/api';

export default function Navbar({ backendConnected }) {
  const activeType = getBackendConfig().backendType;
  const statusTitle = backendConnected
    ? activeType === 'supabase'
      ? 'Supabase Cloud Connected'
      : 'Google Sheets Connected'
    : 'Local Sandbox Mode';
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 md:hidden flex items-center justify-between">
      <Link to="/search" className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-brand-600 to-sky-400 flex items-center justify-center text-white shadow-md shadow-brand-500/25">
          <Layers className="w-4 h-4" />
        </div>
        <div>
          <span className="font-extrabold text-sm text-slate-900 tracking-tight">
            Mobile Card Manager
          </span>
        </div>
      </Link>

      <div className="flex items-center gap-2">
        <span
          className={`inline-block w-2.5 h-2.5 rounded-full ${
            backendConnected ? 'bg-emerald-500 animate-pulse' : 'bg-sky-400'
          }`}
          title={statusTitle}
        ></span>
        <Link
          to="/settings"
          className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition"
          title="Settings"
        >
          <Settings className="w-5 h-5" />
        </Link>
      </div>
    </header>
  );
}
