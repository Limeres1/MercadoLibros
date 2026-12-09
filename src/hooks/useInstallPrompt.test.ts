import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useInstallPrompt } from '@/hooks/useInstallPrompt';

const setStandalone = (isStandalone: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: isStandalone }) as MediaQueryList);

const offerInstall = (outcome: 'accepted' | 'dismissed' = 'accepted') => {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
};

describe('useInstallPrompt', () => {
  afterEach(() => {
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    vi.unstubAllGlobals();
  });

  it('no ofrece instalar si el navegador no lo propone', () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.canInstall).toBe(false);
  });

  it('guarda el evento, evita el banner del navegador y lanza el diálogo una sola vez', async () => {
    setStandalone(false);
    const { result } = renderHook(() => useInstallPrompt());
    const { event, prompt } = offerInstall('dismissed');

    expect(event.defaultPrevented).toBe(true);
    expect(result.current.canInstall).toBe(true);

    await act(() => result.current.install());
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(result.current.canInstall).toBe(false);

    await act(() => result.current.install());
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('vuelve a ofrecer instalar si el navegador lo propone de nuevo', async () => {
    setStandalone(false);
    const { result } = renderHook(() => useInstallPrompt());
    offerInstall('dismissed');
    await act(() => result.current.install());

    offerInstall();
    expect(result.current.canInstall).toBe(true);
  });

  it('deja de ofrecer instalar cuando la app ya se instaló', () => {
    setStandalone(false);
    const { result } = renderHook(() => useInstallPrompt());
    offerInstall();

    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(result.current.canInstall).toBe(false);
  });

  it('no ofrece instalar cuando se abre como app', () => {
    setStandalone(true);
    const { result } = renderHook(() => useInstallPrompt());
    offerInstall();
    expect(result.current.canInstall).toBe(false);
  });
});
