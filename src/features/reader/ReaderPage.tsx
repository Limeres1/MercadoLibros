import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Bookmark as BookmarkIcon,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Moon,
  Plus,
  Settings2,
  Sun,
  Trash2,
  Type,
  WifiOff,
  X,
} from 'lucide-react';

import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/PageLoader';
import { API_ROUTES } from '@/constants/api';
import { READER_FONT_SIZE } from '@/constants/reader';
import { ROUTES } from '@/constants/routes';
import { useBook, useBookContent } from '@/features/catalog/BooksProvider';
import { useLibrary } from '@/features/reader/LibraryProvider';
import { resolveReaderAccess } from '@/features/reader/offlineReading';
import { useReaderSettings } from '@/features/reader/useReaderSettings';
import { useCloseOnBack } from '@/hooks/useCloseOnBack';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useWakeLock } from '@/hooks/useWakeLock';
import { paginateReaderText, readingProgress } from '@/lib/readerPagination';
import { resolveSwipe, SwipePoint } from '@/lib/readerSwipe';
import { ApiError, postApi } from '@/services/api';
import { Book, Bookmark, LibraryItem } from '@/types';

export const ReaderPage: React.FC = () => {
  const { bookId } = useParams();
  const { book, isLoading } = useBook(bookId);
  const { getItem, isLoading: isLibraryLoading } = useLibrary();
  const libraryItem = bookId ? getItem(bookId) : undefined;
  const isOnline = useOnlineStatus();

  if (isLibraryLoading || (isLoading && !book)) return <PageLoader />;

  if (libraryItem && !book && !isOnline) return <NotDownloaded />;

  if (!book || !libraryItem) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Este libro no está en tu biblioteca"
        description="Sólo podés leer completos los libros que compraste."
      />
    );
  }

  return <PurchasedReader key={book.id} book={book} libraryItem={libraryItem} />;
};

const BackToLibrary: React.FC = () => {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(ROUTES.library)} className="text-amber-700 font-semibold touch-target">
      Volver a la biblioteca
    </button>
  );
};

const NotDownloaded: React.FC = () => (
  <EmptyState
    icon={WifiOff}
    title="Este libro no está descargado"
    description="Conectate a internet para leerlo."
    action={<BackToLibrary />}
  />
);

const PurchasedReader: React.FC<{ book: Book; libraryItem: LibraryItem }> = ({ book, libraryItem }) => {
  const { text, isLoading } = useBookContent(book.id);
  const navigate = useNavigate();
  const pageCount = useMemo(() => paginateReaderText(text || '').length, [text]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncAttempt, setSyncAttempt] = useState(0);
  const isOnline = useOnlineStatus();
  const access = resolveReaderAccess(text, libraryItem, pageCount, isOnline);
  const needsSync = access === 'sync';

  useEffect(() => {
    if (isLoading || !needsSync) return;
    let isActive = true;
    setSyncError(null);
    postApi<{ totalPages: number }>(API_ROUTES.readerSync, { bookId: book.id })
      .then(result => {
        if (isActive && result.totalPages !== pageCount) {
          setSyncError('El texto del libro cambió. Volvé a abrirlo desde tu biblioteca.');
        }
      })
      .catch(error => {
        if (isActive)
          setSyncError(
            error instanceof ApiError ? error.message : 'No pudimos sincronizar las páginas. Intentá de nuevo.',
          );
      });
    return () => {
      isActive = false;
    };
  }, [book.id, isLoading, needsSync, pageCount, syncAttempt]);

  if (isLoading) return <PageLoader />;

  if (access === 'notDownloaded') return <NotDownloaded />;

  if (access === 'needsConnection') {
    return (
      <EmptyState
        icon={WifiOff}
        title="Necesitamos conexión para preparar este libro"
        description="Las páginas guardadas no coinciden con el texto. Conectate a internet y volvé a abrirlo."
        action={<BackToLibrary />}
      />
    );
  }

  if (access === 'empty') {
    return (
      <EmptyState
        icon={BookOpen}
        title="No pudimos cargar el texto completo"
        description="Volvé a intentarlo desde tu biblioteca. Si el problema continúa, contactá al vendedor."
        action={<BackToLibrary />}
      />
    );
  }

  if (needsSync) {
    if (!syncError) return <PageLoader />;
    return (
      <EmptyState
        icon={BookOpen}
        title="No pudimos preparar la lectura"
        description={syncError}
        action={
          <div className="flex justify-center gap-4">
            <button
              onClick={() => setSyncAttempt(attempt => attempt + 1)}
              className="text-amber-700 font-semibold touch-target"
            >
              Reintentar
            </button>
            <button onClick={() => navigate(ROUTES.library)} className="text-amber-700 font-semibold touch-target">
              Volver a la biblioteca
            </button>
          </div>
        }
      />
    );
  }

  return <Reader book={book} libraryItem={libraryItem} contentText={text ?? ''} />;
};

