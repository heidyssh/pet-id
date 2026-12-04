import { env } from '../config/config.js';

const COOKIE_REFRESH = 'petid_refresh';
const COOKIE_RECORDAR = 'petid_recordar';
const SIETE_DIAS_SEGUNDOS = 7 * 24 * 60 * 60;

function cookies(req) {
  return String(req.headers.cookie ?? '')
    .split(';')
    .map((parte) => parte.trim())
    .filter(Boolean)
    .reduce((resultado, parte) => {
      const separador = parte.indexOf('=');
      if (separador < 1) return resultado;
      const clave = parte.slice(0, separador);
      const valor = parte.slice(separador + 1);
      try {
        resultado[clave] = decodeURIComponent(valor);
      } catch {
        // Una cookie mal codificada se ignora en lugar de romper la peticion.
      }
      return resultado;
    }, {});
}

export function esClienteWeb(req) {
  return req.get('x-petid-client') === 'web';
}

export function refreshDeSolicitud(req) {
  if (esClienteWeb(req)) return cookies(req)[COOKIE_REFRESH];
  return req.body?.refresh_token;
}

export function recordarDeSolicitud(req) {
  return cookies(req)[COOKIE_RECORDAR] === '1';
}

function opcionesCookie({ recordar = false, eliminar = false } = {}) {
  const produccion = env.NODE_ENV === 'production';
  const partes = [
    'HttpOnly',
    `SameSite=${produccion ? 'None' : 'Lax'}`,
    'Path=/api/sesiones',
  ];
  if (produccion) partes.push('Secure');
  if (eliminar) partes.push('Max-Age=0');
  else if (recordar) partes.push(`Max-Age=${SIETE_DIAS_SEGUNDOS}`);
  return partes;
}

export function guardarRefreshWeb(res, token, recordar = false) {
  const partes = opcionesCookie({ recordar });
  partes.unshift(`${COOKIE_REFRESH}=${encodeURIComponent(token)}`);
  res.append('Set-Cookie', partes.join('; '));

  const produccion = env.NODE_ENV === 'production';
  const preferencia = [
    `${COOKIE_RECORDAR}=${recordar ? '1' : '0'}`,
    `SameSite=${produccion ? 'None' : 'Lax'}`,
    'Path=/api/sesiones',
  ];
  if (produccion) preferencia.push('Secure');
  if (recordar) preferencia.push(`Max-Age=${SIETE_DIAS_SEGUNDOS}`);
  res.append('Set-Cookie', preferencia.join('; '));
}

export function borrarRefreshWeb(res) {
  const partes = opcionesCookie({ eliminar: true });
  partes.unshift(`${COOKIE_REFRESH}=`);
  res.append('Set-Cookie', partes.join('; '));
  const produccion = env.NODE_ENV === 'production';
  res.append(
    'Set-Cookie',
    `${COOKIE_RECORDAR}=; SameSite=${produccion ? 'None' : 'Lax'}; Path=/api/sesiones; Max-Age=0${produccion ? '; Secure' : ''}`
  );
}

