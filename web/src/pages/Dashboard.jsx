import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import MapaCalor from '../components/MapaCalor.jsx';
import { Huella, IconoAlerta, IconoCalendario, IconoCarpeta, IconoCorazon, IconoEscudo, IconoPin } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { usePanelEnVivo } from '../lib/realtime.js';

const PERIODOS = [
  { dias: 7, texto: 'Últimos 7 días' },
  { dias: 30, texto: 'Últimos 30 días' },
  { dias: 90, texto: 'Últimos 90 días' },
  { dias: 365, texto: 'Último año' },
];

const numero = new Intl.NumberFormat('es-HN');
const relativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

function hace(fecha) {
  const segundos = Math.round((new Date(fecha).getTime() - Date.now()) / 1000);
  const pasos = [
    [60, 'second'],
    [3600, 'minute', 60],
    [86400, 'hour', 3600],
    [604800, 'day', 86400],
    [2629800, 'week', 604800],
    [31557600, 'month', 2629800],
    [Infinity, 'year', 31557600],
  ];
  const abs = Math.abs(segundos);
  for (const [limite, unidad, divisor = 1] of pasos) {
    if (abs < limite) return relativo.format(Math.round(segundos / divisor), unidad);
  }
  return '';
}

// Número que sube desde 0 (o desde el valor anterior) al cambiar.
function Contador({ valor }) {
  const [mostrado, setMostrado] = useState(0);
  const anterior = useRef(0);

  useEffect(() => {
    const inicio = anterior.current;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || inicio === valor) {
      setMostrado(valor);
      anterior.current = valor;
      return;
    }
    const duracion = 900;
    const t0 = performance.now();
    let frame;
    const paso = (t) => {
      const p = Math.min(1, (t - t0) / duracion);
      const suave = 1 - Math.pow(1 - p, 3);
      setMostrado(Math.round(inicio + (valor - inicio) * suave));
      if (p < 1) frame = requestAnimationFrame(paso);
      else anterior.current = valor;
    };
    frame = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(frame);
  }, [valor]);

  return numero.format(mostrado);
}

const TONOS = {
  rosa: 'bg-rosa-suave text-rosa-texto',
  menta: 'bg-menta-suave text-menta-texto',
  naranja: 'bg-naranja-suave text-naranja-oscuro',
  morado: 'bg-lila-suave text-lila-texto',
  gris: 'bg-gris-suave text-secundario',
};

function TarjetaKpi({ titulo, valor, etiqueta, tono, orden }) {
  return (
    <article
      className="clay group animate-aparecer p-6 transition-[border-color,box-shadow] duration-200 hover:border-naranja/35 hover:shadow-clay-sm"
      style={{ animationDelay: `${120 + orden * 70}ms` }}
    >
      <h2 className="font-texto text-base font-semibold text-secundario">{titulo}</h2>
      <p className="mt-2 font-titulo text-5xl font-black tracking-tight">
        <Contador valor={valor} />
      </p>
      <span className={`mt-4 inline-block rounded-full px-3 py-1 text-sm font-bold ${TONOS[tono]}`}>{etiqueta}</span>
    </article>
  );
}

function Esqueleto({ className }) {
  return <div className={`animate-pulse rounded-2xl bg-borde/60 ${className}`} />;
}

function textoPeriodo(dias) {
  return dias === 7 ? 'esta semana' : dias === 365 ? 'este año' : `en ${dias} días`;
}

function kpis(i, dias) {
  const periodo = textoPeriodo(dias);
  return [
    {
      titulo: 'Reportes activos',
      valor: i.reportes_activos,
      etiqueta: `+${numero.format(i.reportes_nuevos)} ${periodo}`,
      tono: i.reportes_nuevos ? 'rosa' : 'gris',
    },
    {
      titulo: 'Reencuentros',
      valor: i.reencuentros,
      etiqueta: i.tasa_reencuentro === null ? 'Sin casos en el periodo' : `${i.tasa_reencuentro}% de casos`,
      tono: i.tasa_reencuentro ? 'menta' : 'gris',
    },
    {
      titulo: 'Mascotas registradas',
      valor: i.mascotas_registradas,
      etiqueta: `+${numero.format(i.mascotas_nuevas)} ${periodo}`,
      tono: i.mascotas_nuevas ? 'naranja' : 'gris',
    },
    {
      titulo: 'Solicitudes de adopción',
      valor: i.solicitudes_adopcion,
      etiqueta: `${numero.format(i.solicitudes_pendientes)} por revisar`,
      tono: i.solicitudes_pendientes ? 'morado' : 'gris',
    },
  ];
}

