// Los reportes de la ventana como marcadores del mapa. El grupo no se rearma con cada cambio: se
// quitan los que se fueron, se agregan los nuevos y solo cambia el icono de los que cambiaron. Así
// un evento en vivo no hace parpadear los transbordos y el reporte que llega puede entrar animado.
import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { categoriaDe } from '../../domain/categorias.js';
import { nombreDeFuente } from '../../domain/fuentes.js';
import type { Caja } from '../../domain/geo.js';
import { porCaducar, vigenciaDe } from '../../domain/reportes.js';
import type { ReportePublico } from '../../domain/reportes.js';
import { useEstado } from '../../estado.js';
import { estacionSvg } from '../../ui/Estacion.js';
import { contarPorLinea, transbordoHtml } from '../../ui/Transbordo.js';

/**
 * Modo de evaluación (ADR-007): el mismo mapa, con la zona de una instantánea fija, sin sus
 * herramientas y con el toque de cada punto en manos de quien lo usa.
 */
export interface ModoDeEvaluacion {
  readonly caja: Caja;
  readonly alTocar: (id: string) => void;
  readonly marcados?: ReadonlySet<string>;
  /** Texto accesible de cada punto; en la vista base no hay vigencia que anunciar. */
  readonly etiquetar?: (reporte: ReportePublico) => string;
}

/** Lado de la estación en el mapa y de su área táctil, que la rodea sin verse. */
const TAMANO_DE_ESTACION = 32;
const AREA_DE_TOQUE = 44;

/** A partir de este zoom (nivel de calle) cada reporte se ve suelto, sin agrupar. */
export const ZOOM_SIN_GRUPOS = 17;

/** Un reporte creado hace menos que esto, que llega con el mapa ya cargado, entra animado. */
export const RECIENTE_MS = 60_000;

/** Cada cuánto se revisa qué reportes pasaron a estar por caducar. */
export const REVISION_DE_VIGENCIA_MS = 60_000;

/** Cómo se dibuja un reporte, además de su categoría, estado y fuente. */
export interface Presentacion {
  /** Marcado en la tarea de evaluación (ADR-007). */
  readonly marcado: boolean;
  /** En el último cuarto de su vigencia: se atenúa. */
  readonly porCaducar: boolean;
}

// Hay pocas combinaciones de categoría, estado, fuente y presentación: cada icono se crea una
// sola vez y lo comparten todos los marcadores iguales.
const iconos = new Map<string, L.DivIcon>();

