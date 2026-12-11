import React from 'react';
import { useNavigate } from 'react-router';
import { Heart, ShoppingBag, Trash2, WifiOff } from 'lucide-react';

import { paths, ROUTES } from '@/constants/routes';
import { useBooksByIds } from '@/features/catalog/BooksProvider';
import { useFavorites } from '@/features/catalog/favorites/FavoritesProvider';
import { useCart } from '@/features/shop/CartProvider';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { formatPrice } from '@/lib/format';

export const FavoritesPage: React.FC = () => {
  const { favorites, isLoading, isFromCache, toggleFavorite } = useFavorites();
  const { books: favoriteBooks, isLoading: areBooksLoading } = useBooksByIds(favorites);
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();

  const missingCount = favorites.length - favoriteBooks.length;
  const isPending = isLoading || (areBooksLoading && missingCount > 0);
  const isListUnknown = !isOnline && (favorites.length === 0 ? isFromCache : missingCount > 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-rose-100 text-rose-600">
              <Heart className="w-5 h-5 fill-rose-500" />
            </span>
            <h1 className="text-2xl font-black text-slate-900">Mi Lista de Favoritos</h1>
          </div>
          <p className="text-xs text-slate-500">
            Libros que guardaste para consultar, comparar o comprar más adelante.
          </p>
        </div>

        <span className="text-xs font-semibold px-3 py-1.5 bg-slate-100 text-slate-700 rounded-full">
          {favoriteBooks.length} {favoriteBooks.length === 1 ? 'libro guardado' : 'libros guardados'}
        </span>
      </div>

      {!isPending && isListUnknown && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <p>
            {favorites.length === 0
              ? 'Sin conexión no podemos confirmar tu lista: en este dispositivo no hay favoritos guardados. Conectate a internet para verla completa.'
              : `${missingCount === 1 ? 'Hay 1 libro' : `Hay ${missingCount} libros`} de tu lista que no se guardaron en este dispositivo. Los vas a ver cuando vuelva la conexión.`}
          </p>
        </div>
      )}

      {favoriteBooks.length > 0 ? null : isPending ? (
        <p role="status" className="py-16 text-center text-sm text-slate-500">
          Cargando tus favoritos…
        </p>
      ) : isListUnknown ? null : (
        <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-200 p-8 space-y-3">
          <Heart className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">No tenés libros en favoritos</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Explorá el catálogo y tocá el ícono de corazón en cualquier libro para agregarlo a esta lista.
          </p>
          <button
            onClick={() => navigate(ROUTES.home)}
            className="touch-target px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-bold transition-colors"
          >
            Explorar Catálogo
          </button>
        </div>
      )}

      {favoriteBooks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {favoriteBooks.map(book => (
            <div
              key={book.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-lg transition-all flex flex-col justify-between overflow-hidden"
            >
              <div className="relative aspect-3/4 bg-slate-100 cursor-pointer overflow-hidden group">
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  width={300}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  onClick={() => navigate(paths.book(book.id))}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />

                <button
                  onClick={() => toggleFavorite(book.id)}
                  className="touch-target absolute top-3 right-3 flex items-center justify-center p-2 bg-white/90 hover:bg-white text-rose-500 rounded-full shadow-md backdrop-blur-xs transition-colors"
                  title="Eliminar de favoritos"
                  aria-label={`Eliminar ${book.title} de favoritos`}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div onClick={() => navigate(paths.book(book.id))} className="cursor-pointer space-y-1">
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                    {book.genre}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 line-clamp-1 hover:text-amber-700 transition-colors">
                    {book.title}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-1">{book.author}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-black text-base text-slate-900">{formatPrice(book.price)}</span>
                  <button
                    onClick={() => addToCart(book)}
                    className="touch-target px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 shadow-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Comprar</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
