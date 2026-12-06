import L from 'leaflet';
import 'leaflet.markercluster';
import { LocateFixed } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { AREA_DE_SERVICIO, CENTRO_LA_PAZ, ZOOM_INICIAL } from '../../domain/geo.js';
import type { Caja } from '../../domain/geo.js';
import type { ReportePublico } from '../../domain/reportes.js';
import { useEstado } from '../../estado.js';
import type { Zona } from '../../services/zonas.js';
import { TRAZO } from '../../ui/iconos.js';
import { BarraDeCalor, HerramientasDelMapa } from '../calor/ControlesDeCalor.js';
import type { CeldaDeCalor } from '../calor/usarMapaDeCalor.js';
import { leerPosicion } from '../reporte/usarReportar.js';
import {
  useCapaDeCalor,
  useCapaDeZonas,
  useDestino,
  useEnfoque,
  useZonaEnEdicion,
} from './capas.js';
import { iconoDeGrupo, useMarcadores, ZOOM_SIN_GRUPOS } from './marcadores.js';
import type { ModoDeEvaluacion } from './marcadores.js';

/** Espera tras el último movimiento antes de pedir la ventana nueva. */
const ESPERA_MS = 300;

const cajaDe = (mapa: L.Map): Caja => {
  const b = mapa.getBounds();
  return {
    latitudMin: b.getSouth(),
    latitudMax: b.getNorth(),
    longitudMin: b.getWest(),
    longitudMax: b.getEast(),
  };
};

/** Estado de la consulta del mapa de calor, para la barra del historial. */
export interface Calor {
  readonly celdas: readonly CeldaDeCalor[] | null;
  readonly cargando: boolean;
  readonly fallo: boolean;
}

export type { ModoDeEvaluacion } from './marcadores.js';

interface PropsMapa {
  readonly reportes: readonly ReportePublico[];
  readonly calor: Calor;
  readonly zonas: readonly Zona[];
  readonly evaluacion?: ModoDeEvaluacion;
  /** Lo que flota sobre el mapa además de sus controles. */
  readonly children?: ReactNode;
}

interface PropsControles {
  readonly mapaRef: RefObject<L.Map | null>;
  readonly calor: Calor;
  readonly conCalor: boolean;
  readonly editandoZona: boolean;
}

/** Lo que el mapa normal tiene encima y el de evaluación no: herramientas, historial y ubicarse. */
function ControlesDelMapa({ mapaRef, calor, conCalor, editandoZona }: PropsControles) {
  const centrarEnMi = async () => {
    try {
      const punto = await leerPosicion();
      useEstado.getState().fijarPosicion(punto);
      mapaRef.current?.flyTo([punto.latitud, punto.longitud], 16, { duration: 0.6 });
    } catch {
      useEstado.getState().avisar('problema', 'No pudimos obtener tu ubicación.');
    }
  };
  return (
    <>
      {!editandoZona && <HerramientasDelMapa />}
      {editandoZona && <span className="mira" aria-hidden="true" />}
      {conCalor && (
        <BarraDeCalor
          cantidad={calor.celdas?.length ?? null}
          cargando={calor.cargando}
          fallo={calor.fallo}
        />
      )}
      <button
        type="button"
        className="boton-redondo mapa__ubicarme"
        onClick={() => void centrarEnMi()}
      >
        <LocateFixed aria-hidden="true" size={22} strokeWidth={TRAZO} />
        <span className="solo-lector">Centrar en mi ubicación</span>
      </button>
    </>
  );
}

/** Sin modo de evaluación, el mapa sigue la ventana visible; con él, encuadra su zona y no la sigue. */
function encuadrar(mapa: L.Map, evaluacion: ModoDeEvaluacion | undefined): () => void {
  if (evaluacion) {
    const { latitudMin, longitudMin, latitudMax, longitudMax } = evaluacion.caja;
    mapa.fitBounds([
      [latitudMin, longitudMin],
      [latitudMax, longitudMax],
    ]);
    return () => undefined;
  }
  let espera: ReturnType<typeof setTimeout> | undefined;
  const avisarVentana = () => {
    clearTimeout(espera);
    espera = setTimeout(() => useEstado.getState().fijarVentana(cajaDe(mapa)), ESPERA_MS);
  };
  mapa.on('moveend', avisarVentana);
  useEstado.getState().fijarVentana(cajaDe(mapa));
  return () => clearTimeout(espera);
}

