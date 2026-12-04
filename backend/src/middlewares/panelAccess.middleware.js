import { Organizacion, Rol, Usuario } from '../models/index.js';
import { ROLES } from '../constants/roles.js';

export async function autorizarPanel(req, res, next) {
  try {
    if (!req.usuario?.id_usuario) {
      return res.status(401).json({
        success: false,
        message: 'Autenticacion requerida',
      });
    }

    const usuario = await Usuario.findByPk(req.usuario.id_usuario, {
      attributes: ['id_usuario'],
      include: [{
        model: Rol,
        as: 'roles',
        attributes: ['nombre'],
        through: { attributes: [] },
      }, {
        model: Organizacion,
        as: 'organizaciones',
        attributes: ['id_organizacion', 'tipo'],
        where: { verificada: true },
        through: {
          attributes: ['cargo'],
          where: { activo: true },
        },
        required: false,
      }],
    });

    const roles = usuario?.roles?.map((rol) => rol.nombre) ?? [];
    if (roles.includes(ROLES.ADMINISTRADOR)) {
      req.usuario.roles = roles;
      req.usuario.organizaciones = [];
      return next();
    }

    const organizaciones = (usuario?.organizaciones ?? []).filter((organizacion) => {
      const rolRequerido = organizacion.tipo === 'veterinaria'
        ? ROLES.PERSONAL_VETERINARIO
        : ROLES.PERSONAL_REFUGIO;
      return roles.includes(rolRequerido);
    });

    if (!organizaciones.length) {
      return res.status(403).json({
        success: false,
        message: 'Necesitas una organizacion verificada y una membresia activa',
      });
    }

    req.usuario.roles = roles;
    req.usuario.organizaciones = organizaciones.map((organizacion) =>
      organizacion.id_organizacion
    );
    return next();
  } catch (error) {
    return next(error);
  }
}

