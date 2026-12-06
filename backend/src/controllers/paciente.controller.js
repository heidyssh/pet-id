import { asyncHandler } from '../utils/asyncHandler.js';
import {
  cancelarVinculoVeterinaria,
  listarVinculosMascota,
  listarVinculosVeterinaria,
  responderAccesoPaciente,
  revocarAccesoPaciente,
  solicitarAccesoPaciente,
} from '../services/paciente.service.js';

export const solicitar = asyncHandler(async (req, res) => res.status(201).json({
  success: true,
  message: 'Solicitud enviada al propietario',
  data: await solicitarAccesoPaciente({
    codigo: req.body.codigo,
    organizacion: req.organizacion,
    idSolicitante: req.usuario.id_usuario,
  }),
}));

export const listarPanel = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: await listarVinculosVeterinaria(req.usuario) });
});

export const cancelarPanel = asyncHandler(async (req, res) => res.json({
  success: true,
  message: 'Acceso finalizado',
  data: await cancelarVinculoVeterinaria({
    idVinculo: req.params.idVinculo,
    organizacion: req.organizacion,
  }),
}));

export const listarMascota = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    success: true,
    data: await listarVinculosMascota(req.params.idMascota, req.usuario.id_usuario),
  });
});

export const responder = asyncHandler(async (req, res) => res.json({
  success: true,
  message: req.body.decision === 'aprobar' ? 'Acceso autorizado' : 'Solicitud rechazada',
  data: await responderAccesoPaciente({
    idMascota: req.params.idMascota,
    idVinculo: req.params.idVinculo,
    idDueno: req.usuario.id_usuario,
    decision: req.body.decision,
  }),
}));

export const revocar = asyncHandler(async (req, res) => res.json({
  success: true,
  message: 'Acceso revocado',
  data: await revocarAccesoPaciente({
    idMascota: req.params.idMascota,
    idVinculo: req.params.idVinculo,
    idDueno: req.usuario.id_usuario,
  }),
}));
