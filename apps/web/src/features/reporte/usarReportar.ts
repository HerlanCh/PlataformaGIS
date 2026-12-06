import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { URL_API } from '../../configuracion.js';
import type { Punto } from '../../domain/geo.js';
import { useEstado } from '../../estado.js';
import {
  descartar,
  encolar,
  enviarPendientes,
  ETIQUETA_DE_SINCRONIZACION,
  pendientes,
} from '../../services/cola.js';
import type { ResultadoDeEnvio } from '../../services/cola.js';
import { deshacer, ESPERA_PARA_DESHACER_MS, esperarParaDeshacer, retenidos } from './deshacer.js';
import {
  MENSAJE_DESHECHO,
  mensajeDeResultado,
  mensajeDeUbicacion,
  textoDeEspera,
} from './mensajes.js';

/** Posición actual del GPS, con un límite de espera para no colgar el reporte. */
export function leerPosicion(): Promise<Punto> {
  return new Promise((resolver, rechazar) => {
    if (!('geolocation' in navigator)) {
      rechazar(new Error('El navegador no ofrece geolocalización'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ latitud: p.coords.latitude, longitud: p.coords.longitude }),
      rechazar,
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
  });
}

/** Pide al service worker que envíe la cola cuando vuelva la señal, donde exista Background Sync. */
async function programarSincronizacion(): Promise<void> {
  const registro = await navigator.serviceWorker?.ready.catch(() => undefined);
  const sync = (registro as { sync?: { register(tag: string): Promise<void> } } | undefined)?.sync;
  await sync?.register(ETIQUETA_DE_SINCRONIZACION).catch(() => undefined);
}

/** Envía la cola y comunica el resultado del último reporte. */
export function useEnviarCola() {
  const consulta = useQueryClient();
  return useCallback(async (): Promise<ResultadoDeEnvio[]> => {
    const { avisar, fijarPendientes } = useEstado.getState();
    const resultados = await enviarPendientes(URL_API, fetch, retenidos());
    fijarPendientes((await pendientes()).length);
    const ultimo = resultados.at(-1);
    if (ultimo) {
      const { tono, texto } = mensajeDeResultado(ultimo.resultado);
      // Solo un reporte propio recién creado admite descripción (HU-10).
      const creado = ultimo.resultado.tipo === 'CREADO' ? ultimo.resultado.idReporte : undefined;
      avisar(tono, texto, creado);
      if (ultimo.resultado.tipo === 'PENDIENTE') await programarSincronizacion();
    }
    if (resultados.some((r) => r.resultado.tipo !== 'PENDIENTE')) {
      // Quien ya reportó conoce la app: recién entonces tiene sentido ofrecer instalarla.
      useEstado.getState().marcarReporto();
      await consulta.invalidateQueries({ queryKey: ['reportes'] });
    }
    return resultados;
  }, [consulta]);
}

/**
 * Reporte en dos toques (HU-01): el segundo toque, sobre la categoría, toma la posición del GPS y
 * guarda el reporte en la cola local. Durante unos segundos se puede deshacer; después se envía.
 * Sin señal, queda pendiente (HU-05).
 */
export function useReportar() {
  const enviarCola = useEnviarCola();
  return useCallback(
    async (codigoCategoria: string): Promise<void> => {
      const { avisar, avisarConDeshacer, cerrarHoja, fijarPendientes, fijarPosicion } =
        useEstado.getState();
      cerrarHoja();
      let posicion: Punto;
      try {
        posicion = await leerPosicion();
      } catch (error) {
        const { tono, texto } = mensajeDeUbicacion(error as GeolocationPositionError | null);
        avisar(tono, texto);
        return;
      }
      fijarPosicion(posicion);
      const { clave } = await encolar({ codigoCategoria, ...posicion });
      avisarConDeshacer(
        textoDeEspera(codigoCategoria),
        () => deshacer(clave),
        ESPERA_PARA_DESHACER_MS,
      );
      if (await esperarParaDeshacer(clave, ESPERA_PARA_DESHACER_MS)) {
        await descartar(clave);
        fijarPendientes((await pendientes()).length);
        avisar(MENSAJE_DESHECHO.tono, MENSAJE_DESHECHO.texto);
        return;
      }
      await enviarCola();
    },
    [enviarCola],
  );
}
