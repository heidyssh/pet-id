import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../components/Modal.jsx';
import MapaCalor from '../components/MapaCalor.jsx';
import { Huella, IconoAlerta, IconoCheck, IconoCorreo, IconoPin } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { usePanelEnVivo } from '../lib/realtime.js';
import { urlImagen } from '../lib/formato.js';

const ESTADOS = {
  extravios: [
    { valor: '', texto: 'Todos' },
    { valor: 'activo', texto: 'Activos' },
    { valor: 'resuelto', texto: 'Reencontrados' },
    { valor: 'cancelado', texto: 'Cancelados' },
  ],
  avistamientos: [
    { valor: '', texto: 'Todos' },
    { valor: 'registrado', texto: 'Nuevos' },
    { valor: 'revisado', texto: 'Revisados' },
    { valor: 'descartado', texto: 'Descartados' },
  ],
};

const ETIQUETA = {
  activo: { texto: 'Perdido', clase: 'bg-rosa-suave text-rosa-texto', punto: 'bg-rosa' },
  resuelto: { texto: 'Reencontrado', clase: 'bg-menta-suave text-menta-texto', punto: 'bg-menta' },
  cancelado: { texto: 'Cancelado', clase: 'bg-gris-suave text-secundario', punto: 'bg-gris' },
  registrado: { texto: 'Nuevo', clase: 'bg-amarillo-suave text-amarillo-texto', punto: 'bg-amarillo' },
  revisado: { texto: 'Revisado', clase: 'bg-menta-suave text-menta-texto', punto: 'bg-menta' },
  descartado: { texto: 'Descartado', clase: 'bg-gris-suave text-secundario', punto: 'bg-gris' },
};

const PERIODOS = [
  { valor: '7', texto: 'Últimos 7 días' },
  { valor: '30', texto: 'Últimos 30 días' },
  { valor: '90', texto: 'Últimos 90 días' },
  { valor: '365', texto: 'Último año' },
  { valor: 'todo', texto: 'Todo el historial' },
];

const TAMANO = { pequeno: 'Pequeño', mediano: 'Mediano', grande: 'Grande' };
const relativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

