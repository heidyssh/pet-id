import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import EntradaLayout from '../components/EntradaLayout.jsx';
import { IconoAlerta, IconoCheck, IconoSalir } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { urlImagen } from '../lib/formato.js';
import { reproducirSonido } from '../lib/sonidos.js';

function BotonSalir() {
  const { cerrarSesion } = useAuth();
  const [saliendo, setSaliendo] = useState(false);
  return (
    <button
      type="button"
      disabled={saliendo}
      onClick={async () => {
        setSaliendo(true);
        await cerrarSesion();
      }}
      className="inline-flex items-center gap-2 rounded-2xl px-3 py-2 font-bold text-secundario transition hover:bg-rosa-suave hover:text-rosa-texto disabled:opacity-60"
    >
      <IconoSalir className="size-4" />
      {saliendo ? 'Cerrando sesión…' : 'Cerrar sesión'}
    </button>
  );
}

function Saludo({ usuario }) {
  const foto = urlImagen(usuario.foto_perfil_url);
  return foto ? (
    <img src={foto} alt="" className="size-20 animate-aparecer rounded-[24px] object-cover shadow-clay" />
  ) : (
    <span className="grid size-20 animate-aparecer place-items-center rounded-[24px] bg-lila-suave font-titulo text-3xl font-black text-lila-texto shadow-clay">
      {`${usuario.nombre?.[0] ?? ''}${usuario.apellido?.[0] ?? ''}`.toUpperCase()}
    </span>
  );
}

// La cuenta ciudadana es única y funciona tanto en web como en la app móvil.
export function CuentaCiudadano() {
  const { usuario, destino } = useAuth();
  useEffect(() => {
    document.title = 'Tu cuenta · PetID';
  }, []);
  if (!usuario) return <Navigate to="/login" replace />;
  if (destino !== '/mi-cuenta') return <Navigate to={destino} replace />;

  const funciones = [
    'Registrar a tus mascotas con su foto y su carné de vacunas',
    'Reportar si se pierden y avisar a quienes estén cerca',
    'Tomar una foto a un animal en la calle y buscar coincidencias',
    'Recibir alertas de mascotas perdidas en tu zona',
  ];

  return (
    <EntradaLayout>
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Saludo usuario={usuario} />
          <span className="inline-block animate-aparecer rounded-full bg-menta-suave px-4 py-1 text-sm font-bold text-menta-texto">Cuenta de ciudadano</span>
          <h1 className="animate-aparecer font-titulo text-5xl font-black leading-tight tracking-tight [animation-delay:80ms]">
            ¡Hola, {usuario.nombre}! Tu cuenta PetID está lista.
          </h1>
          <p className="animate-aparecer text-lg text-secundario [animation-delay:140ms]">
            Esta misma cuenta funciona en la web y en la app móvil. Las funciones que usan cámara, GPS y alertas cercanas se aprovechan mejor desde el teléfono.
          </p>
          <ul className="space-y-3">
            {funciones.map((f, i) => (
              <li key={f} className="flex animate-aparecer items-center gap-3" style={{ animationDelay: `${200 + i * 70}ms` }}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-menta-suave text-menta-texto">
                  <IconoCheck className="size-5" />
                </span>
                {f}
              </li>
            ))}
          </ul>
          <BotonSalir />
        </div>
        <div className="clay animate-aparecer p-8 text-center [animation-delay:200ms]">
          <p className="font-titulo text-2xl font-black">Abre la app PetID</p>
          <p className="mt-2 text-secundario">
            ¿Todavía no la tienes? Pídele el instalador al equipo de PetID mientras se publica en la tienda de aplicaciones.
          </p>
          <div className="mx-auto mt-6 grid size-40 place-items-center rounded-2xl bg-naranja text-tinta">
            <svg viewBox="0 0 24 24" className="size-20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="2.5" width="12" height="19" rx="3" />
              <path d="M10.5 18.5h3" />
            </svg>
          </div>
          <p className="mt-6 rounded-2xl bg-crema px-4 py-3 text-sm text-secundario">
            Correo de tu cuenta: <span className="font-bold text-tinta">{usuario.correo}</span>
          </p>
        </div>
      </div>
    </EntradaLayout>
  );
}

