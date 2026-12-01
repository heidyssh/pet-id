import { Router } from 'express';
import { verificarToken } from '../middlewares/auth.middleware.js';
import { autorizarRoles } from '../middlewares/authorize.middleware.js';
import { ROLES, ROLES_PERSONAL } from '../constants/roles.js';
import { dashboard } from '../controllers/panel.controller.js';

// Panel web de aliados: administración, veterinarias y refugios.
const router = Router();
router.use(verificarToken, autorizarRoles(ROLES.ADMINISTRADOR, ...ROLES_PERSONAL));
router.get('/dashboard', dashboard);
export default router;
