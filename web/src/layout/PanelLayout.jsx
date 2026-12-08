import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NOMBRES_ROL, rolPrincipal, useAuth } from '../auth/AuthContext.jsx';
import Logo from '../components/Logo.jsx';
import BotonTema from '../components/BotonTema.jsx';
import { Huella, IconoCalendario, IconoCarpeta, IconoCorazon, IconoEscudo, IconoGrafica, IconoPin, IconoSalir } from '../components/Iconos.jsx';
import { API_URL } from '../lib/api.js';

export const SECCIONES = [
  { ruta: '/', titulo: 'Inicio', icono: IconoGrafica, roles: ['administrador', 'personal_veterinario', 'personal_refugio'] },
  { ruta: '/expedientes', titulo: 'Pacientes', icono: IconoCarpeta, roles: ['administrador', 'personal_veterinario'] },
  { ruta: '/controles', titulo: 'Próximos controles', icono: IconoCalendario, roles: ['administrador', 'personal_veterinario'] },
  { ruta: '/adopciones', titulo: 'Animales y adopciones', icono: IconoCorazon, roles: ['administrador', 'personal_refugio'] },
  { ruta: '/reportes', titulo: 'Reportes de extravío', icono: IconoPin, roles: ['administrador', 'personal_veterinario', 'personal_refugio'] },
  { ruta: '/administracion', titulo: 'Administración', icono: IconoEscudo, roles: ['administrador'] },
];

const CLAVE_PLEGADO = 'petid-sidebar-plegado';

function iniciales(usuario) {
  return `${usuario?.nombre?.[0] ?? ''}${usuario?.apellido?.[0] ?? ''}`.toUpperCase() || 'P';
}

// Las fotos locales llegan como /storage/...; se resuelven contra el origen del backend.
function urlFoto(ruta) {
  if (!ruta) return null;
  if (/^https?:\/\//.test(ruta)) return ruta;
  return `${API_URL.replace(/\/api$/, '')}${ruta}`;
}

// Pantalla de escritorio (lg) o chica; el menú se comporta distinto en cada una.
function useEsEscritorio() {
  const consulta = '(min-width: 1024px)';
  const [es, setEs] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const mq = window.matchMedia(consulta);
    const alCambiar = (e) => setEs(e.matches);
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);
  return es;
}

// Tres rayas que se convierten en una X cuando el menú está abierto.
function BotonHamburguesa({ abierto, onClick, etiqueta }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      aria-expanded={abierto}
      aria-controls="menu-panel"
      className="group grid size-12 shrink-0 place-items-center rounded-2xl border-[3px] border-borde bg-superficie text-tinta transition-all hover:-translate-y-0.5 hover:border-naranja hover:bg-naranja-suave active:translate-y-0"
    >
      <span className="relative block h-4 w-5" aria-hidden="true">
        <span className={`absolute left-0 h-[3px] w-5 rounded-full bg-current transition-all duration-300 ${abierto ? 'top-[6.5px] rotate-45' : 'top-0'}`} />
        <span className={`absolute left-0 top-[6.5px] h-[3px] rounded-full bg-current transition-all duration-300 ${abierto ? 'w-0 opacity-0' : 'w-3.5 opacity-100 group-hover:w-5'}`} />
        <span className={`absolute left-0 h-[3px] w-5 rounded-full bg-current transition-all duration-300 ${abierto ? 'top-[6.5px] -rotate-45' : 'top-[13px]'}`} />
      </span>
    </button>
  );
}

