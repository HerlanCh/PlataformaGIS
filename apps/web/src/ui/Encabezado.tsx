import { BarChart3, BellRing, EyeOff, ShieldCheck } from 'lucide-react';
import { CATEGORIAS } from '../domain/categorias.js';
import { useEstado } from '../estado.js';
import type { EstadoDeConexion } from '../services/tiempo-real.js';
import { Estacion } from './Estacion.js';
import { TRAZO } from './iconos.js';

const TEXTO_DE_CONEXION: Record<EstadoDeConexion, string> = {
  'en-vivo': 'En vivo',
  conectando: 'Conectando…',
  'sin-conexion': 'Sin conexión',
};

/**
 * La leyenda del mapa, que también filtra: un chip por tipo de incidente, con su estación y su
 * pictograma. Un toque lo oculta o lo vuelve a mostrar, sin abrir la hoja de filtros.
 */
function Leyenda() {
  const ocultas = useEstado((s) => s.filtros.ocultas);
  const alternarLinea = useEstado((s) => s.alternarLinea);
  return (
    <ul
      className="leyenda"
      aria-label="Tipos de incidente en el mapa: toca uno para ocultarlo o mostrarlo"
    >
      {CATEGORIAS.map((c) => {
        const visible = !ocultas.includes(c.codigo);
        return (
          <li key={c.codigo}>
            <button
              type="button"
              className="chip"
              aria-pressed={visible}
              onClick={() => alternarLinea(c.codigo)}
            >
              <Estacion color={c.color} estado="CONFIRMADO" tamano={24} codigo={c.codigo} />
              {c.corto}
              {/* Oculto: el ojo tachado lo dice sin depender del color. */}
              {!visible && <EyeOff aria-hidden="true" size={16} strokeWidth={TRAZO} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Cabecera: el nombre, el estado del tiempo real, las zonas suscritas, la leyenda que filtra y la
 * franja de la red. Una línea apagada por los filtros se ve rayada en la franja.
 */
export function Encabezado() {
  const conexion = useEstado((s) => s.conexion);
  const ocultas = useEstado((s) => s.filtros.ocultas);
  const abrirZonas = useEstado((s) => s.abrirZonas);
  const esModerador = useEstado((s) => s.esModerador);
  return (
    <header className="encabezado">
      <div className="encabezado__fila">
        <div>
          <h1 className="encabezado__nombre">Alerta LP</h1>
          <p className="encabezado__lugar">La Paz · El Alto</p>
        </div>
        <div className="encabezado__acciones">
          <p className="conexion" data-estado={conexion} role="status" aria-live="polite">
            <span className="conexion__punto" aria-hidden="true" />
            {TEXTO_DE_CONEXION[conexion]}
          </p>
          <button
            type="button"
            className="boton-redondo boton-redondo--chico boton-redondo--plano"
            onClick={abrirZonas}
          >
            <BellRing aria-hidden="true" size={20} strokeWidth={TRAZO} />
            <span className="solo-lector">Mis zonas</span>
          </button>
          <a
            className="boton-redondo boton-redondo--chico boton-redondo--plano"
            href="/datos-abiertos"
          >
            <BarChart3 aria-hidden="true" size={20} strokeWidth={TRAZO} />
            <span className="solo-lector">Datos abiertos</span>
          </a>
          {esModerador && (
            <a
              className="boton-redondo boton-redondo--chico boton-redondo--plano"
              href="/moderacion"
            >
              <ShieldCheck aria-hidden="true" size={20} strokeWidth={TRAZO} />
              <span className="solo-lector">Moderación</span>
            </a>
          )}
        </div>
      </div>
      <Leyenda />
      {/* La franja es la firma de la red; lo que dice para el lector ya lo dice la leyenda. */}
      <div className="red" aria-hidden="true">
        {CATEGORIAS.map((c) => (
          <span
            key={c.codigo}
            className="red__linea"
            data-oculta={ocultas.includes(c.codigo) || undefined}
            style={{ '--linea': c.color } as React.CSSProperties}
          />
        ))}
      </div>
    </header>
  );
}
