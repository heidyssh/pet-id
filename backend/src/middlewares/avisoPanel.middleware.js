import { emitirAPanel } from '../services/realtime.service.js';

// Recursos que el dashboard muestra. Cuando la app móvil (o la web) los crea o
// modifica con éxito, el panel recibe "panel:actualizado" y refresca sus datos.
const RECURSOS = {
  '/api/extravios': 'extravios',
  '/api/avistamientos': 'avistamientos',
  '/api/mascotas': 'mascotas',
  '/api/adopciones': 'adopciones',
  '/api/admin': 'administracion',
  '/api/organizaciones': 'organizaciones',
  '/api/historial-clinico': 'historial',
  '/api/panel/mascotas': 'mascotas',
  '/api/panel/organizaciones': 'mascotas',
};

export function avisoPanel(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const base = Object.keys(RECURSOS).find((ruta) => req.path === ruta || req.path.startsWith(`${ruta}/`));
  if (!base) return next();

  res.on('finish', () => {
    if (res.statusCode < 400) {
      emitirAPanel('panel:actualizado', { recurso: RECURSOS[base], en: new Date().toISOString() });
    }
  });
  return next();
}
