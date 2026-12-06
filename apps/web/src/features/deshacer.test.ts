import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deshacer, esperarParaDeshacer, retenidos } from './reporte/deshacer.js';
import { MENSAJE_DESHECHO, textoDeEspera } from './reporte/mensajes.js';

const ocultarLaApp = (estado: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: estado });
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  vi.useRealTimers();
  ocultarLaApp('visible');
});

describe('plazo para deshacer un reporte (HU-01)', () => {
  it('HU-01: al terminar el plazo el reporte deja de estar retenido y se envía', async () => {
    const espera = esperarParaDeshacer('a', 5000);
    expect(retenidos().has('a')).toBe(true);

    vi.advanceTimersByTime(5000);

    await expect(espera).resolves.toBe(false);
    expect(retenidos().has('a')).toBe(false);
    expect(deshacer('a')).toBe(false);
  });

  it('HU-01: deshacer dentro del plazo lo termina como deshecho', async () => {
    const espera = esperarParaDeshacer('b', 5000);

    expect(deshacer('b')).toBe(true);

    await expect(espera).resolves.toBe(true);
    expect(retenidos().size).toBe(0);
  });

  it('HU-01: si la app pasa a segundo plano, el reporte sale sin esperar el plazo', async () => {
    const espera = esperarParaDeshacer('c', 5000);

    ocultarLaApp('visible');
    expect(retenidos().has('c')).toBe(true);
    ocultarLaApp('hidden');

    await expect(espera).resolves.toBe(false);
    expect(retenidos().has('c')).toBe(false);
  });

  it('dice qué se está reportando y que lo deshecho no se envió', () => {
    expect(textoDeEspera('infraestructura')).toBe('Reportando la vía dañada…');
    expect(textoDeEspera('desconocida')).toBe('Reportando el incidente…');
    expect(MENSAJE_DESHECHO.texto).toBe('Reporte deshecho. No se envió.');
  });
});
