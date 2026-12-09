import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { API_ROUTES } from '@/constants/api';
import { DEFAULT_PAYMENT_OPTION, OFFLINE_PAYMENT_MESSAGE } from '@/constants/payments';
import { useCheckout } from '@/features/shop/useCheckout';

const fake = vi.hoisted(() => ({ postApi: vi.fn(), navigate: vi.fn(), closeCart: vi.fn() }));

vi.mock('react-router', () => ({ useNavigate: () => fake.navigate }));
vi.mock('@/features/auth/useRequireLogin', () => ({ useRequireLogin: () => () => ({ id: 'buyer' }) }));
vi.mock('@/features/shop/CartProvider', () => ({
  useCart: () => ({ cart: [{ quantity: 1 }], closeCart: fake.closeCart, findStockProblem: () => null }),
}));
vi.mock('@/services/api', () => ({
  postApi: fake.postApi,
  ApiError: class extends Error {},
  API_ERRORS: { unknown: 'Error' },
}));

const pay = async () => {
  const view = renderHook(() => useCheckout());
  await act(() => view.result.current.startCheckout('', DEFAULT_PAYMENT_OPTION, null));
  return view.result.current;
};

describe('useCheckout', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    fake.postApi.mockReset();
  });

  it('does not call the checkout API without connection', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const checkout = await pay();
    expect(fake.postApi).not.toHaveBeenCalled();
    expect(checkout.error).toBe(OFFLINE_PAYMENT_MESSAGE);
  });

  it('starts the checkout when there is connection', async () => {
    fake.postApi.mockResolvedValue({ orderId: 'order', checkoutUrl: '/pago' });
    const checkout = await pay();
    expect(fake.postApi).toHaveBeenCalledWith(API_ROUTES.checkout, expect.anything());
    expect(fake.navigate).toHaveBeenCalledWith('/pago');
    expect(checkout.error).toBeNull();
  });
});
