import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { IconoAlerta, IconoCheck } from './Iconos.jsx';

const ESTILOS = {
  exito: {
    contenedor: 'border-menta/40 bg-superficie text-tinta',
    icono: 'bg-menta-suave text-menta-texto',
  },
  error: {
    contenedor: 'border-rosa/45 bg-superficie text-tinta',
    icono: 'bg-rosa-suave text-rosa-texto',
  },
  info: {
    contenedor: 'border-amarillo/60 bg-superficie text-tinta',
    icono: 'bg-amarillo-suave text-amarillo-texto',
  },
};

export default function Toast({ mensaje, tipo = 'exito', onCerrar, duracion = 3800 }) {
  useEffect(() => {
    if (!mensaje || !onCerrar || duracion <= 0) return undefined;
    const temporizador = setTimeout(onCerrar, duracion);
    return () => clearTimeout(temporizador);
  }, [mensaje, onCerrar, duracion]);

  if (!mensaje) return null;
  const estilo = ESTILOS[tipo] ?? ESTILOS.info;
  const Icono = tipo === 'exito' ? IconoCheck : IconoAlerta;

  return createPortal(
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      aria-live={tipo === 'error' ? 'assertive' : 'polite'}
      className={`fixed left-4 right-4 top-4 z-[70] flex animate-aparecer items-start gap-3 rounded-2xl border px-4 py-3 shadow-clay sm:left-auto sm:right-6 sm:top-6 sm:w-full sm:max-w-md ${estilo.contenedor}`}
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${estilo.icono}`}>
        <Icono className="size-5" />
      </span>
      <p className="min-w-0 flex-1 pt-1.5 text-sm font-bold leading-snug">{mensaje}</p>
      {onCerrar && (
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar mensaje"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-secundario transition-colors hover:bg-gris-suave hover:text-tinta"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </div>,
    document.body
  );
}
