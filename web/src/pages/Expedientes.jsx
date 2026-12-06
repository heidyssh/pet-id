import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import Toast from '../components/Toast.jsx';
import FormularioRegistro from '../components/FormularioRegistro.jsx';
import FormularioFicha from '../components/FormularioFicha.jsx';
import { Huella, IconoAlerta, IconoCheck, IconoCorreo, IconoFlecha } from '../components/Iconos.jsx';
import { api } from '../lib/api.js';
import { usePanelEnVivo } from '../lib/realtime.js';
import { edad, ESTADO_MASCOTA, fechaCorta, hoyIso, textoSexo, urlImagen } from '../lib/formato.js';

const PESTANAS = [
  { id: 'vacunas', texto: 'Vacunas', tipos: ['vacuna'], columna: 'Vacuna', tipoNuevo: 'vacuna' },
  { id: 'desparasitacion', texto: 'Desparasitación', tipos: ['desparasitacion'], columna: 'Producto', tipoNuevo: 'desparasitacion' },
  { id: 'consultas', texto: 'Consultas', tipos: ['consulta', 'tratamiento'], columna: 'Detalle', tipoNuevo: 'consulta' },
];

const COLORES_AVATAR = [
  'bg-naranja-suave text-naranja-oscuro',
  'bg-lila-suave text-lila-texto',
  'bg-menta-suave text-menta-texto',
  'bg-amarillo-suave text-amarillo-texto',
  'bg-rosa-suave text-rosa-texto',
];

