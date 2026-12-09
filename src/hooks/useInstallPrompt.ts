import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const STANDALONE_QUERY = '(display-mode: standalone)';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

const setDeferredPrompt = (next: BeforeInstallPromptEvent | null) => {
  deferredPrompt = next;
  listeners.forEach(notify => notify());
};

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  setDeferredPrompt(event as BeforeInstallPromptEvent);
});
window.addEventListener('appinstalled', () => setDeferredPrompt(null));

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

const canInstallNow = () => deferredPrompt !== null && !window.matchMedia(STANDALONE_QUERY).matches;

const install = async () => {
  const promptEvent = deferredPrompt;
  if (!promptEvent) return;
  setDeferredPrompt(null);
  await promptEvent.prompt();
  await promptEvent.userChoice;
};

export const useInstallPrompt = () => ({
  canInstall: useSyncExternalStore(subscribe, canInstallNow, () => false),
  install,
});
