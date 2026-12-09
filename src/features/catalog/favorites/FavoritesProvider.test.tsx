import React from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FavoritesProvider, useFavorites } from '@/features/catalog/favorites/FavoritesProvider';

const fake = vi.hoisted(() => ({
  user: { id: 'buyer-1', favoriteBookIds: ['book-1', 'book-2'] },
  listener: (() => undefined) as (snapshot: unknown) => void,
  deleteDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ showToast: fake.showToast }) }));
vi.mock('@/features/auth/SessionProvider', () => ({ useSession: () => ({ currentUser: fake.user }) }));
vi.mock('@/features/auth/useRequireLogin', () => ({ useRequireLogin: () => () => fake.user }));
vi.mock('@/services/firestore', () => ({
  firestoreRefs: { favorites: () => 'favorites', user: (uid: string) => ({ user: uid }) },
}));
vi.mock('firebase/firestore', () => ({
  doc: (_ref: unknown, id: string) => ({ id }),
  onSnapshot: (_ref: unknown, _options: unknown, listener: (snapshot: unknown) => void) => {
    fake.listener = listener;
    return () => undefined;
  },
  deleteDoc: fake.deleteDoc,
  setDoc: fake.setDoc,
  updateDoc: fake.updateDoc,
}));

let favorites: ReturnType<typeof useFavorites>;
const Probe: React.FC = () => {
  favorites = useFavorites();
  return null;
};

const renderFavorites = () =>
  render(
    <FavoritesProvider>
      <Probe />
    </FavoritesProvider>,
  );

const emit = (bookIds: string[], fromCache = false) =>
  act(() =>
    fake.listener({
      docs: bookIds.map(bookId => ({ data: () => ({ bookId, createdAt: 'x' }) })),
      metadata: { fromCache },
    }),
  );

describe('FavoritesProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fake.deleteDoc.mockResolvedValue(undefined);
    fake.setDoc.mockResolvedValue(undefined);
    fake.updateDoc.mockResolvedValue(undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('removes the book from the profile showcase when it stops being a favorite', async () => {
    renderFavorites();
    emit(['book-1']);
    await act(async () => favorites.toggleFavorite('book-1'));
    expect(fake.deleteDoc).toHaveBeenCalled();
    expect(fake.updateDoc).toHaveBeenCalledWith({ user: 'buyer-1' }, { favoriteBookIds: ['book-2'] });
  });

  it('distingue la lista sin cargar de la lista guardada en el dispositivo', () => {
    renderFavorites();
    expect(favorites.isLoading).toBe(true);

    emit([], true);
    expect(favorites.isLoading).toBe(false);
    expect(favorites.isFromCache).toBe(true);

    emit(['book-1']);
    expect(favorites.isFromCache).toBe(false);
    expect(favorites.favorites).toEqual(['book-1']);
  });

  it('sin conexión confirma el cambio al instante aunque la escritura quede en cola', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fake.setDoc.mockReturnValue(new Promise(() => undefined));
    fake.deleteDoc.mockReturnValue(new Promise(() => undefined));
    renderFavorites();
    emit(['book-1'], true);

    await act(async () => favorites.toggleFavorite('book-3'));
    expect(fake.setDoc).toHaveBeenCalled();
    expect(fake.showToast).toHaveBeenLastCalledWith(expect.stringContaining('sincronizar'), 'success');

    await act(async () => favorites.toggleFavorite('book-1'));
    expect(fake.updateDoc).toHaveBeenCalledWith({ user: 'buyer-1' }, { favoriteBookIds: ['book-2'] });
    expect(fake.showToast).toHaveBeenLastCalledWith(expect.stringContaining('sincronizar'), 'info');
  });
});
