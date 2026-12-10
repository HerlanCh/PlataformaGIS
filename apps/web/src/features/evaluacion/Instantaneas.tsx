import { useQuery } from '@tanstack/react-query';
import { Camera, KeyRound, TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { categoriaDe } from '../../domain/categorias.js';
import { CENTRO_LA_PAZ, formatearCoordenadas, leerCoordenadas } from '../../domain/geo.js';
import type { Caja, Punto } from '../../domain/geo.js';
import { useEstado } from '../../estado.js';
import type { ResumenDeInstantanea } from '../../services/evaluacion.js';
import { Estacion } from '../../ui/Estacion.js';
import { TRAZO } from '../../ui/iconos.js';
import { Segmentado } from '../../ui/Segmentado.js';
import { gruposDeLaZona, HORAS_DE_BUSQUEDA } from './clave.js';
import { aLocal, horaCorta } from './textos.js';
import {
  CLAVES,
  ESCENARIOS,
  useInstantaneas,
  useOperacion,
  usarCliente,
} from './usarEvaluacion.js';
import type { PropsHerramienta } from './usarEvaluacion.js';

const METROS_POR_GRADO = 111_320;

/** Zona cuadrada de `radioM` metros alrededor del punto. */
export function cajaAlrededor(punto: Punto, radioM: number): Caja {
  const dLat = radioM / METROS_POR_GRADO;
  const dLon = radioM / (METROS_POR_GRADO * Math.cos((punto.latitud * Math.PI) / 180));
  return {
    latitudMin: punto.latitud - dLat,
    latitudMax: punto.latitud + dLat,
    longitudMin: punto.longitud - dLon,
    longitudMax: punto.longitud + dLon,
  };
}

const RADIOS = [
  { valor: 500, nombre: '500 m' },
  { valor: 1000, nombre: '1 km' },
  { valor: 2000, nombre: '2 km' },
] as const;

const centroDe = (caja: Caja | null): Punto =>
  caja
    ? {
        latitud: (caja.latitudMin + caja.latitudMax) / 2,
        longitud: (caja.longitudMin + caja.longitudMax) / 2,
      }
    : CENTRO_LA_PAZ;

/** El primer escenario del protocolo que aún no se congeló; si ya están todos, ninguno. */
const escenarioQueFalta = (instantaneas: readonly ResumenDeInstantanea[] | undefined): string =>
  ESCENARIOS.find((n) => !instantaneas?.some((i) => i.nombre === n)) ?? '';

/** Congela las dos vistas de una zona en un instante (escenarios E1 y E2 del protocolo). */
function FormularioDeInstantanea({ sugerido }: { readonly sugerido: string }) {
  const ventana = useEstado((s) => s.ventana);
  const [nombre, setNombre] = useState(sugerido);
  const [instante, setInstante] = useState(() => aLocal(new Date()));
  const [coordenadas, setCoordenadas] = useState(() => formatearCoordenadas(centroDe(ventana)));
  const [radio, setRadio] = useState<number>(1000);
  const ids = { nombre: useId(), instante: useId(), centro: useId(), ayuda: useId() };
  const congelar = useOperacion(
    (api, { nombre: n, instante: i, caja }: { nombre: string; instante: string; caja: Caja }) =>
      api.congelar(n, i, caja),
    { exito: 'Instantánea congelada.', error: 'No pudimos congelar la instantánea.' },
    [CLAVES.instantaneas],
  );
  const centro = leerCoordenadas(coordenadas);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!centro || !nombre.trim()) return;
    congelar.mutate({
      nombre: nombre.trim(),
      instante: new Date(instante).toISOString(),
      caja: cajaAlrededor(centro, radio),
    });
  };

  return (
    <form className="evaluacion__formulario evaluacion__seccion" onSubmit={enviar}>
      <h2 className="evaluacion__subtitulo">Congelar un escenario</h2>
      <div className="evaluacion__pareja">
        <div className="evaluacion__campo">
          <label htmlFor={ids.nombre} className="caso__etiqueta">
            Nombre
          </label>
          <input
            id={ids.nombre}
            className="campo"
            value={nombre}
            maxLength={40}
            placeholder="E1"
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>
        <div className="evaluacion__campo">
          <label htmlFor={ids.instante} className="caso__etiqueta">
            Instante
          </label>
          <input
            id={ids.instante}
            className="campo"
            type="datetime-local"
            value={instante}
            onChange={(e) => setInstante(e.target.value)}
          />
        </div>
      </div>
      <div className="evaluacion__campo">
        <label htmlFor={ids.centro} className="caso__etiqueta">
          Centro de la zona (latitud, longitud)
        </label>
        <input
          id={ids.centro}
          className="campo"
          value={coordenadas}
          inputMode="decimal"
          aria-invalid={!centro}
          aria-describedby={ids.ayuda}
          onChange={(e) => setCoordenadas(e.target.value)}
        />
        <p id={ids.ayuda} className="evaluacion__ayuda">
          {centro
            ? 'Por defecto, el centro de la última vista del mapa.'
            : 'Escribe dos números separados por una coma, como -16.5, -68.15.'}
        </p>
      </div>
      <Segmentado
        etiqueta="Radio de la zona"
        opciones={RADIOS}
        valor={radio}
        alCambiar={setRadio}
      />
      <button
        type="submit"
        className="boton-texto boton-texto--tinta"
        disabled={!centro || !nombre.trim() || congelar.isPending}
      >
        <Camera aria-hidden="true" size={18} strokeWidth={TRAZO} />
        {congelar.isPending ? 'Congelando…' : 'Congelar'}
      </button>
    </form>
  );
}

