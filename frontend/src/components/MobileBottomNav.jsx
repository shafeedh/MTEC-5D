import React from 'react';
import { NavLink } from 'react-router-dom';
import { Search, LayoutDashboard, Layers, Package, Smartphone } from 'lucide-react';

export default function MobileBottomNav() {
  const items = [
    { to: '/search', label: 'Search', icon: Search },
    { to: '/cards', label: 'Cards', icon: Layers },
    { to: '/boxes', label: 'Boxes', icon: Package },
    { to: '/models', label: 'Models', icon: Smartphone },
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
      <div className="grid grid-cols-5 items-center justify-around">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition duration-150 active:scale-90 ${
                  isActive
                    ? 'text-brand-600 font-bold'
                    : 'text-slate-400 hover:text-slate-600 font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`p-1 rounded-xl transition ${
                      isActive ? 'bg-brand-50 text-brand-600 shadow-sm' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] tracking-tight mt-0.5">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