// Veterinaria o refugio registrado que aún no verifica la administración.
export function SolicitudEnRevision() {
  const { usuario, organizaciones, destino, refrescar } = useAuth();
  const [revisando, setRevisando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    document.title = 'Solicitud en revisión · PetID';
  }, []);
  if (!usuario) return <Navigate to="/login" replace />;
  if (destino !== '/en-revision') return <Navigate to={destino} replace />;

  const pendientes = organizaciones.filter((o) => !o.verificada);

  async function revisarDeNuevo() {
    setRevisando(true);
    setMensaje(null);
    try {
      const datos = await refrescar();
      if (datos.organizaciones.some((o) => !o.verificada)) {
        reproducirSonido('pendiente');
        setMensaje('Todavía está en revisión. Te avisaremos cuando la aprueben.');
      } else {
        reproducirSonido('exito');
      }
    } catch (e) {
      setMensaje(e.message);
    } finally {
      setRevisando(false);
    }
  }

  const pasos = [
    { texto: 'Cuenta creada', estado: 'listo' },
    { texto: 'Verificación de la organización', estado: 'pendiente' },
    { texto: 'Acceso al panel: expedientes, adopciones y reportes', estado: 'bloqueado' },
  ];

  return (
    <EntradaLayout ancho="max-w-3xl">
      <div className="clay animate-aparecer p-10 text-center">
        <div className="mx-auto grid size-24 place-items-center rounded-2xl bg-amarillo-suave text-amarillo-texto">
          <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>
        <h1 className="mt-6 font-titulo text-4xl font-black">Tu solicitud está en revisión</h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-secundario">
          Recibimos los datos de{' '}
          <span className="font-bold text-tinta">{pendientes.map((o) => o.nombre).join(', ') || 'tu organización'}</span>. La administración de PetID la verificará y
          podrás entrar al panel en cuanto la aprueben.
        </p>
        <ul className="mx-auto mt-8 max-w-lg space-y-3 text-left">
          {pasos.map((p, i) => (
            <li
              key={p.texto}
              className={`flex animate-aparecer items-center gap-3 rounded-2xl px-4 py-3 font-bold ${
                p.estado === 'listo' ? 'bg-menta-suave text-menta-texto' : p.estado === 'pendiente' ? 'bg-amarillo-suave text-amarillo-texto' : 'bg-gris-suave text-secundario'
              }`}
              style={{ animationDelay: `${150 + i * 90}ms` }}
            >
              <span className={`size-3 rounded-full ${p.estado === 'listo' ? 'bg-menta' : p.estado === 'pendiente' ? 'animate-respirar bg-amarillo' : 'bg-gris'}`} />
              {p.texto}
            </li>
          ))}
        </ul>
        {mensaje && (
          <p role="status" className="mx-auto mt-6 flex max-w-lg animate-aparecer items-center justify-center gap-2 text-sm text-secundario">
            <IconoAlerta className="size-4" /> {mensaje}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button type="button" disabled={revisando} onClick={revisarDeNuevo} className="boton-principal h-12 px-6 font-extrabold">
            {revisando ? 'Revisando…' : 'Volver a revisar'}
          </button>
          <BotonSalir />
        </div>
        <p className="mt-6 text-sm text-secundario">Mientras tanto, puedes usar la app móvil como ciudadano con este mismo correo.</p>
      </div>
    </EntradaLayout>
  );
}

export default function EntradaCuenta({ vista }) {
  return vista === 'revision' ? <SolicitudEnRevision /> : <CuentaCiudadano />;
}
