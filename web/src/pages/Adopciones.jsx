import { useCallback, useEffect, useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import FormularioPublicar from '../components/FormularioPublicar.jsx';
import { Huella, IconoAlerta, IconoCheck, IconoCorreo } from '../components/Iconos.jsx';
import { api } from '../lib/api.js';
import { usePanelEnVivo } from '../lib/realtime.js';
import { edad, urlImagen } from '../lib/formato.js';

const FONDOS = ['bg-naranja-suave text-naranja-oscuro', 'bg-lila-suave text-lila-texto', 'bg-menta-suave text-menta-texto', 'bg-amarillo-suave text-amarillo-texto'];
const TAMANO = { pequeno: 'Pequeño', mediano: 'Mediano', grande: 'Grande' };
const FILTROS = [
  { id: 'activas', texto: 'Disponibles' },
  { id: 'cerradas', texto: 'Cerradas' },
  { id: 'todas', texto: 'Todas' },
];

function estadoPublicacion(p) {
  if (p.estado === 'disponible') {
    return p.pendientes > 0
      ? { texto: 'En proceso', clase: 'bg-amarillo-suave text-amarillo-texto' }
      : { texto: 'Disponible', clase: 'bg-menta-suave text-menta-texto' };
  }
  if (p.adoptada) return { texto: 'Adoptado', clase: 'bg-lila-suave text-lila-texto' };
  return { texto: p.estado === 'cancelada' ? 'Cancelada' : 'Cerrada', clase: 'bg-gris-suave text-secundario' };
}

function hace(fecha) {
  const dias = Math.floor((Date.now() - new Date(fecha).getTime()) / 86400000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 30) return `hace ${dias} días`;
  return new Date(fecha).toLocaleDateString('es-HN', { day: 'numeric', month: 'short' });
}

function Aviso({ aviso, onFin }) {
  useEffect(() => {
    const t = setTimeout(onFin, 3400);
    return () => clearTimeout(t);
  }, [aviso, onFin]);
  const error = aviso.tipo === 'error';
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`fixed bottom-6 right-6 z-50 flex max-w-md animate-aparecer items-center gap-3 rounded-2xl border-[3px] bg-superficie px-5 py-4 font-bold shadow-clay ${
        error ? 'border-rosa/40 text-rosa-texto' : 'border-menta/40 text-menta-texto'
      }`}
    >
      {error ? <IconoAlerta className="size-6 shrink-0" /> : <IconoCheck className="size-6 shrink-0" />}
      {aviso.texto}
    </div>
  );
}

