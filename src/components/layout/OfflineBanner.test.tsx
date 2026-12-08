import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OfflineBanner } from '@/components/layout/OfflineBanner';

const setOnline = (isOnline: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => {
    window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  });
};

describe('OfflineBanner', () => {
  afterEach(() => vi.restoreAllMocks());

  it('aparece solo mientras no hay conexión', () => {
    render(<OfflineBanner />);
    expect(screen.queryByRole('status')).toBeNull();

    setOnline(false);
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión');

    setOnline(true);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
