import { CloudOff, LocateFixed, RotateCw } from 'lucide-react';
import { useRef, useState } from 'react';
import { categoriaDe } from '../../domain/categorias.js';
import { ANTIGUEDADES } from '../../domain/filtros.js';
import { distanciaM, formatearDistancia } from '../../domain/geo.js';
import type { Punto } from '../../domain/geo.js';
import { vigenciaDe } from '../../domain/reportes.js';
import type { ReportePublico } from '../../domain/reportes.js';
import { useEstado } from '../../estado.js';
import { Estacion } from '../../ui/Estacion.js';
import { TRAZO } from '../../ui/iconos.js';
import { Segmentado } from '../../ui/Segmentado.js';
import { usarEscritorio } from '../../ui/usarEscritorio.js';
import { OfertaDeInstalar } from '../instalar/OfertaDeInstalar.js';
import { leerPosicion } from '../reporte/usarReportar.js';

/** Estaciones que caben en el diagrama de un teléfono (390 × 844) sin cortar una fila. */
export const MAXIMO_EN_TELEFONO = 4;

/** En escritorio el panel ocupa todo el alto: caben el doble. */
export const MAXIMO_EN_ESCRITORIO = 8;

interface Fila {
  readonly reporte: ReportePublico;
  readonly metros: number;
}

/** Los más cercanos al origen, del más cercano al más lejano. */
export function cercanos(reportes: readonly ReportePublico[], desde: Punto): Fila[] {
  return reportes
    .map((reporte) => ({ reporte, metros: distanciaM(desde, reporte.publicLocation) }))
    .sort((a, b) => a.metros - b.metros);
}

/** De dónde se miden las distancias: la posición del GPS o, sin ella, el centro del mapa. */
export type Origen = 'gps' | 'mapa';

interface PropsPanel {
  readonly reportes: readonly ReportePublico[];
  /** Reportes de la ventana que los filtros esconden. */
  readonly ocultos?: number;
  readonly desde: Punto;
  readonly origen: Origen;
  readonly cargando: boolean;
  readonly fallo: boolean;
  readonly reintentar: () => void;
}

async function usarMiUbicacion(): Promise<void> {
  const { fijarPosicion, avisar } = useEstado.getState();
  try {
    fijarPosicion(await leerPosicion());
  } catch {
    avisar('problema', 'No pudimos obtener tu ubicación.');
  }
}

/** Una estación del diagrama: su tramo de color, el estado, la distancia y hasta cuándo se muestra. */
function FilaEstacion({ fila, conGps }: { readonly fila: Fila; readonly conGps: boolean }) {
  const { reporte, metros } = fila;
  const categoria = categoriaDe(reporte.codigoCategoria);
  const confirmado = reporte.estado === 'CONFIRMADO';
  return (
    <li>
      <button
        type="button"
        className="diagrama__fila"
        style={{ '--linea': categoria.color } as React.CSSProperties}
        onClick={() => useEstado.getState().abrirDetalle(reporte.id)}
      >
        <span className="diagrama__tramo" aria-hidden="true">
          <Estacion
            color={categoria.color}
            estado={confirmado ? 'CONFIRMADO' : 'ACTIVO'}
            codigo={categoria.codigo}
          />
        </span>
        <span className="diagrama__texto">
          <span className="diagrama__nombre">{categoria.corto}</span>
          <span className="diagrama__estado">{confirmado ? 'Confirmado' : 'Sin confirmar'}</span>
        </span>
        <span className="diagrama__datos">
          <span className="diagrama__distancia">
            a {formatearDistancia(metros)}
            {conGps ? '' : ' del centro'}
          </span>
          <span className="diagrama__vence">hasta {vigenciaDe(reporte.caducaEn)}</span>
        </span>
      </button>
    </li>
  );
}

interface PropsDiagrama {
  readonly filas: readonly Fila[];
  readonly resto: number;
  readonly conGps: boolean;
  readonly cargando: boolean;
  readonly fallo: boolean;
  readonly reintentar: () => void;
}

