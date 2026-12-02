import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import EntradaLayout from '../components/EntradaLayout.jsx';
import Campo from '../components/Campo.jsx';
import Boton from '../components/Boton.jsx';
import { Huella, IconoAlerta, IconoCandado, IconoCorreo, IconoEscudo, IconoOjo, IconoOjoTachado } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

// Mismas reglas que valida el backend (/auth/registro).
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOMBRE_VALIDO = /^(?:\p{L}\p{M}*)+(?: (?:\p{L}\p{M}*)+)?$/u;
const TELEFONO_VALIDO = /^[2389]\d{7}$/;
const REGLAS = [
  { texto: 'Al menos 8 caracteres', cumple: (v) => v.length >= 8 },
  { texto: 'Una mayúscula', cumple: (v) => /[A-Z]/.test(v) },
  { texto: 'Una minúscula', cumple: (v) => /[a-z]/.test(v) },
  { texto: 'Un número', cumple: (v) => /[0-9]/.test(v) },
  { texto: 'Un símbolo', cumple: (v) => /[^\p{L}\p{N}\s]/u.test(v) },
];

const limpiarNombre = (v) => v.trim().replace(/\s+/g, ' ');

function errorNombre(valor, campo) {
  const limpio = limpiarNombre(valor);
  const letras = limpio.match(/\p{L}/gu)?.length ?? 0;
  if (!limpio) return `Escribe tu ${campo}.`;
  if (!NOMBRE_VALIDO.test(limpio)) return 'Usa solo letras y, si hace falta, un espacio entre palabras.';
  if (letras < 2) return 'Escribe al menos dos letras.';
  if (letras > 30) return 'Máximo 30 letras.';
  return null;
}

function Elegir() {
  const opciones = [
    {
      ruta: '/registro/ciudadano',
      titulo: 'Tengo mascotas o quiero ayudar',
      texto: 'Registra a tus mascotas, reporta si se pierden, avisa si ves un animal en la calle y adopta.',
      chips: [
        { texto: 'Cuenta de ciudadano', clase: 'bg-menta-suave text-menta-texto' },
        { texto: 'Se usa en la app móvil', clase: 'bg-amarillo-suave text-amarillo-texto' },
      ],
      boton: 'Continuar como ciudadano',
      principal: true,
      icono: <Huella className="size-10" />,
      fondo: 'bg-naranja-suave text-naranja',
    },
    {
      ruta: '/registro/organizacion',
      titulo: 'Soy veterinaria o refugio',
      texto: 'Certifica vacunas y consultas, publica animales en adopción y sigue los reportes de la ciudad.',
      chips: [
        { texto: 'Cuenta de aliado', clase: 'bg-rosa-suave text-rosa-texto' },
        { texto: 'Se usa en la web', clase: 'bg-lila-suave text-lila-texto' },
        { texto: 'Requiere verificación', clase: 'bg-gris-suave text-secundario' },
      ],
      boton: 'Continuar como veterinaria o refugio',
      icono: <IconoEscudo className="size-10" />,
      fondo: 'bg-rosa-suave text-rosa-fuerte',
    },
  ];

  return (
    <div>
      <div className="animate-aparecer text-center">
        <span className="inline-block rounded-full border-[3px] border-borde bg-superficie px-4 py-1 text-sm text-naranja-oscuro">Paso 1 de 2</span>
        <h1 className="mt-4 font-titulo text-5xl font-black tracking-tight">¿Cómo vas a usar PetID?</h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-secundario">Elige una opción. Así PetID sabe qué pantallas mostrarte cuando inicies sesión.</p>
      </div>
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        {opciones.map((o, i) => (
          <Link
            key={o.ruta}
            to={o.ruta}
            className="clay group flex animate-aparecer flex-col gap-4 p-8 transition-all duration-300 hover:-translate-y-1.5 hover:rotate-[-0.5deg]"
            style={{ animationDelay: `${120 + i * 100}ms` }}
          >
            <span className={`grid size-[72px] place-items-center rounded-[22px] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${o.fondo}`}>{o.icono}</span>
            <span className="font-titulo text-3xl font-black">{o.titulo}</span>
            <span className="text-secundario">{o.texto}</span>
            <span className="flex flex-wrap gap-2">
              {o.chips.map((c) => <span key={c.texto} className={`rounded-full px-3 py-1 text-sm font-bold ${c.clase}`}>{c.texto}</span>)}
            </span>
            <span
              className={`mt-auto flex h-14 items-center justify-center rounded-[18px] font-titulo text-lg font-extrabold ${
                o.principal ? 'boton-principal' : 'border-[3px] border-naranja text-naranja-oscuro transition group-hover:bg-naranja-suave'
              }`}
            >
              {o.boton}
            </span>
          </Link>
        ))}
      </div>
      <p className="mt-8 animate-aparecer text-center text-sm text-secundario [animation-delay:400ms]">
        ¿Ya tienes cuenta? <Link to="/login" className="enlace font-bold">Inicia sesión</Link> · Las cuentas de administración las crea el equipo técnico de PetID.
      </p>
    </div>
  );
}

