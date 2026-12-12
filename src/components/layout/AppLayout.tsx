import React, { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';

import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PageLoader } from '@/components/ui/PageLoader';
import { useAuthModal } from '@/features/auth/AuthModalProvider';
import { useCart } from '@/features/shop/CartProvider';
import { lazyPage } from '@/lib/lazyPage';

const AuthModal = lazyPage(() => import('@/features/auth/AuthModal'), 'AuthModal');
const CartCheckoutModal = lazyPage(() => import('@/features/shop/CartCheckoutModal'), 'CartCheckoutModal');

export const AppLayout: React.FC = () => {
  const { pathname } = useLocation();
  const { isAuthOpen } = useAuthModal();
  const { isCartOpen } = useCart();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8F9FA]">
      <OfflineBanner />
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      {isAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal />
        </Suspense>
      )}
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartCheckoutModal />
        </Suspense>
      )}
    </div>
  );
};
