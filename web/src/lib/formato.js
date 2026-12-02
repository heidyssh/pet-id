import { API_URL } from './api.js';

// Las imágenes locales llegan como /storage/...; se resuelven contra el origen del backend.
export function urlImagen(ruta) {
  if (!ruta) return null;
  if (/^https?:\/\//.test(ruta)) return ruta;
  return `${API_URL.replace(/\/api$/, '')}${ruta}`;
}

// Fechas clínicas YYYY-MM-DD: se muestran sin desfase por zona horaria.
export function fechaCorta(iso) {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function hoyIso() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}

export function edad(fechaNacimiento) {
  if (!fechaNacimiento) return null;
  const [a, m, d] = fechaNacimiento.split('-').map(Number);
  const nacimiento = new Date(a, m - 1, d);
  const hoy = new Date();
  let meses = (hoy.getFullYear() - nacimiento.getFullYear()) * 12 + hoy.getMonth() - nacimiento.getMonth();
  if (hoy.getDate() < nacimiento.getDate()) meses -= 1;
  if (meses < 0) return null;
  if (meses < 12) return meses <= 1 ? (meses === 1 ? '1 mes' : 'Menos de 1 mes') : `${meses} meses`;
  const anios = Math.floor(meses / 12);
  return anios === 1 ? '1 año' : `${anios} años`;
}

const SEXOS = { macho: 'Macho', hembra: 'Hembra' };
export const textoSexo = (s) => (s ? SEXOS[s.toLowerCase()] ?? s : null);

export const ESTADO_MASCOTA = {
  a_salvo: { texto: 'En casa', clase: 'bg-menta-suave text-menta-texto' },
  perdido: { texto: 'Perdido', clase: 'bg-rosa-suave text-rosa-texto' },
  en_adopcion: { texto: 'En adopción', clase: 'bg-lila-suave text-lila-texto' },
};
