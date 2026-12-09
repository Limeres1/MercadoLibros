import { MemoryRouter, Route, Routes } from 'react-router';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_BOOKS, INITIAL_LIBRARY } from '@/data/initialData';
import { ReaderPage } from '@/features/reader/ReaderPage';
import { Book, LibraryItem } from '@/types';

const FILLER = 'texto '.repeat(75).trim();
const twoPerPage = (text: string) =>
  text
    .split('\n\n')
    .map(paragraph => `${paragraph} ${FILLER}`)
    .join('\n\n');

const state = vi.hoisted(() => ({
  book: undefined as Book | undefined,
  item: undefined as LibraryItem | undefined,
  bookLoading: false,
  libraryLoading: false,
  contentLoading: false,
  text: 'Texto completo comprado.' as string | null,
  updateProgress: vi.fn(),
  addBookmark: vi.fn(),
  deleteBookmark: vi.fn(),
  loadContent: vi.fn(),
  syncPages: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  postApi: (...args: unknown[]) => state.syncPages(...args),
  ApiError: class extends Error {},
}));

vi.mock('@/features/catalog/BooksProvider', () => ({
  useBook: () => ({ book: state.book, isLoading: state.bookLoading }),
  useBookContent: () => {
    state.loadContent();
    return { text: state.text, isLoading: state.contentLoading };
  },
}));

vi.mock('@/features/reader/LibraryProvider', () => ({
  useLibrary: () => ({
    getItem: (bookId: string) => (state.item?.bookId === bookId ? state.item : undefined),
    isLoading: state.libraryLoading,
    updateReadingProgress: state.updateProgress,
    addBookmark: state.addBookmark,
    deleteBookmark: state.deleteBookmark,
  }),
}));

const readerRoute = () => (
  <MemoryRouter initialEntries={['/leer/purchased-book']}>
    <Routes>
      <Route path="/leer/:bookId" element={<ReaderPage />} />
    </Routes>
  </MemoryRouter>
);

const renderReader = () => render(readerRoute());

beforeEach(() => {
  state.book = { ...INITIAL_BOOKS[0], id: 'purchased-book' };
  state.item = { ...INITIAL_LIBRARY[0], bookId: 'purchased-book', bookmarks: [], totalPages: 1, lastReadPage: 1 };
  state.bookLoading = false;
  state.libraryLoading = false;
  state.contentLoading = false;
  state.text = 'Texto completo comprado.';
  state.updateProgress.mockClear();
  state.syncPages.mockReset().mockResolvedValue({ totalPages: 1 });
  state.addBookmark.mockReset().mockResolvedValue(true);
  state.deleteBookmark.mockReset().mockResolvedValue(true);
  state.loadContent.mockClear();
});

