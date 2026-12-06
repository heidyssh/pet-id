import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import EntradaLayout from '../components/EntradaLayout.jsx';
import Campo from '../components/Campo.jsx';
import Boton from '../components/Boton.jsx';
import Toast from '../components/Toast.jsx';
import { Huella, IconoAlerta, IconoCandado, IconoCorreo, IconoEscudo, IconoOjo, IconoOjoTachado } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import PasosFormulario, { NavegacionPasos } from '../components/PasosFormulario.jsx';
import SelectorUbicacion from '../components/SelectorUbicacion.jsx';
import { reproducirSonido } from '../lib/sonidos.js';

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
      titulo: 'Ciudadano',
      texto: 'Para registrar tus mascotas y usar PetID desde la app o la web.',
      chips: [
        { texto: 'Web y app', clase: 'bg-menta-suave text-menta-texto' },
      ],
      boton: 'Crear cuenta',
      principal: true,
      icono: <Huella className="size-10" />,
      fondo: 'bg-naranja-suave text-naranja',
    },
    {
      ruta: '/registro/organizacion',
      titulo: 'Veterinaria o refugio',
      texto: 'Veterinarias para expedientes clínicos; refugios para adopciones. Ambos pueden consultar reportes.',
      chips: [
        { texto: 'Requiere verificación', clase: 'bg-rosa-suave text-rosa-texto' },
      ],
      boton: 'Solicitar acceso',
      icono: <IconoEscudo className="size-10" />,
      fondo: 'bg-rosa-suave text-rosa-fuerte',
    },
  ];

  return (
    <div>
      <div className="animate-aparecer text-center">
        <span className="inline-block rounded-full border-[3px] border-borde bg-superficie px-4 py-1 text-sm text-naranja-oscuro">Paso 1 de 2</span>
        <h1 className="mt-4 font-titulo text-4xl font-black tracking-tight sm:text-5xl">¿Cómo vas a usar PetID?</h1>
        <p className="mx-auto mt-3 max-w-2xl text-lg leading-relaxed text-secundario">
          Elige el espacio que corresponde a lo que harás en la plataforma.
        </p>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-2 xl:gap-8">
        {opciones.map((o, i) => (
          <Link
            key={o.ruta}
            to={o.ruta}
            className="clay group flex min-h-[330px] animate-aparecer flex-col gap-4 p-7 transition-[border-color,box-shadow] duration-200 hover:border-naranja/50 hover:shadow-clay-sm sm:p-8 lg:p-9"
            style={{ animationDelay: `${120 + i * 100}ms` }}
          >
            <span className={`grid size-16 place-items-center rounded-2xl ${o.fondo}`}>{o.icono}</span>
            <span className="mt-2 font-titulo text-3xl font-black leading-tight">{o.titulo}</span>
            <span className="leading-relaxed text-secundario">{o.texto}</span>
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
        ¿Ya tienes cuenta? <Link to="/login" className="enlace font-bold">Inicia sesión</Link>
      </p>
    </div>
  );
}

function Formulario({ organizacion }) {
  const { registrar } = useAuth();
  const navegar = useNavigate();
  const [valores, setValores] = useState({
    nombre: '', apellido: '', correo: '', telefono: '', password: '', confirmacion: '',
    tipo: '', orgNombre: '', orgTelefono: '', orgReferencia: '', orgUbicacion: null,
  });
  const [ver, setVer] = useState(false);
  const [passwordActivo, setPasswordActivo] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [pasoFormulario, setPasoFormulario] = useState(0);

  const poner = (campo) => (e) => {
    let valor = e.target.value;
    if (campo === 'telefono' || campo === 'orgTelefono') valor = valor.replace(/\D/g, '').slice(0, 8);
    setValores((v) => ({ ...v, [campo]: valor }));
    if (errores[campo]) setErrores((x) => ({ ...x, [campo]: null }));
  };

  function validar(campos = null) {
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
      e.tipo = !['veterinaria', 'refugio'].includes(v.tipo) ? 'Selecciona el tipo de organización.' : null;
      e.orgNombre = v.orgNombre.trim().length < 2 ? 'Escribe el nombre de la organización.' : null;
      e.orgTelefono = !TELEFONO_VALIDO.test(v.orgTelefono) ? 'Escribe 8 dígitos que empiecen con 2, 3, 8 o 9.' : null;
      e.orgUbicacion = !v.orgUbicacion?.direccion ? 'Selecciona la ubicación exacta en el mapa.' : null;
      e.orgReferencia = v.orgReferencia.trim().length > 500 ? 'Máximo 500 caracteres.' : null;
    }
    const seleccionados = campos
      ? Object.fromEntries(Object.entries(e).filter(([campo]) => campos.includes(campo)))
      : e;
    setErrores((actuales) => ({ ...actuales, ...seleccionados }));
    return !Object.values(seleccionados).some(Boolean);
  }

  function continuarOrganizacion() {
    setErrorGeneral(null);
    const personales = ['nombre', 'apellido', 'correo', 'telefono', 'password', 'confirmacion'];
    if (!validar(personales)) return setIntento((n) => n + 1);
    setPasoFormulario(1);
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (organizacion && pasoFormulario === 0) {
      continuarOrganizacion();
      return;
    }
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
                telefono: v.orgTelefono,
                direccion: v.orgUbicacion.direccion,
                referencia: v.orgReferencia.trim() || null,
                ubicacion: {
                  latitud: v.orgUbicacion.latitud,
                  longitud: v.orgUbicacion.longitud,
                },
              },
            }
          : {}),
      });
      reproducirSonido('exito');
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
      <Campo etiqueta="Contraseña" icono={IconoCandado} type={ver ? 'text' : 'password'} value={valores.password} onChange={poner('password')} onFocus={() => setPasswordActivo(true)} onBlur={() => setPasswordActivo(false)} error={errores.password} sacudir={intento} autoComplete="new-password" placeholder="Tu contraseña" accion={ojo} />
      <Campo etiqueta="Repite la contraseña" icono={IconoCandado} type={ver ? 'text' : 'password'} value={valores.confirmacion} onChange={poner('confirmacion')} error={errores.confirmacion} sacudir={intento} autoComplete="new-password" placeholder="Escríbela otra vez" />
      {(passwordActivo || valores.password) && <ul aria-label="Requisitos de la contraseña" className="flex animate-aparecer flex-wrap gap-x-4 gap-y-1 text-sm sm:col-span-2">
        {REGLAS.map((r) => {
          const ok = r.cumple(valores.password);
          return (
            <li key={r.texto} className={`flex items-center gap-1.5 transition-colors ${ok ? 'text-menta-texto' : 'text-secundario'}`}>
              <span aria-hidden="true" className="w-3 text-center font-bold">{ok ? '✓' : '·'}</span>
              {r.texto}
            </li>
          );
        })}
      </ul>}
    </div>
  );

  return (
    <form onSubmit={enviar} noValidate>
      <div className="animate-aparecer">
        <span className={`inline-block rounded-full px-4 py-1 text-sm font-bold ${organizacion ? 'bg-rosa-suave text-rosa-texto' : 'bg-menta-suave text-menta-texto'}`}>
          Paso 2 de 2 · {organizacion ? 'Veterinaria o refugio' : 'Ciudadano'}
        </span>
        <h1 className="mt-4 font-titulo text-5xl font-black tracking-tight">{organizacion ? 'Registra tu organización' : 'Crea tu cuenta'}</h1>
        <p className="mt-2 text-lg text-secundario">
          {organizacion
            ? 'Revisaremos los datos antes de habilitar el panel.'
            : 'Usa esta misma cuenta en la app móvil y en la web.'}
        </p>
      </div>

      <Toast mensaje={errorGeneral} tipo="error" onCerrar={() => setErrorGeneral(null)} />

      {organizacion ? (
        <div className="mt-8 w-full animate-aparecer [animation-delay:100ms]">
          <PasosFormulario
            pasos={['Cuenta responsable', 'Organización']}
            actual={pasoFormulario}
            onCambiar={(paso) => {
              setErrorGeneral(null);
              setPasoFormulario(paso);
            }}
          />
          <section className="clay p-6 sm:p-8 lg:p-10">
            {pasoFormulario === 0 ? (
            <div className="animate-aparecer">
              <h2 className="font-titulo text-2xl font-extrabold">Crea la cuenta responsable</h2>
              <p className="mb-6 mt-1 text-sm text-secundario">Estos datos se usarán para entrar y administrar la organización.</p>
              {datosPersonales}
            </div>
            ) : (
            <div className="animate-aparecer">
              <div className="mb-6">
                <h2 className="font-titulo text-2xl font-extrabold">Datos de la organización</h2>
                <p className="mt-1 text-sm text-secundario">La administración revisará esta información antes de habilitar el panel.</p>
              </div>
              <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
                <div className="space-y-5">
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
                            valores.tipo === t.valor ? 'border-naranja bg-naranja-suave text-naranja-oscuro' : 'border-borde bg-superficie text-secundario hover:border-naranja/60'
                          }`}
                        >
                          {t.texto}
                        </button>
                      ))}
                    </div>
                    {errores.tipo && <p className="mt-2 text-sm text-error">{errores.tipo}</p>}
                  </fieldset>
                  <Campo etiqueta={valores.tipo === 'veterinaria' ? 'Nombre de la clínica' : valores.tipo === 'refugio' ? 'Nombre del refugio' : 'Nombre de la organización'} value={valores.orgNombre} onChange={poner('orgNombre')} error={errores.orgNombre} sacudir={intento} maxLength={150} placeholder={valores.tipo === 'veterinaria' ? 'Ej.: Clínica Veterinaria Patitas' : valores.tipo === 'refugio' ? 'Ej.: Refugio Huellitas' : 'Selecciona el tipo y escribe el nombre'} />
                  <Campo etiqueta="Teléfono de la organización" inputMode="numeric" value={valores.orgTelefono} onChange={poner('orgTelefono')} error={errores.orgTelefono} sacudir={intento} autoComplete="tel-national" maxLength={8} placeholder="Fijo o celular de 8 dígitos" />
                  <p className="rounded-2xl bg-amarillo-suave px-4 py-3 text-sm leading-relaxed text-amarillo-texto">
                    Mientras esté en revisión puedes iniciar sesión y consultar el estado de la solicitud.
                  </p>
                </div>
                <div className="space-y-5 border-borde lg:border-l lg:pl-10">
                  <SelectorUbicacion
                    valor={valores.orgUbicacion}
                    error={errores.orgUbicacion}
                    onChange={(ubicacion) => {
                      setValores((v) => ({ ...v, orgUbicacion: ubicacion }));
                      if (errores.orgUbicacion) setErrores((e) => ({ ...e, orgUbicacion: null }));
                    }}
                  />
                  <Campo
                    etiqueta="Referencia adicional (opcional)"
                    value={valores.orgReferencia}
                    onChange={poner('orgReferencia')}
                    error={errores.orgReferencia}
                    sacudir={intento}
                    maxLength={500}
                    placeholder="Ej.: frente al parque, segundo piso, local 3"
                  />
                </div>
              </div>
            </div>
            )}
          </section>
        </div>
      ) : (
        <section className="clay mt-8 w-full animate-aparecer p-6 sm:p-7 [animation-delay:100ms]">{datosPersonales}</section>
      )}

      <div className="mt-8 flex w-full animate-aparecer flex-col gap-5 sm:flex-row sm:items-center [animation-delay:240ms]">
        <div className={`w-full ${organizacion ? 'sm:flex-1' : 'sm:max-w-lg'}`}>
          {organizacion && pasoFormulario === 0 ? (
            <NavegacionPasos siguiente={continuarOrganizacion} />
          ) : (
            <div className="flex gap-3">
              {organizacion && (
                <button type="button" disabled={enviando} onClick={() => { setErrorGeneral(null); setPasoFormulario(0); }} className="h-14 rounded-2xl border-[3px] border-borde bg-superficie px-5 font-extrabold text-secundario transition hover:border-naranja/60 hover:text-naranja-oscuro">
                  Anterior
                </button>
              )}
              <Boton type="submit" cargando={enviando} textoCargando="Creando tu cuenta…" className={organizacion ? 'flex-1' : ''}>
                {organizacion ? 'Enviar solicitud' : 'Crear cuenta'}
              </Boton>
            </div>
          )}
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
    <EntradaLayout ancho={!tipo ? 'max-w-7xl' : 'max-w-6xl'} volver={tipo ? '/registro' : '/login'} textoVolver={tipo ? 'Cambiar tipo de cuenta' : 'Volver a iniciar sesión'}>
      {tipo ? <Formulario key={tipo} organizacion={tipo === 'organizacion'} /> : <Elegir />}
    </EntradaLayout>
  );
}

