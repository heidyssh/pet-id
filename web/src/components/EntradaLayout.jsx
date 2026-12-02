import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import BotonTema from './BotonTema.jsx';
import { Huella, IconoAtras } from './Iconos.jsx';

// Marco común de las pantallas de entrada (registro, cuenta de ciudadano, solicitud en revisión).
export default function EntradaLayout({ children, volver, textoVolver = 'Volver', ancho = 'max-w-5xl' }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-crema">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Huella className="absolute -right-8 top-24 size-36 rotate-12 text-naranja/10 animate-flotar" />
        <Huella className="absolute -left-10 bottom-20 size-32 -rotate-12 text-rosa/10 animate-flotar [animation-delay:2s]" />
        <Huella className="absolute left-1/2 top-6 size-14 text-amarillo/30 animate-huella" />
      </div>
      <header className={`relative mx-auto flex w-full ${ancho} items-center justify-between gap-4 px-6 pt-8`}>
        <div className="animate-aparecer">
          <Logo subtitulo="La Ceiba, Atlántida" />
        </div>
        <div className="flex items-center gap-2">
          {volver && (
            <Link
              to={volver}
              className="flex animate-aparecer items-center gap-2 rounded-2xl px-3 py-2 font-bold text-naranja-oscuro transition hover:-translate-x-1 hover:bg-naranja-suave"
            >
              <IconoAtras className="size-5" /> {textoVolver}
            </Link>
          )}
          <BotonTema compacto />
        </div>
      </header>
      <main className={`relative mx-auto w-full ${ancho} px-6 pb-16 pt-10`}>{children}</main>
    </div>
  );
}
