import { useQuery } from '@tanstack/react-query';
import { CircleCheck, Save, Scale, TriangleAlert } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { categoriaDe } from '../../domain/categorias.js';
import { formatearCoordenadas } from '../../domain/geo.js';
import type {
  Acuerdo,
  EnviosParaEtiquetar,
  Evaluador,
  Periodo,
} from '../../services/evaluacion.js';
import { Estacion } from '../../ui/Estacion.js';
import { TRAZO } from '../../ui/iconos.js';
import { Segmentado } from '../../ui/Segmentado.js';
import { hoyEnBolivia, horaCorta, periodoDeDias } from './textos.js';
import { useOperacion, usarCliente } from './usarEvaluacion.js';

const EVALUADORES = [
  { valor: 'A', nombre: 'Evaluador A' },
  { valor: 'B', nombre: 'Evaluador B' },
  { valor: 'CONSENSO', nombre: 'Consenso' },
] as const satisfies readonly { valor: Evaluador; nombre: string }[];

const NOMBRE_DE_EVALUADOR: Readonly<Record<Evaluador, string>> = {
  A: 'Evaluador A',
  B: 'Evaluador B',
  CONSENSO: 'Consenso',
};

/** Días de Bolivia del periodo, con hoy por defecto. */
export function CamposDePeriodo({ alCambiar }: { readonly alCambiar: (periodo: Periodo) => void }) {
  const [desde, setDesde] = useState(hoyEnBolivia);
  const [hasta, setHasta] = useState(hoyEnBolivia);
  const ids = { desde: useId(), hasta: useId() };
  useEffect(() => {
    if (desde && hasta && desde <= hasta) alCambiar(periodoDeDias(desde, hasta));
  }, [desde, hasta, alCambiar]);
  return (
    <div className="evaluacion__periodo">
      <div className="evaluacion__campo">
        <label htmlFor={ids.desde} className="caso__etiqueta">
          Desde
        </label>
        <input
          id={ids.desde}
          className="campo"
          type="date"
          value={desde}
          max={hasta || undefined}
          onChange={(e) => setDesde(e.target.value)}
        />
      </div>
      <div className="evaluacion__campo">
        <label htmlFor={ids.hasta} className="caso__etiqueta">
          Hasta
        </label>
        <input
          id={ids.hasta}
          className="campo"
          type="date"
          value={hasta}
          min={desde || undefined}
          onChange={(e) => setHasta(e.target.value)}
        />
      </div>
    </div>
  );
}

function EstadoDeCarga({
  cargando,
  fallo,
  vacio,
}: {
  readonly cargando: boolean;
  readonly fallo: boolean;
  readonly vacio: boolean;
}) {
  if (cargando) return <p className="pagina__ayuda">Cargando…</p>;
  if (fallo) return <p className="pagina__ayuda">No pudimos cargar los envíos.</p>;
  return vacio ? <p className="pagina__ayuda">No hay envíos en esos días.</p> : null;
}

/** Lo que el evaluador escribió y aún no guardó, frente a lo guardado. */
function cambiosDe(
  datos: EnviosParaEtiquetar | undefined,
  evaluador: Evaluador,
  borrador: ReadonlyMap<string, string>,
): { idEnvio: string; grupo: string | null }[] {
  const guardadas = new Map(
    (datos?.etiquetas ?? [])
      .filter((e) => e.evaluador === evaluador)
      .map((e) => [e.idEnvio, e.grupo]),
  );
  return [...borrador]
    .map(([idEnvio, grupo]) => ({ idEnvio, grupo: grupo.trim() || null }))
    .filter(({ idEnvio, grupo }) => (guardadas.get(idEnvio) ?? null) !== grupo);
}

