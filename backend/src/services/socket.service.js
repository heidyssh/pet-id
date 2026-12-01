import jwt from 'jsonwebtoken';
import { Rol, SesionUsuario, Usuario, UsuarioRol } from '../models/index.js';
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
    socket.data.panel = relaciones.some((r) => ROLES_PANEL.includes(r.rol.nombre));
    return next();
  } catch {
    return next(new Error('no autorizado'));
  }
}

export function conectarSocket(socket) {
  socket.join(`usuario:${socket.data.id_usuario}`);
  if (socket.data.panel) socket.join(SALA_PANEL);
}
