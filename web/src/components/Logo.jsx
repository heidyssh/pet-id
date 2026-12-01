import { Huella } from './Iconos.jsx';

export default function Logo({ subtitulo = 'Panel de aliados', claro = false, sobreNaranja = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`grid size-14 place-items-center rounded-[18px] ${sobreNaranja ? 'bg-white text-naranja' : 'bg-naranja text-tinta'} shadow-[4px_4px_0_rgb(255_140_66/0.25)] transition-transform duration-300 hover:-rotate-6 hover:scale-105`}>
        <Huella className="size-8" />
      </div>
      <div className="leading-tight">
        <p className={`font-titulo text-2xl font-black ${claro ? 'text-white' : 'text-tinta'}`}>PetID</p>
        <p className={`text-sm ${claro ? "text-white/85" : sobreNaranja ? "text-tinta/75" : "text-secundario"}`}>{subtitulo}</p>
      </div>
    </div>
  );
}
