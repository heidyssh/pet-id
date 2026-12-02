import BotonTema from '../components/BotonTema.jsx';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import Campo from '../components/Campo.jsx';
import Boton from '../components/Boton.jsx';
import { Huella, IconoAlerta, IconoCandado, IconoCheck, IconoOjo, IconoOjoTachado } from '../components/Iconos.jsx';
import { api } from '../lib/api.js';

// Mismas reglas que valida el backend (passwordSchema).
const REGLAS = [
  { texto: 'Al menos 8 caracteres', cumple: (v) => v.length >= 8 },
  { texto: 'Una letra mayúscula', cumple: (v) => /[A-Z]/.test(v) },
  { texto: 'Una letra minúscula', cumple: (v) => /[a-z]/.test(v) },
  { texto: 'Un número', cumple: (v) => /[0-9]/.test(v) },
  { texto: 'Un símbolo (como ! # $ .)', cumple: (v) => /[^\p{L}\p{N}\s]/u.test(v) },
];

// El enlace del correo trae el token en el fragmento (#token=...), que nunca llega al servidor web.
// Se busca el token de 64 caracteres aunque al copiar el enlace se hayan colado
// comillas, "\n" u otros restos de la terminal.
function leerToken() {
  let fragmento = window.location.hash.slice(1);
  try {
    fragmento = decodeURIComponent(fragmento);
  } catch {
    // Si el enlace trae un % suelto se usa tal cual.
  }
  return fragmento.match(/token=([a-f0-9]{64})/i)?.[1].toLowerCase() ?? null;
}

export default function RestablecerContrasena() {
  const token = useMemo(leerToken, []);
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [ver, setVer] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    document.title = 'Nueva contraseña · PetID';
    // Se quita el token de la barra de direcciones para que no quede en el historial.
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
  }, []);

  async function enviar(evento) {
    evento.preventDefault();
    setErrorGeneral(null);
    const nuevos = {};
    if (!REGLAS.every((r) => r.cumple(password))) nuevos.password = 'La contraseña aún no cumple todos los requisitos.';
    if (confirmacion !== password) nuevos.confirmacion = 'Las contraseñas no coinciden.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      setIntento((n) => n + 1);
      return;
    }
    setEnviando(true);
    try {
      await api('/auth/restablecer-contrasena', {
        metodo: 'POST',
        cuerpo: { token, password },
        autenticado: false,
      });
      setListo(true);
    } catch (e) {
      setErrorGeneral(
        e.estado === 400 || e.estado === 401 || e.estado === 404
          ? 'El enlace ya venció o ya se usó. Pide uno nuevo desde «¿Olvidaste tu contraseña?».'
          : e.message
      );
      setIntento((n) => n + 1);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-12">
      <BotonTema compacto className="absolute right-5 top-5 z-10" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Huella className="absolute -right-6 top-12 size-32 rotate-12 text-naranja/10 animate-flotar" />
        <Huella className="absolute -left-8 bottom-16 size-28 -rotate-12 text-rosa/10 animate-flotar [animation-delay:2s]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-8 animate-aparecer">
          <Logo />
        </div>

        {!token ? (
          <div className="clay animate-aparecer p-8">
            <div className="grid size-16 place-items-center rounded-full bg-rosa-suave text-rosa-texto">
              <IconoAlerta className="size-8" />
            </div>
            <h1 className="mt-5 font-titulo text-3xl font-black">Enlace no válido</h1>
            <p className="mt-2 text-secundario">
              Abre el enlace completo que te llegó por correo, o pide uno nuevo desde la pantalla de inicio de sesión.
            </p>
            <Link to="/login" className="enlace mt-6 inline-block font-bold">
              Volver a iniciar sesión
            </Link>
          </div>
        ) : listo ? (
          <div className="clay animate-aparecer p-8 text-center">
            <div className="mx-auto grid size-20 place-items-center rounded-full bg-menta-suave text-menta-texto animate-respirar">
              <IconoCheck className="size-10" />
            </div>
            <h1 className="mt-5 font-titulo text-3xl font-black">¡Contraseña actualizada!</h1>
            <p className="mt-2 text-secundario">
              Por seguridad cerramos tus otras sesiones. Ya puedes entrar con tu contraseña nueva.
            </p>
            <Link to="/login" className="boton-principal mt-6 flex h-14 items-center justify-center text-lg font-extrabold">
              Iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={enviar} noValidate className="space-y-6">
            <div className="animate-aparecer">
              <h1 className="font-titulo text-4xl font-black tracking-tight">Crea una contraseña nueva</h1>
              <p className="mt-2 text-secundario">Elige una que no hayas usado antes en PetID.</p>
            </div>

            {errorGeneral && (
              <div
                key={intento}
                role="alert"
                className="flex animate-sacudir items-start gap-3 rounded-2xl border-[3px] border-rosa/40 bg-rosa-suave px-4 py-3 text-sm text-rosa-texto"
              >
                <IconoAlerta className="mt-0.5 size-5 shrink-0" />
                <p>{errorGeneral}</p>
              </div>
            )}

            <div className="animate-aparecer space-y-5 [animation-delay:100ms]">
              <Campo
                etiqueta="Contraseña nueva"
                icono={IconoCandado}
                type={ver ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Tu contraseña nueva"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errores.password}
                sacudir={intento}
                autoFocus
                accion={
                  <button
                    type="button"
                    onClick={() => setVer((v) => !v)}
                    className="grid size-10 place-items-center rounded-xl text-secundario transition hover:bg-naranja-suave hover:text-naranja-oscuro"
                    aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    aria-pressed={ver}
                  >
                    {ver ? <IconoOjoTachado /> : <IconoOjo />}
                  </button>
                }
              />

              <ul className="grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
                {REGLAS.map((regla) => {
                  const ok = regla.cumple(password);
                  return (
                    <li
                      key={regla.texto}
                      className={`flex items-center gap-2 transition-colors duration-300 ${ok ? 'text-menta-texto' : 'text-secundario'}`}
                    >
                      <span
                        className={`grid size-5 place-items-center rounded-full border-2 transition-all duration-300 ${
                          ok ? 'scale-110 border-menta bg-menta text-white' : 'border-borde bg-superficie'
                        }`}
                      >
                        {ok && (
                          <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="m3.5 8.5 3 3 6-7" />
                          </svg>
                        )}
                      </span>
                      {regla.texto}
                    </li>
                  );
                })}
              </ul>

              <Campo
                etiqueta="Repite la contraseña"
                icono={IconoCandado}
                type={ver ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Escríbela otra vez"
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                error={errores.confirmacion}
                sacudir={intento}
              />
            </div>

            <div className="animate-aparecer [animation-delay:180ms]">
              <Boton type="submit" cargando={enviando} textoCargando="Guardando…">
                Guardar contraseña
              </Boton>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
