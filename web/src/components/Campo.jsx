import { forwardRef, useEffect, useId, useRef } from 'react';

const SACUDIDA = [0, -7, 7, -5, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px)` }));

// Campo de texto con ícono, mensaje de error animado y acción opcional a la derecha.
const Campo = forwardRef(function Campo(
  { etiqueta, icono: Icono, error, ayuda, accion, sacudir = 0, className = '', ...props },
  ref
) {
  const id = useId();
  const idMensaje = `${id}-mensaje`;
  const mensaje = error ?? ayuda;
  const refCaja = useRef(null);

  // Sacude la caja en cada intento fallido sin volver a montar el input (así conserva el foco).
  useEffect(() => {
    if (!error || !sacudir) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    refCaja.current?.animate(SACUDIDA, { duration: 420, easing: 'ease-in-out' });
  }, [error, sacudir]);

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-bold text-tinta">
        {etiqueta}
      </label>
      <div
        ref={refCaja}
        data-error={Boolean(error)}
        className="campo group flex items-center gap-3 px-4"
      >
        {Icono && (
          <Icono className="size-5 shrink-0 text-secundario transition-colors group-focus-within:text-naranja-oscuro" />
        )}
        <input
          ref={ref}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={mensaje ? idMensaje : undefined}
          className="h-14 w-full min-w-0 bg-transparent text-base text-tinta outline-none placeholder:text-tenue"
          {...props}
        />
        {accion}
      </div>
      {mensaje && (
        <p
          id={idMensaje}
          className={`mt-2 animate-aparecer text-sm ${error ? 'text-error' : 'text-amarillo-texto'}`}
        >
          {mensaje}
        </p>
      )}
    </div>
  );
});

export default Campo;
