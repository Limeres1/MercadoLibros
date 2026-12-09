import { useEffect, useState } from 'react';
import { getDocFromCache, getDocFromServer } from 'firebase/firestore';

import { useToast } from '@/components/ui/Toast';
import { API_ROUTES } from '@/constants/api';
import { hasConsistentPages } from '@/features/reader/offlineReading';
import { paginateReaderText } from '@/lib/readerPagination';
import { postApi } from '@/services/api';
import { firestoreRefs } from '@/services/firestore';
import { LibraryItem } from '@/types';

const isSavedOnDevice = (bookId: string) =>
  getDocFromCache(firestoreRefs.bookContent(bookId)).then(
    snapshot => Boolean(snapshot.data()?.text.trim()),
    () => false,
  );

export function useOfflineBooks(items: LibraryItem[]) {
  const { showToast } = useToast();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const idsKey = items.map(item => item.bookId).join('|');

  useEffect(() => {
    let isActive = true;
    const bookIds = idsKey ? idsKey.split('|') : [];
    Promise.all(bookIds.map(isSavedOnDevice)).then(flags => {
      if (isActive) setSavedIds(new Set(bookIds.filter((_bookId, index) => flags[index])));
    });
    return () => {
      isActive = false;
    };
  }, [idsKey]);

  const downloadBook = async (item: LibraryItem) => {
    if (downloadingId) return;
    if (!navigator.onLine) {
      showToast('Conectate a internet para descargar este libro.', 'info');
      return;
    }
    setDownloadingId(item.bookId);
    try {
      const snapshot = await getDocFromServer(firestoreRefs.bookContent(item.bookId));
      const text = snapshot.data()?.text ?? '';
      if (!text.trim()) throw new Error('empty');
      if (!hasConsistentPages(item, paginateReaderText(text).length)) {
        await postApi(API_ROUTES.readerSync, { bookId: item.bookId });
      }
      setSavedIds(previous => new Set(previous).add(item.bookId));
      showToast('Libro descargado. Ya podés leerlo sin conexión.', 'success');
    } catch {
      showToast('No pudimos descargar el libro. Revisá tu conexión e intentá de nuevo.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return { savedIds, downloadingId, downloadBook };
}
