import { act, render, waitFor } from '@testing-library/react';
import L from 'leaflet';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CENTRO_LA_PAZ } from '../../domain/geo.js';
import { useEstado } from '../../estado.js';
import type { ReportePublico } from '../../domain/reportes.js';
import type { Zona } from '../../services/zonas.js';
import { Mapa } from './Mapa.js';
import type { Calor } from './Mapa.js';

// `leaflet.heat` dibuja en un canvas que jsdom no tiene: se reemplaza por una capa vacía.
const calorFalso = vi.hoisted(() => ({
  capa: null as null | { setLatLngs: ReturnType<typeof vi.fn> },
}));
vi.mock('leaflet.heat', async () => {
  const { default: Leaflet } = await import('leaflet');
  Object.assign(Leaflet, {
    heatLayer: () => {
      const capa = Object.assign(Leaflet.layerGroup(), { setLatLngs: vi.fn() });
      calorFalso.capa = capa;
      return capa;
    },
  });
  return {};
});

const zona: Zona = {
  id: '44444444-4444-4444-8444-444444444444',
  centro: CENTRO_LA_PAZ,
  radioM: 800,
  categorias: ['bloqueo'],
  creadoEn: '2026-10-18T12:00:00.000Z',
};

const SIN_CALOR: Calor = { celdas: null, cargando: false, fallo: false };

beforeEach(() => {
  calorFalso.capa = null;
  useEstado.setState({
    capa: 'incidentes',
    zonaEnEdicion: null,
    calorDisponible: true,
    posicion: null,
    enfoque: null,
  });
});

describe('capas del mapa', () => {
  it('HU-07: dibuja cada zona suscrita como un círculo de su radio', () => {
    const circulo = vi.spyOn(L, 'circle');

    render(<Mapa reportes={[]} calor={SIN_CALOR} zonas={[zona]} />);

    expect(circulo).toHaveBeenCalledWith(
      [CENTRO_LA_PAZ.latitud, CENTRO_LA_PAZ.longitud],
      expect.objectContaining({ radius: 800, className: 'zona-suscrita' }),
    );
    circulo.mockRestore();
  });

  it('HU-07: en modo de dibujo muestra la mira, toma el centro del mapa y sigue el radio', () => {
    useEstado.setState({ zonaEnEdicion: { radioM: 500, centro: null } });
    const { container } = render(<Mapa reportes={[]} calor={SIN_CALOR} zonas={[]} />);

    expect(container.querySelector('.mira')).not.toBeNull();
    expect(container.querySelector('.mapa__herramientas')).toBeNull();
    const centro = useEstado.getState().zonaEnEdicion?.centro;
    expect(centro?.latitud).toBeCloseTo(CENTRO_LA_PAZ.latitud, 3);

    act(() => useEstado.getState().fijarRadio(900));
    act(() => useEstado.getState().terminarZona());
    expect(container.querySelector('.mira')).toBeNull();
  });

  it('HU-03: deja a la vista la estación por la que pregunta el «¿Sigue ahí?»', () => {
    const desplazar = vi.spyOn(L.Map.prototype, 'panInside');
    render(<Mapa reportes={[]} calor={SIN_CALOR} zonas={[]} />);

    act(() => useEstado.getState().enfocar({ latitud: -16.49, longitud: -68.13 }));

    expect(desplazar).toHaveBeenCalledWith([-16.49, -68.13], expect.any(Object));
    desplazar.mockRestore();
  });

  it('HU-03: deja a la vista la estación por la que pregunta el «¿Sigue ahí?»', () => {
    const desplazar = vi.spyOn(L.Map.prototype, 'panInside');
    render(<Mapa reportes={[]} calor={SIN_CALOR} zonas={[]} />);

    act(() => useEstado.getState().enfocar({ latitud: -16.49, longitud: -68.13 }));

    expect(desplazar).toHaveBeenCalledWith([-16.49, -68.13], expect.any(Object));
    desplazar.mockRestore();
  });

  it('HU-06: con el historial activo dibuja el calor y muestra su barra', async () => {
    useEstado.setState({ capa: 'calor' });
    const calor: Calor = {
      celdas: [{ latitud: -16.5, longitud: -68.13, cantidad: 4 }],
      cargando: false,
      fallo: false,
    };
    const { container, rerender } = render(<Mapa reportes={[]} calor={calor} zonas={[]} />);

    await waitFor(() =>
      expect(calorFalso.capa?.setLatLngs).toHaveBeenCalledWith([[-16.5, -68.13, 1]]),
    );
    expect(container.querySelector('.barra-calor')).not.toBeNull();

    act(() => useEstado.setState({ capa: 'incidentes' }));
    rerender(<Mapa reportes={[]} calor={SIN_CALOR} zonas={[]} />);
    expect(container.querySelector('.barra-calor')).toBeNull();
  });
});

