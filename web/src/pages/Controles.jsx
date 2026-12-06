import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconoAlerta, IconoCalendario } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { fechaCorta, hoyIso } from '../lib/formato.js';
import { usePanelEnVivo } from '../lib/realtime.js';

const TIPOS = {
  vacuna: 'Vacuna',
  desparasitacion: 'Desparasitación',
  consulta: 'Control',
  tratamiento: 'Seguimiento de tratamiento',
};

function estadoFecha(fecha) {
  const hoy = hoyIso();
  if (fecha < hoy) return { texto: 'Vencido', clase: 'bg-rosa-suave text-rosa-texto', grupo: 'vencidos' };
  const diferencia = Math.round((new Date(`${fecha}T12:00:00`) - new Date(`${hoy}T12:00:00`)) / 86400000);
  if (diferencia === 0) return { texto: 'Hoy', clase: 'bg-amarillo-suave text-amarillo-texto', grupo: 'proximos' };
  if (diferencia <= 30) return { texto: `En ${diferencia} días`, clase: 'bg-amarillo-suave text-amarillo-texto', grupo: 'proximos' };
  return { texto: fechaCorta(fecha), clase: 'bg-menta-suave text-menta-texto', grupo: 'posteriores' };
}

function FilaControl({ control }) {
  const estado = estadoFecha(control.proxima_fecha);
  const datos = [control.especie, control.raza].filter(Boolean).join(' · ');
  return (
    <li className="grid gap-4 border-b border-borde px-5 py-5 last:border-0 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-titulo text-lg font-extrabold">{control.mascota}</p>
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${estado.clase}`}>{estado.texto}</span>
        </div>
        <p className="mt-1 text-sm text-secundario">{TIPOS[control.tipo_registro] ?? control.tipo_registro}{datos ? ` · ${datos}` : ''}</p>
        <p className="mt-1 truncate text-sm text-secundario">{control.descripcion}</p>
      </div>
      <div className="text-sm">
        <p className="font-bold text-tinta">{control.dueno_nombre} {control.dueno_apellido}</p>
        {control.dueno_telefono && <a className="enlace" href={`tel:${control.dueno_telefono}`}>{control.dueno_telefono}</a>}
        <p className="mt-1 text-xs text-secundario">{control.organizacion}</p>
      </div>
      <Link to={`/expedientes?mascota=${control.id_mascota}`} className="inline-flex h-11 items-center justify-center rounded-[14px] border border-naranja px-4 font-bold text-naranja-oscuro transition-colors hover:bg-naranja-suave">
        Abrir paciente
      </Link>
    </li>
  );
}

export default function Controles() {
  const { usuario } = useAuth();
  const [controles, setControles] = useState(null);
  const [error, setError] = useState(null);
  const esAdmin = usuario?.roles?.includes('administrador');

  const cargar = useCallback(async () => {
    try {
      const { data } = await api('/panel/controles');
      setControles(data);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    document.title = 'Próximos controles · PetID';
    cargar();
  }, [cargar]);

  usePanelEnVivo(({ recurso }) => {
    if (['historial', 'mascotas'].includes(recurso)) cargar();
  });

  const resumen = useMemo(() => {
    const valores = { vencidos: 0, proximos: 0, posteriores: 0 };
    for (const control of controles ?? []) valores[estadoFecha(control.proxima_fecha).grupo] += 1;
    return valores;
  }, [controles]);

  return (
    <section className="mx-auto max-w-7xl">
      <header className="animate-aparecer">
        <h1 className="font-titulo text-5xl font-black tracking-tight">Próximos controles</h1>
        <p className="mt-2 text-lg text-secundario">Vacunas, desparasitaciones y revisiones que necesitan seguimiento.</p>
      </header>

      {esAdmin && (
        <p className="mt-6 rounded-2xl bg-lila-suave px-5 py-4 text-sm text-lila-texto">
          Estás en modo consulta. Los registros solo pueden ser modificados por la veterinaria que los certificó.
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          ['Vencidos', resumen.vencidos, 'bg-rosa-suave text-rosa-texto'],
          ['En los próximos 30 días', resumen.proximos, 'bg-amarillo-suave text-amarillo-texto'],
          ['Programados después', resumen.posteriores, 'bg-menta-suave text-menta-texto'],
        ].map(([titulo, valor, clase]) => (
          <article key={titulo} className="clay p-5">
            <p className="text-sm font-bold text-secundario">{titulo}</p>
            <p className={`mt-3 inline-flex min-w-12 justify-center rounded-full px-3 py-1 font-titulo text-2xl font-black ${clase}`}>{valor}</p>
          </article>
        ))}
      </div>

      <article className="clay mt-6 overflow-hidden">
        <div className="flex items-center gap-3 border-b border-borde px-5 py-4">
          <span className="grid size-11 place-items-center rounded-xl bg-naranja-suave text-naranja-oscuro"><IconoCalendario className="size-6" /></span>
          <div>
            <h2 className="font-titulo text-xl font-extrabold">Agenda clínica</h2>
            <p className="text-sm text-secundario">Desde 90 días vencidos hasta 120 días por venir.</p>
          </div>
        </div>

        {error ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <IconoAlerta className="size-10 text-rosa-texto" />
            <p className="mt-3 font-titulo text-lg font-extrabold">No pudimos cargar los controles</p>
            <p className="mt-1 text-sm text-secundario">{error}</p>
            <button type="button" className="enlace mt-4 font-bold" onClick={cargar}>Reintentar</button>
          </div>
        ) : controles === null ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((item) => <div key={item} className="h-20 animate-pulse rounded-2xl bg-borde/50" />)}
          </div>
        ) : controles.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <IconoCalendario className="size-11 text-naranja/50" />
            <p className="mt-3 font-titulo text-lg font-extrabold">No hay controles pendientes</p>
            <p className="mt-1 max-w-md text-sm text-secundario">Cuando una consulta, vacuna o desparasitación tenga próxima fecha, aparecerá aquí.</p>
          </div>
        ) : (
          <ul>{controles.map((control) => <FilaControl key={control.id_historial} control={control} />)}</ul>
        )}
      </article>
    </section>
  );
}
