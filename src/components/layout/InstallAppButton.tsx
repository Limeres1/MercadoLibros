import React from 'react';
import { Download } from 'lucide-react';

import { useInstallPrompt } from '@/hooks/useInstallPrompt';

interface InstallAppButtonProps {
  className: string;
  role?: 'menuitem';
  onInstall?: () => void;
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({ className, role, onInstall }) => {
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      role={role}
      onClick={() => {
        onInstall?.();
        void install();
      }}
      className={`touch-target ${className}`}
    >
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Instalar app</span>
    </button>
  );
};
