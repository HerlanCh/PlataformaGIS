// Plazo para deshacer un reporte (HU-01). El reporte se guarda en la cola al instante, para no
// perderlo si la app se cierra, pero no se envía hasta que termina el plazo: un toque en la
// categoría equivocada se corrige sin publicar nada.

/** Cuánto se espera antes de enviar un reporte nuevo. */
export const ESPERA_PARA_DESHACER_MS = 5000;

/** Reportes en su plazo, cada uno con la función que lo termina (`true` = deshecho). */
const enEspera = new Map<string, (deshecho: boolean) => void>();

/** Claves de los reportes que todavía se pueden deshacer: el envío de la cola las salta. */
export function retenidos(): ReadonlySet<string> {
  return new Set(enEspera.keys());
}

/**
 * Espera el plazo del reporte `clave`. Resuelve `true` si se deshizo y `false` si el plazo terminó.
 * Si la app pasa a segundo plano el plazo termina enseguida: quien guarda el teléfono quiere que
 * el reporte salga, y el navegador podría congelar el temporizador.
 */
export function esperarParaDeshacer(clave: string, ms: number): Promise<boolean> {
  return new Promise((resolver) => {
    const alOcultarse = () => {
      if (document.visibilityState === 'hidden') terminar(false);
    };
    const temporizador = setTimeout(() => terminar(false), ms);
    function terminar(deshecho: boolean) {
      clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', alOcultarse);
      enEspera.delete(clave);
      resolver(deshecho);
    }
    document.addEventListener('visibilitychange', alOcultarse);
    enEspera.set(clave, terminar);
  });
}

/** Deshace el reporte `clave` si sigue en su plazo; `false` si ya no lo estaba. */
export function deshacer(clave: string): boolean {
  const terminar = enEspera.get(clave);
  terminar?.(true);
  return terminar !== undefined;
}
