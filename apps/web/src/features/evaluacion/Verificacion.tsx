import { Check, CircleCheck, Pencil, Shuffle } from 'lucide-react';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { categoriaDe } from '../../domain/categorias.js';
import { formatearCoordenadas } from '../../domain/geo.js';
import type {
  NuevaVerificacion,
  Periodo,
  Sorteo,
  Verificacion as VerificacionGuardada,
} from '../../services/evaluacion.js';
import { Estacion } from '../../ui/Estacion.js';
import { TRAZO } from '../../ui/iconos.js';
import { Segmentado } from '../../ui/Segmentado.js';
import { CamposDePeriodo } from './Etiquetado.js';
import { horaCorta } from './textos.js';
import { CLAVES, METAS, useOperacion, useVerificaciones } from './usarEvaluacion.js';

type Verificable = Sorteo['confirmados'][number];
type Resultado = NuevaVerificacion['resultado'];
type Fuente = NuevaVerificacion['fuente'];

const RESULTADOS = [
  { valor: 'REAL', nombre: 'Real' },
  { valor: 'FALSO', nombre: 'Falso' },
  { valor: 'NO_VERIFICABLE', nombre: 'No se pudo' },
] as const satisfies readonly { valor: Resultado; nombre: string }[];

const FUENTES = [
  { valor: 'CAMPO', nombre: 'En campo' },
  { valor: 'SECUNDARIA', nombre: 'Fuente secundaria' },
] as const satisfies readonly { valor: Fuente; nombre: string }[];

const NOMBRE_DE_RESULTADO: Readonly<Record<Resultado, string>> = {
  REAL: 'Real',
  FALSO: 'Falso',
  NO_VERIFICABLE: 'No verificable',
};

const NOMBRE_DE_FUENTE: Readonly<Record<Fuente, string>> = {
  CAMPO: 'en campo',
  SECUNDARIA: 'fuente secundaria',
};

