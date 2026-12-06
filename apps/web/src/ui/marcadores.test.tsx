import { render } from '@testing-library/react';
import { CarFront, Construction, Dog, ShieldAlert, TrafficCone } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import type { CodigoCategoria } from '../domain/categorias.js';
import { estacionSvg } from './Estacion.js';
import { PICTOGRAMA_DE_CATEGORIA } from './iconos.js';
import {
  contarPorLinea,
  descripcionDeTransbordo,
  tamanoDeTransbordo,
  transbordoHtml,
} from './Transbordo.js';

const LUCIDE: Record<CodigoCategoria, LucideIcon> = {
  bloqueo: Construction,
  accidente: CarFront,
  robo: ShieldAlert,
  infraestructura: TrafficCone,
  jauria: Dog,
};

/** Cada hijo de un SVG como su etiqueta y sus atributos, para comparar dibujos. */
const trazos = (svg: Element) =>
  [...svg.children].map((e) => [
    e.tagName.toLowerCase(),
    Object.fromEntries([...e.attributes].map((a) => [a.name, a.value])),
  ]);

const svgDe = (html: string): Element => {
  const caja = document.createElement('div');
  caja.innerHTML = html;
  return caja.firstElementChild!;
};

describe('pictogramas de las categorías', () => {
  it.each(Object.entries(LUCIDE))(
    'el de %s es el mismo trazo que el de Lucide',
    (codigo, Icono) => {
      const { container } = render(<Icono />);

      expect(
        trazos(svgDe(`<svg>${PICTOGRAMA_DE_CATEGORIA[codigo as CodigoCategoria]}</svg>`)),
      ).toEqual(trazos(container.querySelector('svg')!));
    },
  );
});

describe('estación', () => {
  const CONTENIDO_DEL_PERRO = 'M11.25 16.25h1.5L12 17z';

  it('sin categoría es la estación lisa de tres círculos', () => {
    const svg = svgDe(estacionSvg('var(--linea-naranja)', 'ACTIVO', 28));

    expect(svg.querySelectorAll(':scope > circle')).toHaveLength(3);
    expect(svg.querySelector('svg')).toBeNull();
  });

  it('con categoría lleva su pictograma al centro, en tinta si está activa', () => {
    const svg = svgDe(estacionSvg('var(--linea-naranja)', 'ACTIVO', 32, 'jauria'));
    const pictograma = svg.querySelector('svg')!;

    expect(pictograma.innerHTML).toContain(CONTENIDO_DEL_PERRO);
    expect(pictograma.getAttribute('stroke')).toBe('var(--tinta)');
    expect(pictograma.getAttribute('width')).toBe('13');
    // El centro activo es blanco: el pictograma se lee sobre él.
    expect(svg.querySelectorAll(':scope > circle')[2]!.getAttribute('fill')).toBe('var(--fondo)');
  });

  it('confirmada, el pictograma va en blanco sobre un color oscuro y en tinta sobre uno claro', () => {
    const roja = svgDe(estacionSvg('var(--linea-roja)', 'CONFIRMADO', 32, 'accidente'));
    const amarilla = svgDe(estacionSvg('var(--linea-amarilla)', 'CONFIRMADO', 32, 'bloqueo'));

    expect(roja.querySelector('svg')!.getAttribute('stroke')).toBe('var(--fondo)');
    expect(amarilla.querySelector('svg')!.getAttribute('stroke')).toBe('var(--tinta)');
  });

  it('muy chica o de una categoría desconocida, va sin pictograma', () => {
    expect(
      svgDe(estacionSvg('var(--linea-roja)', 'ACTIVO', 20, 'accidente')).querySelector('svg'),
    ).toBeNull();
    expect(
      svgDe(estacionSvg('var(--linea-plateada)', 'ACTIVO', 32, 'nueva')).querySelector('svg'),
    ).toBeNull();
  });
});

describe('transbordo', () => {
  it('cuenta las líneas del grupo en el orden de la red, con las desconocidas al final', () => {
    expect(contarPorLinea(['jauria', 'nueva', 'bloqueo', 'jauria'])).toEqual([
      { codigo: 'bloqueo', cantidad: 1 },
      { codigo: 'jauria', cantidad: 2 },
      { codigo: 'nueva', cantidad: 1 },
    ]);
  });

  it('crece con el total para que quepan las cifras', () => {
    expect([2, 9, 10, 99, 100].map(tamanoDeTransbordo)).toEqual([40, 40, 46, 46, 52]);
  });

  it('dice el total y la composición para el lector de pantalla', () => {
    expect(
      descripcionDeTransbordo([
        { codigo: 'robo', cantidad: 3 },
        { codigo: 'accidente', cantidad: 1 },
      ]),
    ).toBe('4 incidentes agrupados: Robo 3, Accidente 1');
  });

  it('dibuja un tramo por línea, proporcional a sus reportes y separados entre sí', () => {
    const { html, tamano } = transbordoHtml([
      { codigo: 'bloqueo', cantidad: 3 },
      { codigo: 'robo', cantidad: 1 },
    ]);
    const tramos = [...svgDe(html).querySelectorAll('circle[stroke-dasharray]')];
    const largos = tramos.map((t) => Number(t.getAttribute('stroke-dasharray')!.split(' ')[0]));
    const circunferencia = 2 * Math.PI * (tamano / 2 - 6);

    expect(tamano).toBe(40);
    expect(tramos.map((t) => t.getAttribute('stroke'))).toEqual([
      'var(--linea-amarilla)',
      'var(--linea-morada)',
    ]);
    expect(largos[0]).toBeCloseTo(circunferencia * 0.75 - 1.5);
    expect(largos[1]).toBeCloseTo(circunferencia * 0.25 - 1.5);
  });

  it('con una sola línea el tramo cierra el anillo, sin hueco', () => {
    const { html, tamano } = transbordoHtml([{ codigo: 'robo', cantidad: 5 }]);
    const tramo = svgDe(html).querySelector('circle[stroke-dasharray]')!;

    expect(Number(tramo.getAttribute('stroke-dasharray')!.split(' ')[0])).toBeCloseTo(
      2 * Math.PI * (tamano / 2 - 6),
    );
  });
});
