import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import {
  dashboard as obtenerDashboard,
  PERIODOS_DASHBOARD,
  buscarMascotas,
  expedienteMascota,
  misOrganizaciones,
  editarFicha,
  proximosControles,
  adopcionesPanel,
  reportesPanel,
  PERIODOS_REPORTES,
} from '../services/panel.service.js';
import { validarIdPositivo } from '../utils/ubicacion.js';

export const dashboard = asyncHandler(async (req, res) => {
  const dias = req.query.dias === undefined ? 30 : Number(req.query.dias);
  if (!PERIODOS_DASHBOARD.includes(dias)) {
    throw new AppError(`El periodo debe ser uno de: ${PERIODOS_DASHBOARD.join(', ')} días`, 400);
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await obtenerDashboard({ dias }) });
});

export const mascotas = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await buscarMascotas({ q, usuario: req.usuario }) });
});

export const expediente = asyncHandler(async (req, res) => {
  if (!validarIdPositivo(req.params.idMascota)) throw new AppError('Mascota inválida', 400);
  const datos = await expedienteMascota(req.params.idMascota, req.usuario);
  if (!datos) throw new AppError('Mascota no encontrada', 404);
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: datos });
});

export const organizacionesPropias = asyncHandler(async (req, res) => res.json({
  success: true,
  data: await misOrganizaciones(req.usuario.id_usuario),
}));

export const editarFichaMascota = asyncHandler(async (req, res) => {
  if (!validarIdPositivo(req.params.idMascota)) throw new AppError('Mascota inválida', 400);
  return res.json({
    success: true,
    message: 'Ficha actualizada',
    data: await editarFicha(req.params.idMascota, req.body, req.usuario),
  });
});

export const controles = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await proximosControles(req.usuario) });
});

export const adopciones = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await adopcionesPanel(req.usuario) });
});

const ESTADOS_REPORTE = {
  extravios: ['activo', 'resuelto', 'cancelado'],
  avistamientos: ['registrado', 'revisado', 'descartado'],
};

export const reportes = asyncHandler(async (req, res) => {
  const tipo = req.query.tipo ?? 'extravios';
  if (!ESTADOS_REPORTE[tipo]) throw new AppError('Tipo de reporte inválido', 400);
  const estado = req.query.estado || undefined;
  if (estado && !ESTADOS_REPORTE[tipo].includes(estado)) throw new AppError('Estado inválido', 400);
  const periodo = req.query.periodo ?? '30';
  if (!PERIODOS_REPORTES.includes(periodo)) throw new AppError('Periodo inválido', 400);
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await reportesPanel({ tipo, estado, q, periodo }) });
});
