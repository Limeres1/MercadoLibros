import React, { useEffect, useRef, useState } from 'react';
import { deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';

import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/features/auth/SessionProvider';
import { useRequireLogin } from '@/features/auth/useRequireLogin';
import { createSafeContext } from '@/lib/createSafeContext';
import { getErrorMessage } from '@/lib/errors';
import { firestoreRefs } from '@/services/firestore';
import { FavoriteEntry } from '@/types';

interface FavoritesContextValue {
  favorites: string[];
  isLoading: boolean;
  isFromCache: boolean;
  isFavorite: (bookId: string) => boolean;
  toggleFavorite: (bookId: string) => void;
}

const [Provider, useFavorites] = createSafeContext<FavoritesContextValue>('useFavorites');
export { useFavorites };

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useSession();
  const requireLogin = useRequireLogin();
  const { showToast } = useToast();
  const showToastRef = useRef(showToast);
  const [entries, setEntries] = useState<FavoriteEntry[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFromCache, setIsFromCache] = useState(false);
  const userId = currentUser?.id;

  useEffect(() => {
    showToastRef.current = showToast;
  });

  useEffect(() => {
    setEntries([]);
    setLoadedUserId(userId ?? null);
    setIsLoading(Boolean(userId));
    if (!userId) return;
    return onSnapshot(
      firestoreRefs.favorites(userId),
      { includeMetadataChanges: true },
      snapshot => {
        setEntries(snapshot.docs.map(favoriteDoc => favoriteDoc.data()));
        setIsFromCache(snapshot.metadata.fromCache);
        setIsLoading(false);
      },
      error => {
        showToastRef.current(getErrorMessage(error), 'error');
        setIsLoading(false);
      },
    );
  }, [userId]);

  const favorites = loadedUserId === userId ? entries.map(entry => entry.bookId) : [];
  const isFavorite = (bookId: string) => favorites.includes(bookId);

  const toggleFavorite = (bookId: string) => {
    const user = requireLogin('Inicia sesión para guardar libros en tus favoritos.');
    if (!user) return;
    const favoriteRef = doc(firestoreRefs.favorites(user.id), bookId);
    const exists = favorites.includes(bookId);
    const showcase = currentUser?.favoriteBookIds ?? [];
    const writes = exists
      ? [
          deleteDoc(favoriteRef),
          ...(showcase.includes(bookId)
            ? [updateDoc(firestoreRefs.user(user.id), { favoriteBookIds: showcase.filter(id => id !== bookId) })]
            : []),
        ]
      : [setDoc(favoriteRef, { bookId, createdAt: new Date().toISOString() })];
    const message = exists ? 'Libro removido de favoritos.' : '¡Libro agregado a tus favoritos!';
    showToastRef.current(
      navigator.onLine ? message : `${message} Se va a sincronizar cuando vuelva la conexión.`,
      exists ? 'info' : 'success',
    );
    void Promise.all(writes).catch(error => showToastRef.current(getErrorMessage(error), 'error'));
  };

  return <Provider value={{ favorites, isLoading, isFromCache, isFavorite, toggleFavorite }}>{children}</Provider>;
};
