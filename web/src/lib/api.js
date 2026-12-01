// Cliente de la API REST de PetID. Guarda la sesión, adjunta el access token
// y lo renueva con el refresh token cuando el backend responde 401.

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

const CLAVE_SESION = 'petid.web.sesion';

export class ErrorApi extends Error {
  constructor(mensaje, estado, detalles) {
    super(mensaje);
    this.estado = estado;
    this.detalles = detalles;
  }
}

// "Recordarme" decide si la sesión vive en localStorage o solo en esta pestaña.
export function leerSesion() {
  const crudo = localStorage.getItem(CLAVE_SESION) ?? sessionStorage.getItem(CLAVE_SESION);
  if (!crudo) return null;
  try {
    return JSON.parse(crudo);
  } catch {
    borrarSesion();
    return null;
  }
}

export function guardarSesion(sesion, recordar) {
  borrarSesion();
  (recordar ? localStorage : sessionStorage).setItem(CLAVE_SESION, JSON.stringify({ ...sesion, recordar }));
}

function actualizarSesion(cambios) {
  const actual = leerSesion();
  if (!actual) return;
  guardarSesion({ ...actual, ...cambios }, actual.recordar);
}

export function borrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
  sessionStorage.removeItem(CLAVE_SESION);
}

let renovacionEnCurso = null;
let alExpirar = () => {};

export function alExpirarSesion(callback) {
  alExpirar = callback;
}

async function renovarTokens() {
  const sesion = leerSesion();
  if (!sesion?.refresh_token) throw new ErrorApi('Sesión expirada', 401);

  renovacionEnCurso ??= fetch(`${API_URL}/sesiones/renovar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: sesion.refresh_token }),
  })
    .then(async (respuesta) => {
      const cuerpo = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) throw new ErrorApi(cuerpo.message ?? 'Sesión expirada', 401);
      actualizarSesion({
        access_token: cuerpo.data.access_token,
        refresh_token: cuerpo.data.refresh_token,
      });
    })
    .finally(() => {
      renovacionEnCurso = null;
    });

  return renovacionEnCurso;
}

export async function api(ruta, { metodo = 'GET', cuerpo, autenticado = true, reintento = true } = {}) {
  const sesion = leerSesion();
  const cabeceras = {};
  const esFormulario = typeof FormData !== 'undefined' && cuerpo instanceof FormData;
  if (cuerpo !== undefined && !esFormulario) cabeceras['Content-Type'] = 'application/json';
  if (autenticado && sesion?.access_token) cabeceras.Authorization = `Bearer ${sesion.access_token}`;

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : esFormulario ? cuerpo : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi('No pudimos conectar con PetID. Revisa que el servidor esté encendido.', 0);
  }

  if (respuesta.status === 401 && autenticado && reintento && sesion?.refresh_token) {
    try {
      await renovarTokens();
    } catch (error) {
      borrarSesion();
      alExpirar();
      throw error;
    }
    return api(ruta, { metodo, cuerpo, autenticado, reintento: false });
  }

  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || datos.success === false) {
    throw new ErrorApi(
      datos.message ?? 'Ocurrió un error inesperado',
      respuesta.status,
      datos.errors ?? datos.detalles
    );
  }
  return datos;
}
