import { LibraryItem } from '@/types';

export type ReaderAccess = 'ready' | 'sync' | 'empty' | 'notDownloaded' | 'needsConnection';

type ReadingPosition = Pick<LibraryItem, 'lastReadPage' | 'totalPages'>;

export const hasConsistentPages = (item: ReadingPosition, pageCount: number) =>
  item.totalPages === pageCount &&
  Number.isInteger(item.lastReadPage) &&
  item.lastReadPage >= 0 &&
  item.lastReadPage <= pageCount;

export const resolveReaderAccess = (
  text: string | null,
  item: ReadingPosition,
  pageCount: number,
  isOnline: boolean,
): ReaderAccess => {
  if (!text?.trim()) return isOnline ? 'empty' : 'notDownloaded';
  if (pageCount > 0 && !hasConsistentPages(item, pageCount)) return isOnline ? 'sync' : 'needsConnection';
  return 'ready';
};