const reporte = (id: string, cambios: Partial<ReportePublico> = {}): ReportePublico => ({
  id,
  codigoCategoria: 'jauria',
  estado: 'ACTIVO',
  publicLocation: CENTRO_LA_PAZ,
  creadoEn: '2026-10-18T12:00:00.000Z',
  caducaEn: '2026-10-18T14:00:00.000Z',
  fuenteOficial: null,
  ...cambios,
});

/** El grupo de marcadores que arma el mapa, con las opciones con que se creó. */
function montarConGrupo(reportes: ReportePublico[]) {
  const crear = vi.spyOn(L, 'markerClusterGroup');
  render(<Mapa reportes={reportes} calor={SIN_CALOR} zonas={[]} />);
  const opciones = crear.mock.calls[0]![0]!;
  const grupo = crear.mock.results[0]!.value as L.MarkerClusterGroup;
  crear.mockRestore();
  return { opciones, marcadores: grupo.getLayers() as L.Marker[] };
}

describe('marcadores del mapa', () => {
  it('HU-02: cada reporte es una estación con el pictograma de su tipo y un área táctil de 44 px', () => {
    const { marcadores } = montarConGrupo([reporte('a')]);
    const icono = marcadores[0]!.options.icon as L.DivIcon;

    expect(icono.options.iconSize).toEqual([44, 44]);
    expect(icono.options.iconAnchor).toEqual([22, 22]);
    // El trazo del hocico del perro: el tipo se reconoce sin depender del color.
    expect(String(icono.options.html)).toContain('M11.25 16.25h1.5L12 17z');
    expect(icono.options.className).toBe('marcador');
  });

  it('HU-02: los reportes iguales comparten el mismo icono; uno oficial o confirmado, otro', () => {
    const { marcadores } = montarConGrupo([
      reporte('a'),
      reporte('b'),
      reporte('c', { estado: 'CONFIRMADO' }),
      reporte('d', { fuenteOficial: 'TRANSITO' }),
    ]);
    const [a, b, c, d] = marcadores.map((m) => m.options.icon);

    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect((d as L.DivIcon).options.className).toBe('marcador marcador--oficial');
  });

  it('HU-02: un grupo es un transbordo con un tramo por tipo y su composición para lectores', () => {
    const { opciones, marcadores } = montarConGrupo([
      reporte('a'),
      reporte('b', { codigoCategoria: 'robo' }),
      reporte('c'),
    ]);
    const grupo = { getAllChildMarkers: () => marcadores } as unknown as L.MarkerCluster;
    const icono = opciones.iconCreateFunction!(grupo) as L.DivIcon;
    const html = String(icono.options.html);

    expect(icono.options.className).toBe('transbordo');
    expect(html).toContain('<span class="transbordo__total" aria-hidden="true">3</span>');
    expect(html).toContain('3 incidentes agrupados: Robo 1, Jauría 2');
    expect(html.match(/stroke-dasharray/g)).toHaveLength(2);
  });

  it('HU-02: a nivel de calle (zoom 17) ningún reporte se agrupa', () => {
    const { opciones } = montarConGrupo([]);

    expect(opciones.disableClusteringAtZoom).toBe(17);
  });
});
