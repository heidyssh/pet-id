import { useCallback, useEffect, useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import Toast from '../components/Toast.jsx';
import FormularioPublicar from '../components/FormularioPublicar.jsx';
import { Huella, IconoAlerta, IconoCheck, IconoCorreo } from '../components/Iconos.jsx';
import { api } from '../lib/api.js';
import { usePanelEnVivo } from '../lib/realtime.js';
import { edad, fechaCorta, textoSexo, urlImagen } from '../lib/formato.js';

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
      className="clay group animate-aparecer overflow-hidden text-left transition-[border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-1 hover:border-naranja/40 hover:shadow-clay-sm active:translate-y-0"
      style={{ animationDelay: `${120 + orden * 70}ms` }}
    >
      <div className={`relative grid h-48 place-items-center overflow-hidden ${FONDOS[Number(p.id_mascota) % FONDOS.length]}`}>
        {foto && !fallo ? (
          <img src={foto} alt="" onError={() => setFallo(true)} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <Huella className="size-14 opacity-60" />
        )}
        {p.pendientes > 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-rosa px-3 py-1 text-xs font-extrabold text-white">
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

function Dato({ etiqueta, valor }) {
  return (
    <div className="rounded-2xl border border-borde bg-crema/60 px-4 py-3">
      <dt className="text-sm font-semibold text-secundario">{etiqueta}</dt>
      <dd className={`mt-0.5 text-base font-bold ${valor ? 'text-tinta' : 'font-semibold text-tenue'}`}>{valor || 'Sin dato'}</dd>
    </div>
  );
}

// Todo lo que se registró del animal. El personal del refugio puede corregirlo
// mientras la publicación siga disponible; la administración solo consulta.
function DetallePublicacion({ p, solicitudes, puedeGestionar, trabajando, onEditar, onRetirar, onVerPerfil }) {
  const [fallo, setFallo] = useState(false);
  const foto = urlImagen(p.foto_url);
  const estado = estadoPublicacion(p);
  const nacimiento = p.fecha_nacimiento
    ? `${fechaCorta(p.fecha_nacimiento)}${edad(p.fecha_nacimiento) ? ` (${edad(p.fecha_nacimiento)})` : ''}`
    : null;
  const salud = [p.vacunada && 'Vacunado', p.desparasitada && 'Desparasitado'].filter(Boolean);
  const editable = puedeGestionar && p.estado === 'disponible';

  return (
    <div className="space-y-7">
      <div className="grid gap-6 sm:grid-cols-[220px_minmax(0,1fr)]">
        <div className={`grid aspect-square place-items-center overflow-hidden rounded-3xl ${FONDOS[Number(p.id_mascota) % FONDOS.length]}`}>
          {foto && !fallo ? (
            <img src={foto} alt={`Foto de ${p.nombre}`} onError={() => setFallo(true)} className="size-full object-cover" />
          ) : (
            <Huella className="size-16 opacity-60" />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-bold ${estado.clase}`}>{estado.texto}</span>
            {salud.map((texto) => (
              <span key={texto} className="rounded-full bg-menta-suave px-3 py-1 text-sm font-bold text-menta-texto">{texto}</span>
            ))}
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-secundario">Sobre {p.nombre}</h3>
            <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-tinta">{p.descripcion}</p>
          </div>
        </div>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Dato etiqueta="Especie" valor={p.especie} />
        <Dato etiqueta="Raza" valor={p.raza ?? (p.especie ? 'Sin raza definida' : null)} />
        <Dato etiqueta="Sexo" valor={textoSexo(p.sexo)} />
        <Dato etiqueta="Tamaño" valor={TAMANO[p.tamano]} />
        <Dato etiqueta="Color principal" valor={p.color_principal} />
        <Dato etiqueta="Nacimiento" valor={nacimiento} />
        <div className="rounded-2xl border border-borde bg-crema/60 px-4 py-3 sm:col-span-2 lg:col-span-3">
          <dt className="text-sm font-semibold text-secundario">Señas particulares</dt>
          <dd className={`mt-0.5 whitespace-pre-line text-base ${p.senas_particulares ? 'font-bold text-tinta' : 'font-semibold text-tenue'}`}>
            {p.senas_particulares || 'Sin señas registradas'}
          </dd>
        </div>
      </dl>

      <div>
        <h3 className="text-base font-extrabold">Solicitudes pendientes</h3>
        {solicitudes.length === 0 ? (
          <p className="mt-1 text-secundario">Ninguna por ahora.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {solicitudes.map((s) => (
              <li key={s.id_solicitud} className="flex items-center justify-between gap-3 rounded-2xl bg-crema px-4 py-3">
                <span className="font-bold">{s.nombre} {s.apellido}</span>
                <button type="button" onClick={() => onVerPerfil(s)} className="enlace text-sm font-bold">Ver perfil</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editable && (
        <div className="grid gap-3 border-t-[3px] border-borde pt-6 sm:grid-cols-2">
          <button
            type="button"
            disabled={trabajando}
            onClick={onRetirar}
            className="h-14 rounded-2xl border-[3px] border-rosa/50 bg-superficie text-base font-extrabold text-rosa-texto transition hover:bg-rosa-suave disabled:opacity-60"
          >
            {trabajando ? 'Retirando…' : 'Retirar publicación'}
          </button>
          <button type="button" onClick={onEditar} className="boton-principal h-14 text-base font-extrabold">
            Editar información
          </button>
        </div>
      )}
    </div>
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
            className="h-12 rounded-xl bg-menta font-extrabold text-tinta transition hover:brightness-95 disabled:opacity-60"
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

  const mostrarAviso = useCallback((nuevoAviso) => {
    setAviso({ id: `${Date.now()}-${Math.random()}`, ...nuevoAviso });
  }, []);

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
      mostrarAviso({
        texto: estado === 'aprobada' ? `¡${s.mascota} tiene nuevo hogar con ${s.nombre}!` : `Solicitud de ${s.nombre} rechazada`,
      });
      cargar();
    } catch (e) {
      mostrarAviso({ tipo: 'error', texto: e.message });
    } finally {
      setTrabajando(false);
    }
  }

  async function cerrar(p) {
    setTrabajando(true);
    try {
      await api(`/adopciones/publicaciones/${p.id_publicacion}/cerrar`, { metodo: 'PATCH', cuerpo: { estado: 'cancelada' } });
      setModal(null);
      mostrarAviso({ texto: `Se retiró la publicación de ${p.nombre}` });
      cargar();
    } catch (e) {
      mostrarAviso({ tipo: 'error', texto: e.message });
    } finally {
      setTrabajando(false);
    }
  }

  const cerrarModal = useCallback(() => setModal(null), []);
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const solicitudesDe = (p) => solicitudes.filter((s) => String(s.id_publicacion) === String(p.id_publicacion));

  return (
    <section className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="animate-aparecer">
          <h1 className="font-titulo text-4xl font-black tracking-tight md:text-5xl">Animales y adopciones</h1>
          <p className="mt-2 text-base text-secundario md:text-lg">Publica animales rescatados y revisa las familias interesadas.</p>
        </div>
        {puedeGestionar && (
          <button type="button" onClick={() => setModal({ tipo: 'publicar' })} className="boton-principal flex h-12 animate-aparecer items-center gap-2 px-5 font-extrabold [animation-delay:80ms]">
            <span className="grid size-6 place-items-center rounded-full bg-white/15 text-lg leading-none">+</span>
            Publicar mascota
          </button>
        )}
      </header>

      {datos && !puedeGestionar && (
        <p className="mt-6 animate-aparecer rounded-2xl border-[3px] border-dashed border-borde bg-superficie px-5 py-4 text-secundario">
          Estás en modo consulta. Solo el personal de un refugio verificado puede publicar animales y revisar solicitudes.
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
        <div className="mt-8 animate-aparecer overflow-hidden rounded-[24px] border border-borde bg-superficie shadow-clay [animation-delay:100ms]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-borde px-5 py-5 md:px-7">
            <div>
              <h2 className="font-titulo text-xl font-extrabold">Mascotas publicadas</h2>
              <p className="mt-0.5 text-sm text-secundario">
                {datos ? `${publicaciones.length} ${publicaciones.length === 1 ? 'resultado' : 'resultados'} en esta vista` : 'Cargando publicaciones…'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Filtrar publicaciones">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filtro === f.id}
                  onClick={() => setFiltro(f.id)}
                  className={`rounded-full border px-4 py-2 text-sm font-bold transition-all ${
                    filtro === f.id ? 'border-naranja bg-naranja-suave text-naranja-oscuro' : 'border-borde bg-crema text-secundario hover:border-naranja/50 hover:text-tinta'
                  }`}
                >
                  {f.texto}
                </button>
              ))}
            </div>
          </div>

          <div className="grid min-h-[360px] xl:grid-cols-[minmax(0,1fr)_330px]">
            <div className="p-5 md:p-7">
              {!datos ? (
                <div className="grid gap-6 md:grid-cols-2">
                  {[0, 1].map((i) => <div key={i} className="h-80 animate-pulse rounded-[20px] bg-borde/50" />)}
                </div>
              ) : publicaciones.length === 0 ? (
                <div className="flex min-h-[305px] items-center justify-center rounded-[20px] border border-dashed border-borde bg-crema/60 px-8 py-10 text-center">
                  <div className="max-w-md">
                    <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-naranja-suave text-naranja">
                      <Huella className="size-8" />
                    </div>
                    <p className="mt-5 font-titulo text-2xl font-extrabold">
                      {filtro === 'activas' ? 'Aún no hay mascotas disponibles' : 'No hay publicaciones en esta categoría'}
                    </p>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-secundario">
                      {puedeGestionar && filtro === 'activas'
                        ? 'Crea la primera publicación y aparecerá automáticamente en la sección de adopciones de la app.'
                        : 'Las nuevas publicaciones aparecerán aquí cuando un refugio las registre.'}
                    </p>
                    {puedeGestionar && filtro === 'activas' && (
                      <button
                        type="button"
                        onClick={() => setModal({ tipo: 'publicar' })}
                        className="boton-principal mt-6 h-11 px-5 font-extrabold"
                      >
                        Publicar primera mascota
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  {publicaciones.map((p, i) => (
                    <Tarjeta key={p.id_publicacion} p={p} orden={i} onAbrir={(pub) => setModal({ tipo: 'publicacion', p: pub })} />
                  ))}
                </div>
              )}
            </div>

            <aside className="border-t border-borde bg-crema/55 p-5 md:p-7 xl:border-l xl:border-t-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-titulo text-xl font-extrabold">Solicitudes</h2>
                  <p className="mt-0.5 text-sm text-secundario">Pendientes de revisión</p>
                </div>
                <span className={`grid min-w-9 place-items-center rounded-full px-2.5 py-1 text-sm font-extrabold ${solicitudes.length > 0 ? 'bg-rosa text-white' : 'bg-gris-suave text-secundario'}`}>
                  {solicitudes.length}
                </span>
              </div>
              {!datos ? (
                <div className="mt-5 space-y-3">{[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-borde/50" />)}</div>
              ) : solicitudes.length === 0 ? (
                <div className="flex min-h-[270px] flex-col items-center justify-center text-center">
                  <div className="grid size-12 place-items-center rounded-2xl bg-superficie text-naranja/70 shadow-clay-sm">
                    <IconoCorreo className="size-6" />
                  </div>
                  <p className="mt-4 font-bold">Todo al día</p>
                  <p className="mt-1 max-w-[240px] text-sm leading-relaxed text-secundario">
                    Las solicitudes enviadas desde la app aparecerán en este espacio.
                  </p>
                </div>
              ) : (
                <ul className="mt-5 space-y-3">
                  {solicitudes.map((s, i) => (
                    <li
                      key={s.id_solicitud}
                      className="animate-aparecer rounded-[18px] border border-borde bg-superficie p-4 transition-transform hover:-translate-y-0.5"
                      style={{ animationDelay: `${200 + i * 60}ms` }}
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
                            className="h-10 rounded-xl bg-menta font-extrabold text-tinta transition hover:brightness-95 disabled:opacity-60"
                          >
                            Aprobar
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => setModal({ tipo: 'perfil', s })}
                          className="h-10 rounded-xl border border-borde bg-superficie font-extrabold transition hover:border-naranja"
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
        </div>
      )}

      <Modal
        abierto={Boolean(modal)}
        onCerrar={cerrarModal}
        ancho={
          modal?.tipo === 'publicar' || modal?.tipo === 'editar'
            ? 'max-w-4xl'
            : modal?.tipo === 'publicacion'
              ? 'max-w-3xl'
              : 'max-w-xl'
        }
        titulo={
          modal?.tipo === 'publicar'
            ? 'Publicar animal en adopción'
            : modal?.tipo === 'editar'
              ? `Editar a ${modal.p.nombre}`
              : modal?.tipo === 'perfil'
              ? 'Perfil del solicitante'
              : modal?.p?.nombre ?? ''
        }
        descripcion={
          modal?.tipo === 'publicar'
            ? 'Se crea su ficha y queda visible para los ciudadanos en la app.'
            : modal?.tipo === 'editar'
              ? 'Los cambios se verán de inmediato en la app.'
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
              mostrarAviso({ texto });
              setFiltro('activas');
              cargar();
            }}
          />
        )}
        {modal?.tipo === 'perfil' && <Perfil s={modal.s} puedeGestionar={puedeGestionar} onRevisar={revisar} trabajando={trabajando} />}
        {modal?.tipo === 'editar' && (
          <FormularioPublicar
            key={modal.p.id_publicacion}
            organizaciones={datos?.organizaciones ?? []}
            publicacion={modal.p}
            onPublicado={(texto) => {
              setModal(null);
              if (texto) mostrarAviso({ texto });
              cargar();
            }}
          />
        )}
        {modal?.tipo === 'publicacion' && (
          <DetallePublicacion
            p={modal.p}
            solicitudes={solicitudesDe(modal.p)}
            puedeGestionar={puedeGestionar}
            trabajando={trabajando}
            onEditar={() => setModal({ tipo: 'editar', p: modal.p })}
            onRetirar={() => cerrar(modal.p)}
            onVerPerfil={(s) => setModal({ tipo: 'perfil', s })}
          />
        )}
      </Modal>

      <Toast key={aviso?.id ?? 'sin-aviso'} mensaje={aviso?.texto} tipo={aviso?.tipo ?? 'exito'} onCerrar={cerrarAviso} />
    </section>
  );
}
