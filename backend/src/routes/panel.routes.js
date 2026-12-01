import { Router } from 'express';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/authorize.middleware.js';
import { ROLES, ROLES_PERSONAL } from '../constants/roles.js';
import {
  dashboard, mascotas, expediente, organizacionesPropias,
} from '../controllers/panel.controller.js';

// Panel web de aliados: administración, veterinarias y refugios.
const router = Router();
router.use(verificarToken, autorizarRoles(ROLES.ADMINISTRADOR, ...ROLES_PERSONAL));
router.get('/dashboard', dashboard);
router.get('/organizaciones/mias', organizacionesPropias);
router.get('/mascotas', mascotas);
router.get('/mascotas/:idMascota', expediente);
export default router;