/** El diagrama de la línea, o el estado que toque: error, carga o zona tranquila. */
function Diagrama({ filas, resto, conGps, cargando, fallo, reintentar }: PropsDiagrama) {
  if (filas.length === 0 && fallo) {
    return (
      <div className="panel__vacio">
        <p>No pudimos cargar los incidentes de esta zona.</p>
        <button type="button" className="boton-texto" onClick={reintentar}>
          <RotateCw aria-hidden="true" size={18} strokeWidth={TRAZO} /> Reintentar
        </button>
      </div>
    );
  }
  if (filas.length === 0 && cargando) {
    return (
      <ol className="diagrama" aria-busy="true" aria-label="Cargando incidentes">
        {[0, 1, 2].map((i) => (
          <li key={i} className="diagrama__fila diagrama__fila--cargando" />
        ))}
      </ol>
    );
  }
  if (filas.length === 0) {
    return (
      <p className="panel__vacio">Todo tranquilo en esta zona. Si ves un incidente, repórtalo.</p>
    );
  }
  return (
    <ol className="diagrama">
      {filas.map((fila) => (
        <FilaEstacion key={fila.reporte.id} fila={fila} conGps={conGps} />
      ))}
      {resto > 0 && (
        <li className="diagrama__mas">
          y {resto} {resto === 1 ? 'incidente más' : 'incidentes más'} en el mapa
        </li>
      )}
    </ol>
  );
}

/** Un filtro olvidado no debe parecer una zona sin incidentes: se dice cuántos esconde. */
function Ocultos({ cantidad }: { readonly cantidad: number }) {
  const quitarFiltros = useEstado((s) => s.quitarFiltros);
  if (cantidad === 0) return null;
  return (
    <p className="ocultos">
      {cantidad === 1 ? '1 incidente oculto' : `${cantidad} incidentes ocultos`} por los filtros
      <button type="button" className="boton-texto boton-texto--chico" onClick={quitarFiltros}>
        Quitar filtros
      </button>
    </p>
  );
}

/**
 * En escritorio sobra lugar para tener a la vista desde hace cuánto se muestran los incidentes,
 * sin abrir la hoja de filtros; los tipos ya están a la vista en la leyenda del encabezado.
 */
function Antiguedad() {
  const antiguedad = useEstado((s) => s.filtros.antiguedad);
  const fijarAntiguedad = useEstado((s) => s.fijarAntiguedad);
  return (
    <div className="panel__filtros">
      <Segmentado
        etiqueta="Reportados en"
        opciones={ANTIGUEDADES}
        valor={antiguedad}
        alCambiar={fijarAntiguedad}
      />
    </div>
  );
}

function Pendientes({ cantidad }: { readonly cantidad: number }) {
  if (cantidad === 0) return null;
  return (
    <output className="pendientes">
      <CloudOff aria-hidden="true" size={18} strokeWidth={TRAZO} />
      {cantidad === 1 ? '1 reporte pendiente de envío' : `${cantidad} reportes pendientes de envío`}
    </output>
  );
}

/** El título del panel; plegado, dice cuántos incidentes esconde la lista (`cantidad` > 0). */
function Titulo({ conGps, cantidad }: { readonly conGps: boolean; readonly cantidad: number }) {
  return (
    <h2 id="titulo-cerca" className="panel__titulo">
      {conGps ? 'Cerca de ti' : 'En esta zona'}
      {cantidad > 0 && (
        <span className="panel__cuenta">
          {' · '}
          {cantidad} {cantidad === 1 ? 'incidente' : 'incidentes'}
        </span>
      )}
    </h2>
  );
}

/** Desplazamiento vertical (px) que cuenta como deslizar el asa y no como un toque. */
const UMBRAL_DESLIZAR = 24;

const CLAVE_PLEGADO = 'alerta-lp:panel-plegado';

function leerPlegado(): boolean {
  try {
    return localStorage.getItem(CLAVE_PLEGADO) === 'si';
  } catch {
    return false;
  }
}

