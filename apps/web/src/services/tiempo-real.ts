// Cliente del protocolo de tiempo real de la API (Fase 7): conexión con el JWT, la ventana del mapa
// como salas de celdas y los eventos públicos. Si una reconexión no recupera lo perdido, avisa para
// que la app vuelva a pedir los reportes de la ventana.
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { EventoPublico } from '../domain/reportes.js';

export type EstadoDeConexion = 'conectando' | 'en-vivo' | 'sin-conexion';

export interface OyentesTiempoReal {
  readonly alEvento: (evento: EventoPublico) => void;
  readonly alEstado: (estado: EstadoDeConexion) => void;
  /** Se reconectó sin recuperar los eventos perdidos: hay que volver a cargar la ventana. */
  readonly alPerderEventos: () => void;
}

export type ObtenerToken = (opciones?: { forzar?: boolean }) => Promise<string>;

/**
 * Cuánto se sigue diciendo «Conectando…» mientras la API no responde y el dispositivo tiene red:
 * lo que tarda en despertar un servicio gratuito dormido. Pasado ese tiempo, «Sin conexión».
 */
export const GRACIA_DE_CONEXION_MS = 90_000;

/**
 * Estado tras un intento fallido. Sin red es «sin conexión» enseguida; con red, la API puede estar
 * despertando y se dice «conectando» hasta que se agota la gracia.
 */
export function estadoTrasFallo(
  conRed: boolean,
  fallandoDesdeMs: number,
  ahoraMs: number,
): EstadoDeConexion {
  if (!conRed) return 'sin-conexion';
  return ahoraMs - fallandoDesdeMs < GRACIA_DE_CONEXION_MS ? 'conectando' : 'sin-conexion';
}

export class ConexionTiempoReal {
  private readonly socket: Socket;
  private bbox: string | null = null;
  private forzarToken = false;
  private primeraConexion = true;
  /** Desde cuándo fallan los intentos seguidos; `null` mientras está conectada. */
  private fallandoDesde: number | null = null;
  private readonly oyentes: OyentesTiempoReal;
  private readonly alPerderLaRed = () => this.oyentes.alEstado('sin-conexion');
  private readonly alVolverLaRed = () => {
    if (this.socket.connected) return;
    this.fallandoDesde = Date.now();
    this.oyentes.alEstado('conectando');
  };

  constructor(urlApi: string, obtenerToken: ObtenerToken, oyentes: OyentesTiempoReal) {
    this.oyentes = oyentes;
    this.socket = io(urlApi, {
      transports: ['websocket'],
      autoConnect: false,
      // Se evalúa en cada intento: un token vencido se renueva antes de reconectar.
      auth: (responder) => {
        const forzar = this.forzarToken;
        this.forzarToken = false;
        obtenerToken({ forzar }).then(
          (token) => responder({ token }),
          () => responder({}),
        );
      },
    });

    this.socket.on('connect', () => {
      this.fallandoDesde = null;
      oyentes.alEstado('en-vivo');
      if (this.bbox) void this.enviarVentana();
      if (!this.primeraConexion && !this.socket.recovered) oyentes.alPerderEventos();
      this.primeraConexion = false;
    });
    this.socket.on('disconnect', () => this.alFallar());
    this.socket.on('connect_error', (error: Error) => {
      if (error.message.startsWith('TOKEN_')) this.forzarToken = true;
      this.alFallar();
    });
    this.socket.on('evento', (evento: EventoPublico) => oyentes.alEvento(evento));
  }

  conectar(): void {
    globalThis.addEventListener('offline', this.alPerderLaRed);
    globalThis.addEventListener('online', this.alVolverLaRed);
    this.socket.connect();
  }

  /** Cambia las celdas que se escuchan. Se recuerda para reenviarla al reconectar. */
  actualizarVentana(bbox: string): void {
    this.bbox = bbox;
    if (this.socket.connected) void this.enviarVentana();
  }

  cerrar(): void {
    globalThis.removeEventListener('offline', this.alPerderLaRed);
    globalThis.removeEventListener('online', this.alVolverLaRed);
    this.socket.close();
  }

  private alFallar(): void {
    const ahora = Date.now();
    this.fallandoDesde ??= ahora;
    this.oyentes.alEstado(estadoTrasFallo(navigator.onLine, this.fallandoDesde, ahora));
  }

  private async enviarVentana(): Promise<void> {
    await this.socket
      .timeout(5000)
      .emitWithAck('viewport:actualizar', { bbox: this.bbox })
      .catch(() => undefined);
  }
}
