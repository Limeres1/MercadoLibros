import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useWakeLock } from '@/hooks/useWakeLock';

const stubWakeLock = (request: () => Promise<unknown>) =>
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });

describe('useWakeLock', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('does nothing where the API is missing', () => {
    expect(() => renderHook(() => useWakeLock()).unmount()).not.toThrow();
  });

  it('asks for the screen lock, asks again when the tab is visible and releases it on unmount', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    stubWakeLock(request);
    const view = renderHook(() => useWakeLock());
    await act(async () => undefined);
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(request).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when the browser rejects the request', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    stubWakeLock(vi.fn().mockRejectedValue(new DOMException('denied', 'NotAllowedError')));
    const view = renderHook(() => useWakeLock());
    await act(async () => undefined);
    view.unmount();
    expect(logError).not.toHaveBeenCalled();
    logError.mockRestore();
  });
});