function guardarPlegado(plegado: boolean): void {
  try {
    if (plegado) localStorage.setItem(CLAVE_PLEGADO, 'si');
    else localStorage.removeItem(CLAVE_PLEGADO);
  } catch {
    // Sin almacenamiento, el panel se recuerda solo en esta visita.
  }
}

/**
 * El asa del panel en el teléfono: un toque pliega o despliega la lista, deslizar hacia abajo la
 * pliega y hacia arriba la despliega. Así el mapa recupera la pantalla. La elección se recuerda
 * entre visitas.
 */
function usarAsa() {
  const [plegado, fijarEstado] = useState(leerPlegado);
  const fijarPlegado = (valor: boolean) => {
    guardarPlegado(valor);
    fijarEstado(valor);
  };
  const inicio = useRef<number | null>(null);
  const deslizo = useRef(false);

  const eventos = {
    onPointerDown: (e: React.PointerEvent) => {
      inicio.current = e.clientY;
      deslizo.current = false;
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (inicio.current === null) return;
      const delta = e.clientY - inicio.current;
      inicio.current = null;
      if (Math.abs(delta) < UMBRAL_DESLIZAR) return;
      deslizo.current = true;
      fijarPlegado(delta > 0);
    },
    onClick: () => {
      // El deslizamiento ya decidió: el clic que le sigue no debe deshacerlo.
      if (deslizo.current) {
        deslizo.current = false;
        return;
      }
      fijarPlegado(!plegado);
    },
  };
  return { plegado, eventos };
}

/**
 * «Cerca de ti» dibujado como el diagrama de una línea: cada fila es una estación sobre el tramo de
 * su color, con la distancia y la vigencia alineadas a la derecha. Sin GPS no promete cercanía:
 * se titula «En esta zona» y mide desde el centro del mapa. Debajo, el botón de reportar con el
 * mismo peso que la lista. En escritorio la lista es más larga y la antigüedad queda a la vista.
 */
export function PanelCerca({
  reportes,
  ocultos = 0,
  desde,
  origen,
  cargando,
  fallo,
  reintentar,
}: PropsPanel) {
  const abrirHoja = useEstado((s) => s.abrirHoja);
  const pendientes = useEstado((s) => s.pendientes);
  const escritorio = usarEscritorio();
  const todas = cercanos(reportes, desde);
  const filas = todas.slice(0, escritorio ? MAXIMO_EN_ESCRITORIO : MAXIMO_EN_TELEFONO);
  const resto = todas.length - filas.length;
  const conGps = origen === 'gps';
  const asa = usarAsa();

  return (
    <section
      className={asa.plegado ? 'panel panel--plegado' : 'panel'}
      aria-labelledby="titulo-cerca"
    >
      <button
        type="button"
        className="panel__asa"
        aria-expanded={!asa.plegado}
        aria-controls="lista-cerca"
        aria-label={asa.plegado ? 'Subir la lista' : 'Bajar la lista para ver el mapa'}
        {...asa.eventos}
      >
        <span className="panel__agarradera" aria-hidden="true" />
      </button>
      <div className="panel__cabecera">
        <Titulo conGps={conGps} cantidad={asa.plegado ? todas.length : 0} />
        {!conGps && (
          <button
            type="button"
            className="boton-texto boton-texto--chico"
            onClick={() => void usarMiUbicacion()}
          >
            <LocateFixed aria-hidden="true" size={18} strokeWidth={TRAZO} /> Usar mi ubicación
          </button>
        )}
      </div>

      <div id="lista-cerca" className="panel__plegable">
        {escritorio && <Antiguedad />}
        <OfertaDeInstalar />
        <Ocultos cantidad={ocultos} />
        <Diagrama
          filas={filas}
          resto={resto}
          conGps={conGps}
          cargando={cargando}
          fallo={fallo}
          reintentar={reintentar}
        />
      </div>

      <div className="panel__accion">
        <Pendientes cantidad={pendientes} />
        <button type="button" className="boton-reportar" onClick={abrirHoja}>
          {/* Reportar es agregar una estación a la red. */}
          <Estacion color="var(--linea-amarilla)" estado="ACTIVO" tamano={26} />
          Reportar
        </button>
      </div>
    </section>
  );
}
