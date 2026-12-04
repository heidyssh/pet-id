import jwt from 'jsonwebtoken';
import { Organizacion, Rol, SesionUsuario, Usuario, UsuarioRol } from '../models/index.js';
import { ROLES, ROLES_PERSONAL } from '../constants/roles.js';
import { SALA_PANEL } from './realtime.service.js';

const ROLES_PANEL = [ROLES.ADMINISTRADOR, ...ROLES_PERSONAL];

export async function autenticarSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'], issuer: 'petid-api', audience: 'petid-client',
    });
    const [usuario, sesion] = await Promise.all([
      Usuario.findByPk(payload.sub),
      SesionUsuario.findOne({ where: { id_sesion: payload.sid, id_usuario: payload.sub, fecha_revocacion: null } }),
    ]);
    if (!usuario?.activo || !sesion || usuario.token_version !== payload.ver) {
      return next(new Error('no autorizado'));
    }
    socket.data.id_usuario = usuario.id_usuario;

    const relaciones = await UsuarioRol.findAll({
      where: { id_usuario: usuario.id_usuario },
      include: [{ model: Rol, as: 'rol', attributes: ['nombre'], required: true }],
    });
    const roles = relaciones.map((r) => r.rol.nombre);
    let panel = roles.includes(ROLES.ADMINISTRADOR);
    if (!panel && roles.some((rol) => ROLES_PANEL.includes(rol))) {
      const cuenta = await Usuario.findByPk(usuario.id_usuario, {
        attributes: ['id_usuario'],
        include: [{
          model: Organizacion,
          as: 'organizaciones',
          attributes: ['tipo'],
          where: { verificada: true },
          through: { where: { activo: true }, attributes: [] },
          required: false,
        }],
      });
      panel = (cuenta?.organizaciones ?? []).some((organizacion) =>
        organizacion.tipo === 'veterinaria'
          ? roles.includes(ROLES.PERSONAL_VETERINARIO)
          : roles.includes(ROLES.PERSONAL_REFUGIO)
      );
    }
    socket.data.panel = panel;
    return next();
  } catch {
    return next(new Error('no autorizado'));
  }
}

export function conectarSocket(socket) {
  socket.join(`usuario:${socket.data.id_usuario}`);
  if (socket.data.panel) socket.join(SALA_PANEL);
}
