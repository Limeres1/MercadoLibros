import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  Heart,
  Library,
  LogIn,
  LogOut,
  PackageCheck,
  ScanBarcode,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  User,
} from 'lucide-react';

import { InstallAppButton } from '@/components/layout/InstallAppButton';
import { ROUTES, SEARCH_PARAM } from '@/constants/routes';
import { useAuthModal } from '@/features/auth/AuthModalProvider';
import { useSession } from '@/features/auth/SessionProvider';
import { useFavorites } from '@/features/catalog/favorites/FavoritesProvider';
import { useReports } from '@/features/catalog/reports/ReportsProvider';
import { useCart } from '@/features/shop/CartProvider';

const BarcodeScannerModal = lazy(() =>
  import('@/features/catalog/BarcodeScannerModal').then(module => ({ default: module.BarcodeScannerModal })),
);

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `px-2.5 py-2 rounded-lg transition-colors flex items-center gap-1.5 relative whitespace-nowrap ${
    isActive ? 'text-amber-700 bg-amber-50 font-semibold' : 'hover:text-slate-900 hover:bg-slate-100'
  }`;

const NAV_LABEL_CLASS = 'sr-only min-[1360px]:not-sr-only';

const menuItemClass =
  'w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 touch-target';

export const Navbar: React.FC = () => {
  const { displayUser: currentUser, displayRole: currentRole, isAuthLoading, logoutUser } = useSession();
  const { openAuth } = useAuthModal();
  const { favorites } = useFavorites();
  const { reports } = useReports();
  const { cartCount, openCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const searchQuery = searchParams.get(SEARCH_PARAM) ?? '';
  const pendingReportsCount = reports.filter(report => report.status === 'pending').length;
  const isSellerOrAdmin = currentRole === 'seller' || currentRole === 'admin';
  const navLabelClass = isSellerOrAdmin ? NAV_LABEL_CLASS : currentUser ? 'sr-only xl:not-sr-only' : undefined;

  useEffect(() => {
    if (!isUserMenuOpen) return;
    const handleClick = (event: MouseEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) setIsUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isUserMenuOpen]);

  const handleSearch = (value: string) => {
    const isOnCatalog = location.pathname === ROUTES.home;
    const params = new URLSearchParams(isOnCatalog ? searchParams : undefined);
    if (value) params.set(SEARCH_PARAM, value);
    else params.delete(SEARCH_PARAM);
    navigate({ pathname: ROUTES.home, search: params.toString() }, { replace: isOnCatalog });
  };

  const goTo = (path: string) => {
    setIsUserMenuOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 md:h-16 gap-2 sm:gap-3">
          <Link to={ROUTES.home} className="flex items-center gap-2.5 group shrink-0 touch-target">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-600 to-amber-700 flex items-center justify-center text-white shadow-md shadow-amber-600/20 group-hover:scale-105 transition-transform">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900 group-hover:text-amber-700 transition-colors">
                Mercado <span className="text-amber-700">Libros</span>
              </span>
              <p className="text-[10px] text-slate-500 tracking-wider uppercase font-semibold hidden sm:block lg:hidden 2xl:block">
                Ecosistema Digital de Lectura
              </p>
            </div>
          </Link>

          <div className="flex-1 min-w-[13rem] max-w-lg hidden md:block">
            <div className="relative flex items-center">
              <Search className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                aria-label="Buscar libros"
                placeholder="Título, autor o ISBN"
                value={searchQuery}
                onChange={event => handleSearch(event.target.value)}
                className="w-full pl-10 pr-24 py-2 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-full text-sm text-slate-800 transition-all outline-none"
              />
              <button
                onClick={() => setIsScannerOpen(true)}
                className="group absolute inset-y-0 right-0 flex items-center justify-center pl-2 pr-1.5 touch-target"
                aria-label="Escanear código de barras o ISBN"
              >
                <span className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 group-hover:text-amber-700 bg-white group-hover:bg-amber-50 border border-slate-200 group-hover:border-amber-200 rounded-full transition-all shadow-2xs">
                  <ScanBarcode className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                  ISBN
                </span>
              </button>
            </div>
          </div>

          <nav
            className="hidden lg:flex items-center gap-0.5 shrink-0 text-sm font-medium text-slate-700"
            aria-label="Principal"
          >
            <NavLink to={ROUTES.home} end className={navLinkClass} title="Catálogo">
              <BookMarked className="w-4 h-4" aria-hidden="true" />
              <span className={navLabelClass}>Catálogo</span>
            </NavLink>

            {currentUser && (
              <>
                <NavLink to={ROUTES.library} className={navLinkClass} title="Mi biblioteca">
                  <Library className="w-4 h-4" aria-hidden="true" />
                  <span className={navLabelClass}>Biblioteca</span>
                </NavLink>
                <NavLink to={ROUTES.orders} className={navLinkClass} title="Mis pedidos">
                  <PackageCheck className="w-4 h-4" aria-hidden="true" />
                  <span className={navLabelClass}>Pedidos</span>
                </NavLink>
              </>
            )}

            {isSellerOrAdmin && (
              <NavLink to={ROUTES.seller} className={navLinkClass} title="Panel de vendedor">
                <Store className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span className={navLabelClass}>Vender</span>
              </NavLink>
            )}

            {currentRole === 'admin' && (
              <NavLink to={ROUTES.admin} className={navLinkClass} title="Administración">
                <ShieldCheck className="w-4 h-4 text-red-600" aria-hidden="true" />
                <span className={navLabelClass}>Admin</span>
                {pendingReportsCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-red-500 absolute top-1.5 right-1">
                    <span className="sr-only">Denuncias pendientes</span>
                  </span>
                )}
              </NavLink>
            )}
          </nav>

          <div className="flex items-center sm:gap-2 shrink-0">
            <NavLink
              to={ROUTES.favorites}
              className={({ isActive }) =>
                `p-2 rounded-lg relative flex items-center justify-center touch-target transition-colors ${
                  isActive ? 'text-rose-600 bg-rose-50' : 'text-slate-600 hover:text-rose-600 hover:bg-slate-100'
                }`
              }
              aria-label="Mis libros favoritos"
            >
              <Heart
                className={`w-5 h-5 ${favorites.length > 0 ? 'fill-rose-500 text-rose-500' : ''}`}
                aria-hidden="true"
              />
              {favorites.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {favorites.length}
                </span>
              )}
            </NavLink>

            <button
              onClick={openCart}
              className="p-2 text-slate-600 hover:text-amber-600 hover:bg-slate-100 rounded-lg relative flex items-center justify-center touch-target transition-colors"
              aria-label={`Carrito de compras (${cartCount})`}
            >
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-amber-700 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            {currentUser ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(open => !open)}
                  aria-expanded={isUserMenuOpen}
                  aria-haspopup="menu"
                  aria-label={`Menú de ${currentUser.displayName}`}
                  className="flex items-center gap-1.5 sm:gap-2 p-1 pl-1.5 sm:pl-2 hover:bg-slate-100 rounded-full border border-slate-200 touch-target transition-colors"
                >
                  <img
                    src={
                      currentUser.photoURL ||
                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80'
                    }
                    alt=""
                    width={100}
                    height={100}
                    decoding="async"
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-amber-500/30"
                  />
                  <span className="text-xs font-semibold text-slate-800 max-w-[96px] truncate hidden sm:max-lg:inline min-[1360px]:inline">
                    {currentUser.displayName.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 mr-1" aria-hidden="true" />
                </button>

                {isUserMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-slate-200/80 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-sm font-bold text-slate-900 truncate">{currentUser.displayName}</p>
                      <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 uppercase tracking-wider">
                        Rol:{' '}
                        {currentUser.role === 'admin'
                          ? 'Administrador'
                          : currentUser.role === 'seller'
                            ? 'Vendedor'
                            : 'Comprador'}
                      </span>
                    </div>

                    <div className="py-1">
                      <button role="menuitem" onClick={() => goTo(ROUTES.profile)} className={menuItemClass}>
                        <User className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        <div>
                          <p className="font-medium">Mi perfil</p>
                          <p className="text-[11px] text-slate-500">Datos y mis 4 libros favoritos</p>
                        </div>
                      </button>
                      <button role="menuitem" onClick={() => goTo(ROUTES.library)} className={menuItemClass}>
                        <Library className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        <span>Mi Biblioteca de lectura</span>
                      </button>
                      <button role="menuitem" onClick={() => goTo(ROUTES.orders)} className={menuItemClass}>
                        <PackageCheck className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        <span>Historial de pedidos</span>
                      </button>
                      {isSellerOrAdmin && (
                        <button role="menuitem" onClick={() => goTo(ROUTES.seller)} className={menuItemClass}>
                          <Store className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                          <span>Panel de Vendedor</span>
                        </button>
                      )}
                      {currentRole === 'admin' && (
                        <button role="menuitem" onClick={() => goTo(ROUTES.admin)} className={menuItemClass}>
                          <ShieldCheck className="w-4 h-4 text-red-600" aria-hidden="true" />
                          <span>Panel de Moderación Admin</span>
                        </button>
                      )}
                      <InstallAppButton
                        role="menuitem"
                        onInstall={() => setIsUserMenuOpen(false)}
                        className={`${menuItemClass} [&>svg]:text-slate-400`}
                      />
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        role="menuitem"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          logoutUser();
                          navigate(ROUTES.home);
                        }}
                        className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 touch-target"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Cerrar sesión</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : isAuthLoading ? (
              <span className="h-9 w-9 sm:w-24" aria-hidden="true" />
            ) : (
              <button
                onClick={() => openAuth('login')}
                aria-label="Ingresar"
                className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-3.5 sm:py-1.5 touch-target bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Ingresar</span>
              </button>
            )}
          </div>
        </div>

        <div className="pb-2 md:hidden">
          <div className="relative flex items-center">
            <Search className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              aria-label="Buscar libros"
              placeholder="Buscar título, autor o ISBN..."
              value={searchQuery}
              onChange={event => handleSearch(event.target.value)}
              className="w-full pl-9 pr-20 py-2.5 bg-slate-100 focus:bg-white border border-slate-200 rounded-full text-sm text-slate-800 outline-none"
            />
            <button
              onClick={() => setIsScannerOpen(true)}
              className="absolute inset-y-0 right-0 flex items-center justify-center pl-2 pr-1.5 touch-target"
              aria-label="Escanear código de barras o ISBN"
            >
              <span className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-full shadow-2xs">
                <ScanBarcode className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                ISBN
              </span>
            </button>
          </div>
        </div>
      </div>

      {isScannerOpen && (
        <Suspense fallback={null}>
          <BarcodeScannerModal onClose={() => setIsScannerOpen(false)} />
        </Suspense>
      )}
    </header>
  );
};