const DECIMALES = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function ResultadoDeAcuerdo({ acuerdo }: { readonly acuerdo: Acuerdo }) {
  if (acuerdo.kappa === null) {
    return (
      <p className="pagina__ayuda" role="status">
        Aún no hay pares etiquetados por ambos evaluadores.
      </p>
    );
  }
  const suficiente = acuerdo.kappa >= acuerdo.kappaMinimo;
  const Icono = suficiente ? CircleCheck : TriangleAlert;
  const { desacuerdos } = acuerdo;
  return (
    <div className="acuerdo" role="status">
      <p className="acuerdo__valor">
        <Icono aria-hidden="true" size={20} strokeWidth={TRAZO} />
        Kappa {DECIMALES.format(acuerdo.kappa)}
        <span className="acuerdo__minimo">
          {suficiente ? 'alcanza' : 'no alcanza'} el mínimo de{' '}
          {DECIMALES.format(acuerdo.kappaMinimo)}
        </span>
      </p>
      <p className="pagina__ayuda">
        Sobre {acuerdo.paresEvaluados} de {acuerdo.paresCandidatos} pares.{' '}
        {desacuerdos.length === 0
          ? 'Sin desacuerdos.'
          : `${desacuerdos.length} ${desacuerdos.length === 1 ? 'desacuerdo' : 'desacuerdos'} para resolver en Consenso.`}
      </p>
    </div>
  );
}

function PanelDeAcuerdo({ periodo }: { readonly periodo: Periodo }) {
  const medir = useOperacion((api, p: Periodo) => api.acuerdo(p), {
    error: 'No pudimos medir el acuerdo.',
  });
  const idTitulo = useId();
  return (
    <section className="evaluacion__seccion" aria-labelledby={idTitulo}>
      <h2 id={idTitulo} className="evaluacion__subtitulo">
        Acuerdo entre A y B
      </h2>
      <p className="evaluacion__ayuda">Mídelo cuando los dos terminen de etiquetar esos días.</p>
      <button
        type="button"
        className="boton-texto"
        disabled={medir.isPending}
        onClick={() => medir.mutate(periodo)}
      >
        <Scale aria-hidden="true" size={18} strokeWidth={TRAZO} />
        {medir.isPending ? 'Midiendo…' : 'Medir acuerdo entre A y B'}
      </button>
      {medir.data && <ResultadoDeAcuerdo acuerdo={medir.data} />}
    </section>
  );
}

/** Enter pasa al grupo del envío siguiente: se etiqueta la lista entera sin soltar el teclado. */
function alSiguiente(ev: KeyboardEvent<HTMLInputElement>) {
  if (ev.key !== 'Enter') return;
  ev.preventDefault();
  const campos = [
    ...(ev.currentTarget.closest('ul')?.querySelectorAll<HTMLInputElement>('input') ?? []),
  ];
  campos[campos.indexOf(ev.currentTarget) + 1]?.focus();
}

interface PropsFila {
  readonly envio: EnviosParaEtiquetar['envios'][number];
  readonly valor: string;
  readonly cambiado: boolean;
  /** En el consenso, lo que pusieron A y B. */
  readonly pista: string | null;
  readonly idGrupos: string;
  readonly alCambiar: (grupo: string) => void;
}

function FilaDeEnvio({ envio, valor, cambiado, pista, idGrupos, alCambiar }: PropsFila) {
  const categoria = categoriaDe(envio.codigoCategoria);
  const hora = horaCorta(envio.recibidoEn);
  return (
    <li className="envio" data-sin-grupo={!valor.trim() || undefined}>
      <Estacion
        color={categoria.color}
        estado="ACTIVO"
        tamano={26}
        codigo={envio.codigoCategoria}
      />
      <span className="envio__texto">
        <span>
          <strong>{categoria.corto}</strong> · {hora}
        </span>
        <span className="evaluacion__dato">{formatearCoordenadas(envio.publicLocation)}</span>
        {pista && <span className="envio__pista">{pista}</span>}
      </span>
      <input
        className="campo envio__grupo"
        aria-label={`Grupo del envío de las ${hora} (${categoria.corto})`}
        data-cambiado={cambiado || undefined}
        list={idGrupos}
        maxLength={40}
        enterKeyHint="next"
        autoComplete="off"
        value={valor}
        onChange={(ev) => alCambiar(ev.target.value)}
        onKeyDown={alSiguiente}
      />
    </li>
  );
}

