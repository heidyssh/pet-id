import BotonTema from '../components/BotonTema.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import Logo from '../components/Logo.jsx';
import Campo from '../components/Campo.jsx';
import Boton from '../components/Boton.jsx';
import {
  Huella,
  IconoAlerta,
  IconoAtras,
  IconoCandado,
  IconoCarpeta,
  IconoCheck,
  IconoCorazon,
  IconoCorreo,
  IconoEscudo,
  IconoOjo,
  IconoOjoTachado,
  IconoPin,
} from '../components/Iconos.jsx';
import { api } from '../lib/api.js';

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Huellas decorativas del panel de marca: posición, tamaño, giro y retardo.
const HUELLAS = [
  { top: '8%', left: '12%', size: 'size-10', giro: '-20deg', retardo: '0s' },
  { top: '22%', left: '72%', size: 'size-14', giro: '15deg', retardo: '1.2s' },
  { top: '46%', left: '6%', size: 'size-8', giro: '-35deg', retardo: '2.1s' },
  { top: '62%', left: '80%', size: 'size-9', giro: '25deg', retardo: '0.6s' },
  { top: '84%', left: '22%', size: 'size-12', giro: '-10deg', retardo: '3s' },
  { top: '90%', left: '64%', size: 'size-7', giro: '30deg', retardo: '1.8s' },
];

const MODULOS = [
  { icono: IconoPin, titulo: 'Ciudadanos', texto: 'Mascotas, reportes y alertas siguen en la app móvil.' },
  { icono: IconoCarpeta, titulo: 'Veterinarias y refugios', texto: 'Expedientes, vacunas y adopciones en el panel web.' },
  { icono: IconoCorazon, titulo: 'Administración', texto: 'Verifica aliados y modera reportes de la ciudad.' },
];

