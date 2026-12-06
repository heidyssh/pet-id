import { Op } from 'sequelize';
import { sequelize } from '../config/sequelize.js';
import {
  Organizacion,
  UsuarioOrganizacion,
  Usuario,
  Rol,
  UsuarioRol,
} from '../models/index.js';
import { ROLES } from '../constants/roles.js';
import { AppError } from '../utils/AppError.js';
import { validarIdPositivo } from '../utils/ubicacion.js';
import { enviarCorreo } from './email.service.js';

const rolPorTipo = (tipo) => tipo === 'veterinaria'
  ? ROLES.PERSONAL_VETERINARIO
  : ROLES.PERSONAL_REFUGIO;

// Los roles del panel reflejan membresías activas en organizaciones verificadas.
// Así una cuenta no queda apuntando a un panel inaccesible cuando se retira una
// verificación o una persona deja de pertenecer a la organización.
async function sincronizarRolOrganizacion(idUsuario, tipo, transaction) {
  const rol = await Rol.findOne({ where: { nombre: rolPorTipo(tipo) }, transaction });
  if (!rol) return;

  const organizaciones = await Organizacion.findAll({
    where: { tipo, verificada: true },
    attributes: ['id_organizacion'],
    transaction,
  });
  const ids = organizaciones.map(({ id_organizacion }) => id_organizacion);
  const tieneAcceso = ids.length > 0 && await UsuarioOrganizacion.count({
    where: {
      id_usuario: idUsuario,
      id_organizacion: { [Op.in]: ids },
      activo: true,
    },
    transaction,
  }) > 0;

  if (tieneAcceso) {
    await UsuarioRol.findOrCreate({
      where: { id_usuario: idUsuario, id_rol: rol.id_rol },
      defaults: { id_usuario: idUsuario, id_rol: rol.id_rol },
      transaction,
    });
  } else {
    await UsuarioRol.destroy({
      where: { id_usuario: idUsuario, id_rol: rol.id_rol },
      transaction,
    });
  }
}

export async function crearOrganizacion(datos, idUsuario) {
  return sequelize.transaction((transaction) =>
    insertarOrganizacion(datos, idUsuario, transaction)
  );
}

export async function insertarOrganizacion(datos, idUsuario, transaction) {
  const organizacion = await Organizacion.create({
    nombre: datos.nombre,
    tipo: datos.tipo,
    direccion: datos.direccion,
    referencia: datos.referencia ?? null,
    telefono: datos.telefono,
    ubicacion: {
      type: 'Point',
      coordinates: [datos.ubicacion.longitud, datos.ubicacion.latitud],
    },
    verificada: false,
  }, { transaction });
  await UsuarioOrganizacion.create({
    id_usuario: idUsuario,
    id_organizacion: organizacion.id_organizacion,
    cargo: datos.cargo ?? 'administrador',
    activo: true,
  }, { transaction });
  return organizacion;
}

export async function listarOrganizaciones({ tipo } = {}) {
  const where = { verificada: true };
  if (tipo) where.tipo = tipo;
  return Organizacion.findAll({
    where,
    attributes: ['id_organizacion', 'nombre', 'tipo', 'direccion', 'referencia', 'telefono', 'ubicacion'],
    order: [['nombre', 'ASC']],
  });
}

export async function actualizarOrganizacion(organizacion, datos) {
  const cambios = { ...datos };
  if (datos.ubicacion) {
    cambios.ubicacion = {
      type: 'Point',
      coordinates: [datos.ubicacion.longitud, datos.ubicacion.latitud],
    };
  }
  await organizacion.update(cambios);
  return organizacion;
}

export async function guardarMembresia(idOrganizacion, datos) {
  return sequelize.transaction(async (transaction) => {
    const [usuario, organizacion] = await Promise.all([
      Usuario.findByPk(datos.id_usuario, { transaction }),
      Organizacion.findByPk(idOrganizacion, { transaction }),
    ]);
    if (!usuario || !usuario.activo) throw new AppError('Usuario no disponible', 404);
    if (!organizacion) throw new AppError('Organizacion no encontrada', 404);

    const [membresia] = await UsuarioOrganizacion.upsert({
      id_usuario: datos.id_usuario,
      id_organizacion: idOrganizacion,
      cargo: datos.cargo ?? null,
      activo: datos.activo,
    }, { transaction });

    await sincronizarRolOrganizacion(datos.id_usuario, organizacion.tipo, transaction);

    return membresia;
  });
}

