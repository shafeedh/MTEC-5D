import React from 'react';
import { Package } from 'lucide-react';

export default function BoxBadge({ boxNumber, size = 'md', className = '' }) {
  const isLarge = size === 'lg';
  const isSmall = size === 'sm';

  return (
    <div
      className={`inline-flex items-center gap-1.5 font-bold tracking-wide rounded-xl shadow-sm border ${
        isLarge
          ? 'px-3.5 py-1.5 text-base bg-emerald-600 text-white border-emerald-500 shadow-emerald-200'
          : isSmall
          ? 'px-2 py-0.5 text-xs bg-emerald-50 text-emerald-800 border-emerald-300'
          : 'px-2.5 py-1 text-sm bg-emerald-600 text-white border-emerald-500'
      } ${className}`}
    >
      <Package className={isLarge ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      <span>{boxNumber || 'BOX---'}</span>
    </div>
  );
}