interface PropsEditor {
  readonly instantanea: ResumenDeInstantanea;
  readonly alCerrar: () => void;
  readonly alIr: PropsHerramienta['alIr'];
}

/**
 * Los evaluadores eligen, entre los incidentes etiquetados en la zona, los que estaban activos en
 * el instante: la respuesta correcta de la tarea (perfil v5, 6.3).
 */
function EditorDeClave({ instantanea, alCerrar, alIr }: PropsEditor) {
  const api = usarCliente();
  const hasta = new Date(Date.parse(instantanea.instante) + 1).toISOString();
  const desde = new Date(
    Date.parse(instantanea.instante) - HORAS_DE_BUSQUEDA * 3_600_000,
  ).toISOString();
  const consulta = useQuery({
    queryKey: ['evaluacion', 'etiquetado', 'CONSENSO', { desde, hasta }],
    queryFn: () => api.paraEtiquetar('CONSENSO', { desde, hasta }),
  });
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set(instantanea.clave));
  const fijar = useOperacion(
    (cliente, grupos: string[]) => cliente.fijarClave(instantanea.id, grupos),
    { exito: `Clave de ${instantanea.nombre} fijada.`, error: 'No pudimos fijar la clave.' },
    [CLAVES.instantaneas],
  );
  const grupos = consulta.data ? gruposDeLaZona(consulta.data, instantanea.caja) : [];
  const alternar = (grupo: string) => {
    const nuevos = new Set(elegidos);
    if (nuevos.has(grupo)) nuevos.delete(grupo);
    else nuevos.add(grupo);
    setElegidos(nuevos);
  };
  return (
    <fieldset className="evaluacion__clave">
      <legend className="caso__etiqueta">Incidentes activos en {instantanea.nombre}</legend>
      <p className="evaluacion__ayuda">
        Marca los que seguían vigentes en el instante: son la respuesta correcta de la tarea.
      </p>
      {consulta.isPending && <p className="pagina__ayuda">Cargando el etiquetado…</p>}
      {consulta.isError && <p className="pagina__ayuda">No pudimos cargar el etiquetado.</p>}
      {consulta.data && grupos.length === 0 && (
        <div className="evaluacion__nota" role="note">
          <p>No hay envíos etiquetados en esta zona: primero hay que etiquetarlos.</p>
          <button
            type="button"
            className="boton-texto boton-texto--chico"
            onClick={() => alIr('etiquetado')}
          >
            Ir a Etiquetar
          </button>
        </div>
      )}
      {grupos.length > 0 && (
        <ul className="evaluacion__opciones">
          {grupos.map((g) => {
            const categoria = categoriaDe(g.categoria);
            return (
              <li key={g.grupo}>
                <label className="evaluacion__opcion">
                  <input
                    type="checkbox"
                    checked={elegidos.has(g.grupo)}
                    onChange={() => alternar(g.grupo)}
                  />
                  <Estacion
                    color={categoria.color}
                    estado="CONFIRMADO"
                    tamano={26}
                    codigo={g.categoria}
                  />
                  <span>
                    <strong>Incidente {g.grupo}</strong> · {categoria.corto}
                    <span className="evaluacion__dato">
                      {g.envios} {g.envios === 1 ? 'envío' : 'envíos'}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      <div className="caso__acciones">
        <button type="button" className="boton-texto" onClick={alCerrar}>
          Cancelar
        </button>
        <button
          type="button"
          className="boton-texto boton-texto--tinta"
          disabled={fijar.isPending}
          onClick={() => fijar.mutate([...elegidos], { onSuccess: alCerrar })}
        >
          Fijar clave ({elegidos.size})
        </button>
      </div>
    </fieldset>
  );
}

function FilaDeInstantanea({
  instantanea,
  alIr,
}: {
  readonly instantanea: ResumenDeInstantanea;
  readonly alIr: PropsHerramienta['alIr'];
}) {
  const [editando, setEditando] = useState(false);
  const { clave } = instantanea;
  return (
    <li className="escenario">
      <div className="escenario__cabecera">
        <h3 className="escenario__nombre">{instantanea.nombre}</h3>
        <span className="escenario__hora">{horaCorta(instantanea.instante)}</span>
      </div>
      <dl className="escenario__ficha">
        <div>
          <dt>Vista procesada</dt>
          <dd>{instantanea.puntosProcesada} puntos</dd>
        </div>
        <div>
          <dt>Vista base</dt>
          <dd>{instantanea.puntosBase} puntos</dd>
        </div>
        <div>
          <dt>Clave</dt>
          <dd data-pendiente={clave.length === 0 || undefined}>
            {clave.length === 0
              ? 'Sin fijar'
              : `${clave.length} ${clave.length === 1 ? 'incidente' : 'incidentes'} (${clave.join(', ')})`}
          </dd>
        </div>
      </dl>
      {editando ? (
        <EditorDeClave instantanea={instantanea} alCerrar={() => setEditando(false)} alIr={alIr} />
      ) : (
        <button
          type="button"
          className={`boton-texto boton-texto--chico${clave.length === 0 ? ' boton-texto--tinta' : ''}`}
          onClick={() => setEditando(true)}
        >
          <KeyRound aria-hidden="true" size={18} strokeWidth={TRAZO} />
          {clave.length === 0 ? 'Fijar clave' : 'Cambiar clave'}
        </button>
      )}
    </li>
  );
}

/** Los criterios del perfil que E1 y E2 aún no cumplen: avisan, no bloquean. */
function Avisos({ avisos }: { readonly avisos: readonly string[] }) {
  if (avisos.length === 0) return null;
  return (
    <div className="evaluacion__nota" role="note">
      <TriangleAlert aria-hidden="true" size={20} strokeWidth={TRAZO} />
      <ul aria-label="Criterios del perfil para E1 y E2">
        {avisos.map((aviso) => (
          <li key={aviso}>{aviso}</li>
        ))}
      </ul>
    </div>
  );
}

/** Las instantáneas congeladas, con su clave y los avisos del perfil sobre E1 y E2. */
export function Instantaneas({ alIr }: PropsHerramienta) {
  const lista = useInstantaneas();
  const instantaneas = lista.data?.instantaneas;
  const sugerido = escenarioQueFalta(instantaneas);
  return (
    <>
      <Avisos avisos={lista.data?.avisos ?? []} />
      <h2 className="evaluacion__subtitulo">Escenarios congelados</h2>
      {lista.isPending && <p className="pagina__ayuda">Cargando…</p>}
      {lista.isError && <p className="pagina__ayuda">No pudimos cargar las instantáneas.</p>}
      {instantaneas?.length === 0 && (
        <p className="pagina__ayuda">
          Aún no hay ninguno. Las sesiones necesitan E1 y E2, cada uno con su clave.
        </p>
      )}
      <ul className="evaluacion__lista">
        {instantaneas?.map((i) => (
          <FilaDeInstantanea key={i.id} instantanea={i} alIr={alIr} />
        ))}
      </ul>
      {/* Al congelar uno, el formulario se renueva y propone el siguiente escenario. */}
      <FormularioDeInstantanea key={sugerido} sugerido={sugerido} />
    </>
  );
}
