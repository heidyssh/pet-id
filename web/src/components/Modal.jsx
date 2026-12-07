import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Ventana modal accesible: solo se cierra mediante una acción explícita o con Esc.
// El fondo bloquea la pantalla, pero tocarlo no descarta formularios ni cambios.
export default function Modal({ abierto, titulo, descripcion, onCerrar, children, ancho = 'max-w-lg' }) {
  const panel = useRef(null);

  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement;
    const alTeclear = (e) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', alTeclear);
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => panel.current?.querySelector('input, select, textarea, button')?.focus());
    return () => {
      document.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = '';
      previo?.focus?.();
    };
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-6" role="presentation">
      <div
        aria-hidden="true"
        className="absolute inset-0 animate-[aparecer_.25s_ease-out_both] bg-tinta-fija/35 backdrop-blur-[2px] dark:bg-black/60"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        className={`clay scrollbar-oculta relative max-h-[calc(100vh-1.5rem)] w-full ${ancho} animate-aparecer overflow-y-auto p-5 sm:max-h-[calc(100vh-3rem)] sm:p-8`}
      >
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          className="absolute right-4 top-4 grid size-10 place-items-center rounded-xl text-secundario transition-colors hover:bg-naranja-suave hover:text-naranja-oscuro"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <h2 id="modal-titulo" className="pr-10 font-titulo text-2xl font-black">{titulo}</h2>
        {descripcion && <p className="mt-1 text-secundario">{descripcion}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
