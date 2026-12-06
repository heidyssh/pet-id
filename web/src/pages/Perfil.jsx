import { useCallback, useEffect, useRef, useState } from 'react';
import Boton from '../components/Boton.jsx';
import Campo from '../components/Campo.jsx';
import Modal from '../components/Modal.jsx';
import Toast from '../components/Toast.jsx';
import { IconoAlerta, IconoCandado, IconoCheck, IconoCorreo, IconoEscudo, IconoOjo, IconoOjoTachado } from '../components/Iconos.jsx';
import { NOMBRES_ROL, rolPrincipal, useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { urlImagen } from '../lib/formato.js';

// Avatares ilustrados incluidos en la web (public/avatares).
const AVATARES = Array.from({ length: 27 }, (_, i) => `/avatares/avatar-${i + 1}.jpg`);

// Mismas reglas que valida el backend.
const NOMBRE_VALIDO = /^(?:\p{L}\p{M}*)+(?: (?:\p{L}\p{M}*)+)?$/u;
const REGLAS = [
  { texto: 'Al menos 8 caracteres', cumple: (v) => v.length >= 8 },
  { texto: 'Una mayúscula', cumple: (v) => /[A-Z]/.test(v) },
  { texto: 'Una minúscula', cumple: (v) => /[a-z]/.test(v) },
  { texto: 'Un número', cumple: (v) => /[0-9]/.test(v) },
  { texto: 'Un símbolo', cumple: (v) => /[^\p{L}\p{N}\s]/u.test(v) },
];

function validarNombre(valor, campo) {
  const limpio = valor.trim().replace(/\s+/g, ' ');
  const letras = limpio.match(/\p{L}/gu)?.length ?? 0;
  if (!limpio) return `Escribe tu ${campo}.`;
  if (!NOMBRE_VALIDO.test(limpio)) return 'Usa solo letras y, si hace falta, un espacio entre palabras.';
  if (letras < 2) return 'Escribe al menos dos letras.';
  if (letras > 30) return 'Máximo 30 letras.';
  return null;
}

function Foto({ usuario, onAviso, onActualizado }) {
  const [subiendo, setSubiendo] = useState(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const entrada = useRef(null);
  const foto = urlImagen(usuario.foto_perfil_url);
  const iniciales = `${usuario.nombre?.[0] ?? ''}${usuario.apellido?.[0] ?? ''}`.toUpperCase();

  async function subir(archivo, origen) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) return onAviso({ tipo: 'error', texto: 'La foto debe ser JPG, PNG o WebP.' });
    if (archivo.size > 5 * 1024 * 1024) return onAviso({ tipo: 'error', texto: 'La foto no puede pesar más de 5 MB.' });
    setSubiendo(origen);
    try {
      const formulario = new FormData();
      formulario.append('foto', archivo);
      const { data } = await api('/auth/me/foto', { metodo: 'PUT', cuerpo: formulario });
      onActualizado(data);
      setSelectorAbierto(false);
      onAviso({ texto: 'Foto de perfil actualizada' });
    } catch (e) {
      onAviso({ tipo: 'error', texto: e.message });
    } finally {
      setSubiendo(null);
    }
  }

  async function elegirAvatar(ruta) {
    setSubiendo(ruta);
    try {
      const blob = await (await fetch(ruta)).blob();
      await subir(new File([blob], ruta.split('/').pop(), { type: 'image/jpeg' }), ruta);
    } catch {
      setSubiendo(null);
      onAviso({ tipo: 'error', texto: 'No se pudo cargar ese avatar.' });
    }
  }

  async function quitar() {
    setSubiendo('quitar');
    try {
      const { data } = await api('/auth/me/foto', { metodo: 'DELETE' });
      onActualizado(data);
      onAviso({ texto: 'Foto eliminada' });
    } catch (e) {
      onAviso({ tipo: 'error', texto: e.message });
    } finally {
      setSubiendo(null);
    }
  }

  return (
    <article className="clay animate-aparecer p-6 sm:p-8 [animation-delay:120ms]">
      <div className="grid items-center gap-5 text-center sm:grid-cols-[auto_minmax(0,1fr)] sm:text-left lg:grid-cols-[auto_minmax(220px,1fr)_auto]">
        <div className="relative mx-auto shrink-0 sm:mx-0">
          {foto ? (
            <img key={foto} src={foto} alt="Tu foto de perfil" className="size-28 animate-aparecer rounded-2xl object-cover shadow-clay-sm" />
          ) : (
            <span className="grid size-28 place-items-center rounded-2xl bg-lila-suave font-titulo text-4xl font-black text-lila-texto shadow-clay-sm">{iniciales}</span>
          )}
          {subiendo && (
            <span className="absolute inset-0 grid place-items-center rounded-2xl bg-superficie/70">
              <span className="size-8 rounded-full border-4 border-naranja/30 border-t-naranja animate-girar" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="min-w-0">
          <p className="font-titulo text-2xl font-black">{usuario.nombre} {usuario.apellido}</p>
          <p className="mt-1 text-secundario">{NOMBRES_ROL[rolPrincipal(usuario.roles)]}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-secundario">Personaliza la imagen que verá el equipo en el panel.</p>
        </div>
        <div className="sm:col-span-2 lg:col-span-1 lg:justify-self-end">
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start lg:justify-end">
            <button type="button" disabled={Boolean(subiendo)} onClick={() => entrada.current?.click()} className="boton-principal h-11 min-w-32 px-5 font-extrabold">
              Subir foto
            </button>
            <button
              type="button"
              disabled={Boolean(subiendo)}
              onClick={() => setSelectorAbierto(true)}
              className="h-11 min-w-32 rounded-[14px] border border-borde bg-superficie px-5 font-extrabold text-tinta transition-colors hover:border-naranja hover:bg-naranja-suave disabled:opacity-60"
            >
              Elegir avatar
            </button>
            {foto && (
              <button
                type="button"
                disabled={Boolean(subiendo)}
                onClick={quitar}
                className="h-11 rounded-[14px] border border-rosa/50 bg-superficie px-5 font-extrabold text-rosa-texto transition-colors hover:bg-rosa-suave disabled:opacity-60"
              >
                Quitar
              </button>
            )}
          </div>
          <p className="mt-2 text-center text-xs text-secundario sm:text-left lg:text-right">JPG, PNG o WebP, hasta 5 MB.</p>
        </div>
        <input
          ref={entrada}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = '';
            if (archivo) subir(archivo, 'archivo');
          }}
        />
      </div>

      <Modal
        abierto={selectorAbierto}
        titulo="Elige un avatar"
        descripcion="Selecciona la imagen que quieres usar en tu perfil."
        onCerrar={() => !subiendo && setSelectorAbierto(false)}
        ancho="max-w-3xl"
      >
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-7">
          {AVATARES.map((ruta, i) => (
            <li key={ruta}>
              <button
                type="button"
                disabled={Boolean(subiendo)}
                onClick={() => elegirAvatar(ruta)}
                aria-label={`Usar avatar ${i + 1}`}
                className={`relative block aspect-square w-full overflow-hidden rounded-xl border transition-[border-color,transform] hover:-translate-y-0.5 hover:border-naranja disabled:cursor-wait ${
                  subiendo === ruta ? 'border-naranja' : 'border-borde'
                }`}
              >
                <img src={ruta} alt="" loading="lazy" className="size-full object-cover" />
                {subiendo === ruta && (
                  <span className="absolute inset-0 grid place-items-center bg-superficie/60">
                    <span className="size-5 rounded-full border-[3px] border-naranja/30 border-t-naranja animate-girar" />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </article>
  );
}

function DatosPersonales({ usuario, onAviso, onActualizado }) {
  const [nombre, setNombre] = useState(usuario.nombre ?? '');
  const [apellido, setApellido] = useState(usuario.apellido ?? '');
  const [errores, setErrores] = useState({});
  const [intento, setIntento] = useState(0);
  const [guardando, setGuardando] = useState(false);

  const cambios = {};
  const nombreLimpio = nombre.trim().replace(/\s+/g, ' ');
  const apellidoLimpio = apellido.trim().replace(/\s+/g, ' ');
  if (nombreLimpio !== usuario.nombre) cambios.nombre = nombreLimpio;
  if (apellidoLimpio !== usuario.apellido) cambios.apellido = apellidoLimpio;
  const hayCambios = Object.keys(cambios).length > 0;

  async function guardar(e) {
    e.preventDefault();
    const nuevos = { nombre: validarNombre(nombre, 'nombre'), apellido: validarNombre(apellido, 'apellido') };
    setErrores(nuevos);
    if (nuevos.nombre || nuevos.apellido) return setIntento((n) => n + 1);
    if (!hayCambios) return;
    setGuardando(true);
    try {
      const { data } = await api('/auth/me', { metodo: 'PATCH', cuerpo: cambios });
      onActualizado(data);
      onAviso({ texto: 'Datos actualizados' });
    } catch (err) {
      onAviso({ tipo: 'error', texto: err.message });
    } finally {
      setGuardando(false);
    }
  }

  const contador = (v) => `${v.match(/\p{L}/gu)?.length ?? 0}/30`;

  return (
    <form onSubmit={guardar} noValidate className="clay animate-aparecer space-y-5 p-6 [animation-delay:180ms]">
      <h2 className="font-titulo text-2xl font-extrabold">Datos personales</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo
          etiqueta={`Nombre · ${contador(nombre)}`}
          value={nombre}
          maxLength={60}
          autoComplete="given-name"
          onChange={(e) => {
            setNombre(e.target.value);
            if (errores.nombre) setErrores((x) => ({ ...x, nombre: null }));
          }}
          error={errores.nombre}
          sacudir={intento}
        />
        <Campo
          etiqueta={`Apellido · ${contador(apellido)}`}
          value={apellido}
          maxLength={60}
          autoComplete="family-name"
          onChange={(e) => {
            setApellido(e.target.value);
            if (errores.apellido) setErrores((x) => ({ ...x, apellido: null }));
          }}
          error={errores.apellido}
          sacudir={intento}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-crema px-4 py-3">
          <p className="text-xs font-bold text-secundario">Correo</p>
          <p className="flex items-center gap-2 truncate"><IconoCorreo className="size-4 shrink-0 text-secundario" />{usuario.correo}</p>
        </div>
        <div className="rounded-2xl bg-crema px-4 py-3">
          <p className="text-xs font-bold text-secundario">Teléfono</p>
          <p className="truncate">{usuario.telefono ?? '—'}</p>
        </div>
      </div>
      <Boton type="submit" cargando={guardando} textoCargando="Guardando…" disabled={!hayCambios}>
        {hayCambios ? 'Guardar cambios' : 'Sin cambios'}
      </Boton>
    </form>
  );
}

function CambiarContrasena({ onAviso }) {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [ver, setVer] = useState(false);
  const [passwordActivo, setPasswordActivo] = useState(false);
  const [errores, setErrores] = useState({});
  const [intento, setIntento] = useState(0);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    const nuevos = {};
    if (!actual) nuevos.actual = 'Escribe tu contraseña actual.';
    if (!REGLAS.every((r) => r.cumple(nueva))) nuevos.nueva = 'La contraseña nueva aún no cumple todos los requisitos.';
    else if (nueva === actual) nuevos.nueva = 'Debe ser distinta a la actual.';
    if (confirmacion !== nueva) nuevos.confirmacion = 'Las contraseñas no coinciden.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return setIntento((n) => n + 1);
    setGuardando(true);
    try {
      await api('/auth/me/contrasena', { metodo: 'PUT', cuerpo: { password_actual: actual, password_nueva: nueva } });
      setActual('');
      setNueva('');
      setConfirmacion('');
      onAviso({ texto: 'Contraseña actualizada. Cerramos tus otras sesiones.' });
    } catch (err) {
      if (/actual/i.test(err.message)) {
        setErrores({ actual: err.message });
        setIntento((n) => n + 1);
      } else {
        onAviso({ tipo: 'error', texto: err.estado === 429 ? 'Demasiados intentos. Espera unos minutos.' : err.message });
      }
    } finally {
      setGuardando(false);
    }
  }

  const ojo = (
    <button
      type="button"
      onClick={() => setVer((v) => !v)}
      className="grid size-10 place-items-center rounded-xl text-secundario transition hover:bg-naranja-suave hover:text-naranja-oscuro"
      aria-label={ver ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
      aria-pressed={ver}
    >
      {ver ? <IconoOjoTachado /> : <IconoOjo />}
    </button>
  );

  return (
    <form onSubmit={guardar} noValidate className="clay animate-aparecer space-y-5 p-6 [animation-delay:240ms]">
      <h2 className="font-titulo text-2xl font-extrabold">Cambiar contraseña</h2>
      <Campo
        etiqueta="Contraseña actual"
        icono={IconoCandado}
        type={ver ? 'text' : 'password'}
        autoComplete="current-password"
        value={actual}
        onChange={(e) => setActual(e.target.value)}
        error={errores.actual}
        sacudir={intento}
        accion={ojo}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo
          etiqueta="Contraseña nueva"
          icono={IconoCandado}
          type={ver ? 'text' : 'password'}
          autoComplete="new-password"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          onFocus={() => setPasswordActivo(true)}
          onBlur={() => setPasswordActivo(false)}
          error={errores.nueva}
          sacudir={intento}
        />
        <Campo
          etiqueta="Repite la nueva"
          icono={IconoCandado}
          type={ver ? 'text' : 'password'}
          autoComplete="new-password"
          value={confirmacion}
          onChange={(e) => setConfirmacion(e.target.value)}
          error={errores.confirmacion}
          sacudir={intento}
        />
      </div>
      {(passwordActivo || nueva) && <ul aria-label="Requisitos de la contraseña" className="flex animate-aparecer flex-wrap gap-x-4 gap-y-1 text-sm">
        {REGLAS.map((r) => {
          const ok = r.cumple(nueva);
          return (
            <li key={r.texto} className={`flex items-center gap-1.5 transition-colors ${ok ? 'text-menta-texto' : 'text-secundario'}`}>
              <span aria-hidden="true" className="w-3 text-center font-bold">{ok ? '✓' : '·'}</span>
              {r.texto}
            </li>
          );
        })}
      </ul>}
      <Boton type="submit" cargando={guardando} textoCargando="Actualizando…">
        Actualizar contraseña
      </Boton>
    </form>
  );
}

function MisOrganizaciones() {
  const [orgs, setOrgs] = useState(null);
  useEffect(() => {
    api('/panel/organizaciones/mias').then(({ data }) => setOrgs(data)).catch(() => setOrgs([]));
  }, []);
  if (!orgs?.length) return null;
  const titulo = orgs.length === 1
    ? orgs[0].tipo === 'veterinaria' ? 'Mi clínica' : 'Mi refugio'
    : 'Mis organizaciones';
  return (
    <article className="clay animate-aparecer p-6 [animation-delay:300ms]">
      <h2 className="font-titulo text-2xl font-extrabold">{titulo}</h2>
      <ul className="mt-4 space-y-3">
        {orgs.map((o) => (
          <li key={o.id_organizacion} className="grid gap-4 rounded-2xl bg-crema px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="min-w-0">
              <p className="font-titulo text-lg font-extrabold">{o.nombre}</p>
              <p className="text-sm text-secundario">
                {o.tipo === 'veterinaria' ? 'Veterinaria' : 'Refugio'}
                {o.cargo ? ` · ${o.cargo}` : ''}
              </p>
              {o.direccion && <p className="mt-2 text-sm text-secundario">{o.direccion}</p>}
              {o.referencia && <p className="mt-1 text-xs text-secundario">Referencia: {o.referencia}</p>}
              {o.telefono && <a href={`tel:${o.telefono}`} className="enlace mt-2 inline-block text-sm font-bold">{o.telefono}</a>}
            </div>
            <span className="flex items-center gap-1 rounded-full bg-menta-suave px-3 py-1 text-sm font-bold text-menta-texto">
              <IconoEscudo className="size-4" /> Verificada
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function Perfil() {
  const { usuario, actualizarUsuario } = useAuth();
  const [aviso, setAviso] = useState(null);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  useEffect(() => {
    document.title = 'Mi perfil · PetID';
  }, []);

  if (!usuario) return null;

  return (
    <section className="mx-auto max-w-6xl">
      <header className="animate-aparecer">
        <h1 className="font-titulo text-5xl font-black tracking-tight">Mi perfil</h1>
        <p className="mt-2 text-lg text-secundario">Tu foto, tus datos y tu contraseña del panel. Son los mismos de la app móvil.</p>
      </header>

      <div className="mt-8 space-y-6">
        <Foto usuario={usuario} onAviso={setAviso} onActualizado={actualizarUsuario} />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <DatosPersonales key={`${usuario.nombre}-${usuario.apellido}`} usuario={usuario} onAviso={setAviso} onActualizado={actualizarUsuario} />
          <CambiarContrasena onAviso={setAviso} />
        </div>
        <MisOrganizaciones />
      </div>

      <Toast mensaje={aviso?.texto} tipo={aviso?.tipo ?? 'exito'} onCerrar={cerrarAviso} />
    </section>
  );
}
