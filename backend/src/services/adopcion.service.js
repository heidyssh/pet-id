import { Op } from 'sequelize';
import { sequelize } from '../config/sequelize.js';
import {
  PublicacionAdopcion, SolicitudAdopcion, Mascota,
  Organizacion, UsuarioOrganizacion, Usuario, FotoMascota, Especie, Raza,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { validarIdPositivo } from '../utils/ubicacion.js';
import { crearNotificacion } from './notificacion.service.js';

const incluirPublicacion = [
  {
    model: Mascota, as: 'mascota',
    attributes: ['id_mascota', 'nombre', 'id_especie', 'id_raza', 'sexo', 'color_principal', 'tamano', 'senas_particulares', 'fecha_nacimiento'],
    include: [
      { model: FotoMascota, as: 'fotos', attributes: ['url_original', 'url_recorte', 'es_principal'], required: false },
      { model: Especie, as: 'especie', attributes: ['nombre'], required: false },
      { model: Raza, as: 'raza', attributes: ['nombre'], required: false },
    ],
  },
  { model: Organizacion, as: 'organizacion', attributes: ['id_organizacion', 'nombre', 'tipo', 'direccion'], required: false },
];

async function puedeGestionar(publicacion, idUsuario, transaction) {
  const mascota = await Mascota.findByPk(publicacion.id_mascota, { transaction });
  if (!mascota) throw new AppError('Publicacion no encontrada', 404);

  if (publicacion.id_organizacion) {
    const membresia = await UsuarioOrganizacion.findOne({
      where: { id_usuario: idUsuario, id_organizacion: publicacion.id_organizacion, activo: true },
      transaction,
    });
    const organizacion = membresia && await Organizacion.findOne({
      where: { id_organizacion: publicacion.id_organizacion, tipo: 'refugio', verificada: true },
      transaction,
    });
    if (!membresia || !organizacion) {
      throw new AppError('Publicacion no encontrada', 404);
    }
  } else if (String(mascota.id_dueno) !== String(idUsuario)) {
    throw new AppError('Publicacion no encontrada', 404);
  }
  return mascota;
}

export async function crearPublicacion(datos, idUsuario) {
  return sequelize.transaction(async (transaction) => {
    const mascota = await Mascota.findByPk(datos.id_mascota, { transaction, lock: transaction.LOCK.UPDATE });
    if (!mascota) throw new AppError('Mascota no encontrada', 404);
    const autorizado = String(mascota.id_dueno) === String(idUsuario);
    if (!autorizado) throw new AppError('Mascota no encontrada', 404);
    if (!datos.id_organizacion) {
      throw new AppError('Solo un refugio verificado puede publicar mascotas en adopción', 403);
    }
    const organizacion = await Organizacion.findOne({
      where: { id_organizacion: datos.id_organizacion, tipo: 'refugio', verificada: true }, transaction,
    });
    const membresia = organizacion && await UsuarioOrganizacion.findOne({
      where: { id_usuario: idUsuario, id_organizacion: datos.id_organizacion, activo: true }, transaction,
    });
    if (!organizacion || !membresia) {
      throw new AppError('Solo un refugio verificado puede publicar mascotas en adopción', 403);
    }
    if (mascota.estado === 'perdido') throw new AppError('Una mascota perdida no puede publicarse en adopción', 409);
    try {
      const publicacion = await PublicacionAdopcion.create({
        id_mascota: mascota.id_mascota,
        id_organizacion: datos.id_organizacion ?? null,
        descripcion: datos.descripcion,
        estado: 'disponible',
      }, { transaction });
      await mascota.update({ estado: 'en_adopcion' }, { transaction });
      return publicacion;
    } catch (error) {
      if (error.name === 'SequelizeUniqueConstraintError') throw new AppError('La mascota ya tiene una publicación activa', 409);
      throw error;
    }
  });
}

export async function listarPublicaciones() {
  return PublicacionAdopcion.findAll({
    where: {
      estado: 'disponible',
      '$organizacion.verificada$': true,
      '$organizacion.tipo$': 'refugio',
    },
    include: incluirPublicacion,
    order: [['fecha_publicacion', 'DESC']],
  });
}

export async function detallePublicacion(idPublicacion) {
  if (!validarIdPositivo(idPublicacion)) throw new AppError('Identificador inválido', 400);
  const item = await PublicacionAdopcion.findOne({
    where: {
      id_publicacion: idPublicacion,
      estado: 'disponible',
      '$organizacion.verificada$': true,
      '$organizacion.tipo$': 'refugio',
    },
    include: incluirPublicacion,
  });
  if (!item) throw new AppError('Publicación no encontrada', 404);
  return item;
}

export async function solicitarAdopcion(idPublicacion, idUsuario, mensaje) {
  const publicacion = await PublicacionAdopcion.findOne({
    where: { id_publicacion: idPublicacion, estado: 'disponible' },
    include: [{ model: Mascota, as: 'mascota', attributes: ['id_dueno'] }],
  });
  if (!publicacion) throw new AppError('Publicación no encontrada', 404);
  if (String(publicacion.mascota.id_dueno) === String(idUsuario)) throw new AppError('No puede solicitar su propia mascota', 409);
  try {
    const solicitud = await SolicitudAdopcion.create({ id_publicacion: idPublicacion, id_usuario: idUsuario, mensaje: mensaje ?? null });
    await crearNotificacion({
      id_usuario: publicacion.mascota.id_dueno,
      tipo: 'solicitud_adopcion_nueva',
      titulo: 'Nueva solicitud de adopción',
      mensaje: 'Recibiste una nueva solicitud para una publicación de adopción.',
      datos: { id_publicacion: idPublicacion, id_solicitud: solicitud.id_solicitud },
    });
    return solicitud;
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') throw new AppError('Ya existe una solicitud para esta publicación', 409);
    throw error;
  }
}

export async function misSolicitudes(idUsuario) {
  return SolicitudAdopcion.findAll({
    where: { id_usuario: idUsuario },
    include: [{ model: PublicacionAdopcion, as: 'publicacion', include: incluirPublicacion }],
    order: [['fecha_solicitud', 'DESC']],
  });
}

export async function solicitudesPublicacion(idPublicacion, idUsuario) {
  const publicacion = await PublicacionAdopcion.findByPk(idPublicacion);
  if (!publicacion) throw new AppError('Publicación no encontrada', 404);
  await puedeGestionar(publicacion, idUsuario);
  return SolicitudAdopcion.findAll({
    where: { id_publicacion: idPublicacion },
    include: [{ model: Usuario, as: 'solicitante', attributes: ['id_usuario', 'nombre', 'apellido', 'correo', 'telefono'] }],
    order: [['fecha_solicitud', 'ASC']],
  });
}

export async function revisarSolicitud(idSolicitud, idUsuario, estado) {
  return sequelize.transaction(async (transaction) => {
    const solicitud = await SolicitudAdopcion.findByPk(idSolicitud, { transaction, lock: transaction.LOCK.UPDATE });
    if (!solicitud) throw new AppError('Solicitud no encontrada', 404);
    const publicacion = await PublicacionAdopcion.findByPk(solicitud.id_publicacion, { transaction, lock: transaction.LOCK.UPDATE });
    await puedeGestionar(publicacion, idUsuario, transaction);
    if (solicitud.estado !== 'pendiente' || publicacion.estado !== 'disponible') throw new AppError('La solicitud ya no puede revisarse', 409);
    await solicitud.update({ estado }, { transaction });

    await crearNotificacion({
      id_usuario: solicitud.id_usuario,
      tipo: 'solicitud_adopcion_actualizada',
      titulo: 'Solicitud de adopción actualizada',
      mensaje: `Tu solicitud fue ${estado}.`,
      datos: { id_solicitud: solicitud.id_solicitud, estado },
    }, transaction);

    if (estado === 'aprobada') {
      const solicitudesRechazadas = await SolicitudAdopcion.findAll({
        where: {
          id_publicacion: publicacion.id_publicacion,
          id_solicitud: { [Op.ne]: solicitud.id_solicitud },
          estado: 'pendiente',
        },
        attributes: ['id_solicitud', 'id_usuario'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      await PublicacionAdopcion.update({ estado: 'cerrada' }, { where: { id_publicacion: publicacion.id_publicacion }, transaction });
      await SolicitudAdopcion.update({ estado: 'rechazada' }, {
        where: { id_publicacion: publicacion.id_publicacion, id_solicitud: { [Op.ne]: solicitud.id_solicitud }, estado: 'pendiente' }, transaction,
      });
      for (const rechazada of solicitudesRechazadas) {
        await crearNotificacion({
          id_usuario: rechazada.id_usuario,
          tipo: 'solicitud_adopcion_actualizada',
          titulo: 'Solicitud de adopción actualizada',
          mensaje: 'La mascota fue adoptada por otra familia.',
          datos: { id_solicitud: rechazada.id_solicitud, estado: 'rechazada' },
        }, transaction);
      }
      // La mascota pasa a su nueva familia: aparece en la app del adoptante.
      await Mascota.update(
        { id_dueno: solicitud.id_usuario, estado: 'a_salvo' },
        { where: { id_mascota: publicacion.id_mascota }, transaction }
      );
    }
    return solicitud;
  });
}

export async function cancelarSolicitud(idSolicitud, idUsuario) {
  const [cantidad] = await SolicitudAdopcion.update({ estado: 'cancelada' }, {
    where: { id_solicitud: idSolicitud, id_usuario: idUsuario, estado: 'pendiente' },
  });
  if (!cantidad) throw new AppError('Solicitud no encontrada o no cancelable', 404);
}

const CAMPOS_MASCOTA = [
  'nombre', 'id_especie', 'id_raza', 'sexo', 'tamano',
  'color_principal', 'senas_particulares', 'fecha_nacimiento',
];

// Solo el personal del refugio que publicó puede corregir una publicación
// activa. Las cerradas quedan como registro histórico.
export async function editarPublicacion(idPublicacion, idUsuario, datos) {
  if (!validarIdPositivo(idPublicacion)) throw new AppError('Publicación no encontrada', 404);
  return sequelize.transaction(async (transaction) => {
    const publicacion = await PublicacionAdopcion.findByPk(idPublicacion, { transaction, lock: transaction.LOCK.UPDATE });
    if (!publicacion) throw new AppError('Publicación no encontrada', 404);
    const mascota = await puedeGestionar(publicacion, idUsuario, transaction);
    if (publicacion.estado !== 'disponible') {
      throw new AppError('Solo se pueden editar publicaciones disponibles', 409);
    }

    const cambios = Object.fromEntries(
      CAMPOS_MASCOTA.filter((campo) => campo in datos).map((campo) => [campo, datos[campo]])
    );
    const especie = cambios.id_especie ?? mascota.id_especie;
    if (cambios.id_especie !== undefined) {
      const existe = await Especie.findByPk(cambios.id_especie, { transaction });
      if (!existe) throw new AppError('Especie inválida', 400);
      // Una raza de la especie anterior ya no aplica.
      if (String(cambios.id_especie) !== String(mascota.id_especie) && !('id_raza' in cambios)) {
        cambios.id_raza = null;
      }
    }
    if (cambios.id_raza) {
      const raza = await Raza.findOne({ where: { id_raza: cambios.id_raza, id_especie: especie }, transaction });
      if (!raza) throw new AppError('La raza no corresponde a la especie', 400);
    }

    if (Object.keys(cambios).length) await mascota.update(cambios, { transaction });
    if (datos.descripcion !== undefined) {
      await publicacion.update({ descripcion: datos.descripcion }, { transaction });
    }
    return { id_publicacion: publicacion.id_publicacion, id_mascota: mascota.id_mascota };
  });
}

export async function cerrarPublicacion(idPublicacion, idUsuario, estado) {
  return sequelize.transaction(async (transaction) => {
    const publicacion = await PublicacionAdopcion.findByPk(idPublicacion, { transaction, lock: transaction.LOCK.UPDATE });
    if (!publicacion) throw new AppError('Publicación no encontrada', 404);
    const mascota = await puedeGestionar(publicacion, idUsuario, transaction);
    if (publicacion.estado !== 'disponible') throw new AppError('La publicación ya está cerrada', 409);
    const pendientes = await SolicitudAdopcion.findAll({
      where: { id_publicacion: idPublicacion, estado: 'pendiente' },
      attributes: ['id_solicitud', 'id_usuario'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    await publicacion.update({ estado }, { transaction });
    await SolicitudAdopcion.update({ estado: 'rechazada' }, { where: { id_publicacion: idPublicacion, estado: 'pendiente' }, transaction });
    await mascota.update({ estado: 'a_salvo' }, { transaction });
    for (const solicitud of pendientes) {
      await crearNotificacion({
        id_usuario: solicitud.id_usuario,
        tipo: 'solicitud_adopcion_actualizada',
        titulo: 'Publicación de adopción cerrada',
        mensaje: 'La publicación ya no está disponible.',
        datos: { id_solicitud: solicitud.id_solicitud, estado: 'rechazada' },
      }, transaction);
    }
    return publicacion;
  });
}