/** Mapa de OpenStreetMap con los reportes de la ventana como estaciones de su línea. */
export function Mapa({ reportes, calor, zonas, evaluacion, children }: PropsMapa) {
  const contenedor = useRef<HTMLDivElement>(null);
  const evaluacionRef = useRef(evaluacion);
  evaluacionRef.current = evaluacion;
  const mapaRef = useRef<L.Map | null>(null);
  const grupoRef = useRef<L.MarkerClusterGroup | null>(null);
  const yoRef = useRef<L.CircleMarker | null>(null);
  const posicion = useEstado((s) => s.posicion);
  const conCalor = useEstado((s) => s.capa === 'calor');
  const editandoZona = useEstado((s) => s.zonaEnEdicion !== null);

  useEffect(() => {
    if (!contenedor.current) return;
    const mapa = L.map(contenedor.current, {
      center: [CENTRO_LA_PAZ.latitud, CENTRO_LA_PAZ.longitud],
      zoom: ZOOM_INICIAL,
      minZoom: 11,
      zoomControl: false,
      maxBounds: L.latLngBounds(
        [AREA_DE_SERVICIO.latitudMin - 0.1, AREA_DE_SERVICIO.longitudMin - 0.1],
        [AREA_DE_SERVICIO.latitudMax + 0.1, AREA_DE_SERVICIO.longitudMax + 0.1],
      ),
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'teselas',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa);
    L.control
      .zoom({ position: 'topright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' })
      .addTo(mapa);
    // La cabecera no tiene lugar en el teléfono: privacidad y términos van con los créditos del mapa.
    mapa.attributionControl.setPrefix('<a href="/privacidad">Privacidad y términos</a> | Leaflet');
    const grupo = L.markerClusterGroup({
      iconCreateFunction: iconoDeGrupo,
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      disableClusteringAtZoom: ZOOM_SIN_GRUPOS,
    }).addTo(mapa);

    const dejarDeSeguir = encuadrar(mapa, evaluacionRef.current);
    // El mapa cambia de alto sin que cambie la ventana (al plegar el panel «Cerca de ti»).
    const observador =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => mapa.invalidateSize());
    observador?.observe(contenedor.current);

    mapaRef.current = mapa;
    grupoRef.current = grupo;
    return () => {
      observador?.disconnect();
      dejarDeSeguir();
      mapa.remove();
      mapaRef.current = null;
      grupoRef.current = null;
    };
  }, []);

  useMarcadores(grupoRef, reportes, evaluacion);

  useCapaDeCalor(mapaRef, grupoRef, calor.celdas, conCalor && !evaluacion);
  useCapaDeZonas(mapaRef, zonas);
  useZonaEnEdicion(mapaRef);
  useEnfoque(mapaRef);
  useDestino(mapaRef);

  useEffect(() => {
    const mapa = mapaRef.current;
    if (!mapa || !posicion) return;
    const latLng: L.LatLngTuple = [posicion.latitud, posicion.longitud];
    yoRef.current ??= L.circleMarker(latLng, { radius: 8, className: 'yo' }).addTo(mapa);
    yoRef.current.setLatLng(latLng);
  }, [posicion]);

  return (
    <section className="mapa" aria-label="Mapa de incidentes">
      <div
        ref={contenedor}
        className="mapa__lienzo"
        role="application"
        aria-label="Mapa de incidentes"
      />
      {!evaluacion && (
        <ControlesDelMapa
          mapaRef={mapaRef}
          calor={calor}
          conCalor={conCalor}
          editandoZona={editandoZona}
        />
      )}
      {children}
    </section>
  );
}
