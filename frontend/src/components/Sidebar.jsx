import React from 'react';
import { NavLink } from 'react-router-dom';
import { Search, LayoutDashboard, Layers, Package, Smartphone, Settings, Sparkles } from 'lucide-react';
import { getBackendConfig } from '../services/api';

export default function Sidebar({ backendConnected }) {
  const activeType = getBackendConfig().backendType;
  const statusLabel = backendConnected
    ? activeType === 'supabase'
      ? 'Supabase Cloud Live'
      : 'Google Sheets Live'
    : 'Local Sandbox Mode';
  const navItems = [
    { to: '/search', label: 'Search Cards', icon: Search, badge: 'Quick' },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/cards', label: 'Card Management', icon: Layers },
    { to: '/boxes', label: 'Box Management', icon: Package },
    { to: '/models', label: 'Mobile Models', icon: Smartphone },
    { to: '/settings', label: 'Settings & API', icon: Settings },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200/80 min-h-screen p-4 flex-shrink-0">
      {/* App Logo */}
      <div className="flex items-center gap-3 px-3 py-3 mb-6">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-600 to-sky-400 flex items-center justify-center text-white shadow-lg shadow-brand-500/25">
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-extrabold text-base text-slate-900 tracking-tight leading-tight">
            Mobile Card
          </h1>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
            Manager
          </span>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-brand-50 text-brand-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Status Footer */}
      <div className="pt-4 border-t border-slate-100 px-3">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                backendConnected ? 'bg-emerald-500 animate-pulse' : 'bg-sky-400'
              }`}
            ></span>
            {statusLabel}
          </span>
          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono font-bold">
            v1.0
          </span>
        </div>
      </div>
    </aside>
  );
}