function clasesDe(oficial: boolean, { marcado, porCaducar: atenuado }: Presentacion): string {
  // Un incidente de fuente oficial lleva un marco de tinta (HU-13); uno marcado en la tarea de
  // evaluación, una insignia con un visto (ADR-007); uno por caducar, menos tinta.
  return [
    'marcador',
    oficial ? 'marcador--oficial' : '',
    marcado ? 'marcador--marcado' : '',
    atenuado ? 'marcador--por-caducar' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function iconoDe(reporte: ReportePublico, presentacion: Presentacion): L.DivIcon {
  const estado = reporte.estado === 'CONFIRMADO' ? 'CONFIRMADO' : 'ACTIVO';
  const oficial = reporte.fuenteOficial !== null;
  const clave = [
    reporte.codigoCategoria,
    estado,
    oficial,
    presentacion.marcado,
    presentacion.porCaducar,
  ].join('|');
  let icono = iconos.get(clave);
  if (!icono) {
    icono = L.divIcon({
      className: clasesDe(oficial, presentacion),
      html: estacionSvg(
        categoriaDe(reporte.codigoCategoria).color,
        estado,
        TAMANO_DE_ESTACION,
        reporte.codigoCategoria,
      ),
      iconSize: [AREA_DE_TOQUE, AREA_DE_TOQUE],
      iconAnchor: [AREA_DE_TOQUE / 2, AREA_DE_TOQUE / 2],
    });
    iconos.set(clave, icono);
  }
  return icono;
}

/** Categoría de cada marcador, para contar las líneas de un grupo. */
const categoriaDelMarcador = new WeakMap<L.Marker, string>();

/** Un grupo se dibuja como una estación de transbordo con un tramo de cada línea que reúne. */
export function iconoDeGrupo(grupo: L.MarkerCluster): L.DivIcon {
  const codigos = grupo
    .getAllChildMarkers()
    .map((marcador) => categoriaDelMarcador.get(marcador) ?? '');
  const { html, tamano } = transbordoHtml(contarPorLinea(codigos));
  return L.divIcon({ className: 'transbordo', html, iconSize: [tamano, tamano] });
}

export function etiquetaDe(reporte: ReportePublico): string {
  const categoria = categoriaDe(reporte.codigoCategoria);
  const estado = reporte.estado === 'CONFIRMADO' ? 'confirmado' : 'activo';
  const fuente = reporte.fuenteOficial
    ? `, fuente oficial: ${nombreDeFuente(reporte.fuenteOficial)}`
    : '';
  return `${categoria.corto}, ${estado}${fuente}, vigente hasta ${vigenciaDe(reporte.caducaEn)}`;
}

/** Un reporte dibujado: su marcador y el reporte con el que se dibujó por última vez. */
export interface Dibujado {
  readonly marcador: L.Marker;
  reporte: ReportePublico;
}

/** Lo que la sincronización necesita saber del mapa en este momento. */
export interface Contexto {
  readonly presentar: (reporte: ReportePublico) => Presentacion;
  readonly etiquetar: (reporte: ReportePublico) => string;
  readonly tocar: (id: string) => void;
  /** Si los reportes recién creados entran animados (no en la carga inicial ni en la evaluación). */
  readonly animar: boolean;
  readonly ahoraMs: number;
}

const mismoLugar = (a: ReportePublico, b: ReportePublico) =>
  a.publicLocation.latitud === b.publicLocation.latitud &&
  a.publicLocation.longitud === b.publicLocation.longitud;

function crear(reporte: ReportePublico, contexto: Contexto): L.Marker {
  const etiqueta = contexto.etiquetar(reporte);
  const marcador = L.marker([reporte.publicLocation.latitud, reporte.publicLocation.longitud], {
    icon: iconoDe(reporte, contexto.presentar(reporte)),
    title: etiqueta,
    alt: etiqueta,
    keyboard: true,
  }).on('click', () => contexto.tocar(reporte.id));
  categoriaDelMarcador.set(marcador, reporte.codigoCategoria);
  return marcador;
}

/** Pone el icono y el texto que tocan al reporte; no toca el marcador si nada cambió. */
export function refrescar(dibujado: Dibujado, contexto: Contexto): void {
  const { marcador, reporte } = dibujado;
  const etiqueta = contexto.etiquetar(reporte);
  if (marcador.options.title !== etiqueta) {
    marcador.options.title = etiqueta;
    marcador.options.alt = etiqueta;
    marcador.getElement()?.setAttribute('title', etiqueta);
  }
  const icono = iconoDe(reporte, contexto.presentar(reporte));
  if (marcador.options.icon !== icono) marcador.setIcon(icono);
}

/** La estación entra una vez, sin pulsos ni halos; el movimiento reducido la anula (CSS). */
function animarEntrada(marcador: L.Marker): void {
  const elemento = marcador.getElement();
  if (!elemento) return; // Quedó dentro de un transbordo: no hay estación suelta que animar.
  elemento.classList.add('marcador--nuevo');
  elemento.addEventListener('animationend', () => elemento.classList.remove('marcador--nuevo'), {
    once: true,
  });
}

/** Lleva el grupo de marcadores a la lista `reportes`, tocando solo lo que cambió. */
export function sincronizar(
  grupo: L.MarkerClusterGroup,
  dibujados: Map<string, Dibujado>,
  reportes: readonly ReportePublico[],
  contexto: Contexto,
): void {
  const porId = new Map(reportes.map((r) => [r.id, r]));
  const salen: L.Marker[] = [];
  for (const [id, dibujado] of dibujados) {
    const nuevo = porId.get(id);
    // Uno que cambió de lugar se vuelve a crear: el grupo no mueve un marcador ya agrupado.
    if (nuevo && mismoLugar(nuevo, dibujado.reporte)) continue;
    salen.push(dibujado.marcador);
    dibujados.delete(id);
  }
  grupo.removeLayers(salen);

  const entran: L.Marker[] = [];
  const recientes: L.Marker[] = [];
  for (const reporte of reportes) {
    const dibujado = dibujados.get(reporte.id);
    if (dibujado) {
      if (dibujado.reporte !== reporte) {
        dibujado.reporte = reporte;
        refrescar(dibujado, contexto);
      }
      continue;
    }
    const marcador = crear(reporte, contexto);
    dibujados.set(reporte.id, { marcador, reporte });
    entran.push(marcador);
    if (contexto.animar && contexto.ahoraMs - Date.parse(reporte.creadoEn) < RECIENTE_MS) {
      recientes.push(marcador);
    }
  }
  grupo.addLayers(entran);
  recientes.forEach(animarEntrada);
}

/**
 * Mantiene los marcadores del grupo al día con los reportes, con las marcas de la evaluación y con
 * el paso del tiempo (lo que pasa a estar por caducar se atenúa sin esperar a otro evento).
 */
export function useMarcadores(
  grupoRef: RefObject<L.MarkerClusterGroup | null>,
  reportes: readonly ReportePublico[],
  evaluacion: ModoDeEvaluacion | undefined,
): void {
  const evaluacionRef = useRef(evaluacion);
  evaluacionRef.current = evaluacion;
  const dibujados = useRef(new Map<string, Dibujado>());
  const grupoDibujado = useRef<L.MarkerClusterGroup | null>(null);
  const cargado = useRef(false);

  const contexto = (): Contexto => {
    const modo = evaluacionRef.current;
    const ahoraMs = Date.now();
    return {
      // Las instantáneas de la evaluación son de otro instante: su vigencia no se mide con el reloj.
      presentar: (r) => ({
        marcado: modo?.marcados?.has(r.id) ?? false,
        porCaducar: !modo && porCaducar(r, ahoraMs),
      }),
      etiquetar: modo?.etiquetar ?? etiquetaDe,
      tocar: (id) => {
        const actual = evaluacionRef.current;
        if (actual) actual.alTocar(id);
        else useEstado.getState().abrirDetalle(id);
      },
      animar: !modo && cargado.current,
      ahoraMs,
    };
  };
  const refrescarTodos = () => {
    const actual = contexto();
    for (const dibujado of dibujados.current.values()) refrescar(dibujado, actual);
  };

  useEffect(() => {
    const grupo = grupoRef.current;
    if (!grupo) return;
    // Lo dibujado es de un grupo: si el mapa se volvió a crear (StrictMode lo monta dos veces), el
    // grupo nuevo está vacío y hay que dibujarlo todo otra vez.
    if (grupoDibujado.current !== grupo) {
      dibujados.current.clear();
      grupoDibujado.current = grupo;
    }
    sincronizar(grupo, dibujados.current, reportes, contexto());
    // La primera ventana con reportes es la carga inicial: lo que llegue después, llega en vivo.
    if (reportes.length > 0) cargado.current = true;
    // `contexto` lee refs: no hace falta repetir el efecto cuando cambia.
  }, [grupoRef, reportes]);

  // Marcar en la tarea cambia solo el icono: el grupo no se rearma ni se cierra el abanico.
  const marcados = evaluacion?.marcados;
  useEffect(refrescarTodos, [marcados]);

  useEffect(() => {
    const revision = setInterval(refrescarTodos, REVISION_DE_VIGENCIA_MS);
    return () => clearInterval(revision);
  }, []);
}
