import { Router } from 'express';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { autorizarPanel } from '../middlewares/panelAccess.middleware.js';
import { autorizarRoles } from '../middlewares/authorize.middleware.js';
import { ROLES } from '../constants/roles.js';
import { validar } from '../middlewares/validate.middleware.js';
import { editarFichaPanelSchema } from '../schemas/mascota.schema.js';
import { solicitarVinculoSchema } from '../schemas/paciente.schema.js';
import { solicitar, listarPanel, cancelarPanel } from '../controllers/paciente.controller.js';
import { autorizarOrganizacion } from '../middlewares/organization.middleware.js';
import {
  dashboard, mascotas, expediente, organizacionesPropias, editarFichaMascota, controles, adopciones, reportes,
} from '../controllers/panel.controller.js';

// Panel web de aliados: administración, veterinarias y refugios.
const router = Router();
router.use(verificarToken, autorizarPanel);
router.get('/dashboard', dashboard);
router.get('/organizaciones/mias', organizacionesPropias);
router.get('/mascotas', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), mascotas);
router.get('/mascotas/:idMascota', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), expediente);
router.patch('/mascotas/:idMascota', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), validar(editarFichaPanelSchema), editarFichaMascota);
router.get('/controles', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), controles);
router.get('/pacientes/vinculos', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), listarPanel);
router.post(
  '/organizaciones/:idOrganizacion/pacientes/vinculos',
  autorizarRoles(ROLES.PERSONAL_VETERINARIO),
  autorizarOrganizacion({ tiposPermitidos: ['veterinaria'] }),
  validar(solicitarVinculoSchema),
  solicitar
);
router.delete(
  '/organizaciones/:idOrganizacion/pacientes/vinculos/:idVinculo',
  autorizarRoles(ROLES.PERSONAL_VETERINARIO),
  autorizarOrganizacion({ tiposPermitidos: ['veterinaria'] }),
  cancelarPanel
);
router.get('/adopciones', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_REFUGIO), adopciones);
router.get('/reportes', reportes);
export default router;