function Tarjeta({ p, orden, onAbrir }) {
  const [fallo, setFallo] = useState(false);
  const foto = urlImagen(p.foto_url);
  const estado = estadoPublicacion(p);
  const sexo = p.sexo === 'hembra' ? (p.especie === 'Perro' ? 'Perra' : p.especie === 'Gato' ? 'Gata' : p.especie) : p.especie;
  const datos = [sexo, edad(p.fecha_nacimiento), TAMANO[p.tamano]].filter(Boolean);
  const salud = [p.vacunada && 'Vacunado', p.desparasitada && 'Desparasitado'].filter(Boolean);

  return (
    <button
      type="button"
      onClick={() => onAbrir(p)}
      className="clay group animate-aparecer overflow-hidden text-left transition-all duration-300 hover:-translate-y-1.5 hover:rotate-[-0.4deg]"
      style={{ animationDelay: `${120 + orden * 70}ms` }}
    >
      <div className={`relative grid h-48 place-items-center overflow-hidden ${FONDOS[Number(p.id_mascota) % FONDOS.length]}`}>
        {foto && !fallo ? (
          <img src={foto} alt="" onError={() => setFallo(true)} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <Huella className="size-14 opacity-70 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110" />
        )}
        {p.pendientes > 0 && (
          <span className="absolute right-3 top-3 animate-respirar rounded-full bg-rosa px-3 py-1 text-xs font-extrabold text-white shadow">
            {p.pendientes} {p.pendientes === 1 ? 'solicitud nueva' : 'solicitudes nuevas'}
          </span>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate font-titulo text-2xl font-black">{p.nombre}</p>
          <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${estado.clase}`}>{estado.texto}</span>
        </div>
        <p className="mt-1 text-secundario">{datos.join(' · ') || p.especie}</p>
        <p className="mt-1 font-bold">
          {p.solicitudes > 0 && p.estado === 'disponible'
            ? `${p.solicitudes} ${p.solicitudes === 1 ? 'solicitud' : 'solicitudes'}`
            : salud.join(' · ') || 'Sin registros de salud aún'}
        </p>
        {p.organizacion && <p className="mt-2 truncate text-xs text-secundario">{p.organizacion}</p>}
      </div>
    </button>
  );
}

function Perfil({ s, puedeGestionar, onRevisar, trabajando }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-naranja-suave font-titulo text-xl font-black text-naranja-oscuro">
          {`${s.nombre?.[0] ?? ''}${s.apellido?.[0] ?? ''}`.toUpperCase()}
        </span>
        <div>
          <p className="font-titulo text-xl font-extrabold">{s.nombre} {s.apellido}</p>
          <p className="text-sm text-secundario">En PetID desde {new Date(s.fecha_registro).toLocaleDateString('es-HN', { month: 'long', year: 'numeric' })}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a href={`mailto:${s.correo}`} className="enlace inline-flex items-center gap-1"><IconoCorreo className="size-4" /> {s.correo}</a>
        {s.telefono && <a href={`tel:${s.telefono}`} className="enlace">{s.telefono}</a>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-crema p-3 text-center">
          <p className="font-titulo text-2xl font-black">{s.mascotas_registradas}</p>
          <p className="text-xs text-secundario">mascotas registradas</p>
        </div>
        <div className="rounded-2xl bg-crema p-3 text-center">
          <p className="font-titulo text-2xl font-black">{s.adopciones_previas}</p>
          <p className="text-xs text-secundario">adopciones aprobadas</p>
        </div>
      </div>
      <div>
        <p className="text-sm font-bold">Su mensaje</p>
        <p className="mt-1 whitespace-pre-line rounded-2xl border-[3px] border-dashed border-borde px-4 py-3 text-secundario">
          {s.mensaje || 'No escribió un mensaje.'}
        </p>
        <p className="mt-1 text-xs text-secundario">Solicitó adoptar a {s.mascota} {hace(s.fecha_solicitud)}.</p>
      </div>
      {puedeGestionar && (
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            disabled={trabajando}
            onClick={() => onRevisar(s, 'rechazada')}
            className="h-12 rounded-2xl border-[3px] border-rosa/50 bg-superficie font-extrabold text-rosa-texto transition hover:bg-rosa-suave disabled:opacity-60"
          >
            Rechazar
          </button>
          <button
            type="button"
            disabled={trabajando}
            onClick={() => onRevisar(s, 'aprobada')}
            className="h-12 rounded-2xl bg-menta font-extrabold text-tinta shadow-[0_4px_0_#05a87e] transition active:translate-y-1 active:shadow-none disabled:opacity-60"
          >
            Aprobar adopción
          </button>
        </div>
      )}
    </div>
  );
}

export default function Adopciones() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState('activas');
  const [modal, setModal] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [trabajando, setTrabajando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api('/panel/adopciones');
      setDatos(data);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    document.title = 'Adopciones · PetID';
    cargar();
  }, [cargar]);

  usePanelEnVivo(({ recurso }) => {
    if (['adopciones', 'mascotas', 'historial'].includes(recurso)) cargar();
  });

  const puedeGestionar = (datos?.organizaciones?.length ?? 0) > 0;
  const publicaciones = useMemo(() => {
    const todas = datos?.publicaciones ?? [];
    if (filtro === 'activas') return todas.filter((p) => p.estado === 'disponible');
    if (filtro === 'cerradas') return todas.filter((p) => p.estado !== 'disponible');
    return todas;
  }, [datos, filtro]);
  const solicitudes = datos?.solicitudes ?? [];

  async function revisar(s, estado) {
    setTrabajando(true);
    try {
      await api(`/adopciones/solicitudes/${s.id_solicitud}/revision`, { metodo: 'PATCH', cuerpo: { estado } });
      setModal(null);
      setAviso({
        texto: estado === 'aprobada' ? `¡${s.mascota} tiene nuevo hogar con ${s.nombre}!` : `Solicitud de ${s.nombre} rechazada`,
      });
      cargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: e.message });
    } finally {
      setTrabajando(false);
    }
  }

  async function cerrar(p) {
    setTrabajando(true);
    try {
      await api(`/adopciones/publicaciones/${p.id_publicacion}/cerrar`, { metodo: 'PATCH', cuerpo: { estado: 'cancelada' } });
      setModal(null);
      setAviso({ texto: `Se retiró la publicación de ${p.nombre}` });
      cargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: e.message });
    } finally {
      setTrabajando(false);
    }
  }

  const cerrarModal = useCallback(() => setModal(null), []);
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const solicitudesDe = (p) => solicitudes.filter((s) => String(s.id_publicacion) === String(p.id_publicacion));

  return (
    <section className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="animate-aparecer">
          <h1 className="font-titulo text-5xl font-black tracking-tight">Portal de adopciones</h1>
          <p className="mt-2 text-lg text-secundario">Animales rescatados listos para un hogar responsable</p>
        </div>
        {puedeGestionar && (
          <button type="button" onClick={() => setModal({ tipo: 'publicar' })} className="boton-principal h-14 animate-aparecer px-7 text-lg font-extrabold [animation-delay:80ms]">
            + Publicar animal
          </button>
        )}
      </header>

      {datos && !puedeGestionar && (
        <p className="mt-6 animate-aparecer rounded-2xl border-[3px] border-dashed border-borde bg-superficie px-5 py-4 text-secundario">
          Estás en modo consulta. Solo el personal de un refugio o veterinaria verificado puede publicar animales y aprobar solicitudes.
        </p>
      )}

      {error && !datos ? (
        <div className="clay mt-8 flex flex-col items-center px-8 py-14 text-center">
          <IconoAlerta className="size-10 text-rosa-texto" />
          <p className="mt-3 font-titulo text-xl font-extrabold">No pudimos cargar las adopciones</p>
          <p className="mt-1 text-secundario">{error}</p>
          <button type="button" onClick={cargar} className="enlace mt-4 font-bold">Reintentar</button>
        </div>
      ) : (
        <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <div className="mb-5 flex flex-wrap gap-2 animate-aparecer [animation-delay:100ms]">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filtro === f.id}
                  onClick={() => setFiltro(f.id)}
                  className={`rounded-full border-[3px] px-4 py-1.5 text-sm font-bold transition-all ${
                    filtro === f.id ? 'border-naranja bg-naranja-suave text-naranja-oscuro' : 'border-borde bg-superficie text-secundario hover:border-naranja/50'
                  }`}
                >
                  {f.texto}
                </button>
              ))}
            </div>

            {!datos ? (
              <div className="grid gap-6 md:grid-cols-2">
                {[0, 1].map((i) => <div key={i} className="h-80 animate-pulse rounded-[20px] bg-borde/50" />)}
              </div>
            ) : publicaciones.length === 0 ? (
              <div className="clay flex animate-aparecer flex-col items-center px-8 py-14 text-center">
                <div className="grid size-20 place-items-center rounded-[26px] bg-naranja-suave text-naranja animate-flotar">
                  <Huella className="size-10" />
                </div>
                <p className="mt-5 font-titulo text-xl font-extrabold">
                  {filtro === 'activas' ? 'No hay animales publicados' : 'Nada por aquí'}
                </p>
                <p className="mt-1 max-w-sm text-secundario">
                  {puedeGestionar && filtro === 'activas'
                    ? 'Publica al primer animal rescatado con el botón «+ Publicar animal». Los ciudadanos lo verán en la app.'
                    : 'Cuando los refugios publiquen animales, aparecerán aquí.'}
                </p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {publicaciones.map((p, i) => (
                  <Tarjeta key={p.id_publicacion} p={p} orden={i} onAbrir={(pub) => setModal({ tipo: 'publicacion', p: pub })} />
                ))}
              </div>
            )}
          </div>

          <aside className="clay animate-aparecer p-6 [animation-delay:250ms] xl:sticky xl:top-6">
            <h2 className="flex items-center gap-2 font-titulo text-2xl font-extrabold">
              Solicitudes nuevas
              {solicitudes.length > 0 && <span className="rounded-full bg-rosa px-2.5 text-sm text-white">{solicitudes.length}</span>}
            </h2>
            {!datos ? (
              <div className="mt-4 space-y-3">{[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-borde/50" />)}</div>
            ) : solicitudes.length === 0 ? (
              <div className="py-10 text-center">
                <Huella className="mx-auto size-10 text-naranja/40 animate-respirar" />
                <p className="mt-3 font-bold">Sin solicitudes pendientes</p>
                <p className="mt-1 text-sm text-secundario">Cuando alguien pida adoptar desde la app, llegará aquí al instante.</p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {solicitudes.map((s, i) => (
                  <li
                    key={s.id_solicitud}
                    className="animate-aparecer rounded-[20px] border-[3px] border-borde bg-crema p-4 transition-transform hover:-translate-y-0.5"
                    style={{ animationDelay: `${300 + i * 60}ms` }}
                  >
                    <p className="font-bold">
                      {s.nombre} {s.apellido} <span className="font-semibold text-secundario">quiere adoptar a</span> {s.mascota}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm text-secundario">{s.mensaje || 'Sin mensaje'} · {hace(s.fecha_solicitud)}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {puedeGestionar ? (
                        <button
                          type="button"
                          disabled={trabajando}
                          onClick={() => revisar(s, 'aprobada')}
                          className="h-11 rounded-2xl bg-menta font-extrabold text-tinta shadow-[0_4px_0_#05a87e] transition active:translate-y-1 active:shadow-none disabled:opacity-60"
                        >
                          Aprobar
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => setModal({ tipo: 'perfil', s })}
                        className="h-11 rounded-2xl border-[3px] border-borde bg-superficie font-extrabold transition hover:border-naranja"
                      >
                        Ver perfil
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      <Modal
        abierto={Boolean(modal)}
        onCerrar={cerrarModal}
        ancho={modal?.tipo === 'publicar' ? 'max-w-2xl' : 'max-w-lg'}
        titulo={
          modal?.tipo === 'publicar'
            ? 'Publicar animal en adopción'
            : modal?.tipo === 'perfil'
              ? 'Perfil del solicitante'
              : modal?.p?.nombre ?? ''
        }
        descripcion={
          modal?.tipo === 'publicar'
            ? 'Se crea su ficha y queda visible para los ciudadanos en la app.'
            : modal?.tipo === 'publicacion'
              ? `Publicado ${hace(modal.p.fecha_publicacion)}${modal.p.organizacion ? ` por ${modal.p.organizacion}` : ''}`
              : undefined
        }
      >
        {modal?.tipo === 'publicar' && (
          <FormularioPublicar
            organizaciones={datos?.organizaciones ?? []}
            onPublicado={(texto) => {
              setModal(null);
              setAviso({ texto });
              setFiltro('activas');
              cargar();
            }}
          />
        )}
        {modal?.tipo === 'perfil' && <Perfil s={modal.s} puedeGestionar={puedeGestionar} onRevisar={revisar} trabajando={trabajando} />}
        {modal?.tipo === 'publicacion' && (
          <div className="space-y-4">
            <p className="whitespace-pre-line text-secundario">{modal.p.descripcion}</p>
            <div>
              <p className="text-sm font-bold">Solicitudes pendientes</p>
              {solicitudesDe(modal.p).length === 0 ? (
                <p className="mt-1 text-sm text-secundario">Ninguna por ahora.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {solicitudesDe(modal.p).map((s) => (
                    <li key={s.id_solicitud} className="flex items-center justify-between gap-3 rounded-2xl bg-crema px-4 py-3">
                      <span className="font-bold">{s.nombre} {s.apellido}</span>
                      <button type="button" onClick={() => setModal({ tipo: 'perfil', s })} className="enlace text-sm font-bold">Ver perfil</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {puedeGestionar && modal.p.estado === 'disponible' && (
              <button
                type="button"
                disabled={trabajando}
                onClick={() => cerrar(modal.p)}
                className="h-12 w-full rounded-2xl border-[3px] border-rosa/50 bg-superficie font-extrabold text-rosa-texto transition hover:bg-rosa-suave disabled:opacity-60"
              >
                {trabajando ? 'Retirando…' : 'Retirar publicación'}
              </button>
            )}
          </div>
        )}
      </Modal>

      {aviso && <Aviso aviso={aviso} onFin={cerrarAviso} />}
    </section>
  );
}
