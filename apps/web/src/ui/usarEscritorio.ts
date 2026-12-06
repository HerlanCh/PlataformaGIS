import { useSyncExternalStore } from 'react';

/** El mismo corte que usa la hoja de estilos para pasar al diseño de escritorio. */
export const CONSULTA_DE_ESCRITORIO = '(min-width: 960px)';

const consulta = (): MediaQueryList | null =>
  typeof window.matchMedia === 'function' ? window.matchMedia(CONSULTA_DE_ESCRITORIO) : null;

function suscribir(avisar: () => void): () => void {
  const lista = consulta();
  lista?.addEventListener('change', avisar);
  return () => lista?.removeEventListener('change', avisar);
}

const esEscritorio = (): boolean => consulta()?.matches ?? false;

/** Si la pantalla tiene el ancho de escritorio; se actualiza al cambiar el tamaño de la ventana. */
export function usarEscritorio(): boolean {
  return useSyncExternalStore(suscribir, esEscritorio, () => false);
}