const Reader: React.FC<{ book: Book; libraryItem: LibraryItem; contentText: string }> = ({
  book,
  libraryItem,
  contentText,
}) => {
  const navigate = useNavigate();
  const { readerSettings, updateReaderSettings } = useReaderSettings();
  const { updateReadingProgress, addBookmark, deleteBookmark } = useLibrary();
  const closeReader = useCallback(() => navigate(ROUTES.library), [navigate]);

  const [currentPage, setCurrentPage] = useState(1);
  const hasNavigatedRef = useRef(false);
  const contentRef = useRef<HTMLElement>(null);
  const swipeStartRef = useRef<SwipePoint | null>(null);
  useWakeLock();
  const [showSettings, setShowSettings] = useState(false);
  const [showBookmarksList, setShowBookmarksList] = useState(false);
  useCloseOnBack(showSettings || showBookmarksList, () => {
    setShowSettings(false);
    setShowBookmarksList(false);
  });
  const [newBookmarkTitle, setNewBookmarkTitle] = useState('');
  const [newBookmarkNote, setNewBookmarkNote] = useState('');
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);
  const [deletingBookmarkId, setDeletingBookmarkId] = useState<string | null>(null);

  const pagesText = useMemo(() => paginateReaderText(contentText), [contentText]);

  const totalPages = pagesText.length;

  useEffect(() => {
    if (!hasNavigatedRef.current) {
      setCurrentPage(Math.max(1, Math.min(libraryItem.lastReadPage || 1, totalPages)));
    } else {
      setCurrentPage(page => Math.min(page, totalPages));
    }
  }, [libraryItem.lastReadPage, totalPages]);

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [currentPage]);

  const handlePageChange = useCallback(
    (newPage: number) => {
      if (!Number.isInteger(newPage) || newPage < 1 || newPage > totalPages) return;
      hasNavigatedRef.current = true;
      setCurrentPage(newPage);
      updateReadingProgress(book.id, newPage);
    },
    [book.id, totalPages, updateReadingProgress],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        handlePageChange(currentPage + 1);
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        handlePageChange(currentPage - 1);
      } else if (event.key === 'Escape') {
        closeReader();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeReader, currentPage, handlePageChange]);

  const handleTouchStart = (event: React.TouchEvent) => {
    const [touch] = Array.from(event.touches);
    swipeStartRef.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || event.touches.length > 0 || window.getSelection()?.isCollapsed === false) return;
    const [touch] = Array.from(event.changedTouches);
    const direction = resolveSwipe(start, { x: touch.clientX, y: touch.clientY });
    if (direction) handlePageChange(currentPage + (direction === 'next' ? 1 : -1));
  };

  const currentBookmarks: Bookmark[] = libraryItem.bookmarks;

  const handleCreateBookmark = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSavingBookmark) return;
    const title = newBookmarkTitle.trim() || `Página ${currentPage} - ${pagesText[currentPage - 1]?.slice(0, 30)}...`;
    setIsSavingBookmark(true);
    try {
      if (await addBookmark(book.id, currentPage, title, newBookmarkNote.trim())) {
        setNewBookmarkTitle('');
        setNewBookmarkNote('');
        setShowBookmarksList(false);
      }
    } finally {
      setIsSavingBookmark(false);
    }
  };

  const handleDeleteBookmark = async (bookmarkId: string) => {
    if (deletingBookmarkId) return;
    setDeletingBookmarkId(bookmarkId);
    try {
      await deleteBookmark(book.id, bookmarkId);
    } finally {
      setDeletingBookmarkId(null);
    }
  };

  const themeClasses = {
    light: 'bg-white text-slate-800 border-slate-200',
    sepia: 'bg-[#FBF0D9] text-[#4A3B2C] border-[#E8D9BE]',
    dark: 'bg-[#18181B] text-[#E4E4E7] border-[#27272A]',
  }[readerSettings.theme];

  const headerThemeClasses = {
    light: 'bg-slate-50/95 border-b border-slate-200 text-slate-800',
    sepia: 'bg-[#F4E8D0]/95 border-b border-[#E0D2B7] text-[#4A3B2C]',
    dark: 'bg-[#121214]/95 border-b border-[#27272A] text-slate-200',
  }[readerSettings.theme];

  const fontClasses = readerSettings.fontFamily === 'serif' ? 'font-serif' : 'font-sans';

  const lineHeightClasses = {
    normal: 'leading-normal',
    relaxed: 'leading-relaxed',
    loose: 'leading-loose',
  }[readerSettings.lineHeight];

  const progressPercentage = readingProgress(currentPage, totalPages).percent;

  return (
    <div
      data-reader-theme={readerSettings.theme}
      className={`fixed inset-0 z-50 flex flex-col ${themeClasses} transition-colors duration-200`}
    >
      <header
        className={`px-4 sm:px-6 py-3 flex items-center justify-between gap-2 shadow-2xs backdrop-blur-md ${headerThemeClasses} select-none`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={closeReader}
            className="p-1.5 rounded-lg hover:opacity-75 transition-opacity shrink-0 flex items-center justify-center touch-target"
            title="Volver a la Biblioteca"
            aria-label="Volver a la Biblioteca"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h2 className="font-bold text-sm sm:text-base leading-tight sm:max-w-md truncate">{book.title}</h2>
            <p className="text-xs opacity-75 truncate">{book.author}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2 mr-3 px-3 py-1 rounded-full text-xs font-medium border border-current opacity-80">
            <span>
              Pág {currentPage} de {totalPages}
            </span>
            <span>•</span>
            <span>{progressPercentage}%</span>
          </div>

          <button
            onClick={() => {
              setShowBookmarksList(!showBookmarksList);
              setShowSettings(false);
            }}
            className={`p-2 rounded-lg transition-colors relative flex items-center justify-center touch-target ${
              showBookmarksList ? 'bg-amber-500/20 text-amber-700' : 'hover:opacity-80'
            }`}
            title="Marcadores y notas"
            aria-label="Marcadores y notas"
            aria-expanded={showBookmarksList}
          >
            <BookmarkIcon className="w-5 h-5" aria-hidden="true" />
            {currentBookmarks.length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500"></span>
            )}
          </button>

          <button
            onClick={() => {
              setShowSettings(!showSettings);
              setShowBookmarksList(false);
            }}
            className={`p-2 rounded-lg transition-colors flex items-center justify-center touch-target ${
              showSettings ? 'bg-amber-500/20 text-amber-700' : 'hover:opacity-80'
            }`}
            title="Personalizar Lector: Temas y Tamaño de Letra"
            aria-label="Personalizar lector: temas y tamaño de letra"
            aria-expanded={showSettings}
          >
            <Settings2 className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            onClick={closeReader}
            className="p-2 rounded-lg hover:opacity-80 transition-colors ml-1 flex items-center justify-center touch-target"
            title="Cerrar Lector"
            aria-label="Cerrar lector"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {showSettings && (
        <div
          className={`absolute top-16 touch:top-[4.5rem] right-4 sm:right-6 w-80 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto ${themeClasses} rounded-2xl shadow-2xl border p-5 z-50 animate-in fade-in slide-in-from-top-2 duration-150`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 reader-dark:border-slate-800 mb-4">
            <h4 className="font-bold text-sm flex items-center gap-2">
              <Type className="w-4 h-4 text-amber-700" />
              <span>Personalización de Lectura</span>
            </h4>
            <button
              onClick={() => setShowSettings(false)}
              aria-label="Cerrar personalización"
              className="text-slate-400 hover:text-slate-600 reader-dark:hover:text-slate-200 flex items-center justify-center touch-target"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-4">
            <label className="text-xs font-semibold text-slate-500 reader-dark:text-slate-400 uppercase tracking-wider block mb-2">
              Tema visual
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => updateReaderSettings({ theme: 'light' })}
                aria-pressed={readerSettings.theme === 'light'}
                className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  readerSettings.theme === 'light'
                    ? 'border-amber-500 bg-amber-50/50 text-slate-900 ring-2 ring-amber-500/20'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-700" />
                <span>Claro</span>
              </button>

              <button
                onClick={() => updateReaderSettings({ theme: 'sepia' })}
                aria-pressed={readerSettings.theme === 'sepia'}
                className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  readerSettings.theme === 'sepia'
                    ? 'border-amber-600 bg-[#F4E8D0] text-[#4A3B2C] ring-2 ring-amber-600/20'
                    : 'border-[#E0D2B7] bg-[#FBF0D9] text-[#4A3B2C] hover:opacity-90'
                }`}
              >
                <Coffee className="w-4 h-4 text-[#8C6D4A]" />
                <span>Sepia</span>
              </button>

              <button
                onClick={() => updateReaderSettings({ theme: 'dark' })}
                aria-pressed={readerSettings.theme === 'dark'}
                className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  readerSettings.theme === 'dark'
                    ? 'border-amber-500 bg-slate-800 text-white ring-2 ring-amber-500/20'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Moon className="w-4 h-4 text-amber-400" />
                <span>Noche</span>
              </button>
            </div>
          </div>

          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label
                htmlFor="reader-font-size"
                className="text-xs font-semibold text-slate-500 reader-dark:text-slate-400 uppercase tracking-wider"
              >
                Tamaño de letra
              </label>
              <span className="text-xs font-bold text-amber-700">{readerSettings.fontSize}px</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                aria-label="Reducir tamaño de letra"
                disabled={readerSettings.fontSize <= READER_FONT_SIZE.min}
                onClick={() => updateReaderSettings({ fontSize: readerSettings.fontSize - READER_FONT_SIZE.step })}
                className="w-8 h-8 touch-target rounded-lg border border-slate-200 reader-dark:border-slate-700 flex items-center justify-center font-bold text-xs hover:bg-slate-100 reader-dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                A-
              </button>
              <input
                type="range"
                id="reader-font-size"
                min={READER_FONT_SIZE.min}
                max={READER_FONT_SIZE.max}
                step={READER_FONT_SIZE.step}
                aria-valuetext={`${readerSettings.fontSize} píxeles`}
                value={readerSettings.fontSize}
                onChange={event => updateReaderSettings({ fontSize: Number(event.target.value) })}
                className="flex-1 accent-amber-600 cursor-pointer touch:h-11"
              />
              <button
                aria-label="Aumentar tamaño de letra"
                disabled={readerSettings.fontSize >= READER_FONT_SIZE.max}
                onClick={() => updateReaderSettings({ fontSize: readerSettings.fontSize + READER_FONT_SIZE.step })}
                className="w-8 h-8 touch-target rounded-lg border border-slate-200 reader-dark:border-slate-700 flex items-center justify-center font-bold text-base hover:bg-slate-100 reader-dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                A+
              </button>
            </div>
          </div>

          <div className="mb-4">
            <label className="text-xs font-semibold text-slate-500 reader-dark:text-slate-400 uppercase tracking-wider block mb-2">
              Tipografía
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => updateReaderSettings({ fontFamily: 'serif' })}
                className={`p-2 rounded-xl border text-xs font-serif touch-target transition-all ${
                  readerSettings.fontFamily === 'serif'
                    ? 'border-amber-500 bg-amber-50 reader-dark:bg-amber-950/40 text-amber-800 reader-dark:text-amber-200 font-bold'
                    : 'border-slate-200 reader-dark:border-slate-700 hover:bg-slate-50 reader-dark:hover:bg-slate-800'
                }`}
              >
                Serif (Editorial)
              </button>
              <button
                onClick={() => updateReaderSettings({ fontFamily: 'sans' })}
                className={`p-2 rounded-xl border text-xs font-sans touch-target transition-all ${
                  readerSettings.fontFamily === 'sans'
                    ? 'border-amber-500 bg-amber-50 reader-dark:bg-amber-950/40 text-amber-800 reader-dark:text-amber-200 font-bold'
                    : 'border-slate-200 reader-dark:border-slate-700 hover:bg-slate-50 reader-dark:hover:bg-slate-800'
                }`}
              >
                Sans (Moderna)
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500 reader-dark:text-slate-400 uppercase tracking-wider block mb-2">
              Interlineado
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['normal', 'relaxed', 'loose'] as const).map(lh => (
                <button
                  key={lh}
                  onClick={() => updateReaderSettings({ lineHeight: lh })}
                  className={`p-1.5 rounded-lg border text-xs capitalize touch-target transition-all ${
                    readerSettings.lineHeight === lh
                      ? 'border-amber-500 bg-amber-50 reader-dark:bg-amber-950/40 text-amber-800 reader-dark:text-amber-200 font-bold'
                      : 'border-slate-200 reader-dark:border-slate-700'
                  }`}
                >
                  {lh === 'normal' ? 'Normal' : lh === 'relaxed' ? 'Cómodo' : 'Amplio'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showBookmarksList && (
        <div
          className={`absolute top-16 touch:top-[4.5rem] right-4 sm:right-6 w-88 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto ${themeClasses} rounded-2xl shadow-2xl border p-5 z-50 animate-in fade-in slide-in-from-top-2 duration-150`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 reader-dark:border-slate-800 mb-3">
            <h4 className="font-bold text-sm flex items-center gap-2">
              <BookmarkIcon className="w-4 h-4 text-amber-700" />
              <span>Marcadores y Notas</span>
            </h4>
            <button
              onClick={() => setShowBookmarksList(false)}
              aria-label="Cerrar marcadores"
              className="text-slate-400 hover:text-slate-600 reader-dark:hover:text-slate-200 flex items-center justify-center touch-target"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={handleCreateBookmark}
            className="mb-4 bg-slate-50 reader-dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 reader-dark:border-slate-700"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-amber-700">Marcador en Página {currentPage}</span>
            </div>
            <input
              type="text"
              placeholder="Título del marcador (opcional)"
              aria-label="Título del marcador (opcional)"
              disabled={isSavingBookmark}
              value={newBookmarkTitle}
              onChange={event => setNewBookmarkTitle(event.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white reader-dark:bg-slate-800 border border-slate-200 reader-dark:border-slate-700 rounded-lg mb-2 outline-none focus:border-amber-500"
            />
            <textarea
              placeholder="Nota personal de lectura..."
              aria-label="Nota personal de lectura"
              disabled={isSavingBookmark}
              rows={2}
              value={newBookmarkNote}
              onChange={event => setNewBookmarkNote(event.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white reader-dark:bg-slate-800 border border-slate-200 reader-dark:border-slate-700 rounded-lg mb-2 outline-none focus:border-amber-500 resize-none"
            />
            <button
              type="submit"
              disabled={isSavingBookmark}
              className="w-full py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 touch-target transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isSavingBookmark ? 'Guardando…' : 'Guardar Marcador'}</span>
            </button>
          </form>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {currentBookmarks.length === 0 ? (
              <p className="text-xs text-slate-500 reader-dark:text-slate-400 text-center py-4">
                Todavía no tenés marcadores guardados en este libro.
              </p>
            ) : (
              currentBookmarks.map(bm => (
                <div
                  key={bm.id}
                  className="p-2.5 rounded-xl border border-slate-200 reader-dark:border-slate-700 hover:bg-slate-50 reader-dark:hover:bg-slate-800/60 transition-colors flex items-start justify-between gap-2"
                >
                  <button
                    type="button"
                    aria-label={`Ir a página ${bm.page}: ${bm.title}`}
                    onClick={() => {
                      handlePageChange(bm.page);
                      setShowBookmarksList(false);
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer touch-target"
                  >
                    <span className="flex items-center gap-1.5 mb-1">
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 reader-dark:bg-amber-900/60 text-amber-800 reader-dark:text-amber-200 font-bold text-[10px]">
                        Pág {bm.page}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 reader-dark:text-white truncate">
                        {bm.title}
                      </span>
                    </span>
                    {bm.note && (
                      <span className="block text-[11px] text-slate-500 reader-dark:text-slate-400 italic">
                        "{bm.note}"
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => handleDeleteBookmark(bm.id)}
                    disabled={Boolean(deletingBookmarkId)}
                    aria-label={`Eliminar marcador: ${bm.title}`}
                    className="p-1 text-slate-400 hover:text-rose-500 rounded flex items-center justify-center touch-target"
                    title="Eliminar marcador"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <section
        ref={contentRef}
        aria-label="Texto del libro"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          swipeStartRef.current = null;
        }}
        className="flex-1 overflow-y-auto flex p-4 sm:p-8"
      >
        <div className="w-full max-w-2xl m-auto flex flex-col justify-between">
          <div
            style={{ fontSize: `${readerSettings.fontSize}px` }}
            className={`${fontClasses} ${lineHeightClasses} space-y-6 text-left sm:text-justify wrap-anywhere`}
          >
            <div className="text-center opacity-60 text-xs uppercase tracking-widest font-sans pb-4 border-b border-current">
              {book.title} — Página {currentPage} de {totalPages}
            </div>

            <div className="whitespace-pre-line selection:bg-amber-300 selection:text-slate-950">
              {pagesText[currentPage - 1] || 'Fin del contenido disponible.'}
            </div>
          </div>
        </div>
      </section>

      <footer
        className={`px-4 sm:px-8 py-3 flex items-center justify-between border-t shadow-xs select-none ${headerThemeClasses}`}
      >
        <button
          onClick={() => handlePageChange(currentPage - 1)}
          aria-label="Página anterior"
          disabled={currentPage <= 1}
          className="flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-current touch-target disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-80 text-xs font-medium transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Página anterior</span>
        </button>

        <div className="flex-1 max-w-md mx-4 flex items-center gap-3">
          <span className="text-xs opacity-75 font-mono">1</span>
          <input
            type="range"
            aria-label="Página de lectura"
            min="1"
            max={totalPages}
            value={currentPage}
            onChange={event => handlePageChange(Number(event.target.value))}
            className="w-full accent-amber-600 cursor-pointer h-1.5 bg-slate-300 reader-dark:bg-slate-700 rounded-lg touch:h-11 touch:bg-transparent"
          />
          <span className="text-xs opacity-75 font-mono">{totalPages}</span>
          <output aria-label="Progreso de lectura" className="text-xs font-mono">
            {progressPercentage}%
          </output>
        </div>

        <button
          onClick={() => handlePageChange(currentPage + 1)}
          aria-label="Página siguiente"
          disabled={currentPage >= totalPages}
          className="flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-current touch-target disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-80 text-xs font-medium transition-all"
        >
          <span className="hidden sm:inline">Página siguiente</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