function PanelMarca() {
  return (
    <aside className="relative hidden overflow-hidden bg-naranja lg:flex lg:w-[46%] lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-24 size-80 rounded-full bg-amarillo/50 blur-2xl animate-respirar" />
        <div className="absolute -bottom-32 -left-20 size-96 rounded-full bg-rosa/30 blur-3xl animate-respirar [animation-delay:1.5s]" />
        {HUELLAS.map((h, i) => (
          <Huella
            key={i}
            className={`absolute ${h.size} text-tinta/15 animate-huella`}
            style={{ top: h.top, left: h.left, '--giro': h.giro, animationDelay: h.retardo }}
          />
        ))}
      </div>

      <div className="relative animate-aparecer">
        <Logo subtitulo="Panel de aliados" sobreNaranja />
      </div>

      <div className="relative">
        <h2 className="animate-aparecer font-titulo text-4xl font-black leading-tight text-tinta [animation-delay:120ms] xl:text-5xl">
          Juntos los traemos
          <br />
          de vuelta a casa.
        </h2>
        <p className="mt-4 max-w-md animate-aparecer text-lg text-tinta/80 [animation-delay:200ms]">
          Dueños, halladores, veterinarias, refugios y administración entran por aquí. PetID reconoce tu cuenta y te lleva a tu espacio.
        </p>

        <ul className="mt-10 space-y-4">
          {MODULOS.map(({ icono: I, titulo, texto }, i) => (
            <li
              key={titulo}
              className="group flex animate-aparecer items-center gap-4 rounded-[20px] border-[3px] border-superficie/50 bg-superficie/85 p-4 shadow-[6px_6px_0_rgb(45_52_54/0.12)] transition-transform duration-300 hover:-translate-y-1 hover:rotate-[-0.5deg]"
              style={{ animationDelay: `${300 + i * 110}ms` }}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-naranja-suave text-naranja-oscuro transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <I className="size-6" />
              </span>
              <span>
                <span className="block font-titulo text-lg font-extrabold text-tinta">{titulo}</span>
                <span className="block text-sm text-secundario">{texto}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative animate-aparecer text-sm text-tinta/70 [animation-delay:700ms]">
        Red Smart de Identificación y Rescate de Mascotas · La Ceiba, Atlántida
      </p>
    </aside>
  );
}

function Aviso({ tipo = 'error', children, sacudir = 0 }) {
  const estilos =
    tipo === 'error'
      ? 'border-rosa/40 bg-rosa-suave text-rosa-texto'
      : tipo === 'info'
        ? 'border-amarillo bg-amarillo-suave text-amarillo-texto'
        : 'border-menta/40 bg-menta-suave text-menta-texto';
  const I = tipo === 'exito' ? IconoCheck : IconoAlerta;
  return (
    <div
      key={sacudir}
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-2xl border-[3px] px-4 py-3 text-sm ${estilos} ${tipo === 'error' ? 'animate-sacudir' : 'animate-aparecer'}`}
    >
      <I className="mt-0.5 size-5 shrink-0" />
      <p>{children}</p>
    </div>
  );
}

function FormularioRecuperar({ correoInicial, onVolver }) {
  const [correo, setCorreo] = useState(correoInicial);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);

  async function enviar(evento) {
    evento.preventDefault();
    setError(null);
    setMensaje(null);
    if (!CORREO_VALIDO.test(correo.trim())) {
      setError('Escribe un correo electrónico válido.');
      setIntento((n) => n + 1);
      return;
    }
    setEnviando(true);
    try {
      const respuesta = await api('/auth/recuperar-contrasena', {
        metodo: 'POST',
        cuerpo: { correo: correo.trim() },
        autenticado: false,
      });
      setMensaje(respuesta.message ?? 'Si el correo está registrado, te enviaremos las instrucciones.');
    } catch (e) {
      setError(e.message);
      setIntento((n) => n + 1);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="animate-aparecer space-y-6">
      <button
        type="button"
        onClick={onVolver}
        className="clay grid size-12 place-items-center !shadow-clay-sm transition-transform hover:-translate-x-1"
        aria-label="Volver a iniciar sesión"
      >
        <IconoAtras />
      </button>
      <div>
        <h1 className="font-titulo text-4xl font-black tracking-tight">Recupera tu acceso</h1>
        <p className="mt-2 text-secundario">
          Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.
        </p>
      </div>

      {error && <Aviso sacudir={intento}>{error}</Aviso>}
      {mensaje && <Aviso tipo="exito">{mensaje}</Aviso>}

      <Campo
        etiqueta="Correo electrónico"
        icono={IconoCorreo}
        type="email"
        autoComplete="email"
        placeholder="tucorreo@clinica.com"
        value={correo}
        onChange={(e) => setCorreo(e.target.value)}
        autoFocus
      />

      <Boton type="submit" cargando={enviando} textoCargando="Enviando…">
        Enviar enlace
      </Boton>
    </form>
  );
}

export default function Login() {
  const { usuario, destino: destinoCuenta, iniciarSesion, motivoSalida } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [modo, setModo] = useState('login');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [recordar, setRecordar] = useState(true);
  const [mayusculas, setMayusculas] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(null);
  const refPassword = useRef(null);

  useEffect(() => {
    document.title = 'Iniciar sesión · PetID';
  }, []);

  // Al panel se vuelve a la página que se intentaba abrir; los demás van a su espacio.
  const elegirDestino = (d) => (d === '/' ? ubicacion.state?.desde ?? '/' : d);
  if (usuario && !exito) return <Navigate to={elegirDestino(destinoCuenta)} replace />;

  function validar() {
    const nuevos = {};
    if (!correo.trim()) nuevos.correo = 'Escribe tu correo electrónico.';
    else if (!CORREO_VALIDO.test(correo.trim())) nuevos.correo = 'Este correo no parece válido.';
    if (!password) nuevos.password = 'Escribe tu contraseña.';
    setErrores(nuevos);
    return Object.keys(nuevos).length === 0;
  }

  async function enviar(evento) {
    evento.preventDefault();
    setErrorGeneral(null);
    if (!validar()) {
      setIntento((n) => n + 1);
      return;
    }
    setEnviando(true);
    try {
      const datos = await iniciarSesion({ correo: correo.trim(), password, recordar });
      setExito(datos.usuario);
      // Pequeña pausa para que se vea la confirmación antes de entrar al panel.
      setTimeout(() => navegar(elegirDestino(datos.destino), { replace: true }), 900);
    } catch (e) {
      setErrorGeneral(
        e.estado === 429 ? 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.' : e.message
      );
      setIntento((n) => n + 1);
      setPassword('');
      refPassword.current?.focus();
    } finally {
      setEnviando(false);
    }
  }

  const detectarMayusculas = (e) => setMayusculas(e.getModifierState?.('CapsLock') ?? false);

  return (
    <div className="relative flex min-h-screen">
      <BotonTema compacto className="absolute right-5 top-5 z-10" />
      <PanelMarca />

      <main className="relative flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden lg:hidden">
          <Huella className="absolute -right-6 top-10 size-28 rotate-12 text-naranja/10 animate-flotar" />
          <Huella className="absolute -left-8 bottom-16 size-24 -rotate-12 text-rosa/10 animate-flotar [animation-delay:2s]" />
        </div>

        <div className="relative w-full max-w-md">
          <div className="mb-10 animate-aparecer lg:hidden">
            <Logo />
          </div>

          {modo === 'recuperar' ? (
            <FormularioRecuperar correoInicial={correo} onVolver={() => setModo('login')} />
          ) : exito ? (
            <div className="clay animate-aparecer p-8 text-center">
              <div className="mx-auto grid size-20 place-items-center rounded-full bg-menta-suave text-menta-texto animate-respirar">
                <IconoCheck className="size-10" />
              </div>
              <h1 className="mt-5 font-titulo text-3xl font-black">¡Hola, {exito.nombre}!</h1>
              <p className="mt-2 text-secundario">Preparando tu espacio…</p>
            </div>
          ) : (
            <form onSubmit={enviar} noValidate className="space-y-6">
              <div className="animate-aparecer">
                <span className="inline-flex items-center gap-2 rounded-full border-[3px] border-borde bg-superficie px-3 py-1 text-xs text-naranja-oscuro">
                  <IconoEscudo className="size-4" /> Una sola entrada para todo PetID
                </span>
                <h1 className="mt-5 font-titulo text-4xl font-black tracking-tight sm:text-5xl">¡Hola de nuevo!</h1>
                <p className="mt-3 text-lg text-secundario">
                  Inicia sesión con tu correo de PetID.
                </p>
              </div>

              {motivoSalida && !errorGeneral && <Aviso tipo="info">{motivoSalida}</Aviso>}
              {errorGeneral && <Aviso sacudir={intento}>{errorGeneral}</Aviso>}

              <div className="animate-aparecer space-y-5 [animation-delay:100ms]">
                <Campo
                  etiqueta="Correo electrónico"
                  icono={IconoCorreo}
                  type="email"
                  autoComplete="username"
                  placeholder="tucorreo@clinica.com"
                  value={correo}
                  onChange={(e) => {
                    setCorreo(e.target.value);
                    if (errores.correo) setErrores((x) => ({ ...x, correo: undefined }));
                  }}
                  error={errores.correo}
                  sacudir={intento}
                  autoFocus
                />

                <Campo
                  ref={refPassword}
                  etiqueta="Contraseña"
                  icono={IconoCandado}
                  type={verPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errores.password) setErrores((x) => ({ ...x, password: undefined }));
                  }}
                  onKeyDown={detectarMayusculas}
                  onKeyUp={detectarMayusculas}
                  error={errores.password}
                  sacudir={intento}
                  ayuda={mayusculas ? 'Bloq Mayús está activado.' : null}
                  accion={
                    <button
                      type="button"
                      onClick={() => setVerPassword((v) => !v)}
                      className="grid size-10 place-items-center rounded-xl text-secundario transition hover:bg-naranja-suave hover:text-naranja-oscuro"
                      aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      aria-pressed={verPassword}
                    >
                      {verPassword ? <IconoOjoTachado /> : <IconoOjo />}
                    </button>
                  }
                />
              </div>

              <div className="flex animate-aparecer flex-wrap items-center justify-between gap-3 text-sm [animation-delay:160ms]">
                <label className="group flex cursor-pointer select-none items-center gap-2.5 text-secundario">
                  <input
                    type="checkbox"
                    checked={recordar}
                    onChange={(e) => setRecordar(e.target.checked)}
                    className="peer sr-only"
                  />
                  <span className="grid size-6 place-items-center rounded-lg border-[3px] border-borde bg-superficie transition peer-checked:border-naranja peer-checked:bg-naranja peer-focus-visible:outline-3 peer-focus-visible:outline-naranja group-hover:border-naranja">
                    <svg viewBox="0 0 16 16" className={`size-3.5 text-tinta transition ${recordar ? 'scale-100' : 'scale-0'}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m3.5 8.5 3 3 6-7" />
                    </svg>
                  </span>
                  Mantener la sesión iniciada
                </label>
                <button type="button" onClick={() => setModo('recuperar')} className="enlace font-texto font-semibold">
                  ¿Olvidaste tu contraseña?
                </button>
              </div>

              <div className="animate-aparecer [animation-delay:220ms]">
                <Boton type="submit" cargando={enviando} textoCargando="Verificando…">
                  Iniciar sesión
                </Boton>
              </div>

              <div className="animate-aparecer space-y-4 [animation-delay:280ms]">
                <div className="flex items-center gap-3 text-sm text-secundario">
                  <span className="h-[3px] flex-1 rounded-full bg-borde" />
                  ¿Primera vez en PetID?
                  <span className="h-[3px] flex-1 rounded-full bg-borde" />
                </div>
                <Link
                  to="/registro"
                  className="flex h-14 items-center justify-center rounded-[18px] border-[3px] border-naranja bg-superficie font-titulo text-lg font-extrabold text-naranja-oscuro transition-all hover:-translate-y-0.5 hover:bg-naranja-suave active:translate-y-0.5"
                >
                  Crear una cuenta
                </Link>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