describe('bookmark interactions', () => {
  it('keeps the draft after failure and clears it only after a successful retry', async () => {
    state.addBookmark.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    renderReader();
    fireEvent.click(screen.getByTitle('Marcadores y notas'));
    const title = screen.getByRole('textbox', { name: 'Título del marcador (opcional)' });
    const note = screen.getByRole('textbox', { name: 'Nota personal de lectura' });
    fireEvent.change(title, { target: { value: 'Mi escena' } });
    fireEvent.change(note, { target: { value: 'Recordar este pasaje' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Marcador' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar Marcador' })).toBeEnabled());
    expect(title).toHaveValue('Mi escena');
    expect(note).toHaveValue('Recordar este pasaje');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Marcador' }));
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    expect(state.addBookmark).toHaveBeenLastCalledWith('purchased-book', 1, 'Mi escena', 'Recordar este pasaje');
    fireEvent.click(screen.getByTitle('Marcadores y notas'));
    expect(screen.getByRole('textbox', { name: 'Título del marcador (opcional)' })).toHaveValue('');
  });

  it('prevents repeated submission while the save is pending', async () => {
    let resolveSave!: (saved: boolean) => void;
    state.addBookmark.mockReturnValue(
      new Promise<boolean>(resolve => {
        resolveSave = resolve;
      }),
    );
    renderReader();
    fireEvent.click(screen.getByTitle('Marcadores y notas'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Marcador' }));
    const pending = screen.getByRole('button', { name: 'Guardando…' });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    expect(state.addBookmark).toHaveBeenCalledTimes(1);
    await act(async () => resolveSave(true));
  });

  it('opens a bookmark page and requests deletion of only that bookmark', async () => {
    state.text = twoPerPage('Uno.\n\nDos.\n\nTres.');
    state.item = { ...state.item!, totalPages: 2 };
    state.item = {
      ...state.item!,
      bookmarks: [{ id: 'scene', page: 2, title: 'Escena', createdAt: '2026-10-31T00:00:00Z' }],
    };
    renderReader();
    fireEvent.click(screen.getByTitle('Marcadores y notas'));
    fireEvent.click(screen.getByRole('button', { name: 'Ir a página 2: Escena' }));
    expect(screen.getByRole('slider', { name: 'Página de lectura' })).toHaveValue('2');
    fireEvent.click(screen.getByTitle('Marcadores y notas'));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar marcador: Escena' }));
    await waitFor(() => expect(state.deleteBookmark).toHaveBeenCalledWith('purchased-book', 'scene'));
  });
});

describe('full text and page navigation', () => {
  it('turns pages on a horizontal swipe through the same path as the buttons', () => {
    state.item = { ...state.item!, lastReadPage: 1, totalPages: 3 };
    state.text = twoPerPage('Uno.\n\nDos.\n\nTres.\n\nCuatro.\n\nCinco.');
    renderReader();
    const content = screen.getByRole('region', { name: 'Texto del libro' });
    const slider = screen.getByRole('slider', { name: 'Página de lectura' });
    const point = (clientX: number, clientY: number) => ({ clientX, clientY });
    const drag = (from: ReturnType<typeof point>, to: ReturnType<typeof point>) => {
      fireEvent.touchStart(content, { touches: [from] });
      fireEvent.touchEnd(content, { touches: [], changedTouches: [to] });
    };

    drag(point(300, 300), point(100, 320));
    expect(slider).toHaveValue('2');
    expect(state.updateProgress).toHaveBeenLastCalledWith('purchased-book', 2);

    drag(point(200, 500), point(180, 100));
    expect(slider).toHaveValue('2');

    fireEvent.touchStart(content, { touches: [point(300, 300)] });
    fireEvent.touchStart(content, { touches: [point(300, 300), point(200, 200)] });
    fireEvent.touchEnd(content, { touches: [], changedTouches: [point(100, 300)] });
    expect(slider).toHaveValue('2');

    const selection = vi.spyOn(window, 'getSelection').mockReturnValue({ isCollapsed: false } as Selection);
    drag(point(300, 300), point(100, 300));
    expect(slider).toHaveValue('2');
    selection.mockRestore();

    drag(point(100, 300), point(300, 300));
    expect(slider).toHaveValue('1');
    expect(state.updateProgress).toHaveBeenCalledTimes(2);
  });

  it('keeps the chosen page when an older Firestore position arrives, then restores the saved page on reopen', () => {
    state.item = { ...state.item!, lastReadPage: 1, totalPages: 3 };
    state.text = twoPerPage('Uno.\n\nDos.\n\nTres.\n\nCuatro.\n\nCinco.');
    const view = renderReader();
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(screen.getByRole('slider', { name: 'Página de lectura' })).toHaveValue('3');
    state.item = { ...state.item!, lastReadPage: 2 };
    view.rerender(readerRoute());
    expect(screen.getByRole('slider', { name: 'Página de lectura' })).toHaveValue('3');
    state.item = { ...state.item!, lastReadPage: 3 };
    view.unmount();
    renderReader();
    expect(screen.getByRole('slider', { name: 'Página de lectura' })).toHaveValue('3');
  });

  it.each(['Claro', 'Sepia', 'Noche'])(
    'selects and restores the %s theme without changing the reading position',
    name => {
      const view = renderReader();
      fireEvent.click(screen.getByTitle('Personalizar Lector: Temas y Tamaño de Letra'));
      fireEvent.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
      expect(state.updateProgress).not.toHaveBeenCalled();
      view.unmount();
      renderReader();
      fireEvent.click(screen.getByTitle('Personalizar Lector: Temas y Tamaño de Letra'));
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    },
  );

  it('changes the rendered font size with buttons and slider, and restores it after reopening', () => {
    const view = renderReader();
    fireEvent.click(screen.getByTitle('Personalizar Lector: Temas y Tamaño de Letra'));
    const smaller = screen.getByRole('button', { name: 'Reducir tamaño de letra' });
    const larger = screen.getByRole('button', { name: 'Aumentar tamaño de letra' });
    const slider = screen.getByRole('slider', { name: 'Tamaño de letra' });
    const textContainer = screen.getByText('Texto completo comprado.').parentElement;
    expect(textContainer).toHaveStyle({ fontSize: '18px' });
    fireEvent.click(larger);
    expect(textContainer).toHaveStyle({ fontSize: '20px' });
    fireEvent.click(smaller);
    expect(textContainer).toHaveStyle({ fontSize: '18px' });
    fireEvent.change(slider, { target: { value: '14' } });
    expect(smaller).toBeDisabled();
    expect(textContainer).toHaveStyle({ fontSize: '14px' });
    fireEvent.change(slider, { target: { value: '26' } });
    expect(larger).toBeDisabled();
    expect(textContainer).toHaveStyle({ fontSize: '26px' });
    expect(screen.getByRole('slider', { name: 'Página de lectura' })).toHaveValue('1');
    expect(state.updateProgress).not.toHaveBeenCalled();
    view.unmount();
    renderReader();
    expect(screen.getByText('Texto completo comprado.').parentElement).toHaveStyle({ fontSize: '26px' });
    fireEvent.click(screen.getByTitle('Personalizar Lector: Temas y Tamaño de Letra'));
    expect(screen.getByRole('slider', { name: 'Tamaño de letra' })).toHaveValue('26');
  });

  it('waits for full text without showing the free sample or saving a page', () => {
    state.contentLoading = true;
    state.text = null;
    renderReader();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Página siguiente' })).not.toBeInTheDocument();
    expect(screen.queryByText(state.book!.sampleText)).not.toBeInTheDocument();
    expect(state.updateProgress).not.toHaveBeenCalled();
  });

  it.each([null, '', ' \n '])('shows an unavailable state for missing or empty full text (%s)', text => {
    state.text = text;
    renderReader();
    expect(screen.getByText('No pudimos cargar el texto completo')).toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByText(state.book!.sampleText)).not.toBeInTheDocument();
    expect(state.updateProgress).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Volver a la biblioteca' }));
    expect(screen.queryByText('No pudimos cargar el texto completo')).not.toBeInTheDocument();
  });

  it('navigates all paragraphs with buttons and slider, respecting the first and last page', () => {
    state.text = twoPerPage('Párrafo uno.\n\nPárrafo dos.\n\nPárrafo tres.\n\nPárrafo cuatro.\n\nÚltimo párrafo.');
    state.item = { ...state.item!, totalPages: 3 };
    renderReader();
    const previous = screen.getByRole('button', { name: 'Página anterior' });
    const next = screen.getByRole('button', { name: 'Página siguiente' });
    const slider = screen.getByRole('slider', { name: 'Página de lectura' });
    expect(previous).toBeDisabled();
    expect(slider).toHaveValue('1');
    expect(screen.getByText(/Párrafo uno/)).toHaveTextContent('Párrafo dos.');
    const main = screen.getByRole('region', { name: 'Texto del libro' });
    main.scrollTop = 200;
    fireEvent.click(next);
    expect(main.scrollTop).toBe(0);
    expect(screen.getByText(/Párrafo tres/)).toHaveTextContent('Párrafo cuatro.');
    expect(screen.getByLabelText('Progreso de lectura')).toHaveTextContent('67%');
    expect(state.updateProgress).toHaveBeenLastCalledWith('purchased-book', 2);
    fireEvent.change(slider, { target: { value: '3' } });
    expect(screen.getByText(/Último párrafo\./)).toBeInTheDocument();
    expect(screen.getByLabelText('Progreso de lectura')).toHaveTextContent('100%');
    expect(next).toBeDisabled();
    fireEvent.click(previous);
    expect(slider).toHaveValue('2');
  });

  it('supports keyboard navigation without turning pages while editing a bookmark', () => {
    state.text = twoPerPage('Primero.\n\nSegundo.\n\nTercero.');
    state.item = { ...state.item!, totalPages: 2 };
    renderReader();
    const slider = screen.getByRole('slider', { name: 'Página de lectura' });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(slider).toHaveValue('2');
    fireEvent.keyDown(window, { key: 'PageUp' });
    expect(slider).toHaveValue('1');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(slider).toHaveValue('1');
    state.updateProgress.mockClear();
    fireEvent.click(screen.getByTitle('Marcadores y notas'));
    fireEvent.keyDown(screen.getByPlaceholderText('Título del marcador (opcional)'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByPlaceholderText('Nota personal de lectura...'), { key: 'PageDown' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowRight', ctrlKey: true });
    expect(slider).toHaveValue('1');
    expect(state.updateProgress).not.toHaveBeenCalled();
  });

  it('prepares an old library entry on the server before allowing progress writes', async () => {
    state.item = { ...state.item!, totalPages: 200, lastReadPage: 100 };
    const view = renderReader();
    expect(screen.getByRole('status')).toBeInTheDocument();
    await waitFor(() => expect(state.syncPages).toHaveBeenCalledWith('/api/reader/sync', { bookId: 'purchased-book' }));
    expect(state.updateProgress).not.toHaveBeenCalled();
    state.item = { ...state.item!, totalPages: 1, lastReadPage: 1 };
    view.rerender(readerRoute());
    expect(screen.getByRole('slider')).toHaveValue('1');
  });

  it('shows a preparation error and lets the reader retry without writing invalid progress', async () => {
    state.item = { ...state.item!, totalPages: 200 };
    state.syncPages.mockRejectedValueOnce(new Error('offline'));
    renderReader();
    await waitFor(() => expect(screen.getByText('No pudimos preparar la lectura')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(state.syncPages).toHaveBeenCalledTimes(2));
    expect(state.updateProgress).not.toHaveBeenCalled();
  });
});

describe('reader purchase access', () => {
  it('waits for the library instead of denying access before the purchase arrives', () => {
    state.item = undefined;
    state.libraryLoading = true;
    const view = renderReader();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Este libro no está en tu biblioteca')).not.toBeInTheDocument();
    expect(state.loadContent).not.toHaveBeenCalled();

    state.libraryLoading = false;
    state.item = { ...INITIAL_LIBRARY[0], bookId: 'purchased-book', bookmarks: [], totalPages: 1, lastReadPage: 1 };
    view.rerender(
      <MemoryRouter initialEntries={['/leer/purchased-book']}>
        <Routes>
          <Route path="/leer/:bookId" element={<ReaderPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Texto completo comprado.')).toBeInTheDocument();
  });

  it('waits for book metadata before opening the reader', () => {
    state.book = undefined;
    state.bookLoading = true;
    renderReader();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(state.loadContent).not.toHaveBeenCalled();
  });

  it('does not request full text for an unpurchased book opened by URL', () => {
    state.item = undefined;
    renderReader();
    expect(screen.getByText('Este libro no está en tu biblioteca')).toBeInTheDocument();
    expect(state.loadContent).not.toHaveBeenCalled();
  });

  it('does not grant access using a different purchased book', () => {
    state.item = { ...INITIAL_LIBRARY[0], bookId: 'another-book' };
    renderReader();
    expect(screen.getByText('Este libro no está en tu biblioteca')).toBeInTheDocument();
    expect(state.loadContent).not.toHaveBeenCalled();
  });

  it.each(['published', 'withdrawn'] as const)('opens a purchased %s book', status => {
    state.book = { ...state.book!, status };
    renderReader();
    expect(screen.getByText('Texto completo comprado.')).toBeInTheDocument();
  });
});
