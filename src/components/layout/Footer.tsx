import React from 'react';
import { BookOpen } from 'lucide-react';

import { InstallAppButton } from '@/components/layout/InstallAppButton';

export const Footer: React.FC = () => (
  <footer className="bg-white border-t border-slate-200/80 py-10 mt-16 text-slate-600 text-xs">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-amber-700 flex items-center justify-center text-white">
          <BookOpen className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <p className="font-bold text-slate-900 text-sm">Mercado Libros</p>
          <p className="text-[11px] text-slate-500">Comprá, vendé y leé libros digitales en un solo lugar</p>
        </div>
      </div>
      <InstallAppButton className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100" />
      <p className="text-slate-500 text-[11px] text-center">
        Proyecto académico · Plataformas de Desarrollo · © {new Date().getFullYear()}
      </p>
    </div>
  </footer>
);
