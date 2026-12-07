import assert from 'node:assert/strict';
import { once } from 'node:events';
import { unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import sharp from 'sharp';

import './test-env.js';

import { app } from '../src/app.js';
import { sequelize } from '../src/config/sequelize.js';
import * as modelos from '../src/models/index.js';
import { crearSesionConTokens } from '../src/services/sesion.service.js';
import { actualizarPerfil, registrarUsuario } from '../src/services/auth.service.js';
import { crearMascota } from '../src/services/mascota.service.js';
import { crearReporteExtravio, obtenerExtravioPublico, resolverExtravio } from '../src/services/extravio.service.js';
import { crearAvistamiento, obtenerAvistamiento } from '../src/services/avistamiento.service.js';
import { listarCoincidenciasReporte } from '../src/services/coincidencia.service.js';
import { agregarFotoMascota, agregarFotoAvistamiento } from '../src/services/foto.service.js';
import { crearOrganizacion, guardarMembresia, verificarOrganizacion } from '../src/services/organizacion.service.js';
import {
  crearRegistroClinico, crearRegistroClinicoPropio, historialDeMascota,
} from '../src/services/historial.service.js';
import {
  crearPublicacion, editarPublicacion, listarPublicaciones, solicitarAdopcion, revisarSolicitud,
} from '../src/services/adopcion.service.js';
import {
  actualizarUbicacionAlertas, obtenerUbicacionAlertas,
} from '../src/services/alertaUbicacion.service.js';
import { registrarDispositivoPush, eliminarDispositivoPush } from '../src/services/push.service.js';
import { extraviosCercanos, avistamientosCercanos } from '../src/services/geografia.service.js';

const sufijo = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const correos = ['a', 'b', 'c', 'd'].map((letra) => `prueba-${letra}-${sufijo}@petid.local`);
const archivos = [];
let usuarios = [];
let servidor;

try {
  usuarios = await modelos.Usuario.bulkCreate(correos.map((correo, indice) => ({
    nombre: `Prueba${indice}`,
    apellido: 'Integración',
    correo,
    telefono: `+5049000000${indice + 1}`,
    password_hash: 'hash-no-utilizado',
    activo: true,
    correo_verificado: true,
  })), { returning: true });

  await assert.rejects(
    () => registrarUsuario({
      nombre: 'Correo', apellido: 'Duplicado', correo: correos[0],
      telefono: '+50490000009', password: 'PetId123!',
    }),
    /correo ya está registrado/i
  );
  await assert.rejects(
    () => registrarUsuario({
      nombre: 'Telefono', apellido: 'Duplicado',
      correo: `telefono-${sufijo}@petid.local`,
      telefono: '+50490000001', password: 'PetId123!',
    }),
    /teléfono ya está registrado/i
  );

  const rol = await modelos.Rol.findOne({ where: { nombre: 'ciudadano' } });
  await modelos.UsuarioRol.bulkCreate(usuarios.map((usuario) => ({ id_usuario: usuario.id_usuario, id_rol: rol.id_rol })));

  const tokenPushPrueba = `token-push-prueba-${sufijo}-suficientemente-largo`;
  const dispositivo = await registrarDispositivoPush(usuarios[1].id_usuario, {
    token: tokenPushPrueba,
    plataforma: 'android',
  });
  assert.equal(dispositivo.plataforma, 'android');
  await eliminarDispositivoPush(usuarios[1].id_usuario, tokenPushPrueba);
  assert.equal(await modelos.DispositivoPush.count({ where: { token: tokenPushPrueba } }), 0);

  const tokens = await crearSesionConTokens(usuarios[0], 'prueba integrada');
  assert.ok(tokens.access_token && tokens.refresh_token);

  const perfilActualizado = await actualizarPerfil(usuarios[0].id_usuario, {
    nombre: 'PerfilPrueba',
    telefono: '+50499999991',
  });
  assert.equal(perfilActualizado.nombre, 'PerfilPrueba');
  assert.equal(perfilActualizado.telefono, '+50499999991');
  await assert.rejects(
    actualizarPerfil(usuarios[1].id_usuario, { telefono: '+50499999991' }),
    /teléfono ya está registrado/i
  );

  const mascota = await crearMascota({
    nombre: 'Luna', id_especie: 1, color_principal: 'café', tamano: 'mediano',
    senas_particulares: 'mancha blanca',
  }, usuarios[0].id_usuario);

  await actualizarUbicacionAlertas(usuarios[1].id_usuario, {
    ubicacion: { latitud: 15.7836, longitud: -86.7917 },
    radio_km: 10,
  });
  const ubicacionAlertas = await obtenerUbicacionAlertas(usuarios[1].id_usuario);
  assert.equal(ubicacionAlertas.activa, true);
  assert.equal(ubicacionAlertas.radio_km, 10);
  assert.ok(ubicacionAlertas.ubicacion?.latitud);

  const reporte = await crearReporteExtravio({
    id_mascota: mascota.id_mascota,
    fecha_perdida: new Date(Date.now() - 3600000).toISOString(),
    ubicacion: { latitud: 15.7835, longitud: -86.7918 }, radio_km: 5,
  }, usuarios[0].id_usuario);
  assert.equal(await modelos.AlertaExtravioEnviada.count({
    where: { id_usuario: usuarios[1].id_usuario, id_reporte: reporte.id_reporte },
  }), 1);
  assert.ok(await modelos.Notificacion.findOne({
    where: { id_usuario: usuarios[1].id_usuario, tipo: 'extravio_cercano' },
  }));
  const segundaActualizacion = await actualizarUbicacionAlertas(usuarios[1].id_usuario, {
    ubicacion: { latitud: 15.7836, longitud: -86.7917 },
    radio_km: 10,
  });
  assert.equal(segundaActualizacion.alertas_nuevas, 0);

  const avistamiento = await crearAvistamiento({
    id_especie: 1,
    fecha_avistamiento: new Date().toISOString(),
    ubicacion: { latitud: 15.7836, longitud: -86.7917 },
    color_principal: 'café', tamano: 'mediano',
    senas_particulares: 'mancha blanca', descripcion: 'Perro con mancha blanca',
  }, usuarios[1].id_usuario);
  const filtrosCercanos = {
    latitud: 15.7835,
    longitud: -86.7918,
    radio_km: 10,
    pagina: 1,
    limite: 20,
    id_especie: null,
  };
  const [perdidosCercanos, avistadosCercanos] = await Promise.all([
    extraviosCercanos(filtrosCercanos),
    avistamientosCercanos(filtrosCercanos),
  ]);
  for (const item of [...perdidosCercanos.items, ...avistadosCercanos.items]) {
    assert.equal(typeof item.distancia_km, 'number');
    assert.equal(typeof item.latitud_aproximada, 'number');
    assert.equal(typeof item.longitud_aproximada, 'number');
  }
  assert.equal(await modelos.Coincidencia.count({
    where: {
      id_avistamiento: avistamiento.id_avistamiento,
      id_reporte: reporte.id_reporte,
    },
  }), 1);
  const avistamientoPropio = await crearAvistamiento({
    id_especie: 1,
    fecha_avistamiento: new Date().toISOString(),
    ubicacion: { latitud: 15.7836, longitud: -86.7917 },
    color_principal: 'café', tamano: 'mediano',
    senas_particulares: 'mancha blanca', descripcion: 'La mascota del propio dueño',
  }, usuarios[0].id_usuario);
  assert.equal(await modelos.Coincidencia.count({
    where: {
      id_avistamiento: avistamientoPropio.id_avistamiento,
      id_reporte: reporte.id_reporte,
    },
  }), 0, 'El dueño no debe generar coincidencias contra su propia mascota');
  const coincidenciasDueno = await listarCoincidenciasReporte(
    reporte.id_reporte,
    usuarios[0].id_usuario
  );
  assert.equal(
    coincidenciasDueno[0].avistamiento.ubicacion.latitud,
    15.7836
  );
  await assert.rejects(
    () => listarCoincidenciasReporte(
      reporte.id_reporte,
      usuarios[1].id_usuario
    ),
    /Reporte no encontrado/
  );

  await assert.rejects(
    () => crearPublicacion({
      id_mascota: mascota.id_mascota,
      descripcion: 'Intento no autorizado sobre una mascota ajena.',
    }, usuarios[1].id_usuario),
    /Mascota no encontrada/
  );

  const buffer = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#8b5a2b' } }).png().toBuffer();
  await assert.rejects(
    () => agregarFotoMascota(
      mascota.id_mascota,
      usuarios[0].id_usuario,
      { buffer },
      true,
      true
    ),
    /(reconocimiento visual no está disponible|proveedor de detección visual no está configurado|no se detectó claramente un perro o gato)/i
  );
  assert.equal(
    await modelos.FotoMascota.count({ where: { id_mascota: mascota.id_mascota } }),
    0
  );
  const foto = await agregarFotoMascota(mascota.id_mascota, usuarios[0].id_usuario, { buffer }, true);
  assert.ok(
    ['proveedor_no_configurado', 'animal_no_detectado'].includes(
      foto.procesamiento
    ),
    `Estado visual inesperado: ${foto.procesamiento}`
  );
  archivos.push(...[foto.url_original, foto.url_recorte].filter(Boolean));
  const fotoAvistamiento = await agregarFotoAvistamiento(
    avistamiento.id_avistamiento,
    usuarios[1].id_usuario,
    { buffer },
    'lejos'
  );
  archivos.push(...[fotoAvistamiento.url_original, fotoAvistamiento.url_recorte].filter(Boolean));
  const detalleReporte = await obtenerExtravioPublico(reporte.id_reporte);
  assert.equal(detalleReporte.mascota.fotos.length, 1);
  const detalleAvistamiento = await obtenerAvistamiento(avistamiento.id_avistamiento);
  assert.equal(detalleAvistamiento.fotos.length, 1);
  servidor = createServer(app);
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const { port } = servidor.address();
  if (foto.url_original.startsWith('https://')) {
    assert.match(foto.url_original, /^https:\/\/res\.cloudinary\.com\//);
  } else {
    const respuestaFoto = await fetch(
      `http://127.0.0.1:${port}${foto.url_original}`
    );
    assert.equal(respuestaFoto.status, 200);
    assert.equal(
      respuestaFoto.headers.get('cross-origin-resource-policy'),
      'cross-origin'
    );
  }

  await resolverExtravio(reporte.id_reporte, usuarios[0].id_usuario);
  await assert.rejects(
    () => crearPublicacion({
      id_mascota: mascota.id_mascota,
      descripcion: 'Intento de publicación personal fuera de un refugio.',
    }, usuarios[0].id_usuario),
    /Solo un refugio verificado puede publicar/i
  );
  const organizacion = await crearOrganizacion({
    nombre: 'Veterinaria de prueba', tipo: 'veterinaria', cargo: 'administrador',
    telefono: '24400000', direccion: 'La Ceiba, Atlántida', referencia: null,
    ubicacion: { latitud: 15.7835, longitud: -86.7918 },
  }, usuarios[0].id_usuario);
  await verificarOrganizacion(String(organizacion.id_organizacion), true);
  await organizacion.reload();
  const rolVeterinario = await modelos.Rol.findOne({ where: { nombre: 'personal_veterinario' } });
  assert.ok(await modelos.UsuarioRol.findOne({
    where: { id_usuario: usuarios[0].id_usuario, id_rol: rolVeterinario.id_rol },
  }));
  await guardarMembresia(organizacion.id_organizacion, {
    id_usuario: usuarios[1].id_usuario,
    cargo: 'asistente',
    activo: true,
  });
  assert.ok(await modelos.UsuarioRol.findOne({
    where: { id_usuario: usuarios[1].id_usuario, id_rol: rolVeterinario.id_rol },
  }));
  await assert.rejects(
    () => crearPublicacion({
      id_mascota: mascota.id_mascota,
      id_organizacion: organizacion.id_organizacion,
      descripcion: 'Una veterinaria no debe publicar en el portal de refugios.',
    }, usuarios[0].id_usuario),
    /Solo un refugio verificado puede publicar/i
  );
  await modelos.MascotaOrganizacion.create({
    id_mascota: mascota.id_mascota,
    id_organizacion: organizacion.id_organizacion,
    id_solicitante: usuarios[0].id_usuario,
    estado: 'activa',
    fecha_respuesta: new Date(),
  });
  await crearRegistroClinico({ tipo_registro: 'vacuna', descripcion: 'Vacuna de prueba', fecha_aplicacion: '2026-11-11' }, mascota.id_mascota, organizacion, usuarios[0].id_usuario);
  const registroPropio = await crearRegistroClinicoPropio({
    tipo_registro: 'desparasitacion',
    descripcion: 'Registro del propietario',
    fecha_aplicacion: '2026-11-12',
  }, mascota.id_mascota, usuarios[0].id_usuario);
  assert.equal(registroPropio.id_organizacion, null);
  await assert.rejects(
    crearRegistroClinicoPropio({
      tipo_registro: 'vacuna',
      descripcion: 'Intento sin autorizacion',
      fecha_aplicacion: '2026-11-12',
    }, mascota.id_mascota, usuarios[1].id_usuario),
    (error) => error.statusCode === 404
  );
  const historial = await historialDeMascota(String(mascota.id_mascota), usuarios[0].id_usuario);
  assert.equal(historial.items.length, 2);

  const refugio = await crearOrganizacion({
    nombre: 'Refugio de prueba', tipo: 'refugio', cargo: 'administrador',
    telefono: '98765432', direccion: 'La Ceiba, Atlántida', referencia: null,
    ubicacion: { latitud: 15.7835, longitud: -86.7918 },
  }, usuarios[0].id_usuario);
  await verificarOrganizacion(String(refugio.id_organizacion), true);
  await guardarMembresia(refugio.id_organizacion, {
    id_usuario: usuarios[3].id_usuario,
    cargo: 'encargado',
    activo: true,
  });
  const rolRefugio = await modelos.Rol.findOne({ where: { nombre: 'personal_refugio' } });
  assert.ok(await modelos.UsuarioRol.findOne({
    where: { id_usuario: usuarios[3].id_usuario, id_rol: rolRefugio.id_rol },
  }));
  await assert.rejects(
    () => crearRegistroClinico({
      tipo_registro: 'consulta',
      descripcion: 'Un refugio no puede certificar una consulta clínica.',
      fecha_aplicacion: '2026-11-13',
    }, mascota.id_mascota, refugio, usuarios[0].id_usuario),
    (error) => error.statusCode === 403
  );

  const publicacion = await crearPublicacion({
    id_mascota: mascota.id_mascota,
    id_organizacion: refugio.id_organizacion,
    descripcion: 'Mascota de prueba disponible para un hogar responsable.',
  }, usuarios[0].id_usuario);
  assert.ok((await listarPublicaciones()).some(
    (item) => String(item.id_publicacion) === String(publicacion.id_publicacion)
  ));
  // Corregir la publicación: solo el personal del refugio, nunca otra persona.
  await assert.rejects(
    () => editarPublicacion(publicacion.id_publicacion, usuarios[1].id_usuario, { nombre: 'Intruso' }),
    (error) => error.statusCode === 404
  );
  await editarPublicacion(publicacion.id_publicacion, usuarios[3].id_usuario, {
    nombre: 'Nombre corregido',
    color_principal: 'Atigrado',
    descripcion: 'Descripción corregida desde el panel del refugio.',
  });
  assert.equal((await mascota.reload()).nombre, 'Nombre corregido');
  assert.equal(mascota.color_principal, 'Atigrado');
  assert.equal((await publicacion.reload()).descripcion, 'Descripción corregida desde el panel del refugio.');
  const solicitud = await solicitarAdopcion(publicacion.id_publicacion, usuarios[1].id_usuario, 'Solicitud de prueba');
  const otraSolicitud = await solicitarAdopcion(publicacion.id_publicacion, usuarios[2].id_usuario, 'Otra familia interesada');
  // Cualquier integrante activo del mismo refugio puede atender la solicitud,
  // no solamente quien registró la ficha del animal.
  await revisarSolicitud(solicitud.id_solicitud, usuarios[3].id_usuario, 'aprobada');
  assert.equal((await publicacion.reload()).estado, 'cerrada');
  await assert.rejects(
    () => editarPublicacion(publicacion.id_publicacion, usuarios[3].id_usuario, { nombre: 'Tarde' }),
    (error) => error.statusCode === 409
  );
  assert.equal((await otraSolicitud.reload()).estado, 'rechazada');
  assert.equal((await mascota.reload()).id_dueno, usuarios[1].id_usuario);
  assert.ok(await modelos.Notificacion.findOne({
    where: {
      id_usuario: usuarios[2].id_usuario,
      tipo: 'solicitud_adopcion_actualizada',
    },
  }), 'Las otras familias deben recibir el cambio de estado');

  await verificarOrganizacion(String(refugio.id_organizacion), false);
  assert.equal(await modelos.UsuarioRol.count({
    where: { id_usuario: usuarios[3].id_usuario, id_rol: rolRefugio.id_rol },
  }), 0, 'Al retirar la verificación no debe quedar un rol de panel obsoleto');

  console.log('Flujo integrado PetID: OK');
} finally {
  if (servidor?.listening) {
    await new Promise((resolve) => servidor.close(resolve));
  }
  if (usuarios.length) {
    const ids = usuarios.map((usuario) => usuario.id_usuario);
    await modelos.SolicitudAdopcion.destroy({ where: { id_usuario: ids } });
    const mascotas = await modelos.Mascota.findAll({ where: { id_dueno: ids }, attributes: ['id_mascota'] });
    const idsMascota = mascotas.map((item) => item.id_mascota);
    if (idsMascota.length) {
      await modelos.MascotaOrganizacion.destroy({ where: { id_mascota: idsMascota } });
      await modelos.PublicacionAdopcion.destroy({ where: { id_mascota: idsMascota } });
      await modelos.HistorialClinico.destroy({ where: { id_mascota: idsMascota } });
      const reportes = await modelos.ReporteExtravio.findAll({ where: { id_mascota: idsMascota }, attributes: ['id_reporte'] });
      await modelos.Coincidencia.destroy({ where: { id_reporte: reportes.map((item) => item.id_reporte) } });
      await modelos.ReporteExtravio.destroy({ where: { id_mascota: idsMascota } });
      await modelos.FotoMascota.destroy({ where: { id_mascota: idsMascota } });
      await modelos.Mascota.destroy({ where: { id_mascota: idsMascota } });
    }
    const avistamientos = await modelos.Avistamiento.findAll({ where: { id_usuario: ids }, attributes: ['id_avistamiento'] });
    await modelos.Coincidencia.destroy({ where: { id_avistamiento: avistamientos.map((item) => item.id_avistamiento) } });
    await modelos.Avistamiento.destroy({ where: { id_usuario: ids } });
    await modelos.UsuarioOrganizacion.destroy({ where: { id_usuario: ids } });
    await modelos.Organizacion.destroy({ where: { nombre: ['Veterinaria de prueba', 'Refugio de prueba'] } });
    await modelos.SesionUsuario.destroy({ where: { id_usuario: ids } });
    await modelos.UsuarioRol.destroy({ where: { id_usuario: ids } });
    await modelos.Usuario.destroy({ where: { id_usuario: ids } });
  }
  await Promise.allSettled(archivos.filter(Boolean).map((url) => unlink(path.resolve(process.cwd(), `.${url}`))));
  await sequelize.close();
}
