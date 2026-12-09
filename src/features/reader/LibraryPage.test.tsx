import { MemoryRouter } from 'react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { INITIAL_LIBRARY } from '@/data/initialData';
import { LibraryPage } from '@/features/reader/LibraryPage';

const fake = vi.hoisted(() => ({ page: 2, savedIds: new Set<string>(), downloadBook: vi.fn() }));
vi.mock('@/features/auth/SessionProvider', () => ({ useSession: () => ({ currentUser: { id: 'owner' } }) }));
vi.mock('@/features/catalog/BooksProvider', () => ({ useBooksByIds: () => ({ books: [] }) }));
vi.mock('@/features/reader/LibraryProvider', () => ({
  useLibrary: () => ({ items: [{ ...INITIAL_LIBRARY[0], lastReadPage: fake.page, totalPages: 3 }] }),
}));
vi.mock('@/features/reader/useOfflineBooks', () => ({
  useOfflineBooks: () => ({ savedIds: fake.savedIds, downloadingId: null, downloadBook: fake.downloadBook }),
}));

describe('library reading progress', () => {
  it('shows 67% on page two and 100% on the last page of a three-page book', () => {
    fake.page = 2;
    const view = render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/67%/)).toHaveTextContent('Pág. 2 de 3');
    fake.page = 3;
    view.rerender(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/100%/)).toHaveTextContent('Pág. 3 de 3');
  });
});

describe('offline availability', () => {
  it('offers the download until the text is on the device, then shows the label', () => {
    fake.savedIds = new Set();
    const view = render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Descargar para leer sin conexión' }));
    expect(fake.downloadBook).toHaveBeenCalledWith(expect.objectContaining({ bookId: INITIAL_LIBRARY[0].bookId }));
    fake.savedIds = new Set([INITIAL_LIBRARY[0].bookId]);
    view.rerender(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Disponible sin conexión')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Descargar para leer sin conexión' })).not.toBeInTheDocument();
  });
});
