import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CENTRO_LA_PAZ } from '../domain/geo.js';
import type { ReportePublico } from '../domain/reportes.js';
import { useEstado } from '../estado.js';
import { infracciones } from '../pruebas/axe.js';
import { Avisos } from '../ui/Avisos.js';
import { Encabezado } from '../ui/Encabezado.js';
import { PanelCerca } from './cerca/PanelCerca.js';
import { HojaDeCategorias } from './reporte/HojaDeCategorias.js';
import { mensajeDeResultado, mensajeDeUbicacion } from './reporte/mensajes.js';

const reporte = (
  id: string,
  norteM: number,
  cambios: Partial<ReportePublico> = {},
): ReportePublico => ({
  id,
  codigoCategoria: 'bloqueo',
  estado: 'ACTIVO',
  publicLocation: {
    latitud: CENTRO_LA_PAZ.latitud + norteM / 111_195,
    longitud: CENTRO_LA_PAZ.longitud,
  },
  creadoEn: '2026-10-18T12:00:00.000Z',
  caducaEn: '2026-10-18T22:40:00.000Z',
  fuenteOficial: null,
  ...cambios,
});

const panel = (reportes: ReportePublico[], extra: Partial<Parameters<typeof PanelCerca>[0]> = {}) =>
  render(
    <PanelCerca
      reportes={reportes}
      desde={CENTRO_LA_PAZ}
      origen="gps"
      cargando={false}
      fallo={false}
      reintentar={vi.fn()}
      {...extra}
    />,
  );

