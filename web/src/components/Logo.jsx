import { Huella } from './Iconos.jsx';

export default function Logo({ subtitulo = 'Panel de aliados', claro = false, sobreNaranja = false, compacto = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`grid size-14 shrink-0 place-items-center rounded-2xl border border-tinta/5 ${sobreNaranja ? 'bg-superficie text-naranja' : 'bg-naranja text-tinta'} transition-transform duration-200 hover:scale-[1.02]`}>
        <Huella className="size-8" />
      </div>
      <div className={`leading-tight transition-all duration-300 ${compacto ? 'pointer-events-none w-0 -translate-x-2 overflow-hidden opacity-0' : 'opacity-100'}`} aria-hidden={compacto || undefined}>
        <p className={`font-titulo text-2xl font-black ${claro ? 'text-white' : 'text-tinta'}`}>PetID</p>
        <p className={`text-sm ${claro ? "text-white/85" : sobreNaranja ? "text-tinta/75" : "text-secundario"}`}>{subtitulo}</p>
      </div>
    </div>
  );
}
