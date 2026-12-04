import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';

import { app } from '../src/app.js';
import {
  SesionUsuario,
  Usuario,
  UsuarioRol,
} from '../src/models/index.js';
import { sequelize } from '../src/config/sequelize.js';

const sufijo = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const correo = `clientes-${sufijo}@petid.local`;
const password = 'PetId123!';
const telefono = `+5049${sufijo.slice(-7).padStart(7, '0')}`;
const origen = process.env.FRONTEND_ORIGIN?.split(',')[0]?.trim() || 'http://localhost:5173';
let servidor;
let usuario;

function cookiesDe(respuesta) {
  const lineas = respuesta.headers.getSetCookie?.() ?? [respuesta.headers.get('set-cookie')].filter(Boolean);
  return lineas.map((linea) => linea.split(';', 1)[0]).join('; ');
}

async function peticion(url, ruta, { cuerpo, token, web = false, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (web) {
    headers.Origin = origen;
    headers['X-PetID-Client'] = 'web';
  }
  if (cookie) headers.Cookie = cookie;
  const respuesta = await fetch(`${url}${ruta}`, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const datos = await respuesta.json().catch(() => ({}));
  return { respuesta, datos };
}

try {
  servidor = createServer(app);
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const url = `http://127.0.0.1:${servidor.address().port}/api`;

  const registro = await peticion(url, '/auth/registro', {
    cuerpo: { nombre: 'Prueba', apellido: 'Clientes', correo, telefono, password },
  });
  assert.equal(registro.respuesta.status, 201);
  usuario = await Usuario.findOne({ where: { correo } });
  assert.ok(usuario);

  const loginWeb = await peticion(url, '/auth/login', {
    web: true,
    cuerpo: { correo, password, recordar: true },
  });
  assert.equal(loginWeb.respuesta.status, 200);
  assert.ok(loginWeb.datos.data.access_token);
  assert.equal(loginWeb.datos.data.refresh_token, undefined);
  const cookieWeb = cookiesDe(loginWeb.respuesta);
  assert.match(cookieWeb, /petid_refresh=/);
  assert.match(loginWeb.respuesta.headers.get('set-cookie'), /HttpOnly/i);

  const perfilWeb = await peticion(url, '/auth/me', { token: loginWeb.datos.data.access_token, web: true });
  assert.equal(perfilWeb.respuesta.status, 200);
  assert.equal(perfilWeb.datos.data.correo, correo);
  assert.deepEqual(perfilWeb.datos.data.roles, ['ciudadano']);

  const renovarWeb = await peticion(url, '/sesiones/renovar', {
    web: true,
    cookie: cookieWeb,
    cuerpo: {},
  });
  assert.equal(renovarWeb.respuesta.status, 200);
  assert.ok(renovarWeb.datos.data.access_token);
  assert.equal(renovarWeb.datos.data.refresh_token, undefined);
  const cookieRenovada = cookiesDe(renovarWeb.respuesta);

  const cerrarWeb = await peticion(url, '/sesiones/cerrar-web', {
    web: true,
    cookie: cookieRenovada,
    cuerpo: {},
  });
  assert.equal(cerrarWeb.respuesta.status, 200);
  const renovarCerrada = await peticion(url, '/sesiones/renovar', {
    web: true,
    cookie: cookieRenovada,
    cuerpo: {},
  });
  assert.equal(renovarCerrada.respuesta.status, 401);

  const loginMovil = await peticion(url, '/auth/login', {
    cuerpo: { correo, password },
  });
  assert.equal(loginMovil.respuesta.status, 200);
  assert.ok(loginMovil.datos.data.access_token);
  assert.ok(loginMovil.datos.data.refresh_token);
  assert.equal(loginMovil.respuesta.headers.get('set-cookie'), null);

  const renovarMovil = await peticion(url, '/sesiones/renovar', {
    cuerpo: { refresh_token: loginMovil.datos.data.refresh_token },
  });
  assert.equal(renovarMovil.respuesta.status, 200);
  assert.ok(renovarMovil.datos.data.refresh_token);

  console.log('Sesiones web y movil: OK');
} finally {
  if (servidor?.listening) await new Promise((resolve) => servidor.close(resolve));
  if (usuario) {
    await SesionUsuario.destroy({ where: { id_usuario: usuario.id_usuario } });
    await UsuarioRol.destroy({ where: { id_usuario: usuario.id_usuario } });
    await Usuario.destroy({ where: { id_usuario: usuario.id_usuario } });
  }
  await sequelize.close();
}
