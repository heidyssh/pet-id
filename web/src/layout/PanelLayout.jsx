import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { NOMBRES_ROL, rolPrincipal, useAuth } from '../auth/AuthContext.jsx';
import Logo from '../components/Logo.jsx';
import { IconoCarpeta, IconoCorazon, IconoEscudo, IconoGrafica, IconoPin, IconoSalir } from '../components/Iconos.jsx';
import { API_URL } from '../lib/api.js';

export const SECCIONES = [
  { ruta: '/', titulo: 'Dashboard', icono: IconoGrafica },
  { ruta: '/expedientes', titulo: 'Expedientes clínicos', icono: IconoCarpeta },
  { ruta: '/adopciones', titulo: 'Adopciones', icono: IconoCorazon },
  { ruta: '/reportes', titulo: 'Reportes de extravío', icono: IconoPin },
  { ruta: '/administracion', titulo: 'Administración', icono: IconoEscudo, soloAdmin: true },
];

function iniciales(usuario) {
  return `${usuario?.nombre?.[0] ?? ''}${usuario?.apellido?.[0] ?? ''}`.toUpperCase() || 'P';
}

// Las fotos locales llegan como /storage/...; se resuelven contra el origen del backend.
function urlFoto(ruta) {
  if (!ruta) return null;
  if (/^https?:\/\//.test(ruta)) return ruta;
  return `${API_URL.replace(/\/api$/, '')}${ruta}`;
}

function TarjetaUsuario() {
  const { usuario, cerrarSesion } = useAuth();
  const [saliendo, setSaliendo] = useState(false);
  const foto = urlFoto(usuario?.foto_perfil_url);
  const rol = rolPrincipal(usuario?.roles);

  return (
    <div className="clay !shadow-clay-sm p-3">
      <NavLink
        to="/perfil"
        title="Mi perfil"
        className={({ isActive }) =>
          `group -m-1 flex items-center gap-3 rounded-2xl p-1 transition ${isActive ? 'bg-naranja-suave' : 'hover:bg-crema'}`
        }
      >
        {foto ? (
          <img src={foto} alt="" className="size-12 shrink-0 rounded-2xl object-cover transition-transform group-hover:scale-105" />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#ece4ff] font-titulo text-lg font-black text-[#5b3cc4]">
            {iniciales(usuario)}
          </span>
        )}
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
        onClick={async () => {
          setSaliendo(true);
          await cerrarSesion();
        }}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-bold text-secundario transition hover:bg-rosa-suave hover:text-[#9d1745] disabled:opacity-60"
      >
        <IconoSalir className="size-4" />
        {saliendo ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
    </div>
  );
}

export default function PanelLayout() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.roles?.includes('administrador');
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-72 shrink-0 flex-col border-r-[3px] border-borde bg-crema px-6 py-8">
        <div className="animate-aparecer">
          <Logo />
        </div>

        <nav className="mt-10 flex-1 space-y-2" aria-label="Secciones del panel">
          {SECCIONES.filter((s) => !s.soloAdmin || esAdmin).map(({ ruta, titulo, icono: I }, i) => (
            <NavLink
              key={ruta}
              to={ruta}
              end={ruta === '/'}
              style={{ animationDelay: `${80 + i * 60}ms` }}
              className={({ isActive }) =>
                `group flex animate-aparecer items-center gap-3 rounded-[18px] border-[3px] px-4 py-3 font-titulo text-lg font-bold transition-all duration-200 ${
                  isActive
                    ? 'border-borde bg-naranja-suave text-tinta shadow-clay-sm'
                    : 'border-transparent text-secundario hover:translate-x-1 hover:bg-white hover:text-tinta'
                }`
              }
            >
              <I className="size-6 shrink-0 transition-transform duration-300 group-hover:scale-110" />
              {titulo}
            </NavLink>
          ))}
        </nav>

        <div className="animate-aparecer [animation-delay:400ms]">
          <TarjetaUsuario />
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-10 py-10">
        <Outlet />
      </main>
    </div>
  );
}
