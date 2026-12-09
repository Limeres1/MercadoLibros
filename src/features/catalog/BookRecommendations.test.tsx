import { MemoryRouter } from 'react-router';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_BOOKS, INITIAL_USERS } from '@/data/initialData';
import { BookRecommendations } from '@/features/catalog/BookRecommendations';
import { ApiError } from '@/services/api';

const fake = vi.hoisted(() => ({
  currentUser: null as unknown,
  postApi: vi.fn(),
  requireLogin: vi.fn(),
}));

vi.mock('@/features/auth/SessionProvider', () => ({ useSession: () => ({ currentUser: fake.currentUser }) }));
vi.mock('@/features/auth/useRequireLogin', () => ({ useRequireLogin: () => fake.requireLogin }));
vi.mock('@/features/catalog/BooksProvider', () => ({
  useBooksByIds: (ids: string[]) => ({
    books: INITIAL_BOOKS.filter(book => ids.includes(book.id)),
    isLoading: false,
  }),
}));
vi.mock('@/services/api', async () => {
  const actual = await vi.importActual<typeof import('@/services/api')>('@/services/api');
  return { ...actual, postApi: fake.postApi };
});

const EXAMPLE = 'Poesía latinoamericana';

const renderPanel = () =>
  render(
    <MemoryRouter>
      <BookRecommendations />
    </MemoryRouter>,
  );

const setOnline = (isOnline: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => {
    window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  });
};

describe('BookRecommendations', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offline: disables the request, explains why and recovers when the connection returns', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Qué te gustaría leer'), { target: { value: 'misterio' } });
    setOnline(false);
    const send = screen.getByRole('button', { name: 'Recomendarme' });
    expect(send).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('El asistente necesita conexión a internet.');
    expect(screen.queryByRole('button', { name: EXAMPLE })).toBeNull();
    await act(async () => fireEvent.submit(send.closest('form')!));
    expect(fake.postApi).not.toHaveBeenCalled();

    setOnline(true);
    expect(send).toBeEnabled();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: EXAMPLE })).toBeInTheDocument();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    fake.currentUser = INITIAL_USERS[2];
    fake.requireLogin.mockReturnValue(INITIAL_USERS[2]);
  });

  it('collapses the assistant on mobile and labels it as AI', () => {
    renderPanel();
    const toggle = screen.getByRole('button', { name: /qué querés leer/i });
    const body = document.getElementById('book-recommendations-body');
    expect(toggle).toHaveTextContent(/IA/);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(body).toHaveClass('max-sm:hidden');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(body).not.toHaveClass('max-sm:hidden');
  });

  it('asks a visitor to log in instead of calling the AI', async () => {
    fake.currentUser = null;
    fake.requireLogin.mockReturnValue(null);
    renderPanel();
    fireEvent.change(screen.getByLabelText('Qué te gustaría leer'), { target: { value: 'misterio' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /ingresá para pedir/i })));
    expect(fake.requireLogin).toHaveBeenCalled();
    expect(fake.postApi).not.toHaveBeenCalled();
  });

  it('shows the recommended books with the reason and a link to each book', async () => {
    fake.postApi.mockResolvedValue({
      recommendations: [{ bookId: 'book_1', reason: 'Una saga familiar inolvidable' }],
    });
    renderPanel();
    fireEvent.change(screen.getByLabelText('Qué te gustaría leer'), { target: { value: 'una saga familiar' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Recomendarme' })));
    expect(screen.getByText('Una saga familiar inolvidable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /cien años de soledad/i })).toHaveAttribute('href', '/libro/book_1');
  });

  it('CA-2: shows the error message and keeps the catalog usable', async () => {
    fake.postApi.mockRejectedValue(new ApiError('El asistente no está disponible en este momento.'));
    renderPanel();
    fireEvent.change(screen.getByLabelText('Qué te gustaría leer'), { target: { value: 'misterio' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Recomendarme' })));
    expect(screen.getByRole('alert')).toHaveTextContent('El asistente no está disponible en este momento.');
    expect(screen.getByRole('alert')).toHaveTextContent('podés seguir explorando el catálogo');
  });

  it('tells the reader when nothing fits', async () => {
    fake.postApi.mockResolvedValue({ recommendations: [] });
    renderPanel();
    fireEvent.change(screen.getByLabelText('Qué te gustaría leer'), { target: { value: 'algo imposible' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Recomendarme' })));
    expect(screen.getByText(/no encontramos libros que encajen/i)).toBeInTheDocument();
  });
});
