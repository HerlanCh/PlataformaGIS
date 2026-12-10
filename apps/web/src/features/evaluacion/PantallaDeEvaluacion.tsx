import { CircleCheck } from 'lucide-react';
import { createElement, useState } from 'react';
import { Pagina } from '../../ui/Pagina.js';
import { TRAZO } from '../../ui/iconos.js';
import { Segmentado } from '../../ui/Segmentado.js';
import { useAcceso } from '../moderacion/usarModeracion.js';
import { Etiquetado } from './Etiquetado.js';
import { Instantaneas } from './Instantaneas.js';
import { TareaCronometrada } from './TareaCronometrada.js';
import { Verificacion } from './Verificacion.js';
import {
  ESCENARIOS,
  METAS,
  useInstantaneas,
  useSesiones,
  useVerificaciones,
} from './usarEvaluacion.js';
import type { Herramienta, PropsHerramienta } from './usarEvaluacion.js';

/** En el orden del protocolo: primero se etiqueta, después se congelan E1 y E2 con su clave. */
const HERRAMIENTAS = [
  { valor: 'etiquetado', nombre: 'Etiquetar' },
  { valor: 'instantaneas', nombre: 'Congelar' },
  { valor: 'tarea', nombre: 'Sesiones' },
  { valor: 'verificacion', nombre: 'Verificar' },
] as const satisfies readonly { valor: Herramienta; nombre: string }[];

const PANTALLAS: Readonly<Record<Herramienta, (props: PropsHerramienta) => React.JSX.Element>> = {
  etiquetado: Etiquetado,
  instantaneas: Instantaneas,
  tarea: TareaCronometrada,
  verificacion: Verificacion,
};

const GUARDADA = 'evaluacion.herramienta';

/** La última herramienta usada en este dispositivo: el investigador vuelve a donde estaba. */
function herramientaGuardada(): Herramienta {
  try {
    const valor = localStorage.getItem(GUARDADA);
    if (HERRAMIENTAS.some((h) => h.valor === valor)) return valor as Herramienta;
  } catch {
    // Sin almacenamiento (ventana privada): se empieza por el primer paso.
  }
  return 'etiquetado';
}

function guardarHerramienta(herramienta: Herramienta) {
  try {
    localStorage.setItem(GUARDADA, herramienta);
  } catch {
    // Es una comodidad: sin almacenamiento no pasa nada.
  }
}

interface Cifra {
  readonly herramienta: Herramienta;
  readonly etiqueta: string;
  readonly hechas: number | undefined;
  readonly meta: number;
}

/**
 * El avance del piloto de un vistazo: escenarios con clave, participantes con las dos tareas y
 * reportes verificados. Cada cifra lleva a la herramienta que la mueve.
 */
function Avance({ alIr }: PropsHerramienta) {
  const instantaneas = useInstantaneas().data?.instantaneas;
  const sesiones = useSesiones().data;
  const verificaciones = useVerificaciones().data;
  const cifras: readonly Cifra[] = [
    {
      herramienta: 'instantaneas',
      etiqueta: 'Escenarios con clave',
      hechas: instantaneas
        ? ESCENARIOS.filter((n) => instantaneas.some((i) => i.nombre === n && i.clave.length > 0))
            .length
        : undefined,
      meta: ESCENARIOS.length,
    },
    {
      herramienta: 'tarea',
      etiqueta: 'Participantes completos',
      hechas: sesiones?.filter((s) => s.tareas.every((t) => t.terminadaEn)).length,
      meta: METAS.participantes,
    },
    {
      herramienta: 'verificacion',
      etiqueta: 'Reportes verificados',
      hechas: verificaciones?.length,
      meta: METAS.verificados,
    },
  ];
  return (
    <ul className="avance" aria-label="Avance del piloto">
      {cifras.map((c) => {
        const completa = c.hechas !== undefined && c.hechas >= c.meta;
        return (
          <li key={c.herramienta}>
            <button type="button" className="avance__cifra" onClick={() => alIr(c.herramienta)}>
              <span className="avance__valor">
                {completa && <CircleCheck aria-hidden="true" size={18} strokeWidth={TRAZO} />}
                {c.hechas ?? '–'}
                <span className="avance__meta"> de {c.meta}</span>
              </span>
              <span className="avance__etiqueta">{c.etiqueta}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Cada herramienta se monta la primera vez que se abre y después solo se oculta: así cambiar de
 * pestaña no pierde el sorteo, el borrador del etiquetado ni lo escrito en un formulario.
 */
function Herramientas() {
  const [herramienta, setHerramienta] = useState<Herramienta>(herramientaGuardada);
  const [abiertas, setAbiertas] = useState<ReadonlySet<Herramienta>>(() => new Set([herramienta]));
  const ir = (nueva: Herramienta) => {
    setHerramienta(nueva);
    setAbiertas((previas) => new Set(previas).add(nueva));
    guardarHerramienta(nueva);
  };
  return (
    <>
      <Avance alIr={ir} />
      <Segmentado
        etiqueta="Herramienta"
        opciones={HERRAMIENTAS}
        valor={herramienta}
        alCambiar={ir}
      />
      {HERRAMIENTAS.filter((h) => abiertas.has(h.valor)).map((h) => (
        <div key={h.valor} className="evaluacion__herramienta" hidden={h.valor !== herramienta}>
          {createElement(PANTALLAS[h.valor], { alIr: ir })}
        </div>
      ))}
    </>
  );
}

function Contenido() {
  const acceso = useAcceso();
  if (acceso.isPending) return <p className="pagina__ayuda">Comprobando tu acceso…</p>;
  if (acceso.isError) {
    return <p className="pagina__ayuda">Sin conexión: la evaluación necesita señal.</p>;
  }
  if (!acceso.data.esModerador) {
    return (
      <p className="pagina__ayuda">
        Esta pantalla es para el equipo de investigación del piloto, con rol de moderación.
      </p>
    );
  }
  return <Herramientas />;
}

/**
 * `/evaluacion` (ADR-007, HU-14): etiquetado, instantáneas, sesiones de la tarea cronometrada y
 * verificación. Se usa en el dispositivo del investigador y se descarga solo al abrirla.
 */
export function PantallaDeEvaluacion() {
  return (
    <Pagina titulo="Evaluación">
      <Contenido />
    </Pagina>
  );
}
