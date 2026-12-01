import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { dashboard as obtenerDashboard, PERIODOS_DASHBOARD } from '../services/panel.service.js';

export const dashboard = asyncHandler(async (req, res) => {
  const dias = req.query.dias === undefined ? 30 : Number(req.query.dias);
  if (!PERIODOS_DASHBOARD.includes(dias)) {
    throw new AppError(`El periodo debe ser uno de: ${PERIODOS_DASHBOARD.join(', ')} días`, 400);
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await obtenerDashboard({ dias }) });
});
