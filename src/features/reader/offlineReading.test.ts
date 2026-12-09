import { describe, expect, it } from 'vitest';

import { hasConsistentPages, resolveReaderAccess } from '@/features/reader/offlineReading';

const item = { lastReadPage: 2, totalPages: 3 };

describe('reader access with and without connection', () => {
  it('opens a saved book whose library entry matches the text, online or offline', () => {
    expect(resolveReaderAccess('texto', item, 3, true)).toBe('ready');
    expect(resolveReaderAccess('texto', item, 3, false)).toBe('ready');
  });

  it('reports a missing text as not downloaded only when offline', () => {
    expect(resolveReaderAccess(null, item, 0, false)).toBe('notDownloaded');
    expect(resolveReaderAccess('  ', item, 0, false)).toBe('notDownloaded');
    expect(resolveReaderAccess(null, item, 0, true)).toBe('empty');
  });

  it('syncs mismatched pages online and asks for connection offline', () => {
    expect(resolveReaderAccess('texto', item, 5, true)).toBe('sync');
    expect(resolveReaderAccess('texto', item, 5, false)).toBe('needsConnection');
  });

  it('treats an out-of-range or fractional reading position as inconsistent', () => {
    expect(hasConsistentPages({ lastReadPage: 0, totalPages: 3 }, 3)).toBe(true);
    expect(hasConsistentPages({ lastReadPage: 4, totalPages: 3 }, 3)).toBe(false);
    expect(hasConsistentPages({ lastReadPage: -1, totalPages: 3 }, 3)).toBe(false);
    expect(hasConsistentPages({ lastReadPage: 1.5, totalPages: 3 }, 3)).toBe(false);
  });
});
