import { env } from '../config/config.js';
import { esClienteWeb } from '../utils/webSession.js';

const ORIGENES = new Set(
  env.FRONTEND_ORIGIN.split(',')
    .map((origen) => origen.trim().replace(/\/$/, ''))
    .filter(Boolean)
);

export function verificarOrigenWeb(req, res, next) {
  if (!esClienteWeb(req)) return next();
  const origen = String(req.get('origin') ?? '').replace(/\/$/, '');
  if (!origen || !ORIGENES.has(origen)) {
    return res.status(403).json({
      success: false,
      message: 'Origen web no autorizado',
    });
  }
  return next();
}