interface PropsCambio {
  readonly desde: Evaluador;
  readonly hacia: Evaluador;
  readonly cambios: number;
  readonly guardando: boolean;
  readonly alGuardar: () => void;
  readonly alDescartar: () => void;
  readonly alCancelar: () => void;
}

/** Cambiar de evaluador con cambios sin guardar los perdería: se pregunta qué hacer con ellos. */
function CambioPendiente(props: PropsCambio) {
  return (
    <div className="evaluacion__nota" role="alert">
      <TriangleAlert aria-hidden="true" size={20} strokeWidth={TRAZO} />
      <div>
        <p>
          Hay {props.cambios} {props.cambios === 1 ? 'cambio' : 'cambios'} de{' '}
          {NOMBRE_DE_EVALUADOR[props.desde]} sin guardar. ¿Qué hacemos antes de pasar a{' '}
          {NOMBRE_DE_EVALUADOR[props.hacia]}?
        </p>
        <div className="evaluacion__acciones">
          <button
            type="button"
            className="boton-texto boton-texto--chico boton-texto--tinta"
            disabled={props.guardando}
            onClick={props.alGuardar}
          >
            Guardar y cambiar
          </button>
          <button
            type="button"
            className="boton-texto boton-texto--chico"
            onClick={props.alDescartar}
          >
            Descartar
          </button>
          <button
            type="button"
            className="boton-texto boton-texto--chico"
            onClick={props.alCancelar}
          >
            Seguir aquí
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mientras haya cambios sin guardar, el navegador pregunta antes de cerrar o recargar. */
function useAvisoAlSalir(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', alSalir);
    return () => window.removeEventListener('beforeunload', alSalir);
  }, [activo]);
}

/** En el consenso, lo que pusieron A y B en ese envío. */
function pistaDe(datos: EnviosParaEtiquetar | undefined, idEnvio: string): string | null {
  const otras = (datos?.etiquetas ?? []).filter(
    (e) => e.idEnvio === idEnvio && e.evaluador !== 'CONSENSO',
  );
  return otras.map((e) => `${e.evaluador}: ${e.grupo}`).join(' · ') || null;
}

function ResumenDeEnvios({
  total,
  sinGrupo,
}: {
  readonly total: number;
  readonly sinGrupo: number;
}) {
  if (total === 0) return null;
  return (
    <p className="evaluacion__resumen">
      {total} {total === 1 ? 'envío' : 'envíos'} ·{' '}
      {sinGrupo === 0 ? 'todos con grupo' : `${sinGrupo} sin grupo`}
    </p>
  );
}

/** Guardar queda siempre a mano, al pie, con la cuenta de lo pendiente. */
function PieDeGuardado({
  cambios,
  guardando,
  alGuardar,
}: {
  readonly cambios: number;
  readonly guardando: boolean;
  readonly alGuardar: () => void;
}) {
  return (
    <div className="evaluacion__pie">
      <span className="evaluacion__pendientes" aria-live="polite">
        {cambios === 0
          ? 'Todo guardado'
          : `${cambios} ${cambios === 1 ? 'cambio' : 'cambios'} sin guardar`}
      </span>
      <button
        type="button"
        className="boton-texto boton-texto--tinta"
        disabled={cambios === 0 || guardando}
        onClick={alGuardar}
      >
        <Save aria-hidden="true" size={18} strokeWidth={TRAZO} />
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </div>
  );
}

/**
 * Etiquetado ciego (ADR-007): cada evaluador agrupa los envíos del periodo en incidentes, sin ver
 * el reporte que les asignó la plataforma ni las etiquetas del otro. El consenso ve las de ambos.
 */