function TarjetaUsuario({ compacto }) {
  const { usuario, cerrarSesion } = useAuth();
  const navegar = useNavigate();
  const [saliendo, setSaliendo] = useState(false);
  const foto = urlFoto(usuario?.foto_perfil_url);
  const rol = rolPrincipal(usuario?.roles);

  const avatar = foto ? (
    <img src={foto} alt="" className="size-12 shrink-0 rounded-2xl object-cover transition-transform group-hover:scale-105" />
  ) : (
    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-lila-suave font-titulo text-lg font-black text-lila-texto">
      {iniciales(usuario)}
    </span>
  );

  async function salir() {
    setSaliendo(true);
    await cerrarSesion();
    // Al salir a propósito, quien entre después empieza en su inicio. Sin esto
    // el login recordaba la página anterior (`desde`), pensada solo para
    // retomar el trabajo cuando la sesión vence sola.
    navegar('/login', { replace: true, state: null });
  }

  if (compacto) {
    return (
      <div className="flex animate-aparecer flex-col items-center gap-2">
        <NavLink
          to="/perfil"
          title={`${usuario?.nombre ?? ''} ${usuario?.apellido ?? ''} · Mi perfil`}
          aria-label="Mi perfil"
          className={({ isActive }) => `group rounded-2xl p-1 transition ${isActive ? 'ring-2 ring-naranja/35' : 'hover:bg-naranja-suave'}`}
        >
          {avatar}
        </NavLink>
        <button
          type="button"
          disabled={saliendo}
          onClick={salir}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="grid size-12 place-items-center rounded-2xl text-secundario transition hover:bg-rosa-suave hover:text-rosa-texto disabled:opacity-60"
        >
          <IconoSalir className="size-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="animate-aparecer border-t-[3px] border-borde pt-4">
      <NavLink
        to="/perfil"
        title="Mi perfil"
        className={({ isActive }) =>
          `group flex items-center gap-3 rounded-xl px-1 py-1 transition-colors ${isActive ? 'text-naranja-oscuro' : 'hover:text-tinta'}`
        }
      >
        {avatar}
        <div className="min-w-0">
          <p className="truncate font-titulo font-extrabold">
            {usuario?.nombre} {usuario?.apellido}
          </p>
          <p className="truncate text-sm text-secundario">{NOMBRES_ROL[rol]}</p>
          <p className="text-xs font-bold text-naranja-oscuro opacity-0 transition group-hover:opacity-100">Ver mi perfil</p>
        </div>
      </NavLink>
      <button
        type="button"
        disabled={saliendo}
        onClick={salir}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold text-secundario transition hover:bg-rosa-suave hover:text-rosa-texto disabled:opacity-60"
      >
        <IconoSalir className="size-4" />
        {saliendo ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
    </div>
  );
}

export default function PanelLayout() {
  const { usuario } = useAuth();
  const ubicacion = useLocation();
  const escritorio = useEsEscritorio();
  const rolesUsuario = usuario?.roles ?? [];
  const secciones = SECCIONES.filter((seccion) =>
    seccion.roles.some((rol) => rolesUsuario.includes(rol))
  );

  // Escritorio: barra que se pliega a solo íconos (se recuerda). Pantalla chica: cajón encima del contenido.
  const [plegado, setPlegado] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_PLEGADO) === '1';
    } catch {
      return false;
    }
  });
  const [cajonAbierto, setCajonAbierto] = useState(false);
  const compacto = escritorio && plegado;

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_PLEGADO, plegado ? '1' : '0');
    } catch {
      /* sin almacenamiento */
    }
  }, [plegado]);

  // Al navegar o pasar a escritorio se cierra el cajón.
  useEffect(() => {
    setCajonAbierto(false);
  }, [ubicacion.pathname, escritorio]);

  useEffect(() => {
    if (!cajonAbierto) return undefined;
    const alTeclear = (e) => e.key === 'Escape' && setCajonAbierto(false);
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [cajonAbierto]);

  return (
    <div className="flex min-h-screen bg-crema">
      {/* Barra superior en pantallas chicas */}
      {!escritorio && (
        <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 border-b-[3px] border-borde bg-crema/95 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <BotonHamburguesa abierto={cajonAbierto} onClick={() => setCajonAbierto((a) => !a)} etiqueta={cajonAbierto ? 'Cerrar menú' : 'Abrir menú'} />
            <div className="origin-left scale-[0.8]">
              <Logo />
            </div>
          </div>
          <BotonTema compacto />
        </header>
      )}

      {/* Fondo oscuro detrás del cajón */}
      {!escritorio && (
        <div
          aria-hidden="true"
          onClick={() => setCajonAbierto(false)}
          className={`fixed inset-0 z-30 bg-tinta-fija/40 backdrop-blur-[2px] transition-opacity duration-300 dark:bg-black/60 ${
            cajonAbierto ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />
      )}

      <aside
        id="menu-panel"
        aria-label="Menú del panel"
        className={`relative isolate flex flex-col border-r-[3px] border-borde bg-superficie/70 shadow-[8px_0_28px_-28px_rgb(45_52_54/0.35)] transition-[transform,width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          escritorio
            ? `self-stretch shrink-0 ${compacto ? 'w-[104px] px-4' : 'w-72 px-6'}`
            : `fixed inset-y-0 left-0 z-40 h-screen w-72 px-6 py-6 ${cajonAbierto ? 'translate-x-0 shadow-[12px_0_0_rgb(0_0_0/0.08)]' : '-translate-x-full'}`
        }`}
        inert={!escritorio && !cajonAbierto ? true : undefined}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <Huella className="absolute right-4 top-36 size-20 rotate-[-16deg] text-naranja/[0.045]" />
          <Huella className="absolute left-5 top-[52%] size-16 rotate-[18deg] text-rosa/[0.035]" />
          <Huella className="absolute bottom-28 right-5 size-14 rotate-[-8deg] text-amarillo/[0.06]" />
        </div>

        <div className={escritorio ? 'sticky top-0 z-10 flex h-screen flex-col py-6' : 'relative z-10 flex min-h-0 flex-1 flex-col'}>
        <div className={`flex items-center gap-2 ${compacto ? 'justify-center' : escritorio ? '' : 'justify-between'}`}>
          <div className="animate-aparecer">
            <Logo compacto={compacto} />
          </div>
          {!escritorio && (
            <BotonHamburguesa abierto onClick={() => setCajonAbierto(false)} etiqueta="Cerrar menú" />
          )}
        </div>

        <nav className="mt-8 flex-1 space-y-2 overflow-x-hidden overflow-y-auto" aria-label="Secciones del panel">
          {secciones.map(({ ruta, titulo, icono: I }, i) => (
            <NavLink
              key={ruta}
              to={ruta}
              end={ruta === '/'}
              title={compacto ? titulo : undefined}
              aria-label={compacto ? titulo : undefined}
              style={{ animationDelay: `${80 + i * 60}ms` }}
              className={({ isActive }) =>
                `group flex animate-aparecer items-center gap-3 rounded-[18px] border-[3px] py-3 font-titulo text-lg font-bold transition-all duration-200 ${
                  compacto ? 'justify-center' : 'px-4'
                } ${
                  isActive
                    ? 'border-borde bg-naranja-suave text-tinta shadow-clay-sm'
                    : `border-transparent text-secundario hover:bg-superficie hover:text-tinta ${compacto ? 'hover:scale-105' : 'hover:translate-x-1'}`
                }`
              }
            >
              <I className="size-6 shrink-0 transition-transform duration-300 group-hover:scale-110" />
              {!compacto && <span className="leading-tight">{titulo}</span>}
            </NavLink>
          ))}
        </nav>

        <div className={`mb-3 flex ${compacto ? 'justify-center' : ''}`}>
          <BotonTema compacto={compacto} className={compacto ? '' : 'w-full'} />
        </div>

        <div className="[animation-delay:400ms]">
          <TarjetaUsuario compacto={compacto} />
        </div>
        </div>
      </aside>

      {/* En escritorio, el control vive sobre el borde exterior del sidebar. */}
      {escritorio && (
        <div
          className={`fixed top-6 z-30 transition-[left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            compacto ? 'left-[116px]' : 'left-[300px]'
          }`}
        >
          <BotonHamburguesa
            abierto={!plegado}
            onClick={() => setPlegado((p) => !p)}
            etiqueta={plegado ? 'Expandir menú' : 'Plegar menú'}
          />
        </div>
      )}

      <main className={`min-w-0 flex-1 ${escritorio ? 'py-10 pl-20 pr-10' : 'px-5 pb-10 pt-24 sm:px-8'}`}>
        <Outlet />
      </main>
    </div>
  );
}
