import { useTema } from '../lib/tema.js';

// Interruptor sol/luna. `compacto` muestra solo el ícono (sidebar plegado).
export default function BotonTema({ compacto = false, className = '' }) {
  const { oscuro, alternar } = useTema();
  const texto = oscuro ? 'Modo claro' : 'Modo oscuro';
  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={oscuro}
      aria-label={texto}
      title={texto}
      className={`group flex items-center gap-3 rounded-2xl font-bold text-secundario transition hover:bg-naranja-suave hover:text-tinta ${
        compacto ? 'size-12 justify-center' : 'px-3 py-2'
      } ${className}`}
    >
      <span className="relative grid size-6 shrink-0 place-items-center">
        {/* Sol */}
        <svg
          viewBox="0 0 24 24"
          className={`absolute size-6 text-amarillo-texto transition-all duration-500 ${oscuro ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
        </svg>
        {/* Luna */}
        <svg
          viewBox="0 0 24 24"
          className={`absolute size-6 text-lila-texto transition-all duration-500 ${oscuro ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0'}`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1Z" />
        </svg>
      </span>
      {!compacto && <span className="text-sm">{texto}</span>}
    </button>
  );
}
