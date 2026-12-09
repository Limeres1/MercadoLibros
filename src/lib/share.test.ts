import { afterEach, describe, expect, it, vi } from 'vitest';

import { shareLink } from '@/lib/share';

const DATA = { title: 'Ficciones', text: 'Ficciones, de Borges', url: 'https://example.com/libro/book_1' };

const stub = (share: unknown, writeText: unknown) => {
  vi.stubGlobal('navigator', { share, clipboard: writeText ? { writeText } : undefined });
};

const rejection = (name: string) => Object.assign(new Error(name), { name });

describe('shareLink', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the native share sheet when it is available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    stub(share, writeText);
    expect(await shareLink(DATA)).toBe('shared');
    expect(share).toHaveBeenCalledWith(DATA);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('treats a dismissed share sheet as cancelled and does not copy anything', async () => {
    const writeText = vi.fn();
    stub(vi.fn().mockRejectedValue(rejection('AbortError')), writeText);
    expect(await shareLink(DATA)).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link when sharing fails for another reason', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub(vi.fn().mockRejectedValue(rejection('NotAllowedError')), writeText);
    expect(await shareLink(DATA)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(DATA.url);
  });

  it('copies the link when there is no native share', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub(undefined, writeText);
    expect(await shareLink(DATA)).toBe('copied');
  });

  it('fails when the clipboard rejects', async () => {
    stub(undefined, vi.fn().mockRejectedValue(rejection('NotAllowedError')));
    expect(await shareLink(DATA)).toBe('failed');
  });

  it('fails when neither share nor clipboard exist', async () => {
    stub(undefined, undefined);
    expect(await shareLink(DATA)).toBe('failed');
  });
});
