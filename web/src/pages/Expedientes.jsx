import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import FormularioRegistro from '../components/FormularioRegistro.jsx';
import FormularioFicha from '../components/FormularioFicha.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { Huella, IconoAlerta, IconoCheck, IconoCorreo } from '../components/Iconos.jsx';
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
  'bg-[#ece4ff] text-[#5b3cc4]',
  'bg-menta-suave text-[#0b6b50]',
  'bg-amarillo-suave text-[#7a5200]',
  'bg-rosa-suave text-[#9d1745]',
];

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

function Aviso({ mensaje, onFin }) {
  useEffect(() => {
    const t = setTimeout(onFin, 3200);
    return () => clearTimeout(t);
  }, [onFin]);
  return (
    <div role="status" className="fixed bottom-6 right-6 z-50 flex animate-aparecer items-center gap-3 rounded-2xl border-[3px] border-menta/40 bg-white px-5 py-4 font-bold text-[#0b6b50] shadow-clay">
      <IconoCheck className="size-6" />
      {mensaje}
    </div>
  );
}

function estadoProxima(fecha) {
  if (!fecha) return null;
  const hoy = hoyIso();
  if (fecha < hoy) return { texto: 'Vencida', clase: 'bg-rosa-suave text-[#9d1745]' };
  const dias = (new Date(fecha) - new Date(hoy)) / 86400000;
  if (dias <= 30) return { texto: 'Próxima', clase: 'bg-amarillo-suave text-[#7a5200]' };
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
        <div className="grid size-16 place-items-center rounded-[22px] bg-naranja-suave text-naranja animate-flotar">
          <Huella className="size-8" />
        </div>
        <p className="mt-4 font-titulo text-lg font-extrabold">
          {busqueda ? 'Sin coincidencias' : 'Aún no hay mascotas registradas'}
        </p>
        <p className="mt-1 max-w-xs text-sm text-secundario">
          {busqueda
            ? `No encontramos mascotas ni dueños con «${busqueda}». Prueba con el código PET, el DNI o el teléfono del dueño.`
            : 'Cuando los dueños registren a sus mascotas desde la app, aparecerán aquí.'}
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
              <span className="transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                <Avatar mascota={m} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-titulo text-lg font-extrabold">{m.nombre}</span>
                <span className="block truncate text-sm text-secundario">
                  {m.codigo} · {[m.especie, m.raza].filter(Boolean).join(' ')}
                </span>
              </span>
              {m.registros > 0 && (
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-secundario" title="Registros clínicos">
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
          title={puedeEditarFicha ? undefined : 'Solo administración o personal de una organización verificada'}
          onClick={onEditarFicha}
          className="h-12 rounded-[18px] border-[3px] border-naranja bg-white px-6 text-base font-extrabold text-naranja-oscuro transition-all hover:-translate-y-0.5 hover:bg-naranja-suave active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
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
            Solo el personal de una veterinaria o refugio verificado puede certificar aplicaciones. Tu cuenta puede consultar los expedientes.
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
              className={`rounded-2xl px-4 py-2.5 font-titulo text-base font-bold transition-all duration-200 ${
                activa ? 'bg-tinta text-white shadow-[3px_3px_0_rgb(45_52_54/0.18)]' : 'text-secundario hover:bg-crema hover:text-tinta'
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
                const editable = (r.id_organizacion && misOrgs.has(String(r.id_organizacion))) || (r.certificado_por_admin && misOrgs.has('admin'));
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
                      <p className="max-w-[180px] truncate text-xs text-secundario" title={r.organizacion ?? undefined}>{r.certificado_por_admin ? "Administración PetID" : r.organizacion ?? "Dueño/a de la mascota"}</p>
                    </td>
                    <td className="px-3 py-4">
                      {r.id_organizacion || r.certificado_por_admin ? (
                        <span className="whitespace-nowrap rounded-full bg-menta-suave px-3 py-1 text-sm font-bold text-[#0b6b50]">Certificada</span>
                      ) : (
                        <span className="rounded-full bg-amarillo-suave px-3 py-1 text-sm font-bold text-[#7a5200]" title="Registrada por el dueño desde la app; ninguna veterinaria la ha certificado">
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
  const { usuario } = useAuth();
  const esAdmin = usuario?.roles?.includes('administrador');
  const [parametros, setParametros] = useSearchParams();
  const seleccionada = parametros.get('mascota');
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState(null);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [expediente, setExpediente] = useState(null);
  const [cargandoFicha, setCargandoFicha] = useState(false);
  const [errorFicha, setErrorFicha] = useState(null);
  const [organizaciones, setOrganizaciones] = useState([]);
  const [modal, setModal] = useState(null);
  const [aviso, setAviso] = useState(null);
  const pedidoLista = useRef(0);
  const pedidoFicha = useRef(0);

  useEffect(() => {
    document.title = 'Expedientes clínicos · PetID';
    api('/panel/organizaciones/mias').then(({ data }) => setOrganizaciones(data)).catch(() => {});
  }, []);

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
    }
  });

  // La administración certifica como "Administración PetID" además de sus organizaciones.
  const opcionesCertificar = useMemo(
    () => (esAdmin ? [...organizaciones, { id_organizacion: 'admin', nombre: 'Administración PetID' }] : organizaciones),
    [esAdmin, organizaciones]
  );
  const cerrarModal = useCallback(() => setModal(null), []);
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const nombre = useMemo(() => expediente?.nombre ?? '', [expediente]);

  return (
    <section className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="animate-aparecer font-titulo text-5xl font-black tracking-tight">Expedientes clínicos</h1>
        <label className="campo flex w-full max-w-md animate-aparecer items-center gap-3 px-4 [animation-delay:80ms]">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-secundario" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="sr-only">Buscar mascota</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, código PET o dueño"
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-[#9aa3a6]"
          />
          {cargandoLista && resultados && (
            <span className="size-4 shrink-0 rounded-full border-2 border-naranja/30 border-t-naranja animate-girar" aria-hidden="true" />
          )}
        </label>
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
              <div className="grid size-16 place-items-center rounded-full bg-rosa-suave text-[#9d1745]">
                <IconoAlerta className="size-8" />
              </div>
              <p className="mt-4 font-titulo text-xl font-extrabold">No pudimos abrir el expediente</p>
              <p className="mt-1 text-secundario">{errorFicha}</p>
            </div>
          ) : expediente ? (
            <Ficha
              expediente={expediente}
              organizaciones={opcionesCertificar}
              onRegistrar={(tipo) => setModal({ tipo })}
              onEditar={(registro) => setModal({ registro })}
              puedeEditarFicha={opcionesCertificar.length > 0}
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
        ancho={modal?.ficha ? 'max-w-2xl' : 'max-w-lg'}
        titulo={modal?.ficha ? `Editar ficha · ${nombre}` : modal?.registro ? 'Editar registro' : `Registrar aplicación · ${nombre}`}
        descripcion={
          modal?.ficha
            ? 'Corrige los datos físicos de la mascota; el dueño verá los cambios en la app.'
            : modal?.registro
              ? 'Los cambios quedan certificados con tu cuenta.'
              : 'Quedará certificada y el dueño la verá en su carné digital de la app.'
        }
      >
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
        {modal && !modal.ficha && expediente && (
          <FormularioRegistro
            idMascota={expediente.id_mascota}
            organizaciones={opcionesCertificar}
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

      {aviso && <Aviso mensaje={aviso} onFin={cerrarAviso} />}
    </section>
  );
}