function Formulario({ organizacion }) {
  const { registrar } = useAuth();
  const navegar = useNavigate();
  const [valores, setValores] = useState({
    nombre: '', apellido: '', correo: '', telefono: '', password: '', confirmacion: '',
    tipo: 'veterinaria', orgNombre: '', orgTelefono: '', orgDireccion: '',
  });
  const [ver, setVer] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);

  const poner = (campo) => (e) => {
    let valor = e.target.value;
    if (campo === 'telefono') valor = valor.replace(/\D/g, '').slice(0, 8);
    setValores((v) => ({ ...v, [campo]: valor }));
    if (errores[campo]) setErrores((x) => ({ ...x, [campo]: null }));
  };

  function validar() {
    const v = valores;
    const e = {
      nombre: errorNombre(v.nombre, 'nombre'),
      apellido: errorNombre(v.apellido, 'apellido'),
      correo: !CORREO_VALIDO.test(v.correo.trim()) ? 'Escribe un correo válido.' : null,
      telefono: !TELEFONO_VALIDO.test(v.telefono) ? 'Escribe 8 dígitos que empiecen con 2, 3, 8 o 9.' : null,
      password: !REGLAS.every((r) => r.cumple(v.password)) ? 'La contraseña aún no cumple todos los requisitos.' : null,
      confirmacion: v.confirmacion !== v.password ? 'Las contraseñas no coinciden.' : null,
    };
    if (organizacion) {
      e.orgNombre = v.orgNombre.trim().length < 2 ? 'Escribe el nombre de la organización.' : null;
      e.orgTelefono = v.orgTelefono.trim().length > 20 ? 'Máximo 20 caracteres.' : null;
    }
    setErrores(e);
    return !Object.values(e).some(Boolean);
  }

  async function enviar(evento) {
    evento.preventDefault();
    setErrorGeneral(null);
    if (!validar()) return setIntento((n) => n + 1);
    const v = valores;
    setEnviando(true);
    try {
      const { destino } = await registrar({
        nombre: limpiarNombre(v.nombre),
        apellido: limpiarNombre(v.apellido),
        correo: v.correo.trim(),
        telefono: v.telefono,
        password: v.password,
        ...(organizacion
          ? {
              organizacion: {
                nombre: v.orgNombre.trim(),
                tipo: v.tipo,
                telefono: v.orgTelefono.trim() || null,
                direccion: v.orgDireccion.trim() || null,
              },
            }
          : {}),
      });
      navegar(destino, { replace: true });
    } catch (e) {
      const detalle = Array.isArray(e.detalles) && e.detalles[0]?.mensaje;
      setErrorGeneral(e.estado === 429 ? 'Demasiados intentos. Espera un momento y vuelve a intentarlo.' : detalle || e.message);
      setIntento((n) => n + 1);
    } finally {
      setEnviando(false);
    }
  }

  const ojo = (
    <button
      type="button"
      onClick={() => setVer((x) => !x)}
      className="grid size-10 place-items-center rounded-xl text-secundario transition hover:bg-naranja-suave hover:text-naranja-oscuro"
      aria-label={ver ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
      aria-pressed={ver}
    >
      {ver ? <IconoOjoTachado /> : <IconoOjo />}
    </button>
  );

  const datosPersonales = (
    <div className="grid gap-5 sm:grid-cols-2">
      <Campo etiqueta="Nombre" value={valores.nombre} onChange={poner('nombre')} error={errores.nombre} sacudir={intento} autoComplete="given-name" placeholder="Ej.: Ana" autoFocus />
      <Campo etiqueta="Apellido" value={valores.apellido} onChange={poner('apellido')} error={errores.apellido} sacudir={intento} autoComplete="family-name" placeholder="Ej.: Martínez" />
      <Campo etiqueta="Correo electrónico" icono={IconoCorreo} type="email" value={valores.correo} onChange={poner('correo')} error={errores.correo} sacudir={intento} autoComplete="email" placeholder="tucorreo@ejemplo.com" />
      <Campo etiqueta={organizacion ? 'Teléfono personal' : 'Teléfono'} inputMode="numeric" value={valores.telefono} onChange={poner('telefono')} error={errores.telefono} sacudir={intento} autoComplete="tel-national" placeholder="8 dígitos (2, 3, 8 o 9)" />
      <Campo etiqueta="Contraseña" icono={IconoCandado} type={ver ? 'text' : 'password'} value={valores.password} onChange={poner('password')} error={errores.password} sacudir={intento} autoComplete="new-password" placeholder="Tu contraseña" accion={ojo} />
      <Campo etiqueta="Repite la contraseña" icono={IconoCandado} type={ver ? 'text' : 'password'} value={valores.confirmacion} onChange={poner('confirmacion')} error={errores.confirmacion} sacudir={intento} autoComplete="new-password" placeholder="Escríbela otra vez" />
      <ul className="flex flex-wrap gap-2 text-sm sm:col-span-2">
        {REGLAS.map((r) => {
          const ok = r.cumple(valores.password);
          return (
            <li key={r.texto} className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-bold transition-all duration-300 ${ok ? 'bg-menta-suave text-menta-texto' : 'bg-superficie text-secundario'}`}>
              <span className={`size-2 rounded-full transition-all ${ok ? 'scale-125 bg-menta' : 'bg-gris'}`} />
              {r.texto}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <form onSubmit={enviar} noValidate>
      <div className="animate-aparecer">
        <span className={`inline-block rounded-full px-4 py-1 text-sm font-bold ${organizacion ? 'bg-rosa-suave text-rosa-texto' : 'bg-menta-suave text-menta-texto'}`}>
          Paso 2 de 2 · {organizacion ? 'Veterinaria o refugio' : 'Ciudadano'}
        </span>
        <h1 className="mt-4 font-titulo text-5xl font-black tracking-tight">{organizacion ? 'Registra a tu organización' : 'Crea tu cuenta'}</h1>
        <p className="mt-2 text-lg text-secundario">
          {organizacion
            ? 'La administración de PetID revisa cada solicitud antes de dar acceso al panel.'
            : 'Con esta cuenta entras a la app móvil para registrar a tus mascotas y recibir alertas.'}
        </p>
      </div>

      {errorGeneral && (
        <div key={intento} role="alert" className="mt-6 flex animate-sacudir items-start gap-3 rounded-2xl border-[3px] border-rosa/40 bg-rosa-suave px-4 py-3 text-rosa-texto">
          <IconoAlerta className="mt-0.5 size-5 shrink-0" />
          <p>{errorGeneral}</p>
        </div>
      )}

      {organizacion ? (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
          <section className="clay animate-aparecer space-y-5 p-6 [animation-delay:100ms]">
            <h2 className="font-titulo text-2xl font-extrabold">Tus datos (responsable)</h2>
            {datosPersonales}
          </section>
          <section className="clay animate-aparecer space-y-5 p-6 [animation-delay:180ms]">
            <h2 className="font-titulo text-2xl font-extrabold">Tu organización</h2>
            <fieldset>
              <legend className="mb-2 text-sm font-bold">Tipo</legend>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { valor: 'veterinaria', texto: 'Veterinaria' },
                  { valor: 'refugio', texto: 'Refugio' },
                ].map((t) => (
                  <button
                    key={t.valor}
                    type="button"
                    aria-pressed={valores.tipo === t.valor}
                    onClick={() => setValores((v) => ({ ...v, tipo: t.valor }))}
                    className={`h-12 rounded-2xl border-[3px] font-extrabold transition-all ${
                      valores.tipo === t.valor ? 'scale-[1.03] border-naranja bg-naranja-suave text-naranja-oscuro shadow-clay-sm' : 'border-borde bg-superficie text-secundario hover:border-naranja/60'
                    }`}
                  >
                    {t.texto}
                  </button>
                ))}
              </div>
            </fieldset>
            <Campo etiqueta={valores.tipo === 'veterinaria' ? 'Nombre de la clínica' : 'Nombre del refugio'} value={valores.orgNombre} onChange={poner('orgNombre')} error={errores.orgNombre} sacudir={intento} maxLength={150} placeholder={valores.tipo === 'veterinaria' ? 'Ej.: Clínica Veterinaria Patitas' : 'Ej.: Refugio Huellitas'} />
            <Campo etiqueta="Teléfono de la organización (opcional)" value={valores.orgTelefono} onChange={poner('orgTelefono')} error={errores.orgTelefono} sacudir={intento} maxLength={20} placeholder="Ej.: 2440-0000" />
            <Campo etiqueta="Dirección (opcional)" value={valores.orgDireccion} onChange={poner('orgDireccion')} maxLength={1000} placeholder="Barrio o colonia y una referencia" />
            <p className="rounded-2xl bg-amarillo-suave px-4 py-3 text-sm text-amarillo-texto">
              Mientras esté en revisión puedes iniciar sesión, pero verás el estado de tu solicitud en lugar del panel.
            </p>
          </section>
        </div>
      ) : (
        <section className="clay mt-8 max-w-3xl animate-aparecer p-6 [animation-delay:100ms]">{datosPersonales}</section>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-5 animate-aparecer [animation-delay:240ms]">
        <div className="w-full max-w-md">
          <Boton type="submit" cargando={enviando} textoCargando="Creando tu cuenta…">
            {organizacion ? 'Enviar solicitud' : 'Crear cuenta'}
          </Boton>
        </div>
        <p className="text-sm text-secundario">
          ¿Ya tienes cuenta? <Link to="/login" className="enlace font-bold">Inicia sesión</Link>
        </p>
      </div>
    </form>
  );
}

export default function Registro() {
  const { tipo } = useParams();
  const { usuario, destino } = useAuth();

  useEffect(() => {
    document.title = 'Crear cuenta · PetID';
  }, []);

  if (usuario) return <Navigate to={destino} replace />;
  if (tipo && !['ciudadano', 'organizacion'].includes(tipo)) return <Navigate to="/registro" replace />;

  return (
    <EntradaLayout volver={tipo ? '/registro' : '/login'} textoVolver={tipo ? 'Cambiar tipo de cuenta' : 'Volver a iniciar sesión'}>
      {tipo ? <Formulario key={tipo} organizacion={tipo === 'organizacion'} /> : <Elegir />}
    </EntradaLayout>
  );
}

