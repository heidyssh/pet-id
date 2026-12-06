import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/sequelize.js';
import {
  Mascota, MascotaOrganizacion, Organizacion, Usuario,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { validarIdPositivo } from '../utils/ubicacion.js';
import { crearNotificacion } from './notificacion.service.js';

function normalizarCodigo(codigo) {
  const valor = String(codigo).trim().toUpperCase().replace(/^CLIN-?/, '');
  if (!/^[A-F0-9]{16}$/.test(valor)) throw new AppError('Código privado inválido', 400);
  return valor;
}

function idsOrganizaciones(usuario) {
  return (usuario.organizaciones ?? []).map(String);
}

export async function solicitarAccesoPaciente({ codigo, organizacion, idSolicitante }) {
  if (organizacion.tipo !== 'veterinaria' || !organizacion.verificada) {
    throw new AppError('Solo una veterinaria verificada puede solicitar pacientes', 403);
  }
  const codigoPrivado = normalizarCodigo(codigo);
  return sequelize.transaction(async (transaction) => {
    const mascota = await Mascota.findOne({
      where: { codigo_vinculacion: codigoPrivado },
      attributes: ['id_mascota', 'id_dueno', 'nombre'],
      transaction,
    });
    if (!mascota) throw new AppError('No encontramos una mascota con ese código privado', 404);

    let vinculo = await MascotaOrganizacion.findOne({
      where: { id_mascota: mascota.id_mascota, id_organizacion: organizacion.id_organizacion },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (vinculo?.estado === 'activa') throw new AppError('Esta mascota ya es paciente de la clínica', 409);
    if (vinculo?.estado === 'pendiente') throw new AppError('La autorización ya está pendiente', 409);

    const valores = {
      id_solicitante: idSolicitante,
      estado: 'pendiente',
      fecha_solicitud: new Date(),
      fecha_respuesta: null,
      fecha_revocacion: null,
    };
    if (vinculo) await vinculo.update(valores, { transaction });
    else {
      vinculo = await MascotaOrganizacion.create({
        ...valores,
        id_mascota: mascota.id_mascota,
        id_organizacion: organizacion.id_organizacion,
      }, { transaction });
    }

    await crearNotificacion({
      id_usuario: mascota.id_dueno,
      tipo: 'acceso_veterinaria_solicitado',
      titulo: `${organizacion.nombre} solicita acceso`,
      mensaje: `Revisa y autoriza el acceso al expediente de ${mascota.nombre}.`,
      datos: {
        id_vinculo: String(vinculo.id_vinculo),
        id_mascota: String(mascota.id_mascota),
        id_organizacion: String(organizacion.id_organizacion),
      },
    }, transaction);

    return {
      id_vinculo: vinculo.id_vinculo,
      estado: vinculo.estado,
      mascota: mascota.nombre,
      codigo: `PET-${String(mascota.id_mascota).padStart(4, '0')}`,
    };
  });
}

export async function listarVinculosVeterinaria(usuario) {
  const esAdmin = usuario.roles?.includes('administrador');
  const ids = idsOrganizaciones(usuario);
  if (!esAdmin && ids.length === 0) return [];
  return sequelize.query(
    `SELECT v.id_vinculo, v.estado, v.fecha_solicitud, v.fecha_respuesta, v.fecha_revocacion,
            m.id_mascota, m.nombre AS mascota,
            o.id_organizacion, o.nombre AS organizacion,
            u.nombre AS dueno_nombre, u.apellido AS dueno_apellido
     FROM mascota_organizaciones v
     JOIN mascotas m ON m.id_mascota = v.id_mascota
     JOIN usuarios u ON u.id_usuario = m.id_dueno
     JOIN organizaciones o ON o.id_organizacion = v.id_organizacion
     WHERE o.tipo = 'veterinaria'
       ${esAdmin ? '' : 'AND v.id_organizacion IN (:ids)'}
     ORDER BY (v.estado = 'pendiente') DESC, v.fecha_solicitud DESC
     LIMIT 200`,
    { replacements: esAdmin ? {} : { ids }, type: QueryTypes.SELECT }
  );
}

export async function listarVinculosMascota(idMascota, idDueno) {
  if (!validarIdPositivo(idMascota)) throw new AppError('Mascota inválida', 400);
  const mascota = await Mascota.findOne({
    where: { id_mascota: idMascota, id_dueno: idDueno },
    attributes: ['id_mascota'],
  });
  if (!mascota) throw new AppError('Mascota no encontrada', 404);
  return sequelize.query(
    `SELECT v.id_vinculo, v.estado, v.fecha_solicitud, v.fecha_respuesta,
            o.id_organizacion, o.nombre AS organizacion, o.telefono, o.direccion, o.referencia
     FROM mascota_organizaciones v
     JOIN organizaciones o ON o.id_organizacion = v.id_organizacion
     WHERE v.id_mascota = :idMascota AND v.estado IN ('pendiente', 'activa')
     ORDER BY (v.estado = 'pendiente') DESC, o.nombre`,
    { replacements: { idMascota }, type: QueryTypes.SELECT }
  );
}

export async function responderAccesoPaciente({ idMascota, idVinculo, idDueno, decision }) {
  if (!validarIdPositivo(idMascota) || !validarIdPositivo(idVinculo)) {
    throw new AppError('Solicitud inválida', 400);
  }
  return sequelize.transaction(async (transaction) => {
    const vinculo = await MascotaOrganizacion.findOne({
      where: { id_vinculo: idVinculo, id_mascota: idMascota },
      include: [{
        model: Mascota,
        as: 'mascota',
        required: true,
        where: { id_dueno: idDueno },
        attributes: ['id_mascota', 'nombre'],
      }, {
        model: Organizacion,
        as: 'organizacion',
        required: true,
        attributes: ['id_organizacion', 'nombre'],
      }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!vinculo) throw new AppError('Solicitud no encontrada', 404);
    if (vinculo.estado !== 'pendiente') throw new AppError('Esta solicitud ya fue respondida', 409);
    const estado = decision === 'aprobar' ? 'activa' : 'rechazada';
    await vinculo.update({ estado, fecha_respuesta: new Date(), fecha_revocacion: null }, { transaction });
    if (vinculo.id_solicitante) {
      await crearNotificacion({
        id_usuario: vinculo.id_solicitante,
        tipo: 'acceso_veterinaria_respondido',
        titulo: decision === 'aprobar' ? 'Acceso autorizado' : 'Acceso no autorizado',
        mensaje: decision === 'aprobar'
          ? `Ya puedes atender a ${vinculo.mascota.nombre} en ${vinculo.organizacion.nombre}.`
          : `El propietario no autorizó el acceso a ${vinculo.mascota.nombre}.`,
        datos: { id_vinculo: String(vinculo.id_vinculo), id_mascota: String(idMascota) },
      }, transaction);
    }
    return { id_vinculo: vinculo.id_vinculo, estado };
  });
}

export async function revocarAccesoPaciente({ idMascota, idVinculo, idDueno }) {
  if (!validarIdPositivo(idMascota) || !validarIdPositivo(idVinculo)) {
    throw new AppError('Acceso inválido', 400);
  }
  return sequelize.transaction(async (transaction) => {
    const vinculo = await MascotaOrganizacion.findOne({
      where: { id_vinculo: idVinculo, id_mascota: idMascota, estado: 'activa' },
      include: [{
        model: Mascota,
        as: 'mascota',
        required: true,
        where: { id_dueno: idDueno },
        attributes: ['id_mascota', 'nombre'],
      }, {
        model: Organizacion,
        as: 'organizacion',
        required: true,
        attributes: ['id_organizacion', 'nombre'],
      }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!vinculo) throw new AppError('Acceso veterinario no encontrado', 404);
    await vinculo.update({ estado: 'revocada', fecha_revocacion: new Date() }, { transaction });
    if (vinculo.id_solicitante) {
      await crearNotificacion({
        id_usuario: vinculo.id_solicitante,
        tipo: 'acceso_veterinaria_revocado',
        titulo: 'Acceso retirado',
        mensaje: `El propietario retiró el acceso de ${vinculo.organizacion.nombre} a ${vinculo.mascota.nombre}.`,
        datos: { id_vinculo: String(vinculo.id_vinculo), id_mascota: String(idMascota) },
      }, transaction);
    }
    return { id_vinculo: vinculo.id_vinculo, estado: vinculo.estado };
  });
}

export async function cancelarVinculoVeterinaria({ idVinculo, organizacion }) {
  if (!validarIdPositivo(idVinculo)) throw new AppError('Vínculo inválido', 400);
  return sequelize.transaction(async (transaction) => {
    const vinculo = await MascotaOrganizacion.findOne({
      where: { id_vinculo: idVinculo, id_organizacion: organizacion.id_organizacion },
      include: [{
        model: Mascota,
        as: 'mascota',
        required: true,
        attributes: ['id_mascota', 'id_dueno', 'nombre'],
      }],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!vinculo || !['pendiente', 'activa'].includes(vinculo.estado)) {
      throw new AppError('Vínculo no encontrado', 404);
    }
    await vinculo.update({ estado: 'revocada', fecha_revocacion: new Date() }, { transaction });
    await crearNotificacion({
      id_usuario: vinculo.mascota.id_dueno,
      tipo: 'acceso_veterinaria_cancelado',
      titulo: `${organizacion.nombre} finalizó el acceso`,
      mensaje: `La clínica ya no tiene acceso al expediente de ${vinculo.mascota.nombre}.`,
      datos: { id_vinculo: String(vinculo.id_vinculo), id_mascota: String(vinculo.id_mascota) },
    }, transaction);
    return { id_vinculo: vinculo.id_vinculo, estado: vinculo.estado };
  });
}

export async function exigirPacienteVinculado(idMascota, idOrganizacion, transaction) {
  const vinculo = await MascotaOrganizacion.findOne({
    where: { id_mascota: idMascota, id_organizacion: idOrganizacion, estado: 'activa' },
    attributes: ['id_vinculo'],
    transaction,
  });
  if (!vinculo) throw new AppError('El propietario debe autorizar primero a esta veterinaria', 403);
  return vinculo;
}
