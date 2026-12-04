// Cliente REST web. El access token vive solo en memoria y el refresh token
// permanece en una cookie HttpOnly administrada por el backend.

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

export class ErrorApi extends Error {
  constructor(mensaje, estado, detalles) {
    super(mensaje);
    this.estado = estado;
    this.detalles = detalles;
  }
}

let accessToken = null;
let renovacionEnCurso = null;
let alExpirar = () => {};
const CLAVE_MARCADOR = 'petid.web.activa';
const CLAVE_ANTERIOR = 'petid.web.sesion';
const TIEMPO_ESPERA_MS = 75_000;

async function petFetch(url, opciones = {}) {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_ESPERA_MS);
  try {
    return await fetch(url, { ...opciones, signal: controlador.signal });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ErrorApi(
        'PetID está tardando en iniciar. Espera un momento e intenta nuevamente.',
        0
      );
    }
    throw new ErrorApi(
      'No pudimos conectar con PetID. Revisa tu conexión e intenta nuevamente.',
      0
    );
  } finally {
    clearTimeout(temporizador);
  }
}

function validarDisponibilidad(respuesta) {
  if ([502, 503, 504].includes(respuesta.status)) {
    throw new ErrorApi(
      'PetID se está preparando. Espera unos segundos e intenta nuevamente.',
      respuesta.status
    );
  }
}

export async function prepararApi() {
  try {
    const respuesta = await petFetch(`${API_URL}/health`, {
      headers: { 'X-PetID-Client': 'web' },
    });
    validarDisponibilidad(respuesta);
  } catch {
    // La interfaz abre de inmediato; cualquier acción posterior presentará
    // el mensaje específico si el servicio continúa sin responder.
  }
}

// Elimina sesiones de versiones anteriores que guardaban tokens en el navegador.
try {
  localStorage.removeItem(CLAVE_ANTERIOR);
  sessionStorage.removeItem(CLAVE_ANTERIOR);
} catch {
  // El navegador puede bloquear almacenamiento en modos privados estrictos.
}

export function leerSesion() {
  return accessToken ? { access_token: accessToken } : null;
}

export function guardarSesion(sesion, recordar = false) {
  accessToken = sesion?.access_token ?? null;
  try {
    localStorage.removeItem(CLAVE_MARCADOR);
    sessionStorage.removeItem(CLAVE_MARCADOR);
    (recordar ? localStorage : sessionStorage).setItem(CLAVE_MARCADOR, '1');
  } catch {
    // La cookie HttpOnly sigue protegiendo la sesion aunque no haya marcador.
  }
}

export function borrarSesion() {
  accessToken = null;
  try {
    localStorage.removeItem(CLAVE_MARCADOR);
    sessionStorage.removeItem(CLAVE_MARCADOR);
  } catch {
    // Sin almacenamiento disponible basta con limpiar la memoria.
  }
}

export function alExpirarSesion(callback) {
  alExpirar = callback;
}

async function renovarTokens() {
  renovacionEnCurso ??= petFetch(`${API_URL}/sesiones/renovar`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-PetID-Client': 'web',
    },
    body: '{}',
  })
    .then(async (respuesta) => {
      validarDisponibilidad(respuesta);
      const cuerpo = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        throw new ErrorApi(cuerpo.message ?? 'Sesión expirada', respuesta.status);
      }
      accessToken = cuerpo.data.access_token;
      return accessToken;
    })
    .finally(() => {
      renovacionEnCurso = null;
    });

  return renovacionEnCurso;
}

export async function restaurarSesion() {
  try {
    if (!localStorage.getItem(CLAVE_MARCADOR) && !sessionStorage.getItem(CLAVE_MARCADOR)) {
      return false;
    }
  } catch {
    return false;
  }
  try {
    await renovarTokens();
    return true;
  } catch {
    borrarSesion();
    return false;
  }
}

export async function api(ruta, { metodo = 'GET', cuerpo, autenticado = true, reintento = true } = {}) {
  const cabeceras = { 'X-PetID-Client': 'web' };
  const esFormulario = typeof FormData !== 'undefined' && cuerpo instanceof FormData;
  if (cuerpo !== undefined && !esFormulario) cabeceras['Content-Type'] = 'application/json';
  if (autenticado && accessToken) cabeceras.Authorization = `Bearer ${accessToken}`;

  const respuesta = await petFetch(`${API_URL}${ruta}`, {
    method: metodo,
    credentials: 'include',
    headers: cabeceras,
    body: cuerpo === undefined ? undefined : esFormulario ? cuerpo : JSON.stringify(cuerpo),
  });
  validarDisponibilidad(respuesta);

  if (respuesta.status === 401 && autenticado && reintento) {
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
