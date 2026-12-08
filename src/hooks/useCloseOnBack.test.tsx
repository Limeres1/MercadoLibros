import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useCloseOnBack } from '@/hooks/useCloseOnBack';

const Harness = () => {
  const [isOpen, setIsOpen] = useState(false);
  useCloseOnBack(isOpen, () => setIsOpen(false));
  return (
    <>
      <button onClick={() => setIsOpen(true)}>Abrir</button>
      <button onClick={() => setIsOpen(false)}>Cerrar</button>
      {isOpen && <p>Panel</p>}
    </>
  );
};

const goBack = () =>
  act(async () => {
    window.history.back();
    await new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
  });

describe('useCloseOnBack', () => {
  it('cierra el panel con el botón atrás sin salir de la página', async () => {
    render(<Harness />);
    const entriesBefore = window.history.length;
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(window.history.length).toBe(entriesBefore + 1);

    await goBack();
    expect(screen.queryByText('Panel')).toBeNull();
    expect(window.history.state?.overlay).toBeUndefined();
  });

  it('quita su entrada del historial al cerrarse desde la interfaz', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(window.history.state?.overlay).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(window.history.state?.overlay).toBeUndefined());
  });
});
