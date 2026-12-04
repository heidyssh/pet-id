import { Router } from 'express';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { autorizarPanel } from '../middlewares/panelAccess.middleware.js';
import { autorizarRoles } from '../middlewares/authorize.middleware.js';
import { ROLES } from '../constants/roles.js';
import { validar } from '../middlewares/validate.middleware.js';
import { editarFichaPanelSchema } from '../schemas/mascota.schema.js';
import {
  dashboard, mascotas, expediente, organizacionesPropias, editarFichaMascota, adopciones, reportes,
} from '../controllers/panel.controller.js';

// Panel web de aliados: administración, veterinarias y refugios.
const router = Router();
router.use(verificarToken, autorizarPanel);
router.get('/dashboard', dashboard);
router.get('/organizaciones/mias', organizacionesPropias);
router.get('/mascotas', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), mascotas);
router.get('/mascotas/:idMascota', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), expediente);
router.patch('/mascotas/:idMascota', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_VETERINARIO), validar(editarFichaPanelSchema), editarFichaMascota);
router.get('/adopciones', autorizarRoles(ROLES.ADMINISTRADOR, ROLES.PERSONAL_REFUGIO), adopciones);
router.get('/reportes', reportes);
export default router;
