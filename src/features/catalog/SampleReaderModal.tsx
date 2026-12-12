import React from 'react';
import { Heart, Share2, ShoppingBag, Sparkles, X } from 'lucide-react';

import { ManualShareLink } from '@/components/ui/ManualShareLink';
import { Modal } from '@/components/ui/Modal';
import { paths } from '@/constants/routes';
import { isOutOfStock } from '@/features/catalog/catalogFilters';
import { useFavorites } from '@/features/catalog/favorites/FavoritesProvider';
import { useCart } from '@/features/shop/CartProvider';
import { useShareLink } from '@/hooks/useShareLink';
import { formatPrice } from '@/lib/format';
import { Book } from '@/types';

interface SampleReaderModalProps {
  book: Book;
  onClose: () => void;
}

export const SampleReaderModal: React.FC<SampleReaderModalProps> = ({ book, onClose }) => {
  const { addToCart } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { share, manualLink } = useShareLink();

  const sample = book.sampleText?.trim();
  const canBuy = book.status === 'published' && !isOutOfStock(book);
  const isFav = isFavorite(book.id);

  const handleShare = () =>
    share({
      title: book.title,
      text: `${book.title}, de ${book.author}`,
      url: window.location.origin + paths.book(book.id),
    });

  return (
    <Modal
      onClose={onClose}
      labelledBy="sample-title"
      className="max-w-2xl bg-[#FDFBF7] text-[#2C2416] rounded-2xl border-amber-900/10"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap shrink-0 px-4 sm:px-6 py-4 border-b border-amber-900/10 bg-[#FAF6EE]">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <img
            src={book.coverUrl}
            alt={book.title}
            width={160}
            height={240}
            loading="lazy"
            decoding="async"
            className="w-10 h-14 object-cover rounded shadow-xs border border-amber-900/20"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200/60 text-amber-900 uppercase tracking-wider">
                Muestra Gratuita
              </span>
              <span className="text-xs text-slate-500 font-mono">ISBN: {book.isbn}</span>
            </div>
            <h3 id="sample-title" className="font-bold text-slate-900 text-base leading-tight font-serif">
              {book.title}
            </h3>
            <p className="text-xs text-slate-600">Por {book.author}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => toggleFavorite(book.id)}
            className={`p-2 rounded-lg flex items-center justify-center touch-target transition-colors ${
              isFav ? 'text-rose-600 bg-rose-50' : 'text-slate-500 hover:text-rose-600 hover:bg-slate-100'
            }`}
            aria-label="Guardar en favoritos"
          >
            <Heart className={`w-5 h-5 ${isFav ? 'fill-rose-500' : ''}`} />
          </button>
          <button
            onClick={handleShare}
            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg flex items-center justify-center touch-target transition-colors"
            aria-label="Compartir"
          >
            <Share2 className="w-5 h-5" />
          </button>
          <button
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg flex items-center justify-center touch-target transition-colors ml-1"
            aria-label="Cerrar muestra"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <ManualShareLink url={manualLink} className="basis-full" />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 sm:p-10 font-serif leading-relaxed text-base sm:text-lg text-slate-800 space-y-5 selection:bg-amber-200">
        <div className="text-center pb-4 border-b border-amber-900/10">
          <span className="text-xs font-sans uppercase tracking-widest text-amber-800 font-bold block mb-1">
            Fragmento de Cortesía
          </span>
          <h2 className="text-2xl font-bold text-slate-900">{book.title}</h2>
          <p className="text-sm text-slate-600 font-sans mt-0.5">{book.author}</p>
        </div>

        <section
          aria-label="Texto de la muestra"
          className="prose max-w-none text-slate-800 whitespace-pre-line leading-loose text-left sm:text-justify wrap-anywhere"
        >
          {sample || 'Fragmento no disponible en este momento.'}
        </section>

        {sample && (
          <div className="my-8 p-6 rounded-xl bg-amber-50/70 border border-amber-200/80 text-center font-sans">
            <Sparkles className="w-6 h-6 text-amber-700 mx-auto mb-2" />
            <h4 className="font-bold text-slate-900 text-sm mb-1">Fin del fragmento de muestra</h4>
            <p className="text-xs text-slate-600 max-w-md mx-auto mb-4">
              ¿Querés seguir leyendo la obra completa? Comprá tu ejemplar digital o físico ahora.
            </p>
            <button
              disabled={!canBuy}
              onClick={() => {
                if (!canBuy) return;
                addToCart(book);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-sm font-bold touch-target shadow-md shadow-amber-600/20 transition-all enabled:hover:scale-102 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{canBuy ? `Comprar por ${formatPrice(book.price)}` : 'No disponible para comprar'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="shrink-0 px-6 py-3 border-t border-amber-900/10 bg-[#FAF6EE] flex items-center justify-between text-xs text-slate-500 font-sans">
        <span>
          Género: {book.genre} • {book.language}
        </span>
        <button onClick={onClose} className="hover:underline font-medium text-slate-700 touch-target">
          Cerrar muestra
        </button>
      </div>
    </Modal>
  );
};