export async function listarMiembros(idOrganizacion) {
  const organizacion = await Organizacion.findByPk(idOrganizacion);
  return organizacion.getMiembros({
    attributes: ['id_usuario', 'nombre', 'apellido', 'correo'],
    joinTableAttributes: ['cargo', 'activo'],
  });
}

export async function verificarOrganizacion(idOrganizacion, verificada) {
  if (!validarIdPositivo(idOrganizacion)) {
    throw new AppError('Identificador invalido', 400);
  }

  let estabaVerificada = false;
  const resultado = await sequelize.transaction(async (transaction) => {
    const organizacion = await Organizacion.findByPk(idOrganizacion, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!organizacion) throw new AppError('Organizacion no encontrada', 404);

    estabaVerificada = organizacion.verificada;
    await organizacion.update({ verificada }, { transaction });
    const membresias = await UsuarioOrganizacion.findAll({
      where: { id_organizacion: idOrganizacion },
      attributes: ['id_usuario'],
      transaction,
    });
    for (const { id_usuario } of membresias) {
      await sincronizarRolOrganizacion(id_usuario, organizacion.tipo, transaction);
    }

    return organizacion;
  });

  if (verificada && !estabaVerificada) {
    avisarMiembros(resultado.id_organizacion, {
      asunto: `${resultado.nombre} ya está verificada en PetID`,
      contenido: (nombre) => `Hola ${nombre}:\n\nLa administración de PetID aprobó ${resultado.nombre}. Ya puedes iniciar sesión en el panel web con tu correo y contraseña.\n\nEquipo PetID`,
    });
  }
  return resultado;
}

// Correo a los miembros activos de una organización. No bloquea ni falla la petición.
export async function avisarMiembros(idOrganizacion, { asunto, contenido }, miembrosPrevios) {
  try {
    const miembros = miembrosPrevios ?? await listarContactos(idOrganizacion);
    await Promise.allSettled(
      miembros.map((m) => enviarCorreo({ destinatario: m.correo, asunto, contenido: contenido(m.nombre) }))
    );
  } catch (error) {
    console.warn('No se pudo avisar a los miembros de la organización', error.message);
  }
}

export async function listarContactos(idOrganizacion, transaction) {
  const membresias = await UsuarioOrganizacion.findAll({
    where: { id_organizacion: idOrganizacion, activo: true },
    attributes: ['id_usuario'],
    transaction,
  });
  if (!membresias.length) return [];
  return Usuario.findAll({
    where: { id_usuario: membresias.map((m) => m.id_usuario) },
    attributes: ['nombre', 'correo'],
    transaction,
  });
}

// Rechaza una solicitud pendiente: borra la organización y sus membresías.
// Las cuentas de sus miembros siguen existiendo como ciudadanos.
export async function rechazarOrganizacion(idOrganizacion, motivo) {
  if (!validarIdPositivo(idOrganizacion)) throw new AppError('Identificador invalido', 400);

  const { nombre, contactos } = await sequelize.transaction(async (transaction) => {
    const organizacion = await Organizacion.findByPk(idOrganizacion, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!organizacion) throw new AppError('Organizacion no encontrada', 404);
    if (organizacion.verificada) {
      throw new AppError('La organización ya está verificada; retira la verificación en lugar de rechazarla', 409);
    }
    const contactosPrevios = await listarContactos(idOrganizacion, transaction);
    await UsuarioOrganizacion.destroy({ where: { id_organizacion: idOrganizacion }, transaction });
    try {
      await organizacion.destroy({ transaction });
    } catch (error) {
      if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw new AppError('La organización ya tiene registros asociados y no se puede rechazar', 409);
      }
      throw error;
    }
    return { nombre: organizacion.nombre, contactos: contactosPrevios };
  });

  const detalle = motivo ? `\n\nMotivo: ${motivo}` : '';
  avisarMiembros(idOrganizacion, {
    asunto: `Tu solicitud de ${nombre} en PetID`,
    contenido: (n) => `Hola ${n}:\n\nLa administración de PetID revisó la solicitud de ${nombre} y no pudo aprobarla.${detalle}\n\nTu cuenta sigue activa como ciudadano. Si crees que es un error, escribe al equipo de PetID.\n\nEquipo PetID`,
  }, contactos);
  return { id_organizacion: Number(idOrganizacion), rechazada: true };
}
