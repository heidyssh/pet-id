import { IconoFlecha } from './Iconos.jsx';

export default function Boton({ children, cargando = false, textoCargando = 'Cargando…', className = '', ...props }) {
  return (
    <button
      {...props}
      disabled={cargando || props.disabled}
      aria-busy={cargando}
      className={`boton-principal group flex h-14 w-full items-center justify-center gap-2 text-lg font-extrabold ${className}`}
    >
      {cargando ? (
        <>
          <span className="size-5 rounded-full border-[3px] border-tinta/25 border-t-tinta animate-girar" aria-hidden="true" />
          {textoCargando}
        </>
      ) : (
        <>
          {children}
          <IconoFlecha className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
        </>
      )}
    </button>
  );
}
