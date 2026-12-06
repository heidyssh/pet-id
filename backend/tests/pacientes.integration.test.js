import assert from 'node:assert/strict';
import { sequelize } from '../src/config/sequelize.js';
import {
  Mascota, MascotaOrganizacion, Notificacion, Organizacion, Usuario,
} from '../src/models/index.js';
import {
  exigirPacienteVinculado,
  listarVinculosMascota,
  responderAccesoPaciente,
  revocarAccesoPaciente,
  solicitarAccesoPaciente,
} from '../src/services/paciente.service.js';
import { buscarMascotas, expedienteMascota } from '../src/services/panel.service.js';

const sufijo = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
let propietario;
let personal;
let mascota;
let organizacion;

try {
  [propietario, personal] = await Usuario.bulkCreate([{
    nombre: 'Dueño', apellido: 'Prueba', correo: `dueno-vinculo-${sufijo}@petid.local`,
    password_hash: 'no-usado', activo: true, correo_verificado: true,
  }, {
    nombre: 'Veterinaria', apellido: 'Prueba', correo: `vet-vinculo-${sufijo}@petid.local`,
    password_hash: 'no-usado', activo: true, correo_verificado: true,
  }], { returning: true });
  mascota = await Mascota.create({
    id_dueno: propietario.id_usuario,
    id_especie: 1,
    nombre: 'Consentimiento',
    color_principal: 'café',
  });
  organizacion = await Organizacion.create({
    nombre: `Veterinaria consentimiento ${sufijo}`,
    tipo: 'veterinaria',
    verificada: true,
  });

  const usuarioPanel = {
    id_usuario: personal.id_usuario,
    roles: ['personal_veterinario'],
    organizaciones: [organizacion.id_organizacion],
  };
  const solicitud = await solicitarAccesoPaciente({
    codigo: mascota.codigo_vinculacion,
    organizacion,
    idSolicitante: personal.id_usuario,
  });
  assert.equal(solicitud.estado, 'pendiente');
  assert.equal((await buscarMascotas({ usuario: usuarioPanel })).length, 0);
  assert.equal((await listarVinculosMascota(mascota.id_mascota, propietario.id_usuario))[0].estado, 'pendiente');
  await assert.rejects(
    () => exigirPacienteVinculado(mascota.id_mascota, organizacion.id_organizacion),
    (error) => error.statusCode === 403
  );

  await responderAccesoPaciente({
    idMascota: mascota.id_mascota,
    idVinculo: solicitud.id_vinculo,
    idDueno: propietario.id_usuario,
    decision: 'aprobar',
  });
  const pacientes = await buscarMascotas({ usuario: usuarioPanel });
  assert.equal(pacientes.length, 1);
  assert.equal(String(pacientes[0].id_mascota), String(mascota.id_mascota));
  assert.ok(await expedienteMascota(mascota.id_mascota, usuarioPanel));
  await exigirPacienteVinculado(mascota.id_mascota, organizacion.id_organizacion);

  await revocarAccesoPaciente({
    idMascota: mascota.id_mascota,
    idVinculo: solicitud.id_vinculo,
    idDueno: propietario.id_usuario,
  });
  assert.equal((await buscarMascotas({ usuario: usuarioPanel })).length, 0);
  assert.equal(await expedienteMascota(mascota.id_mascota, usuarioPanel), null);
  await assert.rejects(
    () => exigirPacienteVinculado(mascota.id_mascota, organizacion.id_organizacion),
    (error) => error.statusCode === 403
  );
  console.log('Consentimiento de pacientes veterinarios: OK');
} finally {
  if (propietario || personal) {
    const idsUsuarios = [propietario?.id_usuario, personal?.id_usuario].filter(Boolean);
    await Notificacion.destroy({ where: { id_usuario: idsUsuarios } });
  }
  if (mascota) await MascotaOrganizacion.destroy({ where: { id_mascota: mascota.id_mascota } });
  if (mascota) await mascota.destroy();
  if (organizacion) await organizacion.destroy();
  if (propietario || personal) {
    await Usuario.destroy({ where: { id_usuario: [propietario?.id_usuario, personal?.id_usuario].filter(Boolean) } });
  }
  await sequelize.close();
}
