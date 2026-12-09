import React from 'react';

export const ManualShareLink: React.FC<{ url: string | null; className?: string }> = ({ url, className = '' }) =>
  url ? (
    <p role="alert" className={`rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800 ${className}`}>
      No pudimos compartir ni copiar el link. Copialo a mano:{' '}
      <span className="select-all break-all font-mono">{url}</span>
    </p>
  ) : null;