function hace(fecha) {
  if (!fecha) return '';
  const s = Math.round((new Date(fecha).getTime() - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return relativo.format(s, 'second');
  if (abs < 3600) return relativo.format(Math.round(s / 60), 'minute');
  if (abs < 86400) return relativo.format(Math.round(s / 3600), 'hour');
  if (abs < 2592000) return relativo.format(Math.round(s / 86400), 'day');
  return new Date(fecha).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const fechaLarga = (f) =>
  f ? new Date(f).toLocaleString('es-HN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '—';

function titulo(r) {
  if (r.tipo === 'extravio') return r.mascota;
  const animal = r.especie ?? 'Animal';
  return r.color_principal ? `${animal} ${r.color_principal.toLowerCase()}` : `${animal} sin identificar`;
}

function Foto({ url, className, icono = 'size-8' }) {
  const [fallo, setFallo] = useState(false);
  const src = urlImagen(url);
  if (src && !fallo) return <img src={src} alt="" onError={() => setFallo(true)} className={`${className} object-cover`} />;
  return (
    <span className={`${className} grid place-items-center bg-naranja-suave text-naranja`}>
      <Huella className={icono} />
    </span>
  );
}

function Aviso({ aviso, onFin }) {
  useEffect(() => {
    const t = setTimeout(onFin, 3200);
    return () => clearTimeout(t);
  }, [aviso, onFin]);
  const error = aviso.tipo === 'error';
  return (
    <div role={error ? 'alert' : 'status'} className={`fixed bottom-6 right-6 z-50 flex max-w-md animate-aparecer items-center gap-3 rounded-2xl border-[3px] bg-superficie px-5 py-4 font-bold shadow-clay ${error ? 'border-rosa/40 text-rosa-texto' : 'border-menta/40 text-menta-texto'}`}>
      {error ? <IconoAlerta className="size-6 shrink-0" /> : <IconoCheck className="size-6 shrink-0" />}
      {aviso.texto}
    </div>
  );
}

function Detalle({ r, esAdmin, onModerar, trabajando }) {
  const etiqueta = ETIQUETA[r.estado];
  const datos =
    r.tipo === 'extravio'
      ? [r.especie, r.raza, r.sexo === 'hembra' ? 'Hembra' : r.sexo === 'macho' ? 'Macho' : null, TAMANO[r.tamano], r.color_principal]
      : [r.especie, TAMANO[r.tamano], r.color_principal];

  return (
    <div className="space-y-5">
      <div className="flex gap-4">
        <Foto url={r.foto_url} className="size-28 shrink-0 rounded-2xl" icono="size-10" />
        <div className="min-w-0">
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${etiqueta?.clase}`}>{etiqueta?.texto}</span>
          <p className="mt-2 text-secundario">{datos.filter(Boolean).join(' · ')}</p>
          {r.senas_particulares && <p className="mt-1 text-sm"><span className="font-bold">Señas:</span> {r.senas_particulares}</p>}
        </div>
      </div>

      {r.descripcion && <p className="rounded-2xl bg-crema px-4 py-3 text-secundario">{r.descripcion}</p>}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-[3px] border-borde p-3">
          <p className="flex items-center gap-1.5 text-sm font-bold"><IconoPin className="size-4 text-naranja-oscuro" /> Lugar</p>
          <p className="mt-1 text-sm text-secundario">{r.referencia_lugar || 'Sin referencia escrita'}</p>
          {r.latitud != null && (
            <a
              href={`https://www.openstreetmap.org/?mlat=${r.latitud}&mlon=${r.longitud}#map=17/${r.latitud}/${r.longitud}`}
              target="_blank"
              rel="noreferrer"
              className="enlace mt-1 inline-block text-sm font-bold"
            >
              Ver en el mapa
            </a>
          )}
          {r.radio_km && <p className="mt-1 text-xs text-secundario">Alerta en un radio de {r.radio_km} km</p>}
        </div>
        <div className="rounded-2xl border-[3px] border-borde p-3 text-sm">
          <p className="font-bold">Fechas</p>
          {r.tipo === 'extravio' ? (
            <ul className="mt-1 space-y-0.5 text-secundario">
              <li>Se perdió: {fechaLarga(r.fecha_perdida)}</li>
              <li>Reportado: {fechaLarga(r.fecha_reporte)}</li>
              {r.fecha_resolucion && <li>{r.estado === 'resuelto' ? 'Reencontrado' : 'Cerrado'}: {fechaLarga(r.fecha_resolucion)}</li>}
            </ul>
          ) : (
            <ul className="mt-1 space-y-0.5 text-secundario">
              <li>Visto: {fechaLarga(r.fecha_avistamiento)}</li>
              <li>Reportado: {fechaLarga(r.fecha_registro)}</li>
              <li>{r.anonimo ? 'Reporte anónimo' : 'Reportado por un usuario registrado'}</li>
            </ul>
          )}
        </div>
      </div>

      <p className="text-sm text-secundario">
        {r.coincidencias
          ? `${r.coincidencias} ${r.coincidencias === 1 ? 'posible coincidencia visual' : 'posibles coincidencias visuales'}${r.confirmadas ? ` · ${r.confirmadas} confirmada${r.confirmadas === 1 ? '' : 's'} por el dueño` : ''}.`
          : 'Sin coincidencias visuales por ahora.'}
      </p>

      {r.tipo === 'extravio' && (
        <div className="rounded-2xl bg-crema px-4 py-3">
          <p className="text-sm font-bold">Contacto del dueño/a</p>
          <p className="mt-1">{r.dueno_nombre} {r.dueno_apellido}</p>
          <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
            {r.dueno_telefono && <a href={`tel:${r.dueno_telefono}`} className="enlace">{r.dueno_telefono}</a>}
            {r.dueno_correo && <a href={`mailto:${r.dueno_correo}`} className="enlace inline-flex items-center gap-1"><IconoCorreo className="size-4" />{r.dueno_correo}</a>}
          </div>
        </div>
      )}

      {r.tipo === 'avistamiento' && esAdmin && (
        <div>
          <p className="mb-2 text-sm font-bold">Moderación</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { valor: 'registrado', texto: 'Nuevo' },
              { valor: 'revisado', texto: 'Revisado' },
              { valor: 'descartado', texto: 'Descartar' },
            ].map((o) => (
              <button
                key={o.valor}
                type="button"
                disabled={trabajando || r.estado === o.valor}
                onClick={() => onModerar(r, o.valor)}
                className={`h-11 rounded-2xl border-[3px] text-sm font-extrabold transition disabled:cursor-default ${
                  r.estado === o.valor
                    ? 'border-naranja bg-naranja-suave text-naranja-oscuro'
                    : o.valor === 'descartado'
                      ? 'border-rosa/50 bg-superficie text-rosa-texto hover:bg-rosa-suave'
                      : 'border-borde bg-superficie hover:border-naranja'
                }`}
              >
                {o.texto}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-secundario">Descarta reportes falsos o repetidos; dejan de mostrarse en el mapa del dashboard.</p>
        </div>
      )}
    </div>
  );
}

export default function Reportes() {
  const { usuario } = useAuth();
  const esAdmin = usuario?.roles?.includes('administrador');
  const [tipo, setTipo] = useState('extravios');
  const [estado, setEstado] = useState('activo');
  const [periodo, setPeriodo] = useState('30');
  const [busqueda, setBusqueda] = useState('');
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [seleccion, setSeleccion] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const pedido = useRef(0);

  const cargar = useCallback(async () => {
    const id = ++pedido.current;
    setCargando(true);
    const params = new URLSearchParams({ tipo, periodo });
    if (estado) params.set('estado', estado);
    if (busqueda.trim()) params.set('q', busqueda.trim());
    try {
      const { data } = await api(`/panel/reportes?${params}`);
      if (id !== pedido.current) return;
      setDatos(data);
      setError(null);
      setSeleccion((s) => (s ? data.items.find((i) => i.tipo === s.tipo && String(i.id) === String(s.id)) ?? s : s));
    } catch (e) {
      if (id === pedido.current) setError(e.message);
    } finally {
      if (id === pedido.current) setCargando(false);
    }
  }, [tipo, estado, periodo, busqueda]);

  useEffect(() => {
    document.title = 'Reportes de extravío · PetID';
  }, []);

  useEffect(() => {
    const t = setTimeout(cargar, busqueda ? 300 : 0);
    return () => clearTimeout(t);
  }, [cargar, busqueda]);

  const enVivo = usePanelEnVivo(({ recurso }) => {
    if (['extravios', 'avistamientos', 'mascotas', 'administracion'].includes(recurso)) cargar();
  });

  function cambiarTipo(nuevo) {
    setTipo(nuevo);
    setEstado(nuevo === 'extravios' ? 'activo' : 'registrado');
  }

  async function moderar(r, nuevoEstado) {
    setTrabajando(true);
    try {
      await api(`/admin/avistamientos/${r.id}/estado`, { metodo: 'PATCH', cuerpo: { estado: nuevoEstado } });
      setAviso({ texto: `Avistamiento marcado como ${ETIQUETA[nuevoEstado].texto.toLowerCase()}` });
      setSeleccion(null);
      cargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: e.message });
    } finally {
      setTrabajando(false);
    }
  }

  const res = datos?.resumen;
  const items = datos?.items ?? [];
  const puntos = items.filter((i) => i.latitud != null && i.longitud != null);
  const cerrarSeleccion = useCallback(() => setSeleccion(null), []);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  const tarjetas = res
    ? [
        { texto: 'Perdidos ahora', valor: res.extravios_activos, clase: 'text-rosa-fuerte' },
        { texto: 'Reencontrados', valor: res.extravios_resueltos, clase: 'text-menta-texto' },
        { texto: 'Avistamientos nuevos', valor: res.avistamientos_nuevos, clase: 'text-amarillo-texto' },
        { texto: 'Avistamientos revisados', valor: res.avistamientos_revisados, clase: '' },
      ]
    : [];

  return (
    <section className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="animate-aparecer">
          <h1 className="font-titulo text-5xl font-black tracking-tight">Reportes de extravío</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-lg text-secundario">
            Extravíos y avistamientos en La Ceiba
            <span aria-hidden="true">·</span>
            <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${enVivo ? 'text-menta-texto' : ''}`}>
              <span className="relative flex size-2.5">
                {enVivo && <span className="absolute inline-flex size-full animate-ping rounded-full bg-menta opacity-75" />}
                <span className={`relative inline-flex size-2.5 rounded-full ${enVivo ? 'bg-menta' : 'bg-gris'}`} />
              </span>
              {enVivo ? 'En vivo' : 'Sin conexión en vivo'}
            </span>
          </p>
        </div>
        <div className="campo relative animate-aparecer [animation-delay:80ms]">
          <label htmlFor="periodo-reportes" className="sr-only">Periodo</label>
          <select id="periodo-reportes" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="h-14 cursor-pointer appearance-none bg-transparent pl-5 pr-12 font-titulo text-lg font-bold outline-none">
            {PERIODOS.map((p) => <option key={p.valor} value={p.valor}>{p.texto}</option>)}
          </select>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {res
          ? tarjetas.map((t, i) => (
              <article key={t.texto} className="clay animate-aparecer p-5 transition-transform hover:-translate-y-1" style={{ animationDelay: `${100 + i * 60}ms` }}>
                <p className="text-secundario">{t.texto}</p>
                <p className={`mt-1 font-titulo text-4xl font-black ${t.clase}`}>{t.valor}</p>
              </article>
            ))
          : [0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-[20px] bg-borde/50" />)}
      </div>

      <div className="clay mt-6 animate-aparecer p-6 [animation-delay:300ms]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-borde pb-4">
          <div className="flex gap-2" role="tablist">
            {[
              { id: 'extravios', texto: 'Extravíos' },
              { id: 'avistamientos', texto: 'Avistamientos' },
            ].map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tipo === t.id}
                onClick={() => cambiarTipo(t.id)}
                className={`rounded-2xl border-[3px] px-4 py-2 font-titulo text-base font-bold transition-all ${
                  tipo === t.id ? 'border-naranja bg-naranja-suave text-naranja-oscuro shadow-[0_4px_0_rgb(255_140_66/0.25)]' : 'border-transparent text-secundario hover:bg-crema hover:text-tinta'
                }`}
              >
                {t.texto}
              </button>
            ))}
          </div>
          <label className="campo flex w-full max-w-sm items-center gap-3 px-4">
            <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-secundario" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="sr-only">Buscar reportes</span>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder={tipo === 'extravios' ? 'Buscar mascota, barrio o dueño' : 'Buscar barrio, color o especie'}
              className="h-12 w-full bg-transparent outline-none placeholder:text-tenue"
            />
            {cargando && datos && <span className="size-4 shrink-0 rounded-full border-2 border-naranja/30 border-t-naranja animate-girar" aria-hidden="true" />}
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {ESTADOS[tipo].map((e) => (
            <button
              key={e.valor}
              type="button"
              aria-pressed={estado === e.valor}
              onClick={() => setEstado(e.valor)}
              className={`rounded-full border-[3px] px-4 py-1.5 text-sm font-bold transition-all ${
                estado === e.valor ? 'border-naranja bg-naranja-suave text-naranja-oscuro' : 'border-borde bg-superficie text-secundario hover:border-naranja/50'
              }`}
            >
              {e.texto}
            </button>
          ))}
        </div>

        {error && !datos ? (
          <div className="flex flex-col items-center py-14 text-center">
            <IconoAlerta className="size-10 text-rosa-texto" />
            <p className="mt-3 font-titulo text-xl font-extrabold">No pudimos cargar los reportes</p>
            <p className="mt-1 text-secundario">{error}</p>
            <button type="button" onClick={cargar} className="enlace mt-4 font-bold">Reintentar</button>
          </div>
        ) : (
          <div className="mt-5 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className={`max-h-[560px] overflow-y-auto pr-1 transition-opacity ${cargando && datos ? 'opacity-60' : ''}`}>
              {!datos ? (
                <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-borde/50" />)}</div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center py-14 text-center">
                  <div className="grid size-16 place-items-center rounded-[22px] bg-naranja-suave text-naranja animate-flotar"><Huella className="size-8" /></div>
                  <p className="mt-4 font-titulo text-lg font-extrabold">{busqueda ? 'Sin coincidencias' : 'No hay reportes aquí'}</p>
                  <p className="mt-1 max-w-xs text-sm text-secundario">
                    {busqueda
                      ? 'Prueba con otra palabra u otro filtro.'
                      : tipo === 'extravios'
                        ? 'Cuando alguien reporte una mascota perdida desde la app, aparecerá aquí al instante.'
                        : 'Cuando alguien reporte haber visto un animal en la calle, aparecerá aquí al instante.'}
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((r, i) => {
                    const etiqueta = ETIQUETA[r.estado];
                    return (
                      <li key={`${r.tipo}-${r.id}`} className="animate-aparecer" style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>
                        <button
                          type="button"
                          onClick={() => setSeleccion(r)}
                          className="group flex w-full items-center gap-4 rounded-[20px] border-[3px] border-borde bg-superficie p-3 text-left transition-all hover:-translate-y-0.5 hover:border-naranja/60 hover:shadow-clay-sm"
                        >
                          <span className="relative">
                            <Foto url={r.foto_url} className="size-16 shrink-0 rounded-2xl" />
                            <span className={`absolute -right-1 -top-1 size-3.5 rounded-full border-2 border-superficie ${etiqueta?.punto} ${r.estado === 'activo' || r.estado === 'registrado' ? 'animate-respirar' : ''}`} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate font-titulo text-lg font-extrabold">{titulo(r)}</span>
                              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${etiqueta?.clase}`}>{etiqueta?.texto}</span>
                            </span>
                            <span className="block truncate text-sm text-secundario">
                              {[r.tipo === 'extravio' ? [r.especie, r.raza].filter(Boolean).join(' ') : TAMANO[r.tamano], r.zona].filter(Boolean).join(' · ') || 'Sin ubicación escrita'}
                            </span>
                            {r.coincidencias > 0 && (
                              <span className="text-xs font-bold text-naranja-oscuro">{r.coincidencias} posible{r.coincidencias === 1 ? '' : 's'} coincidencia{r.coincidencias === 1 ? '' : 's'}</span>
                            )}
                          </span>
                          <span className="shrink-0 text-sm text-secundario">{hace(r.tipo === 'extravio' ? r.fecha_reporte : r.fecha_registro)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="h-[560px]">
              <MapaCalor puntos={puntos} verExtravios={tipo === 'extravios'} verAvistamientos={tipo === 'avistamientos'} />
            </div>
          </div>
        )}
      </div>

      <Modal
        abierto={Boolean(seleccion)}
        onCerrar={cerrarSeleccion}
        ancho="max-w-xl"
        titulo={seleccion ? titulo(seleccion) : ''}
        descripcion={seleccion ? (seleccion.tipo === 'extravio' ? 'Reporte de mascota perdida' : 'Avistamiento en la calle') : undefined}
      >
        {seleccion && <Detalle r={seleccion} esAdmin={esAdmin} onModerar={moderar} trabajando={trabajando} />}
      </Modal>

      {aviso && <Aviso aviso={aviso} onFin={cerrarAviso} />}
    </section>
  );
}
