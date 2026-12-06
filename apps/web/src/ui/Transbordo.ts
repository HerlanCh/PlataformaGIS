// Un grupo de reportes en el mapa es una estación de transbordo: un anillo de tinta con el total al
// centro y, entre ambos, un tramo de cada línea proporcional a cuántos reportes tiene en el grupo.
import { CATEGORIAS, categoriaDe } from '../domain/categorias.js';

export interface CuentaDeLinea {
  readonly codigo: string;
  readonly cantidad: number;
}

const ORDEN_DE_LA_RED: readonly string[] = CATEGORIAS.map((c) => c.codigo);

const puesto = (codigo: string): number => {
  const i = ORDEN_DE_LA_RED.indexOf(codigo);
  return i === -1 ? ORDEN_DE_LA_RED.length : i;
};

/** Cuántos reportes de cada línea hay en el grupo, en el orden de la red. */
export function contarPorLinea(codigos: readonly string[]): CuentaDeLinea[] {
  const cuentas = new Map<string, number>();
  for (const codigo of codigos) cuentas.set(codigo, (cuentas.get(codigo) ?? 0) + 1);
  return [...cuentas]
    .map(([codigo, cantidad]) => ({ codigo, cantidad }))
    .sort((a, b) => puesto(a.codigo) - puesto(b.codigo));
}

/** El transbordo crece con el total para que quepan las cifras. */
export function tamanoDeTransbordo(total: number): number {
  if (total < 10) return 40;
  if (total < 100) return 46;
  return 52;
}

/** Ancho del tramo de color y separación blanca entre tramos contiguos. */
const ANCHO_DEL_TRAMO = 6;
const SEPARACION = 1.5;

function tramos(cuentas: readonly CuentaDeLinea[], total: number, tamano: number): string {
  const c = tamano / 2;
  const radio = c - 3 - ANCHO_DEL_TRAMO / 2;
  const circunferencia = 2 * Math.PI * radio;
  // Un solo tramo cierra el anillo; varios se separan para distinguirse sin depender del color.
  const hueco = cuentas.length > 1 ? SEPARACION : 0;
  let recorrido = 0;
  return cuentas
    .map(({ codigo, cantidad }) => {
      const largo = (cantidad / total) * circunferencia;
      const visible = Math.max(largo - hueco, 0.5);
      const tramo = `<circle cx="${c}" cy="${c}" r="${radio}" fill="none" stroke="${categoriaDe(codigo).color}" stroke-width="${ANCHO_DEL_TRAMO}" stroke-dasharray="${visible} ${circunferencia - visible}" stroke-dashoffset="${-recorrido}" transform="rotate(-90 ${c} ${c})"/>`;
      recorrido += largo;
      return tramo;
    })
    .join('');
}

/** Lo que el lector de pantalla dice del grupo: el total y cuántos de cada línea. */
export function descripcionDeTransbordo(cuentas: readonly CuentaDeLinea[]): string {
  const total = cuentas.reduce((suma, c) => suma + c.cantidad, 0);
  const detalle = cuentas.map((c) => `${categoriaDe(c.codigo).corto} ${c.cantidad}`).join(', ');
  return `${total} incidentes agrupados: ${detalle}`;
}

/** HTML del icono del grupo: el SVG del anillo, el total a la vista y su descripción para lectores. */
export function transbordoHtml(cuentas: readonly CuentaDeLinea[]): {
  readonly html: string;
  readonly tamano: number;
} {
  const total = cuentas.reduce((suma, c) => suma + c.cantidad, 0);
  const tamano = tamanoDeTransbordo(total);
  const c = tamano / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tamano}" height="${tamano}" viewBox="0 0 ${tamano} ${tamano}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${c}" fill="var(--tinta)"/><circle cx="${c}" cy="${c}" r="${c - 3}" fill="var(--fondo)"/>${tramos(cuentas, total, tamano)}</svg>`;
  return {
    tamano,
    html: `${svg}<span class="transbordo__total" aria-hidden="true">${total}</span><span class="solo-lector">${descripcionDeTransbordo(cuentas)}</span>`,
  };
}