beforeEach(() => {
  useEstado.setState({ hojaAbierta: false, pendientes: 0, aviso: null, conexion: 'conectando' });
  localStorage.removeItem('alerta-lp:panel-plegado');
  // jsdom no implementa <dialog>.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

describe('Cerca de ti (HU-02)', () => {
  // La vigencia muestra solo la hora si vence hoy: se fija el día de los reportes de ejemplo.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-18T16:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lista los incidentes del más cercano al más lejano, con distancia, estado y vencimiento', () => {
    panel([
      reporte('lejos', 1200, { codigoCategoria: 'accidente' }),
      reporte('cerca', 300, { estado: 'CONFIRMADO' }),
    ]);

    const filas = screen.getAllByRole('listitem');
    expect(filas.map((f) => f.textContent)).toEqual([
      'BloqueoConfirmadoa 300 mhasta 18:40',
      'AccidenteSin confirmara 1,2 kmhasta 18:40',
    ]);
  });

  it('muestra hasta cuatro estaciones y resume el resto', () => {
    panel(Array.from({ length: 9 }, (_, i) => reporte(`r${i}`, i * 100)));

    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText('y 5 incidentes más en el mapa')).toBeTruthy();
  });

  it('en escritorio muestra hasta ocho estaciones y deja a la vista desde hace cuánto', () => {
    const oyentes = new Set<() => void>();
    const pantalla = { ancho: 1280 };
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      get matches() {
        return consulta === '(min-width: 960px)' && pantalla.ancho >= 960;
      },
      addEventListener: (_: string, oyente: () => void) => oyentes.add(oyente),
      removeEventListener: (_: string, oyente: () => void) => oyentes.delete(oyente),
    }));
    useEstado.getState().quitarFiltros();
    panel(Array.from({ length: 11 }, (_, i) => reporte(`r${i}`, i * 100)));

    expect(screen.getAllByRole('listitem')).toHaveLength(9);
    expect(screen.getByText('y 3 incidentes más en el mapa')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '3 horas' }));
    expect(useEstado.getState().filtros.antiguedad).toBe('tres-horas');

    // Al angostar la ventana vuelve a la lista del teléfono, sin el selector.
    pantalla.ancho = 800;
    act(() => oyentes.forEach((oyente) => oyente()));
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByRole('radio', { name: '3 horas' })).toBeNull();
    useEstado.getState().quitarFiltros();
    vi.unstubAllGlobals();
  });

  it('sin GPS no promete cercanía: mide desde el centro del mapa y ofrece usar la ubicación', () => {
    panel([reporte('a', 300)], { origen: 'mapa' });

    expect(screen.getByRole('heading', { name: 'En esta zona' })).toBeTruthy();
    expect(screen.getByText('a 300 m del centro')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Usar mi ubicación' })).toBeTruthy();
  });

  it('dice que todo está tranquilo si no hay incidentes', () => {
    panel([]);

    expect(screen.getByText(/Todo tranquilo en esta zona/)).toBeTruthy();
  });

  it('muestra la carga y, si falla, permite reintentar', () => {
    const reintentar = vi.fn();
    const { rerender } = panel([], { cargando: true });
    expect(screen.getByLabelText('Cargando incidentes')).toBeTruthy();

    rerender(
      <PanelCerca
        reportes={[]}
        desde={CENTRO_LA_PAZ}
        origen="gps"
        cargando={false}
        fallo
        reintentar={reintentar}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(reintentar).toHaveBeenCalledOnce();
  });

  it('HU-05: indica los reportes pendientes de envío', () => {
    useEstado.setState({ pendientes: 2 });
    panel([]);

    expect(screen.getByText('2 reportes pendientes de envío')).toBeTruthy();
  });

  it('el botón Reportar abre la hoja de categorías', () => {
    panel([]);

    fireEvent.click(screen.getByRole('button', { name: 'Reportar' }));

    expect(useEstado.getState().hojaAbierta).toBe(true);
  });

  it('HU-02: el asa pliega la lista para ver el mapa y la vuelve a desplegar', () => {
    const { container } = panel([reporte('a', 200), reporte('b', 400)], { origen: 'mapa' });
    const seccion = container.querySelector('section')!;

    fireEvent.click(screen.getByRole('button', { name: 'Bajar la lista para ver el mapa' }));
    expect(seccion.classList.contains('panel--plegado')).toBe(true);
    expect(screen.getByRole('heading').textContent).toBe('En esta zona · 2 incidentes');

    fireEvent.click(screen.getByRole('button', { name: 'Subir la lista' }));
    expect(seccion.classList.contains('panel--plegado')).toBe(false);
  });

  it('HU-02: deslizar el asa hacia abajo pliega la lista y hacia arriba la despliega', () => {
    const { container } = panel([reporte('a', 200)]);
    const seccion = container.querySelector('section')!;
    const asa = screen.getByRole('button', { name: /lista/ });

    fireEvent.pointerDown(asa, { clientY: 100 });
    fireEvent.pointerUp(asa, { clientY: 180 });
    fireEvent.click(asa);
    expect(seccion.classList.contains('panel--plegado')).toBe(true);
    expect(asa.getAttribute('aria-expanded')).toBe('false');

    fireEvent.pointerDown(asa, { clientY: 180 });
    fireEvent.pointerUp(asa, { clientY: 100 });
    fireEvent.click(asa);
    expect(seccion.classList.contains('panel--plegado')).toBe(false);
  });

  it('HU-02: recuerda entre visitas si la lista quedó plegada', () => {
    const primera = panel([reporte('a', 200)]);
    fireEvent.click(screen.getByRole('button', { name: 'Bajar la lista para ver el mapa' }));
    primera.unmount();

    const segunda = panel([reporte('a', 200)]);
    expect(segunda.container.querySelector('section')!.classList).toContain('panel--plegado');

    fireEvent.click(screen.getByRole('button', { name: 'Subir la lista' }));
    segunda.unmount();
    panel([reporte('a', 200)]);
    expect(screen.getByRole('button', { name: 'Bajar la lista para ver el mapa' })).toBeTruthy();
  });

  it('no tiene infracciones de accesibilidad', async () => {
    const { container } = panel([reporte('a', 200)]);

    expect(await infracciones(container)).toEqual([]);
  });
});

describe('Hoja de categorías (HU-01: dos toques)', () => {
  it('ofrece las cinco categorías y envía la elegida', () => {
    const alElegir = vi.fn();
    useEstado.setState({ hojaAbierta: true });
    render(<HojaDeCategorias alElegir={alElegir} />);

    const botones = screen.getAllByRole('button', { name: /Se muestra \d+ h/ });
    fireEvent.click(screen.getByRole('button', { name: /Bloqueo o protesta vial/ }));

    expect(botones).toHaveLength(5);
    expect(alElegir).toHaveBeenCalledWith('bloqueo');
  });

  it('se cierra con el botón, con un toque en el fondo y al cerrarse el diálogo', () => {
    useEstado.setState({ hojaAbierta: true });
    const { container } = render(<HojaDeCategorias alElegir={vi.fn()} />);
    const dialogo = container.querySelector('dialog')!;

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(useEstado.getState().hojaAbierta).toBe(false);
    expect(dialogo.hasAttribute('open')).toBe(false);

    act(() => useEstado.setState({ hojaAbierta: true }));
    fireEvent.click(dialogo);
    expect(useEstado.getState().hojaAbierta).toBe(false);

    act(() => useEstado.setState({ hojaAbierta: true }));
    fireEvent(dialogo, new Event('close'));
    expect(useEstado.getState().hojaAbierta).toBe(false);
  });

  it('no tiene infracciones de accesibilidad', async () => {
    useEstado.setState({ hojaAbierta: true });
    const { container } = render(<HojaDeCategorias alElegir={vi.fn()} />);

    expect(await infracciones(container)).toEqual([]);
  });
});