export function Etiquetado() {
  const [evaluador, setEvaluador] = useState<Evaluador>('A');
  const [hacia, setHacia] = useState<Evaluador | null>(null);
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  // El borrador se guarda por envío: cambiar de días no lo pierde, solo cambiar de evaluador.
  const [borrador, setBorrador] = useState<ReadonlyMap<string, string>>(new Map());
  const api = usarCliente();
  const consulta = useQuery({
    queryKey: ['evaluacion', 'etiquetado', evaluador, periodo],
    queryFn: () => api.paraEtiquetar(evaluador, periodo!),
    enabled: periodo !== null,
  });
  const guardar = useOperacion(
    (cliente, asignaciones: { idEnvio: string; grupo: string | null }[]) =>
      cliente.etiquetar(evaluador, asignaciones),
    { exito: 'Etiquetas guardadas.', error: 'No pudimos guardar las etiquetas.' },
    [['evaluacion', 'etiquetado']],
  );
  const idGrupos = useId();

  const datos = consulta.data;
  const propias = useMemo(
    () =>
      new Map(
        (datos?.etiquetas ?? [])
          .filter((e) => e.evaluador === evaluador)
          .map((e) => [e.idEnvio, e.grupo]),
      ),
    [datos, evaluador],
  );
  const grupos = useMemo(
    () => [...new Set([...propias.values(), ...borrador.values()])].filter(Boolean),
    [propias, borrador],
  );
  const cambios = cambiosDe(datos, evaluador, borrador);
  const cambiados = new Set(cambios.map((c) => c.idEnvio));
  useAvisoAlSalir(cambios.length > 0);

  const envios = datos?.envios ?? [];
  const valorDe = (idEnvio: string) => borrador.get(idEnvio) ?? propias.get(idEnvio) ?? '';

  const pasarA = (nuevo: Evaluador) => {
    setEvaluador(nuevo);
    setBorrador(new Map());
    setHacia(null);
  };
  const elegirEvaluador = (nuevo: Evaluador) => {
    if (nuevo === evaluador) return;
    if (cambios.length > 0) setHacia(nuevo);
    else pasarA(nuevo);
  };
  const guardarCambios = (despues?: () => void) =>
    guardar.mutate(cambios, {
      onSuccess: () => {
        setBorrador(new Map());
        despues?.();
      },
    });

  return (
    <>
      <Segmentado
        etiqueta="Quién etiqueta"
        opciones={EVALUADORES}
        valor={evaluador}
        alCambiar={elegirEvaluador}
      />
      {hacia && (
        <CambioPendiente
          desde={evaluador}
          hacia={hacia}
          cambios={cambios.length}
          guardando={guardar.isPending}
          alGuardar={() => guardarCambios(() => pasarA(hacia))}
          alDescartar={() => pasarA(hacia)}
          alCancelar={() => setHacia(null)}
        />
      )}
      <CamposDePeriodo alCambiar={setPeriodo} />
      <p className="evaluacion__ayuda evaluacion__indicacion">
        Escribe el mismo grupo (1, 2, 3…) en los envíos que son el mismo incidente real. Enter pasa
        al siguiente.
      </p>
      <EstadoDeCarga
        cargando={consulta.isPending && periodo !== null}
        fallo={consulta.isError}
        vacio={datos?.envios.length === 0}
      />
      <ResumenDeEnvios
        total={envios.length}
        sinGrupo={envios.filter((e) => !valorDe(e.idEnvio).trim()).length}
      />
      <datalist id={idGrupos}>
        {grupos.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <ul className="evaluacion__lista">
        {envios.map((e) => (
          <FilaDeEnvio
            key={e.idEnvio}
            envio={e}
            valor={valorDe(e.idEnvio)}
            cambiado={cambiados.has(e.idEnvio)}
            pista={evaluador === 'CONSENSO' ? pistaDe(datos, e.idEnvio) : null}
            idGrupos={idGrupos}
            alCambiar={(grupo) => setBorrador(new Map(borrador).set(e.idEnvio, grupo))}
          />
        ))}
      </ul>
      {(cambios.length > 0 || envios.length > 0) && (
        <PieDeGuardado
          cambios={cambios.length}
          guardando={guardar.isPending}
          alGuardar={() => guardarCambios()}
        />
      )}
      {periodo && <PanelDeAcuerdo periodo={periodo} />}
    </>
  );
}
