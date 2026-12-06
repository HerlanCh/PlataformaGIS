import { useEffect } from 'react';
import { useEstado } from '../estado.js';
import type { Aviso } from '../estado.js';

const DURACION_MS = 6000;
/** Con una acción el aviso dura más, para dar tiempo a leerlo y tocarla. */
const DURACION_CON_ACCION_MS = 10_000;

function duracionDe(aviso: Aviso): number {
  if (aviso.duracionMs !== undefined) return aviso.duracionMs;
  return aviso.idParaDescribir ? DURACION_CON_ACCION_MS : DURACION_MS;
}

/** La acción que ofrece el aviso, si tiene una: deshacer el reporte o añadirle un detalle. */
function Accion({ aviso }: { readonly aviso: Aviso }) {
  const abrirDescripcion = useEstado((s) => s.abrirDescripcion);
  const descartar = useEstado((s) => s.descartarAviso);
  const { alDeshacer, idParaDescribir } = aviso;
  if (alDeshacer) {
    return (
      <button
        type="button"
        className="aviso__accion"
        onClick={() => {
          descartar();
          alDeshacer();
        }}
      >
        Deshacer
      </button>
    );
  }
  if (idParaDescribir) {
    return (
      <button
        type="button"
        className="aviso__accion"
        onClick={() => abrirDescripcion(idParaDescribir)}
      >
        Añadir detalle
      </button>
    );
  }
  return null;
}

/** Aviso breve tras una acción (reporte enviado, pendiente, rechazado). Se anuncia a los lectores. */
export function Avisos() {
  const aviso = useEstado((s) => s.aviso);
  const descartar = useEstado((s) => s.descartarAviso);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = setTimeout(descartar, duracionDe(aviso));
    return () => clearTimeout(temporizador);
  }, [aviso, descartar]);

  return (
    <div className="avisos" role="status" aria-live="polite">
      {aviso && (
        <div key={aviso.id} className="aviso" data-tono={aviso.tono}>
          <p className="aviso__texto">{aviso.texto}</p>
          <Accion aviso={aviso} />
        </div>
      )}
    </div>
  );
}