const ESTADOS = {
  extravio: {
    activo: { texto: 'Perdido', punto: 'bg-rosa' },
    resuelto: { texto: 'Reencontrado', punto: 'bg-menta' },
    cancelado: { texto: 'Cancelado', punto: 'bg-gris' },
  },
  avistamiento: {
    registrado: { texto: 'Avistado', punto: 'bg-amarillo' },
    revisado: { texto: 'Avistado · revisado', punto: 'bg-amarillo' },
    descartado: { texto: 'Descartado', punto: 'bg-gris' },
  },
};

function tituloReporte(r) {
  if (r.tipo === 'extravio') return [r.mascota, r.raza].filter(Boolean).join(' · ');
  const animal = r.especie ?? 'Animal';
  return r.color ? `${animal} ${r.color.toLowerCase()}` : `${animal} sin identificar`;
}

function Recientes({ items }) {
  if (!items.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
        <div className="grid size-16 place-items-center rounded-2xl bg-naranja-suave text-naranja">
          <Huella className="size-8" />
        </div>
        <p className="mt-4 font-titulo text-lg font-extrabold">Aún no hay reportes</p>
        <p className="mt-1 max-w-xs text-sm text-secundario">
          Cuando alguien reporte una mascota perdida o un avistamiento desde la app, aparecerá aquí al instante.
        </p>
      </div>
    );
  }
  return (
    <ul className="flex-1 divide-y-[3px] divide-borde/70">
      {items.map((r, i) => {
        const estado = ESTADOS[r.tipo]?.[r.estado] ?? { texto: r.estado, punto: 'bg-gris' };
        return (
          <li
            key={`${r.tipo}-${r.id}-${r.fecha}`}
            className="flex animate-aparecer items-center gap-4 rounded-xl py-4 transition-colors hover:bg-crema"
            style={{ animationDelay: `${200 + i * 60}ms` }}
          >
            <span className={`size-3 shrink-0 rounded-full ${estado.punto} ${r.estado === 'activo' ? 'animate-respirar' : ''}`} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-titulo text-lg font-extrabold">{tituloReporte(r)}</p>
              <p className="truncate text-sm text-secundario">
                {estado.texto}
                {r.zona ? ` · ${r.zona}` : ''}
              </p>
            </div>
            <time dateTime={r.fecha} title={new Date(r.fecha).toLocaleString('es-HN')} className="shrink-0 text-sm text-secundario">
              {hace(r.fecha)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}

function exportarCsv(datos) {
  const filas = [['Sección', 'Dato', 'Valor']];
  const i = datos.indicadores;
  const periodo = PERIODOS.find((p) => p.dias === datos.periodo.dias)?.texto ?? `${datos.periodo.dias} días`;
  filas.push(['Periodo', 'Rango', periodo], ['Periodo', 'Generado', new Date(datos.periodo.generado_en).toLocaleString('es-HN')]);
  [
    ['Reportes activos', i.reportes_activos],
    ['Reportes nuevos en el periodo', i.reportes_nuevos],
    ['Reencuentros en el periodo', i.reencuentros],
    ['Tasa de reencuentro (%)', i.tasa_reencuentro ?? ''],
    ['Mascotas registradas', i.mascotas_registradas],
    ['Mascotas nuevas en el periodo', i.mascotas_nuevas],
    ['Avistamientos en el periodo', i.avistamientos],
    ['Solicitudes de adopción en el periodo', i.solicitudes_adopcion],
    ['Solicitudes por revisar', i.solicitudes_pendientes],
  ].forEach(([dato, valor]) => filas.push(['Indicadores', dato, valor]));
  datos.zonas.forEach((z) => filas.push(['Zonas con más extravíos', z.zona, z.extravios]));
  datos.recientes.forEach((r) =>
    filas.push([
      'Reportes recientes',
      `${tituloReporte(r)} (${ESTADOS[r.tipo]?.[r.estado]?.texto ?? r.estado})${r.zona ? ` · ${r.zona}` : ''}`,
      new Date(r.fecha).toLocaleString('es-HN'),
    ])
  );
  const csv = filas.map((f) => f.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `petid-resumen-${new Date().toISOString().slice(0, 10)}.csv`;
  enlace.click();
  URL.revokeObjectURL(url);
}

function Interruptor({ activo, onClick, color, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`flex items-center gap-2 rounded-full border-[3px] px-3 py-1 text-sm font-bold transition ${
        activo ? 'border-borde bg-superficie text-tinta' : 'border-transparent bg-transparent text-secundario/70 line-through'
      }`}
    >
      <span className={`size-2.5 rounded-full ${color}`} />
      {children}
    </button>
  );
}

function AccesosRol({ roles }) {
  const esAdmin = roles.includes('administrador');
  const esVeterinaria = roles.includes('personal_veterinario');
  const titulo = esAdmin ? 'Herramientas de administración' : esVeterinaria ? 'Herramientas de la clínica' : 'Herramientas del refugio';
  const accesos = esAdmin
    ? [
        { ruta: '/administracion', titulo: 'Administración', detalle: 'Organizaciones, cuentas y permisos', icono: IconoEscudo },
        { ruta: '/expedientes', titulo: 'Pacientes', detalle: 'Consulta de fichas clínicas', icono: IconoCarpeta },
        { ruta: '/adopciones', titulo: 'Animales y adopciones', detalle: 'Supervisión de publicaciones', icono: IconoCorazon },
      ]
    : esVeterinaria
      ? [
          { ruta: '/expedientes', titulo: 'Pacientes', detalle: 'Fichas, vacunas y consultas', icono: IconoCarpeta },
          { ruta: '/controles', titulo: 'Próximos controles', detalle: 'Vacunas y revisiones pendientes', icono: IconoCalendario },
          { ruta: '/reportes', titulo: 'Mascotas extraviadas', detalle: 'Casos y avistamientos de la zona', icono: IconoPin },
        ]
      : [
          { ruta: '/adopciones', titulo: 'Animales y adopciones', detalle: 'Publicaciones y solicitudes', icono: IconoCorazon },
          { ruta: '/reportes', titulo: 'Mascotas extraviadas', detalle: 'Casos y avistamientos de la zona', icono: IconoPin },
          { ruta: '/perfil', titulo: 'Mi refugio', detalle: 'Datos y acceso de la organización', icono: IconoEscudo },
        ];

  return (
    <section className="mt-8 animate-aparecer [animation-delay:100ms]">
      <h2 className="font-titulo text-xl font-extrabold">{titulo}</h2>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        {accesos.map(({ ruta, titulo: nombre, detalle, icono: Icono }) => (
          <Link key={ruta} to={ruta} className="clay group flex items-center gap-4 p-4 transition-[border-color,box-shadow] hover:border-naranja/40 hover:shadow-clay-sm">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-naranja-suave text-naranja-oscuro"><Icono className="size-6" /></span>
            <span className="min-w-0">
              <span className="block font-titulo text-lg font-extrabold">{nombre}</span>
              <span className="block text-sm leading-snug text-secundario">{detalle}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { usuario } = useAuth();
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [verExtravios, setVerExtravios] = useState(true);
  const [verAvistamientos, setVerAvistamientos] = useState(true);
  const [destello, setDestello] = useState(0);
  const [, refrescarReloj] = useState(0);
  const pedido = useRef(0);

  const cargar = useCallback(async (periodo, silencioso = false) => {
    const id = ++pedido.current;
    if (!silencioso) setCargando(true);
    try {
      const { data } = await api(`/panel/dashboard?dias=${periodo}`);
      if (id !== pedido.current) return;
      setDatos(data);
      setError(null);
    } catch (e) {
      if (id === pedido.current && !silencioso) setError(e.message);
    } finally {
      if (id === pedido.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Inicio · PetID';
  }, []);

  useEffect(() => {
    cargar(dias);
  }, [dias, cargar]);

  // Cambios desde la app móvil: se refresca sin parpadeo y se marca el indicador "en vivo".
  const espera = useRef(null);
  const enVivo = usePanelEnVivo(() => {
    clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      cargar(dias, true);
      setDestello((n) => n + 1);
    }, 400);
  });
  useEffect(() => () => clearTimeout(espera.current), []);

  // Mantiene al día los "hace 5 minutos".
  useEffect(() => {
    const t = setInterval(() => refrescarReloj((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="animate-aparecer">
          <h1 className="font-titulo text-5xl font-black tracking-tight">Inicio</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-lg text-secundario">
            La Ceiba, Atlántida
            <span aria-hidden="true">·</span>
            <span
              key={destello}
              className={`inline-flex items-center gap-1.5 text-sm font-bold ${enVivo ? 'text-menta-texto' : 'text-secundario'} ${destello ? 'animate-aparecer' : ''}`}
              title={enVivo ? 'Conectado: se actualiza solo cuando llegan reportes de la app' : 'Sin conexión en vivo'}
            >
              <span className="relative flex size-2.5">
                {enVivo && <span className="absolute inline-flex size-full animate-ping rounded-full bg-menta opacity-75" />}
                <span className={`relative inline-flex size-2.5 rounded-full ${enVivo ? 'bg-menta' : 'bg-gris'}`} />
              </span>
              {enVivo ? 'En vivo' : 'Sin conexión en vivo'}
              {datos && ` · actualizado ${hace(datos.periodo.generado_en)}`}
            </span>
          </p>
        </div>

        <div className="flex animate-aparecer items-center gap-3 [animation-delay:80ms]">
          <label className="sr-only" htmlFor="periodo">Periodo</label>
          <div className="campo relative">
            <select
              id="periodo"
              value={dias}
              onChange={(e) => setDias(Number(e.target.value))}
              className="h-14 cursor-pointer appearance-none bg-transparent pl-5 pr-12 font-titulo text-lg font-bold outline-none"
            >
              {PERIODOS.map((p) => (
                <option key={p.dias} value={p.dias}>{p.texto}</option>
              ))}
            </select>
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
          <button
            type="button"
            disabled={!datos}
            onClick={() => exportarCsv(datos)}
            className="boton-principal h-14 px-7 text-lg font-extrabold"
            title="Descargar los datos del resumen en CSV (Excel)"
          >
            Exportar
          </button>
        </div>
      </header>

      <AccesosRol roles={usuario?.roles ?? []} />

      {error && !datos ? (
        <div className="clay mt-8 flex animate-aparecer flex-col items-center px-8 py-14 text-center">
          <div className="grid size-16 place-items-center rounded-full bg-rosa-suave text-rosa-texto">
            <IconoAlerta className="size-8" />
          </div>
          <p className="mt-4 font-titulo text-xl font-extrabold">No pudimos cargar el resumen</p>
          <p className="mt-1 text-secundario">{error}</p>
          <button type="button" onClick={() => cargar(dias)} className="enlace mt-4 font-bold">
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <div className={`mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-4 transition-opacity ${cargando && datos ? 'opacity-60' : ''}`}>
            {datos
              ? kpis(datos.indicadores, datos.periodo.dias).map((k, i) => <TarjetaKpi key={k.titulo} {...k} orden={i} />)
              : [0, 1, 2, 3].map((i) => (
                  <div key={i} className="clay p-6">
                    <Esqueleto className="h-5 w-32" />
                    <Esqueleto className="mt-4 h-12 w-24" />
                    <Esqueleto className="mt-4 h-7 w-28 rounded-full" />
                  </div>
                ))}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <article className="clay flex animate-aparecer flex-col p-6 [animation-delay:380ms]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-titulo text-2xl font-extrabold">Mapa de calor de extravíos</h2>
                <div className="flex items-center gap-2 text-sm text-secundario">
                  Menos
                  <span className="h-2.5 w-28 rounded-full bg-gradient-to-r from-durazno via-naranja to-rosa-fuerte" />
                  Más
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Interruptor activo={verExtravios} onClick={() => setVerExtravios((v) => !v)} color="bg-rosa">
                  Extravíos
                </Interruptor>
                <Interruptor activo={verAvistamientos} onClick={() => setVerAvistamientos((v) => !v)} color="bg-amarillo">
                  Avistamientos {datos ? `(${numero.format(datos.indicadores.avistamientos)})` : ''}
                </Interruptor>
              </div>
              <div className="mt-4 h-[420px]">
                <MapaCalor puntos={datos?.mapa ?? []} verExtravios={verExtravios} verAvistamientos={verAvistamientos} />
              </div>
              {datos?.zonas?.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-bold text-secundario">Zonas con más extravíos</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {datos.zonas.map((z, i) => (
                      <li
                        key={z.zona}
                        className="flex animate-aparecer items-center gap-2 rounded-full border-[3px] border-borde bg-crema px-3 py-1.5 text-sm font-bold"
                        style={{ animationDelay: `${i * 60}ms` }}
                      >
                        <IconoPin className="size-4 text-naranja-oscuro" />
                        {z.zona}
                        <span className="rounded-full bg-rosa-suave px-2 text-xs text-rosa-texto">{z.extravios}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>

            <article className="clay flex animate-aparecer flex-col p-6 [animation-delay:450ms]">
              <h2 className="font-titulo text-2xl font-extrabold">Reportes recientes</h2>
              <div className="mt-2 flex flex-1 flex-col">
                {datos ? (
                  <Recientes items={datos.recientes} />
                ) : (
                  <div className="space-y-5 pt-4">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex items-center gap-4">
                        <Esqueleto className="size-3 rounded-full" />
                        <div className="flex-1">
                          <Esqueleto className="h-5 w-40" />
                          <Esqueleto className="mt-2 h-4 w-28" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <Link to="/reportes" className="enlace mt-4 self-start font-bold">
                Ver todos los reportes
              </Link>
            </article>
          </div>
        </>
      )}
    </section>
  );
}
