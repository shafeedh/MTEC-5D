import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onClose();
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isError = toast.type === 'error';
  const isSuccess = toast.type === 'success';

  return (
    <div className="fixed top-4 right-4 z-[70] max-w-sm w-full mx-auto px-4 transition-all duration-300 transform translate-y-0">
      <div
        className={`flex items-start gap-3 p-4 rounded-xl shadow-lg border backdrop-blur-md ${
          isError
            ? 'bg-rose-50/95 border-rose-200 text-rose-900'
            : isSuccess
            ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900'
            : 'bg-slate-900/90 border-slate-700 text-white'
        }`}
      >
        {isError && <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />}
        {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />}
        {!isError && !isSuccess && <Info className="w-5 h-5 text-sky-400 flex-shrink-0 mt-0.5" />}

        <div className="flex-1 text-sm font-medium leading-snug">
          {toast.message}
        </div>

        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-black/5 text-slate-400 hover:text-slate-700"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
