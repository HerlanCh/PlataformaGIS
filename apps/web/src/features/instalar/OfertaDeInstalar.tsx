import { X } from 'lucide-react';
import { useState } from 'react';
import { useEstado } from '../../estado.js';
import { TRAZO } from '../../ui/iconos.js';
import { useFormaDeInstalar } from './instalacion.js';

const CLAVE = 'alerta-lp:oferta-instalar';
const CLAVE_VISITAS = 'alerta-lp:visitas';

/** Una visita nueva empieza tras media hora sin abrir la app. */
export const PAUSA_ENTRE_VISITAS_MS = 30 * 60_000;

export interface Visitas {
  readonly cantidad: number;
  readonly ultimaMs: number;
}

/** Las visitas tras abrir la app ahora: suma una si pasó la pausa desde la última apertura. */
export function contarVisita(previas: Visitas | null, ahoraMs: number): Visitas {
  if (!previas) return { cantidad: 1, ultimaMs: ahoraMs };
  const nueva = ahoraMs - previas.ultimaMs >= PAUSA_ENTRE_VISITAS_MS;
  return { cantidad: previas.cantidad + (nueva ? 1 : 0), ultimaMs: ahoraMs };
}

/** Cuenta esta apertura y devuelve cuántas visitas lleva este navegador. */
function registrarVisita(): number {
  try {
    const previas = JSON.parse(localStorage.getItem(CLAVE_VISITAS) ?? 'null') as Visitas | null;
    const visitas = contarVisita(
      previas && typeof previas.cantidad === 'number' ? previas : null,
      Date.now(),
    );
    localStorage.setItem(CLAVE_VISITAS, JSON.stringify(visitas));
    return visitas.cantidad;
  } catch {
    return 1;
  }
}

function descartada(): boolean {
  try {
    return localStorage.getItem(CLAVE) === 'descartada';
  } catch {
    return false;
  }
}

/**
 * Una línea bajo el título del panel que ofrece instalar la app, hasta que se descarta. No aparece
 * en la primera visita: espera a que la persona haya reportado algo o vuelva otro día, para no
 * ocupar el lugar de los incidentes cuando todavía no sabe para qué sirve la app.
 */
export function OfertaDeInstalar() {
  const forma = useFormaDeInstalar();
  const abrirInstalar = useEstado((s) => s.abrirInstalar);
  const yaReporto = useEstado((s) => s.yaReporto);
  const [oculta, setOculta] = useState(descartada);
  const [visitas] = useState(registrarVisita);

  if (oculta || (forma !== 'aviso-del-navegador' && forma !== 'pasos-de-ios')) return null;
  if (!yaReporto && visitas < 2) return null;
  const descartar = () => {
    try {
      localStorage.setItem(CLAVE, 'descartada');
    } catch {
      // Sin almacenamiento, se oculta solo en esta visita.
    }
    setOculta(true);
  };

  return (
    <p className="oferta">
      <span>Instala la app.</span>
      <span className="oferta__acciones">
        <button type="button" className="boton-texto boton-texto--chico" onClick={abrirInstalar}>
          Cómo instalar
        </button>
        <button
          type="button"
          className="boton-redondo boton-redondo--chico boton-redondo--plano"
          onClick={descartar}
        >
          <X aria-hidden="true" size={18} strokeWidth={TRAZO} />
          <span className="solo-lector">No mostrar más</span>
        </button>
      </span>
    </p>
  );
}
