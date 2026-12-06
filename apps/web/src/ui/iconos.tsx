import type { CodigoCategoria } from '../domain/categorias.js';

/** Grosor del trazo de los iconos de Lucide en toda la app. */
export const TRAZO = 2;

/**
 * Pictograma de cada categoría, como el contenido de un SVG de 24 × 24: lo dibujan tanto React
 * como los marcadores de Leaflet, que necesitan el SVG en texto. Son los trazos de Lucide (ISC)
 * `construction`, `car-front`, `shield-alert`, `traffic-cone` y `dog`; una prueba compara cada uno
 * con su componente de `lucide-react` para que no se desalineen al actualizar la librería.
 */
export const PICTOGRAMA_DE_CATEGORIA: Record<CodigoCategoria, string> = {
  bloqueo:
    '<rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/>',
  accidente:
    '<path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8"/><path d="M7 14h.01"/><path d="M17 14h.01"/><rect width="18" height="8" x="3" y="10" rx="2"/><path d="M5 18v2"/><path d="M19 18v2"/>',
  robo: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  infraestructura:
    '<path d="M16.05 10.966a5 2.5 0 0 1-8.1 0"/><path d="m16.923 14.049 4.48 2.04a1 1 0 0 1 .001 1.831l-8.574 3.9a2 2 0 0 1-1.66 0l-8.574-3.91a1 1 0 0 1 0-1.83l4.484-2.04"/><path d="M16.949 14.14a5 2.5 0 1 1-9.9 0L10.063 3.5a2 2 0 0 1 3.874 0z"/><path d="M9.194 6.57a5 2.5 0 0 0 5.61 0"/>',
  jauria:
    '<path d="M11.25 16.25h1.5L12 17z"/><path d="M16 14v.5"/><path d="M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.702 11.702 0 0 0-.493-3.309"/><path d="M8 14v.5"/><path d="M8.5 8.5c-.384 1.05-1.083 2.028-2.344 2.5-1.931.722-3.576-.297-3.656-1-.113-.994 1.177-6.53 4-7 1.923-.321 3.651.845 3.651 2.235A7.497 7.497 0 0 1 14 5.277c0-1.39 1.844-2.598 3.767-2.277 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5"/>',
};

/**
 * Tinta del pictograma sobre el color lleno de su línea: blanco donde el color es oscuro y tinta
 * donde es claro (amarilla y naranja), siempre con un contraste de al menos 3:1 (WCAG 1.4.11).
 */
export const TINTA_SOBRE_LINEA: Record<CodigoCategoria, string> = {
  bloqueo: 'var(--tinta)',
  accidente: 'var(--fondo)',
  robo: 'var(--fondo)',
  infraestructura: 'var(--fondo)',
  jauria: 'var(--tinta)',
};

export const esCategoriaConocida = (codigo: string): codigo is CodigoCategoria =>
  Object.hasOwn(PICTOGRAMA_DE_CATEGORIA, codigo);