describe('Encabezado y avisos', () => {
  it('muestra el estado del tiempo real y la leyenda de los tipos de incidente', () => {
    useEstado.setState({ conexion: 'en-vivo' });
    render(<Encabezado />);

    expect(screen.getByText('En vivo')).toBeTruthy();
    expect(screen.getByRole('list', { name: /Tipos de incidente/ }).children).toHaveLength(5);
  });

  it('el encabezado con la leyenda no tiene infracciones de accesibilidad', async () => {
    const { container } = render(<Encabezado />);

    expect(await infracciones(container)).toEqual([]);
  });

  it('un aviso se anuncia y desaparece solo', () => {
    vi.useFakeTimers();
    render(<Avisos />);

    act(() => useEstado.getState().avisar('exito', 'Reporte enviado.'));
    expect(screen.getByText('Reporte enviado.')).toBeTruthy();
    act(() => vi.advanceTimersByTime(6100));
    vi.useRealTimers();

    expect(screen.queryByText('Reporte enviado.')).toBeNull();
  });

  it('HU-01: el aviso de un reporte en espera ofrece deshacerlo y dura lo que su plazo', () => {
    vi.useFakeTimers();
    const alDeshacer = vi.fn();
    render(<Avisos />);

    act(() => useEstado.getState().avisarConDeshacer('Reportando el robo…', alDeshacer, 5000));
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(alDeshacer).toHaveBeenCalledOnce();
    expect(screen.queryByText('Reportando el robo…')).toBeNull();

    act(() => useEstado.getState().avisarConDeshacer('Reportando el robo…', alDeshacer, 5000));
    act(() => vi.advanceTimersByTime(5100));
    vi.useRealTimers();
    expect(screen.queryByText('Reportando el robo…')).toBeNull();
  });
});

describe('mensajes al reportar', () => {
  it.each([
    [{ tipo: 'CREADO', idReporte: 'r' } as const, 'exito', 'Reporte enviado'],
    [{ tipo: 'DUPLICADO', idReporte: 'r' } as const, 'exito', 'confirmación'],
    [{ tipo: 'PROPIO_EXISTENTE', idReporte: 'r' } as const, 'info', 'Ya tienes'],
    [{ tipo: 'PENDIENTE' } as const, 'info', 'Sin señal'],
    [
      { tipo: 'RECHAZADO', codigo: 'FUERA_DEL_AREA_DE_SERVICIO', reintentarEnS: null } as const,
      'problema',
      'La Paz y El Alto',
    ],
    [
      { tipo: 'RECHAZADO', codigo: 'LIMITE_EXCEDIDO', reintentarEnS: 130 } as const,
      'problema',
      'en 3 min',
    ],
    [
      { tipo: 'RECHAZADO', codigo: 'LIMITE_EXCEDIDO', reintentarEnS: null } as const,
      'problema',
      'de nuevo.',
    ],
    [{ tipo: 'RECHAZADO', codigo: 'OTRO', reintentarEnS: null } as const, 'problema', 'No se pudo'],
  ])('%o', (resultado, tono, texto) => {
    const mensaje = mensajeDeResultado(resultado);

    expect(mensaje.tono).toBe(tono);
    expect(mensaje.texto).toContain(texto);
  });

  it('distingue el permiso de ubicación denegado de otros fallos del GPS', () => {
    expect(mensajeDeUbicacion({ code: 1 } as GeolocationPositionError).texto).toContain(
      'Activa la ubicación',
    );
    expect(mensajeDeUbicacion(null).texto).toContain('No pudimos obtener');
  });
});
