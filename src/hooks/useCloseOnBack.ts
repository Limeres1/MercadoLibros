import { useEffect, useRef } from 'react';

import { createId } from '@/lib/ids';

const OVERLAY_STATE_KEY = 'overlay';

const currentOverlay = () => window.history.state?.[OVERLAY_STATE_KEY];

export const useCloseOnBack = (isOpen: boolean, onClose: () => void) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const overlayIdRef = useRef('');
  const isActiveRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    overlayIdRef.current ||= createId();
    const overlayId = overlayIdRef.current;
    isActiveRef.current = true;
    if (currentOverlay() !== overlayId)
      window.history.pushState({ ...window.history.state, [OVERLAY_STATE_KEY]: overlayId }, '');

    const handlePopState = () => {
      if (currentOverlay() !== overlayId) onCloseRef.current();
    };
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      isActiveRef.current = false;
      window.setTimeout(() => {
        if (isActiveRef.current) return;
        overlayIdRef.current = '';
        if (currentOverlay() === overlayId) window.history.back();
      });
    };
  }, [isOpen]);
};