/** Lo registrado, en una línea: «Real · en campo · terminó 8/12, 13:00 · Visita». */
function resumenDe(guardada: VerificacionGuardada): string {
  return [
    NOMBRE_DE_RESULTADO[guardada.resultado],
    NOMBRE_DE_FUENTE[guardada.fuente],
    guardada.finEn && `terminó ${horaCorta(guardada.finEn)}`,
    guardada.detalleFuente,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Solo lo real tiene hora de fin, y solo si se escribió. */
const finDe = (resultado: Resultado, fin: string): string | null =>
  resultado === 'REAL' && fin ? new Date(fin).toISOString() : null;

interface PropsFormulario {
  readonly idReporte: string;
  readonly guardada: VerificacionGuardada | undefined;
  readonly alGuardar: () => void;
}

/**
 * Qué fue el reporte y cómo se supo. Sin respuesta marcada de antemano: un «Real» por defecto
 * se guardaría sin querer. El resto aparece al elegir.
 */
function FormularioDeVerificacion({ idReporte, guardada, alGuardar }: PropsFormulario) {
  const [resultado, setResultado] = useState<Resultado | null>(guardada?.resultado ?? null);
  const [fuente, setFuente] = useState<Fuente>(guardada?.fuente ?? 'CAMPO');
  const [fin, setFin] = useState('');
  const [detalle, setDetalle] = useState(guardada?.detalleFuente ?? '');
  const ids = { fin: useId(), detalle: useId() };
  const verificar = useOperacion(
    (api, v: NuevaVerificacion) => api.verificar(idReporte, v),
    { exito: 'Verificación guardada.', error: 'No pudimos guardar la verificación.' },
    [CLAVES.verificaciones],
  );
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!resultado) return;
    verificar.mutate(
      { resultado, fuente, finEn: finDe(resultado, fin), detalleFuente: detalle.trim() || null },
      { onSuccess: alGuardar },
    );
  };
  return (
    <form className="evaluacion__formulario" onSubmit={enviar}>
      <Segmentado
        etiqueta="¿Qué fue?"
        opciones={RESULTADOS}
        valor={resultado}
        alCambiar={setResultado}
      />
      {resultado === 'REAL' && (
        <div className="evaluacion__campo">
          <label htmlFor={ids.fin} className="caso__etiqueta">
            Cuándo dejó de ser cierto (si se sabe)
          </label>
          <input
            id={ids.fin}
            className="campo"
            type="datetime-local"
            value={fin}
            onChange={(e) => setFin(e.target.value)}
          />
        </div>
      )}
      {resultado && (
        <>
          <Segmentado
            etiqueta="Cómo se comprobó"
            opciones={FUENTES}
            valor={fuente}
            alCambiar={setFuente}
          />
          <div className="evaluacion__campo">
            <label htmlFor={ids.detalle} className="caso__etiqueta">
              Fuente (breve; nunca nombres ni datos de personas)
            </label>
            <input
              id={ids.detalle}
              className="campo"
              maxLength={200}
              value={detalle}
              placeholder="Visita al lugar, nota de prensa…"
              onChange={(e) => setDetalle(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="boton-texto boton-texto--tinta"
            disabled={verificar.isPending}
          >
            <Check aria-hidden="true" size={18} strokeWidth={TRAZO} />
            {verificar.isPending ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      )}
    </form>
  );
}

interface PropsFicha {
  readonly reporte: Verificable;
  readonly guardada: VerificacionGuardada | undefined;
}

/** Una alerta sorteada: dónde y cuándo, y lo que se comprobó de ella. */
function FichaDeVerificacion({ reporte, guardada }: PropsFicha) {
  const [editando, setEditando] = useState(false);
  const categoria = categoriaDe(reporte.codigoCategoria);
  const abierta = !guardada || editando;
  return (
    <li className="verificable" data-hecha={guardada ? true : undefined}>
      <div className="verificable__cabecera">
        <Estacion
          color={categoria.color}
          estado={reporte.confirmado ? 'CONFIRMADO' : 'ACTIVO'}
          tamano={26}
          codigo={reporte.codigoCategoria}
        />
        <span className="envio__texto">
          <span>
            <strong>{categoria.corto}</strong> · {horaCorta(reporte.creadoEn)}
          </span>
          <span className="evaluacion__dato">{formatearCoordenadas(reporte.publicLocation)}</span>
        </span>
      </div>
      {guardada && !editando && (
        <div className="verificable__hecha">
          <CircleCheck aria-hidden="true" size={18} strokeWidth={TRAZO} />
          <span>{resumenDe(guardada)}</span>
          <button
            type="button"
            className="boton-texto boton-texto--chico"
            onClick={() => setEditando(true)}
          >
            <Pencil aria-hidden="true" size={18} strokeWidth={TRAZO} />
            Cambiar
          </button>
        </div>
      )}
      {abierta && (
        <FormularioDeVerificacion
          idReporte={reporte.idReporte}
          guardada={guardada}
          alGuardar={() => setEditando(false)}
        />
      )}
    </li>
  );
}

function Grupo({
  titulo,
  reportes,
  guardadas,
}: {
  readonly titulo: string;
  readonly reportes: readonly Verificable[];
  readonly guardadas: ReadonlyMap<string, VerificacionGuardada>;
}) {
  const hechas = reportes.filter((r) => guardadas.has(r.idReporte)).length;
  return (
    <section className="evaluacion__seccion">
      <h2 className="evaluacion__subtitulo">
        {titulo}{' '}
        <span className="evaluacion__cuenta">
          {hechas} de {reportes.length} verificados
        </span>
      </h2>
      {reportes.length === 0 ? (
        <p className="pagina__ayuda">El sorteo no encontró ninguno en esos días.</p>
      ) : (
        <ul className="evaluacion__lista">
          {reportes.map((r) => (
            <FichaDeVerificacion
              key={r.idReporte}
              reporte={r}
              guardada={guardadas.get(r.idReporte)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Verificación (ADR-007): cada semana se sortean por categoría 5 alertas confirmadas y 5 reportes
 * no confirmados, y se registra si fueron reales, cuándo terminaron y cómo se comprobó.
 */
export function Verificacion() {
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  const guardadas = useVerificaciones();
  const sortear = useOperacion((cliente, p: Periodo) => cliente.sorteo(p), {
    error: 'No pudimos hacer el sorteo.',
  });
  const porReporte = new Map((guardadas.data ?? []).map((v) => [v.idReporte, v]));
  const total = guardadas.data?.length ?? 0;
  return (
    <>
      <p className="evaluacion__ayuda evaluacion__indicacion">
        Cada semana: elige los días, sortea y registra qué fue cada alerta. Van {total} de{' '}
        {METAS.verificados} reportes verificados.
      </p>
      <CamposDePeriodo alCambiar={setPeriodo} />
      <button
        type="button"
        className="boton-texto boton-texto--tinta"
        disabled={!periodo || sortear.isPending}
        onClick={() => periodo && sortear.mutate(periodo)}
      >
        <Shuffle aria-hidden="true" size={18} strokeWidth={TRAZO} />
        Sortear alertas de esos días
      </button>
      {sortear.data && (
        <>
          <Grupo
            titulo="Alertas confirmadas"
            reportes={sortear.data.confirmados}
            guardadas={porReporte}
          />
          <Grupo
            titulo="Reportes no confirmados"
            reportes={sortear.data.noConfirmados}
            guardadas={porReporte}
          />
        </>
      )}
    </>
  );
}
