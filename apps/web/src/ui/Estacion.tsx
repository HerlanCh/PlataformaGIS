import type { CodigoCategoria } from '../domain/categorias.js';
import { esCategoriaConocida, PICTOGRAMA_DE_CATEGORIA, TINTA_SOBRE_LINEA } from './iconos.js';

/** Estado visible de una estación: centro blanco = activo, centro de color = confirmado. */
export type EstadoDeEstacion = 'ACTIVO' | 'CONFIRMADO';

/** Por debajo de este tamaño el pictograma no se lee: la estación va sin él. */
const TAMANO_MINIMO_CON_PICTOGRAMA = 24;

/** Lado del pictograma respecto de la estación. */
const PROPORCION_DEL_PICTOGRAMA = 0.42;

/** Trazo del pictograma en su caja de 24: más grueso que el de la interfaz para leerse a 11-13 px. */
const TRAZO_DEL_PICTOGRAMA = 2.5;

function pictograma(codigo: CodigoCategoria, tamano: number, tinta: string): string {
  const lado = Math.round(tamano * PROPORCION_DEL_PICTOGRAMA);
  const origen = (tamano - lado) / 2;
  return `<svg x="${origen}" y="${origen}" width="${lado}" height="${lado}" viewBox="0 0 24 24" fill="none" stroke="${tinta}" stroke-width="${TRAZO_DEL_PICTOGRAMA}" stroke-linecap="round" stroke-linejoin="round">${PICTOGRAMA_DE_CATEGORIA[codigo]}</svg>`;
}

/**
 * Estación de la red, el signo de un reporte sobre su línea de color, como SVG en texto: la usan
 * tanto React como los marcadores de Leaflet. El contorno de tinta exterior le da contraste sobre
 * cualquier fondo (WCAG 1.4.11), también a la línea amarilla.
 *
 * Con `codigo`, el centro lleva el pictograma de la categoría: así el tipo se reconoce sin depender
 * del color (WCAG 1.4.1). El anillo de color se adelgaza para dejarle lugar.
 */
export function estacionSvg(
  color: string,
  estado: EstadoDeEstacion,
  tamano = 26,
  codigo?: string,
): string {
  const r = tamano / 2;
  const confirmado = estado === 'CONFIRMADO';
  const categoria =
    codigo !== undefined && esCategoriaConocida(codigo) && tamano >= TAMANO_MINIMO_CON_PICTOGRAMA
      ? codigo
      : null;
  const radioDelCentro = categoria ? r - 6.5 : r - 8;
  const centro = confirmado ? color : 'var(--fondo)';
  let signo = '';
  if (categoria) {
    signo = pictograma(
      categoria,
      tamano,
      confirmado ? TINTA_SOBRE_LINEA[categoria] : 'var(--tinta)',
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tamano}" height="${tamano}" viewBox="0 0 ${tamano} ${tamano}" aria-hidden="true"><circle cx="${r}" cy="${r}" r="${r - 1.25}" fill="var(--tinta)"/><circle cx="${r}" cy="${r}" r="${r - 3.5}" fill="${color}"/><circle cx="${r}" cy="${r}" r="${radioDelCentro}" fill="${centro}"/>${signo}</svg>`;
}

interface PropsEstacion {
  readonly color: string;
  readonly estado: EstadoDeEstacion;
  readonly tamano?: number;
  /** Categoría cuyo pictograma lleva el centro; sin ella, la estación va lisa. */
  readonly codigo?: string;
}

export function Estacion({ color, estado, tamano = 26, codigo }: PropsEstacion) {
  return (
    <span
      className="estacion"
      // Marcado propio y sin datos del usuario: no hay riesgo de inyección.
      dangerouslySetInnerHTML={{ __html: estacionSvg(color, estado, tamano, codigo) }}
    />
  );
}
