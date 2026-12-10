import { act, render, waitFor } from '@testing-library/react';
import L from 'leaflet';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CENTRO_LA_PAZ } from '../../domain/geo.js';
import { useEstado } from '../../estado.js';
import type { ReportePublico } from '../../domain/reportes.js';
import type { Zona } from '../../services/zonas.js';
import { Mapa } from './Mapa.js';
import type { Calor, ModoDeEvaluacion } from './Mapa.js';
import { sincronizar } from './marcadores.js';
import type { Contexto, Dibujado } from './marcadores.js';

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
  // Creado hace 10 minutos y vigente 2 horas: ni recién llegado ni por caducar.
  creadoEn: new Date(Date.now() - 10 * 60_000).toISOString(),
  caducaEn: new Date(Date.now() + 110 * 60_000).toISOString(),
  fuenteOficial: null,
  ...cambios,
});

/** El grupo de marcadores que arma el mapa, con las opciones con que se creó. */
function montarConGrupo(reportes: ReportePublico[], evaluacion?: ModoDeEvaluacion) {
  const crear = vi.spyOn(L, 'markerClusterGroup');
  render(
    <Mapa
      reportes={reportes}
      calor={SIN_CALOR}
      zonas={[]}
      {...(evaluacion ? { evaluacion } : {})}
    />,
  );
  const opciones = crear.mock.calls[0]![0]!;
  const grupo = crear.mock.results[0]!.value as L.MarkerClusterGroup;
  crear.mockRestore();
  return { opciones, marcadores: grupo.getLayers() as L.Marker[] };
}

const claseDe = (marcador: L.Marker) => (marcador.options.icon as L.DivIcon).options.className;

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

  it('HU-02: el reporte en el último cuarto de su vigencia se atenúa, salvo en la evaluación', () => {
    const viejo = reporte('a', {
      creadoEn: new Date(Date.now() - 100 * 60_000).toISOString(),
      caducaEn: new Date(Date.now() + 20 * 60_000).toISOString(),
    });
    expect(claseDe(montarConGrupo([viejo]).marcadores[0]!)).toBe('marcador marcador--por-caducar');

    // Las instantáneas de la evaluación son de otro instante: su vigencia no se mide con el reloj.
    const evaluacion: ModoDeEvaluacion = { caja: AREA, alTocar: vi.fn() };
    expect(claseDe(montarConGrupo([viejo], evaluacion).marcadores[0]!)).toBe('marcador');
  });

  it('HU-14: con StrictMode (montaje doble) el mapa vuelto a crear dibuja los reportes dados desde el inicio', () => {
    const crear = vi.spyOn(L, 'markerClusterGroup');
    const evaluacion: ModoDeEvaluacion = { caja: AREA, alTocar: vi.fn() };
    render(
      <StrictMode>
        <Mapa
          reportes={[reporte('a'), reporte('b')]}
          calor={SIN_CALOR}
          zonas={[]}
          evaluacion={evaluacion}
        />
      </StrictMode>,
    );
    // El primer mapa se desmonta; el que queda es el último grupo creado.
    const grupo = crear.mock.results.at(-1)!.value as L.MarkerClusterGroup;
    crear.mockRestore();

    expect(grupo.getLayers()).toHaveLength(2);
  });
});

const AREA = {
  latitudMin: -16.52,
  latitudMax: -16.48,
  longitudMin: -68.16,
  longitudMax: -68.12,
};

describe('sincronización de los marcadores (HU-02)', () => {
  // Un grupo que pone cada marcador suelto en un mapa real, para que tenga su elemento.
  function grupoEnMapa() {
    const div = document.createElement('div');
    document.body.append(div);
    const mapa = L.map(div, { center: [-16.5, -68.13], zoom: 15 });
    const capas = new Set<L.Marker>();
    const grupo = {
      addLayers: (ms: L.Marker[]) => ms.forEach((m) => capas.add(m.addTo(mapa))),
      removeLayers: (ms: L.Marker[]) => ms.forEach((m) => capas.delete(m.remove())),
    } as unknown as L.MarkerClusterGroup;
    return { grupo, capas, cerrar: () => mapa.remove() };
  }

  const contexto = (cambios: Partial<Contexto> = {}): Contexto => ({
    presentar: () => ({ marcado: false, porCaducar: false }),
    etiquetar: (r) => `${r.codigoCategoria} ${r.estado}`,
    tocar: vi.fn(),
    animar: false,
    ahoraMs: Date.now(),
    ...cambios,
  });

  it('conserva los marcadores que siguen, quita los que se van y refresca los que cambian', () => {
    const { grupo, capas, cerrar } = grupoEnMapa();
    const dibujados = new Map<string, Dibujado>();
    const [a, b, c] = [reporte('a'), reporte('b'), reporte('c')];
    sincronizar(grupo, dibujados, [a, b, c], contexto());
    const [ma, mb] = [dibujados.get('a')!.marcador, dibujados.get('b')!.marcador];

    const bConfirmado = { ...b, estado: 'CONFIRMADO' as const };
    const cMovido = { ...c, publicLocation: { latitud: -16.49, longitud: -68.14 } };
    sincronizar(grupo, dibujados, [a, bConfirmado, cMovido, reporte('d')], contexto());

    expect(dibujados.get('a')!.marcador).toBe(ma);
    expect(dibujados.get('b')!.marcador).toBe(mb);
    expect(mb.options.title).toBe('jauria CONFIRMADO');
    expect(mb.getElement()!.getAttribute('title')).toBe('jauria CONFIRMADO');
    // El que cambió de lugar se vuelve a crear en el lugar nuevo.
    expect(dibujados.get('c')!.marcador.getLatLng().lat).toBe(-16.49);
    expect(capas.size).toBe(4);

    sincronizar(grupo, dibujados, [bConfirmado], contexto());
    expect([...capas]).toEqual([mb]);
    cerrar();
  });

  it('solo el reporte recién creado que llega en vivo entra animado, una vez', () => {
    const { grupo, cerrar } = grupoEnMapa();
    const dibujados = new Map<string, Dibujado>();
    const recien = reporte('nuevo', { creadoEn: new Date().toISOString() });
    sincronizar(grupo, dibujados, [reporte('a'), recien], contexto({ animar: true }));

    const elemento = dibujados.get('nuevo')!.marcador.getElement() as HTMLElement;
    expect(elemento.classList.contains('marcador--nuevo')).toBe(true);
    expect(dibujados.get('a')!.marcador.getElement()!.classList.contains('marcador--nuevo')).toBe(
      false,
    );
    elemento.dispatchEvent(new Event('animationend'));
    expect(elemento.classList.contains('marcador--nuevo')).toBe(false);

    // En la carga inicial nada entra animado.
    sincronizar(
      grupo,
      dibujados,
      [reporte('otro', { creadoEn: new Date().toISOString() })],
      contexto(),
    );
    expect(
      dibujados.get('otro')!.marcador.getElement()!.classList.contains('marcador--nuevo'),
    ).toBe(false);
    cerrar();
  });
});