function FormularioVinculo({ organizaciones, vinculos, onGuardado, onCancelarVinculo }) {
  const [codigo, setCodigo] = useState('');
  const [idOrganizacion, setIdOrganizacion] = useState(String(organizaciones[0]?.id_organizacion ?? ''));
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const pendientes = vinculos.filter((vinculo) => vinculo.estado === 'pendiente');

  async function enviar(e) {
    e.preventDefault();
    setCargando(true);
    setError(null);
    try {
      const { message } = await api(`/panel/organizaciones/${idOrganizacion}/pacientes/vinculos`, {
        metodo: 'POST',
        cuerpo: { codigo },
      });
      onGuardado(message);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={enviar} className="space-y-4">
        {organizaciones.length > 1 && (
          <label className="block">
            <span className="mb-2 block text-sm font-bold">Veterinaria</span>
            <select className="campo h-14 w-full px-4" value={idOrganizacion} onChange={(e) => setIdOrganizacion(e.target.value)}>
              {organizaciones.map((organizacion) => (
                <option key={organizacion.id_organizacion} value={organizacion.id_organizacion}>{organizacion.nombre}</option>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Código de la mascota</span>
          <input
            autoFocus
            required
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            placeholder="CLIN-4F8A2C9D1E7B6A30"
            className="campo h-14 w-full px-4 font-bold uppercase tracking-wider"
          />
          <span className="mt-2 block text-sm text-secundario">Es un código privado distinto del identificador PET. El propietario lo encuentra en la ficha de su mascota.</span>
        </label>
        {error && <p className="rounded-xl bg-rosa-suave px-4 py-3 text-sm font-bold text-rosa-texto">{error}</p>}
        <button type="submit" disabled={cargando || !codigo.trim()} className="boton-principal flex h-14 w-full items-center justify-center gap-2 font-extrabold disabled:opacity-50">
          {cargando ? 'Enviando solicitud…' : 'Solicitar autorización'}
          {!cargando && <IconoFlecha className="size-5" />}
        </button>
      </form>

      {pendientes.length > 0 && (
        <div className="border-t-[3px] border-borde pt-5">
          <h3 className="font-titulo text-lg font-extrabold">Esperando autorización</h3>
          <ul className="mt-3 space-y-2">
            {pendientes.map((vinculo) => (
              <li key={vinculo.id_vinculo} className="flex items-center justify-between gap-3 rounded-2xl bg-crema px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-bold">{vinculo.mascota}</p>
                  <p className="truncate text-sm text-secundario">{vinculo.organizacion} · {vinculo.dueno_nombre} {vinculo.dueno_apellido}</p>
                </div>
                <button type="button" onClick={() => onCancelarVinculo(vinculo)} className="shrink-0 text-sm font-bold text-rosa-texto hover:underline">Cancelar</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Avatar({ mascota, tamano = 'size-14', texto = 'text-xl' }) {
  const [fallo, setFallo] = useState(false);
  const foto = urlImagen(mascota.foto_url);
  if (foto && !fallo) {
    return <img src={foto} alt="" onError={() => setFallo(true)} className={`${tamano} shrink-0 rounded-2xl object-cover`} />;
  }
  const color = COLORES_AVATAR[Number(mascota.id_mascota) % COLORES_AVATAR.length];
  return (
    <span className={`grid ${tamano} shrink-0 place-items-center rounded-2xl font-titulo font-black ${texto} ${color}`}>
      {mascota.nombre?.[0]?.toUpperCase() ?? '?'}
    </span>
  );
}

function estadoProxima(fecha) {
  if (!fecha) return null;
  const hoy = hoyIso();
  if (fecha < hoy) return { texto: 'Vencida', clase: 'bg-rosa-suave text-rosa-texto' };
  const dias = (new Date(fecha) - new Date(hoy)) / 86400000;
  if (dias <= 30) return { texto: 'Próxima', clase: 'bg-amarillo-suave text-amarillo-texto' };
  return null;
}

function Lista({ resultados, cargando, seleccionada, onSeleccionar, busqueda }) {
  if (cargando && !resultados) {
    return (
      <div className="space-y-3 p-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4 p-3">
            <div className="size-14 animate-pulse rounded-2xl bg-borde/60" />
            <div className="flex-1 space-y-2">
              <div className="h-5 w-28 animate-pulse rounded-lg bg-borde/60" />
              <div className="h-4 w-40 animate-pulse rounded-lg bg-borde/60" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (!resultados?.length) {
    return (
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <div className="grid size-16 place-items-center rounded-2xl bg-naranja-suave text-naranja">
          <Huella className="size-8" />
        </div>
        <p className="mt-4 font-titulo text-lg font-extrabold">
          {busqueda ? 'Sin coincidencias' : 'Aún no hay pacientes vinculados'}
        </p>
        <p className="mt-1 max-w-xs text-sm text-secundario">
          {busqueda
            ? `No encontramos pacientes autorizados con «${busqueda}».`
            : 'Solicita acceso con el código privado de la mascota. Aparecerá aquí cuando su propietario lo autorice desde la app.'}
        </p>
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {resultados.map((m, i) => {
        const activa = String(m.id_mascota) === String(seleccionada);
        return (
          <li key={m.id_mascota} className="animate-aparecer" style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>
            <button
              type="button"
              onClick={() => onSeleccionar(m.id_mascota)}
              aria-current={activa}
              className={`group flex w-full items-center gap-4 rounded-[20px] border-[3px] p-3 text-left transition-all duration-200 ${
                activa ? 'border-borde bg-naranja-suave shadow-clay-sm' : 'border-transparent hover:translate-x-1 hover:bg-crema'
              }`}
            >
              <span>
                <Avatar mascota={m} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-titulo text-lg font-extrabold">{m.nombre}</span>
                <span className="block truncate text-sm text-secundario">
                  {m.codigo} · {[m.especie, m.raza].filter(Boolean).join(' ')}
                </span>
              </span>
              {m.registros > 0 && (
                <span className="rounded-full bg-superficie px-2 py-0.5 text-xs font-bold text-secundario" title="Registros clínicos">
                  {m.registros}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Ficha({ expediente, organizaciones, onRegistrar, onEditar, puedeEditarFicha, onEditarFicha }) {
  const [pestana, setPestana] = useState('vacunas');
  const actual = PESTANAS.find((p) => p.id === pestana);
  const registros = expediente.registros.filter((r) => actual.tipos.includes(r.tipo_registro));
  const misOrgs = new Set(organizaciones.map((o) => String(o.id_organizacion)));
  const estado = ESTADO_MASCOTA[expediente.estado];
  const datos = [
    expediente.codigo,
    expediente.especie,
    expediente.raza,
    textoSexo(expediente.sexo),
    edad(expediente.fecha_nacimiento),
    expediente.color_principal,
  ].filter(Boolean);
  const puedeCertificar = organizaciones.length > 0;

  return (
    <div key={expediente.id_mascota} className="animate-aparecer">
      <div className="flex flex-wrap items-start gap-5">
        <Avatar mascota={expediente} tamano="size-28" texto="text-4xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-titulo text-4xl font-black tracking-tight">{expediente.nombre}</h2>
            {estado && <span className={`rounded-full px-3 py-1 text-sm font-bold ${estado.clase}`}>{estado.texto}</span>}
          </div>
          <p className="mt-1 text-lg text-secundario">{datos.join(' · ')}</p>
          <p className="mt-1 text-secundario">
            Dueño/a: <span className="font-bold text-tinta">{expediente.dueno_nombre} {expediente.dueno_apellido}</span>
            {expediente.dueno_telefono && (
              <>
                {' · '}
                <a href={`tel:${expediente.dueno_telefono}`} className="enlace">{expediente.dueno_telefono}</a>
              </>
            )}
            {expediente.dueno_dni && ` · DNI ${expediente.dueno_dni}`}
          </p>
          {expediente.dueno_correo && (
            <a href={`mailto:${expediente.dueno_correo}`} className="mt-1 inline-flex items-center gap-1.5 text-sm text-secundario hover:text-naranja-oscuro">
              <IconoCorreo className="size-4" /> {expediente.dueno_correo}
            </a>
          )}
        </div>
      </div>

      {expediente.senas_particulares && (
        <p className="mt-4 rounded-2xl border-[3px] border-dashed border-borde bg-crema px-4 py-3 text-sm text-secundario">
          <span className="font-bold text-tinta">Señas particulares:</span> {expediente.senas_particulares}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!puedeEditarFicha}
          title={puedeEditarFicha ? undefined : 'Se requiere autorización activa para esta veterinaria'}
          onClick={onEditarFicha}
          className="h-12 rounded-[18px] border-[3px] border-naranja bg-superficie px-6 text-base font-extrabold text-naranja-oscuro transition-all hover:-translate-y-0.5 hover:bg-naranja-suave active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
        >
          Editar ficha
        </button>
        <button
          type="button"
          disabled={!puedeCertificar}
          onClick={() => onRegistrar(actual.tipoNuevo)}
          className="boton-principal h-12 px-6 text-base font-extrabold"
        >
          + Registrar aplicación
        </button>
        {!puedeCertificar && (
          <p className="max-w-md text-sm text-secundario">
            Solo el personal de una veterinaria verificada puede editar fichas y certificar registros clínicos. Tu cuenta puede consultarlos.
          </p>
        )}
      </div>

      <div className="mt-6 flex gap-2 border-b-[3px] border-borde pb-3" role="tablist">
        {PESTANAS.map((p) => {
          const total = expediente.registros.filter((r) => p.tipos.includes(r.tipo_registro)).length;
          const activa = p.id === pestana;
          return (
            <button
              key={p.id}
              role="tab"
              type="button"
              aria-selected={activa}
              onClick={() => setPestana(p.id)}
              className={`rounded-2xl border-[3px] px-4 py-2 font-titulo text-base font-bold transition-all duration-200 ${
                activa ? 'border-naranja bg-naranja-suave text-naranja-oscuro' : 'border-transparent text-secundario hover:bg-crema hover:text-tinta'
              }`}
            >
              {p.texto}
              {total > 0 && <span className={`ml-2 text-sm ${activa ? 'text-white/70' : 'text-secundario/70'}`}>{total}</span>}
            </button>
          );
        })}
      </div>

      {registros.length === 0 ? (
        <div key={pestana} className="flex animate-aparecer flex-col items-center py-12 text-center">
          <p className="font-titulo text-lg font-extrabold">Sin registros de {actual.texto.toLowerCase()}</p>
          <p className="mt-1 max-w-sm text-sm text-secundario">
            {puedeCertificar
              ? 'Registra la primera aplicación con el botón de arriba; el dueño la verá en su carné digital.'
              : 'Cuando una veterinaria o el dueño registren aplicaciones, aparecerán aquí.'}
          </p>
        </div>
      ) : (
        <div key={pestana} className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="text-sm text-secundario">
                <th className="px-3 py-3 font-semibold">{actual.columna}</th>
                <th className="px-3 py-3 font-semibold">Aplicada</th>
                <th className="px-3 py-3 font-semibold">{pestana === 'consultas' ? 'Próximo control' : 'Próxima dosis'}</th>
                <th className="whitespace-nowrap px-3 py-3 font-semibold">Registrado por</th>
                <th className="px-3 py-3 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y-[3px] divide-borde/60">
              {registros.map((r, i) => {
                const proxima = estadoProxima(r.proxima_fecha);
                const editable = r.id_organizacion && misOrgs.has(String(r.id_organizacion));
                return (
                  <tr key={r.id_historial} className="animate-aparecer transition-colors hover:bg-crema" style={{ animationDelay: `${i * 50}ms` }}>
                    <td className="px-3 py-4">
                      <p className="font-titulo font-extrabold">{r.descripcion}</p>
                      {r.tipo_registro === 'tratamiento' && <p className="text-xs text-secundario">Tratamiento</p>}
                    </td>
                    <td className="px-3 py-4 whitespace-nowrap">{fechaCorta(r.fecha_aplicacion)}</td>
                    <td className="px-3 py-4 whitespace-nowrap">
                      {fechaCorta(r.proxima_fecha)}
                      {proxima && <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${proxima.clase}`}>{proxima.texto}</span>}
                    </td>
                    <td className="px-3 py-4">
                      <p className="whitespace-nowrap">{r.registrado_nombre} {r.registrado_apellido}</p>
                      <p className="max-w-[180px] truncate text-xs text-secundario" title={r.organizacion ?? undefined}>{r.organizacion ?? "Dueño/a de la mascota"}</p>
                    </td>
                    <td className="px-3 py-4">
                      {r.id_organizacion ? (
                        <span className="whitespace-nowrap rounded-full bg-menta-suave px-3 py-1 text-sm font-bold text-menta-texto">Certificada</span>
                      ) : (
                        <span className="rounded-full bg-amarillo-suave px-3 py-1 text-sm font-bold text-amarillo-texto" title="Registrada por el dueño desde la app; ninguna veterinaria la ha certificado">
                          Sin certificar
                        </span>
                      )}
                      {editable && (
                        <button type="button" onClick={() => onEditar(r)} className="enlace mt-2 block text-sm font-bold">
                          Editar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Expedientes() {
  const [parametros, setParametros] = useSearchParams();
  const seleccionada = parametros.get('mascota');
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState(null);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [expediente, setExpediente] = useState(null);
  const [cargandoFicha, setCargandoFicha] = useState(false);
  const [errorFicha, setErrorFicha] = useState(null);
  const [organizaciones, setOrganizaciones] = useState([]);
  const [vinculos, setVinculos] = useState([]);
  const [modal, setModal] = useState(null);
  const [aviso, setAviso] = useState(null);
  const pedidoLista = useRef(0);
  const pedidoFicha = useRef(0);

  useEffect(() => {
    document.title = 'Pacientes · PetID';
    api('/panel/organizaciones/mias')
      .then(({ data }) => setOrganizaciones(data.filter((organizacion) => organizacion.tipo === 'veterinaria')))
      .catch(() => {});
  }, []);

  const cargarVinculos = useCallback(async () => {
    try {
      const { data } = await api('/panel/pacientes/vinculos');
      setVinculos(data);
    } catch {
      setVinculos([]);
    }
  }, []);

  useEffect(() => {
    cargarVinculos();
  }, [cargarVinculos]);

  const buscar = useCallback(async (texto) => {
    const id = ++pedidoLista.current;
    setCargandoLista(true);
    try {
      const { data } = await api(`/panel/mascotas?q=${encodeURIComponent(texto)}`);
      if (id === pedidoLista.current) setResultados(data);
    } catch {
      if (id === pedidoLista.current) setResultados([]);
    } finally {
      if (id === pedidoLista.current) setCargandoLista(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => buscar(busqueda), busqueda ? 300 : 0);
    return () => clearTimeout(t);
  }, [busqueda, buscar]);

  const cargarFicha = useCallback(async (idMascota, silencioso = false) => {
    if (!idMascota) return;
    const id = ++pedidoFicha.current;
    if (!silencioso) setCargandoFicha(true);
    try {
      const { data } = await api(`/panel/mascotas/${idMascota}`);
      if (id === pedidoFicha.current) {
        setExpediente(data);
        setErrorFicha(null);
      }
    } catch (e) {
      if (id === pedidoFicha.current && !silencioso) {
        setExpediente(null);
        setErrorFicha(e.message);
      }
    } finally {
      if (id === pedidoFicha.current) setCargandoFicha(false);
    }
  }, []);

  // Si no hay mascota elegida, se abre la primera de la lista.
  useEffect(() => {
    if (!seleccionada && resultados?.length) {
      setParametros({ mascota: resultados[0].id_mascota }, { replace: true });
    }
  }, [seleccionada, resultados, setParametros]);

  useEffect(() => {
    cargarFicha(seleccionada);
  }, [seleccionada, cargarFicha]);

  usePanelEnVivo(({ recurso }) => {
    if (['mascotas', 'historial'].includes(recurso)) {
      buscar(busqueda);
      cargarFicha(seleccionada, true);
      cargarVinculos();
    }
  });

  const cerrarModal = useCallback(() => setModal(null), []);
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const nombre = useMemo(() => expediente?.nombre ?? '', [expediente]);
  const organizacionesPaciente = useMemo(() => {
    const autorizadas = new Set((expediente?.organizaciones_autorizadas ?? []).map(String));
    return organizaciones.filter((organizacion) => autorizadas.has(String(organizacion.id_organizacion)));
  }, [expediente, organizaciones]);

  return (
    <section className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="animate-aparecer">
          <h1 className="font-titulo text-5xl font-black tracking-tight">Pacientes</h1>
          <p className="mt-2 text-lg text-secundario">Identifica mascotas y consulta su ficha, vacunas, desparasitaciones y consultas.</p>
        </div>
        <div className="flex w-full max-w-2xl flex-col gap-3 sm:flex-row">
        <label className="campo flex min-w-0 flex-1 animate-aparecer items-center gap-3 px-4 [animation-delay:80ms]">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-secundario" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="sr-only">Buscar mascota</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar entre pacientes autorizados"
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-tenue"
          />
          {cargandoLista && resultados && (
            <span className="size-4 shrink-0 rounded-full border-2 border-naranja/30 border-t-naranja animate-girar" aria-hidden="true" />
          )}
        </label>
        {organizaciones.length > 0 && (
          <button type="button" onClick={() => setModal({ vincular: true })} className="boton-principal h-14 shrink-0 px-5 font-extrabold">
            + Vincular paciente
          </button>
        )}
        </div>
      </header>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(250px,320px)_minmax(0,1fr)]">
        <aside className="clay max-h-[calc(100vh-180px)] animate-aparecer overflow-y-auto p-4 [animation-delay:120ms] lg:sticky lg:top-6">
          <Lista
            resultados={resultados}
            cargando={cargandoLista}
            seleccionada={seleccionada}
            busqueda={busqueda.trim()}
            onSeleccionar={(id) => setParametros({ mascota: id })}
          />
        </aside>

        <article className={`clay min-h-[420px] animate-aparecer p-7 transition-opacity [animation-delay:200ms] ${cargandoFicha && expediente ? 'opacity-60' : ''}`}>
          {errorFicha ? (
            <div className="flex flex-col items-center py-16 text-center">
              <div className="grid size-16 place-items-center rounded-full bg-rosa-suave text-rosa-texto">
                <IconoAlerta className="size-8" />
              </div>
              <p className="mt-4 font-titulo text-xl font-extrabold">No pudimos abrir el expediente</p>
              <p className="mt-1 text-secundario">{errorFicha}</p>
            </div>
          ) : expediente ? (
            <Ficha
              expediente={expediente}
              organizaciones={organizacionesPaciente}
              onRegistrar={(tipo) => setModal({ tipo })}
              onEditar={(registro) => setModal({ registro })}
              puedeEditarFicha={organizaciones.length > 0}
              onEditarFicha={() => setModal({ ficha: true })}
            />
          ) : cargandoFicha ? (
            <div className="flex gap-5">
              <div className="size-28 animate-pulse rounded-2xl bg-borde/60" />
              <div className="flex-1 space-y-3 pt-2">
                <div className="h-9 w-48 animate-pulse rounded-xl bg-borde/60" />
                <div className="h-5 w-72 animate-pulse rounded-lg bg-borde/60" />
                <div className="h-5 w-56 animate-pulse rounded-lg bg-borde/60" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center py-16 text-center text-secundario">
              <Huella className="size-12 text-naranja/40 animate-respirar" />
              <p className="mt-4">Elige una mascota de la lista para ver su expediente.</p>
            </div>
          )}
        </article>
      </div>

      <Modal
        abierto={Boolean(modal)}
        onCerrar={cerrarModal}
        ancho={modal?.ficha ? 'max-w-3xl' : 'max-w-xl'}
        titulo={modal?.vincular ? 'Vincular un paciente' : modal?.ficha ? `Editar ficha · ${nombre}` : modal?.registro ? 'Editar registro' : `Registrar aplicación · ${nombre}`}
        descripcion={
          modal?.vincular
            ? 'Envía una solicitud privada. No verás su expediente hasta que el propietario la autorice desde la app.'
            : modal?.ficha
            ? 'Corrige los datos físicos de la mascota; el dueño verá los cambios en la app.'
            : modal?.registro
              ? 'Los cambios quedan certificados por tu organización.'
              : 'Quedará certificada por tu organización y el dueño la verá en su carné digital.'
        }
      >
        {modal?.vincular && (
          <FormularioVinculo
            organizaciones={organizaciones}
            vinculos={vinculos}
            onGuardado={(mensaje) => {
              setAviso(mensaje);
              cargarVinculos();
              setModal({ vincular: true });
            }}
            onCancelarVinculo={async (vinculo) => {
              try {
                await api(`/panel/organizaciones/${vinculo.id_organizacion}/pacientes/vinculos/${vinculo.id_vinculo}`, { metodo: 'DELETE' });
                setAviso('Solicitud cancelada');
                cargarVinculos();
              } catch (e) {
                setAviso(e.message);
              }
            }}
          />
        )}
        {modal?.ficha && expediente && (
          <FormularioFicha
            expediente={expediente}
            onGuardado={(mensaje) => {
              setModal(null);
              if (!mensaje) return;
              setAviso(mensaje);
              cargarFicha(expediente.id_mascota, true);
              buscar(busqueda);
            }}
          />
        )}
        {modal && !modal.ficha && !modal.vincular && expediente && (
          <FormularioRegistro
            idMascota={expediente.id_mascota}
            organizaciones={organizacionesPaciente}
            registro={modal.registro}
            tipoInicial={modal.tipo}
            onGuardado={(mensaje) => {
              setModal(null);
              setAviso(mensaje);
              cargarFicha(expediente.id_mascota, true);
              buscar(busqueda);
            }}
          />
        )}
      </Modal>

      <Toast mensaje={aviso} onCerrar={cerrarAviso} />
    </section>
  );
}
