import { useState } from 'react';

import { useToast } from '@/components/ui/Toast';
import { shareLink, ShareLinkData } from '@/lib/share';

export const useShareLink = () => {
  const { showToast } = useToast();
  const [manualLink, setManualLink] = useState<string | null>(null);

  const share = async (data: ShareLinkData) => {
    setManualLink(null);
    const outcome = await shareLink(data);
    if (outcome === 'shared') showToast('Link compartido.', 'success');
    if (outcome === 'copied') showToast('Link copiado al portapapeles.', 'success');
    if (outcome === 'failed') setManualLink(data.url);
  };

  return { share, manualLink };
};
