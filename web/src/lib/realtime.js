import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API_URL, leerSesion } from './api.js';

const ORIGEN = API_URL.replace(/\/api$/, '');

// Escucha "panel:actualizado", que el backend emite cuando la app móvil o la web
// crean o cambian reportes, avistamientos, mascotas o adopciones.
export function usePanelEnVivo(alActualizar) {
  const [conectado, setConectado] = useState(false);
  const callback = useRef(alActualizar);
  callback.current = alActualizar;

  useEffect(() => {
    const socket = io(ORIGEN, {
      // Función: cada reconexión usa el access token más reciente.
      auth: (cb) => cb({ token: leerSesion()?.access_token }),
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => setConectado(true));
    socket.on('disconnect', () => setConectado(false));
    socket.on('connect_error', async (error) => {
      setConectado(false);
      if (error.message !== 'no autorizado') return;
      // El token venció: una petición REST lo renueva y luego se reintenta.
      try {
        await api('/auth/me');
        socket.connect();
      } catch {
        // Si no se puede renovar, AuthContext cierra la sesión.
      }
    });
    socket.on('panel:actualizado', (datos) => callback.current?.(datos));

    return () => socket.disconnect();
  }, []);

  return conectado;
}
