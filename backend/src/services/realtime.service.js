let ioActual = null;

export const SALA_PANEL = 'panel';

export function configurarRealtime(io) {
  ioActual = io;
}

export function emitirAUsuario(idUsuario, evento, datos) {
  ioActual?.to(`usuario:${idUsuario}`).emit(evento, datos);
}

// Avisa al panel web (administración y aliados) que cambió algo que muestra.
// Solo viaja el tipo de recurso: el panel vuelve a pedir los datos por REST.
export function emitirAPanel(evento, datos) {
  ioActual?.to(SALA_PANEL).emit(evento, datos);
}
